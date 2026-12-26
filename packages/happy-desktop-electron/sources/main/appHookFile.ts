import { homedir } from "node:os";
import { join } from "node:path";

import {
    hookTableParse,
    type HookCommand,
    type HookGroup,
    type HookVocabulary,
} from "@slopus/happy-agent-hooks";
import { HookFileReader } from "@slopus/happy-agent-hooks/node";

import { APP_HOOK_EVENTS, type AppHookEventName, type AppHookSource } from "./appHookPorts";

const VOCABULARY: HookVocabulary<AppHookEventName> = {
    events: APP_HOOK_EVENTS,
    unknownEvent: `is not an app hook event (${APP_HOOK_EVENTS.join(", ")}); agent hooks belong in the agent's hooks.json.`,
    // It drives a light, not a build.
    timeoutSeconds: { default: 30, max: 600 },
};

export function appHooksPath(homeDirectory = homedir()): string {
    return join(homeDirectory, ".happy", "desktop", "hooks.json");
}

/** App hooks written in one `hooks.json`, reread whenever it changes. */
export class AppHookFile implements AppHookSource<HookCommand> {
    readonly #path: string;
    readonly #report: (message: string) => void;
    readonly #files = new HookFileReader();

    constructor(path: string, report: (message: string) => void) {
        this.#path = path;
        this.#report = report;
    }

    async groups(event: AppHookEventName): Promise<readonly HookGroup<HookCommand>[]> {
        const table = await this.#files.read(this.#path, appHooksParse, this.#report);
        return table?.events.get(event) ?? [];
    }
}

function appHooksParse(text: string, label: string) {
    const document = JSON.parse(text) as unknown;
    if (document === null || typeof document !== "object" || Array.isArray(document))
        throw new Error("it must contain a JSON object.");
    return hookTableParse("hooks" in document ? document.hooks : undefined, label, VOCABULARY);
}
