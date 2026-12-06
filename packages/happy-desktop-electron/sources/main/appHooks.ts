import { spawn, type ChildProcess } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import type {
    DesktopAppHookConversation,
    DesktopAppHookEvent,
    DesktopAppHookEventName,
    DesktopAttentionState,
} from "../shared/desktopContract";

const APP_HOOK_EVENTS: readonly (DesktopAppHookEventName | "AppClosing")[] = [
    "ChatOpened",
    "AgentStarted",
    "AgentAsked",
    "AgentFinished",
    "AttentionChanged",
    "AppClosing",
];
type AppHookEventName = (typeof APP_HOOK_EVENTS)[number];

/** Seconds an app hook may run, when it names no `timeout`: it drives a light, not a build. */
const DEFAULT_TIMEOUT_SECONDS = 30;
const MAX_TIMEOUT_SECONDS = 600;
/** Hook commands running at once; a burst beyond this is dropped rather than queued forever. */
const MAX_RUNNING = 16;
const MAX_TEXT = 4_096;
const MAX_OUTPUT_BYTES = 64 * 1024;

interface AppHookHandler {
    readonly command: string;
    readonly commandWindows?: string;
    readonly args?: readonly string[];
    readonly timeoutSeconds: number;
}

interface AppHookGroup {
    readonly matcher: string | undefined;
    readonly handlers: readonly AppHookHandler[];
}

type AppHookTable = ReadonlyMap<AppHookEventName, readonly AppHookGroup[]>;

export function appHooksPath(homeDirectory = homedir()): string {
    return join(homeDirectory, ".happy", "desktop", "hooks.json");
}

/**
 * Runs the person's app hooks: commands in `~/.happy/desktop/hooks.json`, in the shape Claude
 * Code and Codex use for agent hooks, fired by what happens in this window — a conversation
 * opened, an agent starting, asking, or finishing on any connected computer, and the one
 * attention state a status light shows. They run on this computer, where the person sits,
 * whichever computer the agent works on.
 *
 * The window only reports events; the commands come from a file only the shell reads, so a
 * window can never choose what runs. Hooks observe and decide nothing, so nothing waits for
 * them. The file is reread whenever it changes.
 */
export class AppHooksRunner {
    readonly #path: string;
    readonly #environment: () => NodeJS.ProcessEnv;
    readonly #report: (message: string) => void;
    readonly #running = new Set<ChildProcess>();
    #cache: { readonly stamp: string; readonly table: AppHookTable } | undefined;
    #reported = "";
    /**
     * Attention changes run one state at a time, and only the newest state waits behind the one
     * running: every hook of a state finishes before the next state's hooks start, so a slow
     * "asking" command can never land after the "idle" that replaced it.
     */
    #attentionRunning = false;
    #attentionNext: AppHookInput | undefined;

    constructor(options: {
        readonly path: string;
        readonly environment: () => NodeJS.ProcessEnv;
        readonly report: (message: string) => void;
    }) {
        this.#path = options.path;
        this.#environment = options.environment;
        this.#report = options.report;
    }

    /** Runs every hook the event matches. Returns at once; failures are only reported. */
    fire(event: DesktopAppHookEvent): void {
        void this.#fire(event.event, appHookInput(event)).catch((error: unknown) =>
            this.#report(`App hooks for ${event.event} failed: ${String(error)}`),
        );
    }

    /**
     * Tells the hooks the window is going away, so a light set to "asking" does not outlive the
     * app. Runs detached: the shell is quitting and cannot wait for it.
     */
    async closing(): Promise<void> {
        const table = await this.#table();
        for (const handler of matching(table, "AppClosing", "closed")) {
            this.#spawn(handler, { hook_event_name: "AppClosing", state: "closed" }, true);
        }
    }

    /** Ends every hook command still running. */
    close(): void {
        for (const child of this.#running) killTree(child);
        this.#running.clear();
    }

    async #fire(name: AppHookEventName, input: AppHookInput): Promise<void> {
        if (name === "AttentionChanged") {
            this.#attentionNext = input;
            if (this.#attentionRunning) return;
            this.#attentionRunning = true;
            try {
                let next: AppHookInput | undefined = this.#attentionNext;
                while (next !== undefined) {
                    const current: AppHookInput = next;
                    this.#attentionNext = undefined;
                    const table = await this.#table();
                    await Promise.all(
                        matching(table, name, current.matchValue).map((handler) =>
                            this.#spawn(handler, current.payload, false),
                        ),
                    );
                    next = this.#attentionNext;
                }
            } finally {
                this.#attentionRunning = false;
            }
            return;
        }
        const table = await this.#table();
        for (const handler of matching(table, name, input.matchValue))
            void this.#spawn(handler, input.payload, false);
    }

    #spawn(
        handler: AppHookHandler,
        payload: Readonly<Record<string, unknown>>,
        detached: boolean,
    ): Promise<void> {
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
            HAPPY_HOOK_EVENT: String(payload.hook_event_name),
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

    /** The hooks file as it is now, reread only when its size or modification time changed. */
    async #table(): Promise<AppHookTable> {
        let stamp: string;
        try {
            const info = await stat(this.#path);
            stamp = `${String(info.mtimeMs)}:${String(info.size)}`;
        } catch {
            this.#cache = undefined;
            return new Map();
        }
        if (this.#cache?.stamp === stamp) return this.#cache.table;
        const issues: string[] = [];
        let table: AppHookTable = new Map();
        try {
            table = appHooksParse(
                JSON.parse(await readFile(this.#path, "utf8")) as unknown,
                issues,
            );
        } catch (error) {
            issues.push(`hooks.json could not be read: ${String(error)}`);
        }
        const text = issues.join("\n");
        if (text !== "" && text !== this.#reported) this.#report(text);
        this.#reported = text;
        this.#cache = { stamp, table };
        return table;
    }
}

interface AppHookInput {
    /** What a matcher on this event tests. */
    readonly matchValue: string;
    /** The JSON written to the hook's stdin. */
    readonly payload: Readonly<Record<string, unknown>>;
}

function appHookInput(event: DesktopAppHookEvent): AppHookInput {
    if (event.event === "AttentionChanged") {
        return {
            matchValue: event.state,
            payload: {
                hook_event_name: event.event,
                state: event.state,
                asking: event.asking,
                unread: event.unread,
                working: event.working,
            },
        };
    }
    const conversation = {
        hook_event_name: event.event,
        computer: event.conversation.computer,
        happy_agent_id: event.conversation.happyAgentId,
        session_id: event.conversation.sessionId,
        ...(event.conversation.title === undefined ? {} : { title: event.conversation.title }),
        ...(event.conversation.cwd === undefined ? {} : { cwd: event.conversation.cwd }),
    };
    switch (event.event) {
        case "AgentAsked":
            return {
                matchValue: event.ask,
                payload: {
                    ...conversation,
                    ask: event.ask,
                    asking_agent_id: event.askingAgentId,
                    question: event.question,
                    ...(event.header === undefined ? {} : { header: event.header }),
                },
            };
        case "AgentFinished":
            return {
                matchValue: event.outcome,
                payload: { ...conversation, outcome: event.outcome },
            };
        default:
            return { matchValue: event.conversation.computer, payload: conversation };
    }
}

function matching(
    table: AppHookTable,
    name: AppHookEventName,
    value: string,
): readonly AppHookHandler[] {
    const seen = new Set<string>();
    const handlers: AppHookHandler[] = [];
    for (const group of table.get(name) ?? []) {
        if (!matcherMatches(group.matcher, value)) continue;
        for (const handler of group.handlers) {
            const key = JSON.stringify(handler);
            if (seen.has(key)) continue;
            seen.add(key);
            handlers.push(handler);
        }
    }
    return handlers;
}

/** Claude Code's and Codex's matcher rules: an exact list, or an unanchored expression. */
function matcherMatches(matcher: string | undefined, value: string): boolean {
    if (matcher === undefined) return true;
    const pattern = matcher.trim();
    if (pattern === "" || pattern === "*") return true;
    if (/^[A-Za-z0-9_\- |,]+$/.test(pattern))
        return pattern
            .split(/[|,]/)
            .map((name) => name.trim())
            .includes(value);
    try {
        return new RegExp(pattern).test(value);
    } catch {
        return false;
    }
}

/** Parses `{ "hooks": { Event: [{ matcher, hooks: [{ type, command, … }] }] } }`. */
export function appHooksParse(document: unknown, issues: string[]): AppHookTable {
    const table = new Map<AppHookEventName, AppHookGroup[]>();
    if (!isRecord(document)) {
        issues.push("hooks.json must contain a JSON object.");
        return table;
    }
    if (document.hooks === undefined) return table;
    if (!isRecord(document.hooks)) {
        issues.push('"hooks" must map event names to lists of matcher groups.');
        return table;
    }
    for (const [name, groups] of Object.entries(document.hooks)) {
        if (!(APP_HOOK_EVENTS as readonly string[]).includes(name)) {
            issues.push(
                `"${name}" is not an app hook event (${APP_HOOK_EVENTS.join(", ")}); agent hooks belong in the agent's hooks.json.`,
            );
            continue;
        }
        if (!Array.isArray(groups)) {
            issues.push(`hooks.${name} must be a list of matcher groups.`);
            continue;
        }
        const parsed: AppHookGroup[] = [];
        groups.forEach((group: unknown, index) => {
            const where = `hooks.${name}[${String(index)}]`;
            if (!isRecord(group) || !Array.isArray(group.hooks)) {
                issues.push(`${where} must be an object with a "hooks" list.`);
                return;
            }
            if (group.matcher !== undefined && typeof group.matcher !== "string") {
                issues.push(`${where}.matcher must be a string.`);
                return;
            }
            const handlers: AppHookHandler[] = [];
            group.hooks.forEach((handler: unknown, handlerIndex) => {
                const parsedHandler = handlerParse(
                    handler,
                    `${where}.hooks[${String(handlerIndex)}]`,
                    issues,
                );
                if (parsedHandler !== undefined) handlers.push(parsedHandler);
            });
            if (handlers.length > 0)
                parsed.push({
                    matcher: typeof group.matcher === "string" ? group.matcher : undefined,
                    handlers,
                });
        });
        if (parsed.length > 0) table.set(name as AppHookEventName, parsed);
    }
    return table;
}

function handlerParse(value: unknown, where: string, issues: string[]): AppHookHandler | undefined {
    if (!isRecord(value) || value.type !== "command") {
        issues.push(`${where}: only hooks of type "command" run.`);
        return undefined;
    }
    const text = (candidate: unknown): candidate is string =>
        typeof candidate === "string" && candidate.trim() !== "" && candidate.length <= 16_384;
    if (!text(value.command)) {
        issues.push(`${where}.command must be a nonempty string.`);
        return undefined;
    }
    if (value.commandWindows !== undefined && !text(value.commandWindows)) {
        issues.push(`${where}.commandWindows must be a nonempty string.`);
        return undefined;
    }
    if (
        value.args !== undefined &&
        (!Array.isArray(value.args) || !value.args.every((arg) => typeof arg === "string"))
    ) {
        issues.push(`${where}.args must be a list of strings.`);
        return undefined;
    }
    let timeoutSeconds = DEFAULT_TIMEOUT_SECONDS;
    if (value.timeout !== undefined) {
        if (typeof value.timeout !== "number" || !(value.timeout > 0)) {
            issues.push(`${where}.timeout must be a positive number of seconds.`);
            return undefined;
        }
        timeoutSeconds = Math.min(value.timeout, MAX_TIMEOUT_SECONDS);
    }
    return {
        command: value.command,
        ...(typeof value.commandWindows === "string"
            ? { commandWindows: value.commandWindows }
            : {}),
        ...(Array.isArray(value.args) ? { args: value.args as string[] } : {}),
        timeoutSeconds,
    };
}

/**
 * Reads an event off the one-way IPC message that carries it. The window is less trusted than
 * the shell, so anything that is not exactly an event is dropped; nothing in it chooses a
 * command, and its text reaches hooks only as JSON on stdin.
 */
export function appHookEventRead(raw: unknown): DesktopAppHookEvent | undefined {
    if (!isRecord(raw) || typeof raw.event !== "string") return undefined;
    switch (raw.event) {
        case "AttentionChanged": {
            const state = raw.state;
            if (state !== "asking" && state !== "unread" && state !== "working" && state !== "idle")
                return undefined;
            const asking = count(raw.asking);
            const unread = count(raw.unread);
            const working = count(raw.working);
            if (asking === undefined || unread === undefined || working === undefined)
                return undefined;
            return {
                event: "AttentionChanged",
                state: state satisfies DesktopAttentionState,
                asking,
                unread,
                working,
            };
        }
        case "ChatOpened":
        case "AgentStarted": {
            const conversation = conversationRead(raw.conversation);
            return conversation === undefined ? undefined : { event: raw.event, conversation };
        }
        case "AgentAsked": {
            const conversation = conversationRead(raw.conversation);
            const askingAgentId = bounded(raw.askingAgentId);
            const question =
                typeof raw.question === "string" ? raw.question.slice(0, MAX_TEXT) : undefined;
            if (
                conversation === undefined ||
                askingAgentId === undefined ||
                question === undefined ||
                (raw.ask !== "question" && raw.ask !== "permission")
            )
                return undefined;
            const header = bounded(raw.header);
            return {
                event: "AgentAsked",
                conversation,
                ask: raw.ask,
                askingAgentId,
                question,
                ...(header === undefined ? {} : { header }),
            };
        }
        case "AgentFinished": {
            const conversation = conversationRead(raw.conversation);
            const outcome = raw.outcome;
            if (
                conversation === undefined ||
                (outcome !== "completed" && outcome !== "failed" && outcome !== "stopped")
            )
                return undefined;
            return { event: "AgentFinished", conversation, outcome };
        }
        default:
            return undefined;
    }
}

function conversationRead(raw: unknown): DesktopAppHookConversation | undefined {
    if (!isRecord(raw)) return undefined;
    const happyAgentId = bounded(raw.happyAgentId);
    const computer = bounded(raw.computer);
    const sessionId = bounded(raw.sessionId);
    if (happyAgentId === undefined || computer === undefined || sessionId === undefined)
        return undefined;
    const title = bounded(raw.title);
    const cwd = bounded(raw.cwd);
    return {
        happyAgentId,
        computer,
        sessionId,
        ...(title === undefined ? {} : { title }),
        ...(cwd === undefined ? {} : { cwd }),
    };
}

function bounded(value: unknown): string | undefined {
    return typeof value === "string" && value.length > 0 && value.length <= MAX_TEXT
        ? value
        : undefined;
}

function count(value: unknown): number | undefined {
    return Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : undefined;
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

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}
