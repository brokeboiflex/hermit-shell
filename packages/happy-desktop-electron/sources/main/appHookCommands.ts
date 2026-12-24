import { spawn, type ChildProcess } from "node:child_process";
import { homedir } from "node:os";

import type { AppHook, AppHookDelivery, AppHookOccurrence } from "./appHookPorts";

/** Hook commands running at once; a burst beyond this is dropped rather than queued forever. */
const MAX_RUNNING = 16;
const MAX_OUTPUT_BYTES = 64 * 1024;

/** A hook that is a command, as `AppHookFile` reads it and `AppHookCommands` runs it. */
export interface AppHookCommand extends AppHook {
    readonly command: string;
    readonly commandWindows?: string;
    readonly args?: readonly string[];
    readonly timeoutSeconds: number;
}

/** App hooks as commands on this computer, each given its event as JSON on stdin. */
export class AppHookCommands implements AppHookDelivery<AppHookCommand> {
    readonly #environment: () => NodeJS.ProcessEnv;
    readonly #report: (message: string) => void;
    readonly #running = new Set<ChildProcess>();

    constructor(environment: () => NodeJS.ProcessEnv, report: (message: string) => void) {
        this.#environment = environment;
        this.#report = report;
    }

    deliver(hook: AppHookCommand, occurrence: AppHookOccurrence): Promise<void> {
        return this.#spawn(hook, occurrence, false);
    }

    /** Detached: the shell is quitting and cannot wait for it. */
    deliverClosing(hook: AppHookCommand): void {
        void this.#spawn(hook, { event: "AppClosing" }, true);
    }

    close(): void {
        for (const child of this.#running) killTree(child);
        this.#running.clear();
    }

    #spawn(
        handler: AppHookCommand,
        occurrence: AppHookOccurrence,
        detached: boolean,
    ): Promise<void> {
        const payload = stdinOf(occurrence);
        if (this.#running.size >= MAX_RUNNING) {
            this.#report(
                `App hook \`${handler.command}\` skipped: ${String(MAX_RUNNING)} are still running.`,
            );
            return Promise.resolve();
        }
        const windows = process.platform === "win32";
        const command = windows ? (handler.commandWindows ?? handler.command) : handler.command;
        const environment: NodeJS.ProcessEnv = {
            ...this.#environment(),
            HAPPY_HOOK_EVENT: occurrence.event,
            ...(typeof payload.state === "string" ? { HAPPY_ATTENTION: payload.state } : {}),
        };
        return new Promise((resolve) => {
            let child: ChildProcess;
            try {
                child = spawn(command, handler.args === undefined ? [] : [...handler.args], {
                    cwd: homedir(),
                    env: environment,
                    shell: handler.args === undefined,
                    stdio: detached ? ["pipe", "ignore", "ignore"] : ["pipe", "ignore", "pipe"],
                    detached: !windows,
                    windowsHide: true,
                });
            } catch (error) {
                this.#report(`App hook \`${handler.command}\` could not start: ${String(error)}`);
                resolve();
                return;
            }
            if (detached) child.unref();
            else this.#running.add(child);
            let stderr = "";
            child.stderr?.on("data", (chunk: Buffer) => {
                if (stderr.length < MAX_OUTPUT_BYTES) stderr += chunk.toString("utf8");
            });
            child.stdin?.on("error", () => undefined);
            child.stdin?.end(JSON.stringify(payload));
            const timer = setTimeout(() => {
                this.#report(
                    `App hook \`${handler.command}\` timed out after ${String(handler.timeoutSeconds)} seconds.`,
                );
                killTree(child);
            }, handler.timeoutSeconds * 1000);
            timer.unref();
            const finish = (code: number | null, error?: string): void => {
                clearTimeout(timer);
                this.#running.delete(child);
                if (error !== undefined)
                    this.#report(`App hook \`${handler.command}\` failed: ${error}`);
                else if (code !== 0 && code !== null)
                    this.#report(
                        `App hook \`${handler.command}\` exited with code ${String(code)}${stderr.trim() === "" ? "" : `: ${stderr.trim().slice(0, 2_000)}`}`,
                    );
                resolve();
            };
            child.once("error", (error) => finish(null, error.message));
            child.once("close", (code) => finish(code));
        });
    }
}

/** The JSON a command reads on stdin. */
function stdinOf(occurrence: AppHookOccurrence): Readonly<Record<string, unknown>> {
    const { event } = occurrence;
    if (event === "AppClosing") return { hook_event_name: event, state: "closed" };
    if (event === "AttentionChanged") {
        const { state, asking, unread, working } = occurrence;
        return { hook_event_name: event, state, asking, unread, working };
    }
    const { computer, happyAgentId, sessionId, title, cwd } = occurrence.conversation;
    const conversation = {
        hook_event_name: event,
        computer,
        happy_agent_id: happyAgentId,
        session_id: sessionId,
        ...(title === undefined ? {} : { title }),
        ...(cwd === undefined ? {} : { cwd }),
    };
    switch (event) {
        case "AgentAsked":
            return {
                ...conversation,
                ask: occurrence.ask,
                asking_agent_id: occurrence.askingAgentId,
                question: occurrence.question,
                ...(occurrence.header === undefined ? {} : { header: occurrence.header }),
            };
        case "AgentFinished":
            return {
                ...conversation,
                outcome: occurrence.outcome,
                ...(occurrence.outcome === "failed" && occurrence.failure !== undefined
                    ? occurrence.failure
                    : {}),
            };
        default:
            return conversation;
    }
}

function killTree(child: ChildProcess): void {
    const pid = child.pid;
    if (pid === undefined) return;
    if (process.platform === "win32") {
        try {
            spawn("taskkill", ["/pid", String(pid), "/T", "/F"], {
                stdio: "ignore",
                windowsHide: true,
            }).on("error", () => undefined);
        } catch {
            // Already gone.
        }
        return;
    }
    try {
        process.kill(-pid, "SIGKILL");
    } catch {
        try {
            child.kill("SIGKILL");
        } catch {
            // Already gone.
        }
    }
}
