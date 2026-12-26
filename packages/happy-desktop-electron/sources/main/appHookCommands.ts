import { homedir } from "node:os";

import { hookRunFailure, type HookCommand } from "@slopus/happy-agent-hooks";
import { HookProcesses } from "@slopus/happy-agent-hooks/node";

import type { AppHookDelivery, AppHookNotice } from "./appHookPorts";

/** App hooks as commands on this computer, each given its event as JSON on stdin. */
export class AppHookCommands implements AppHookDelivery<HookCommand> {
    readonly #environment: () => NodeJS.ProcessEnv;
    readonly #report: (message: string) => void;
    readonly #processes = new HookProcesses();
    #closed = false;

    constructor(environment: () => NodeJS.ProcessEnv, report: (message: string) => void) {
        this.#environment = environment;
        this.#report = report;
    }

    async deliver(hook: HookCommand, notice: AppHookNotice): Promise<void> {
        const name = `App hook \`${hook.command}\``;
        const run = await this.#processes.run(hook, {
            cwd: homedir(),
            environment: {
                ...this.#environment(),
                HAPPY_HOOK_EVENT: notice.event,
                ...notice.variables,
            },
            input: { hook_event_name: notice.event, ...notice.input },
            // A hook decides nothing here, so what it prints is read by nobody.
            stdout: "ignored",
            outlives: notice.outlivesApp === true,
        });
        const failure = hookRunFailure(run);
        // A hook ended because the app closed did not fail.
        if (failure !== undefined && (!this.#closed || notice.outlivesApp === true))
            this.#report(`${name} ${failure}`);
    }

    close(): void {
        this.#closed = true;
        this.#processes.close();
    }
}
