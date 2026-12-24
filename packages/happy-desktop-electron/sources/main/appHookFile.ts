import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import {
    APP_HOOK_EVENTS,
    type AppHookEventName,
    type AppHookGroup,
    type AppHookSource,
} from "./appHookPorts";
import type { AppHookCommand } from "./appHookCommands";

/** Seconds an app hook may run, when it names no `timeout`: it drives a light, not a build. */
const DEFAULT_TIMEOUT_SECONDS = 30;
const MAX_TIMEOUT_SECONDS = 600;

type AppHookTable = ReadonlyMap<AppHookEventName, readonly AppHookGroup<AppHookCommand>[]>;

export function appHooksPath(homeDirectory = homedir()): string {
    return join(homeDirectory, ".happy", "desktop", "hooks.json");
}

/** App hooks written in one `hooks.json`, reread whenever it changes. */
export class AppHookFile implements AppHookSource<AppHookCommand> {
    readonly #path: string;
    readonly #report: (message: string) => void;
    #cache: { readonly stamp: string; readonly table: AppHookTable } | undefined;
    #reported = "";

    constructor(path: string, report: (message: string) => void) {
        this.#path = path;
        this.#report = report;
    }

    async groups(event: AppHookEventName): Promise<readonly AppHookGroup<AppHookCommand>[]> {
        return (await this.#table()).get(event) ?? [];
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

/** Parses `{ "hooks": { Event: [{ matcher, hooks: [{ type, command, … }] }] } }`. */
export function appHooksParse(document: unknown, issues: string[]): AppHookTable {
    const table = new Map<AppHookEventName, AppHookGroup<AppHookCommand>[]>();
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
        const parsed: AppHookGroup<AppHookCommand>[] = [];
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
            const hooks: AppHookCommand[] = [];
            group.hooks.forEach((handler: unknown, handlerIndex) => {
                const parsedHandler = handlerParse(
                    handler,
                    `${where}.hooks[${String(handlerIndex)}]`,
                    issues,
                );
                if (parsedHandler !== undefined)
                    hooks.push({ id: JSON.stringify(parsedHandler), ...parsedHandler });
            });
            if (hooks.length > 0)
                parsed.push({
                    matcher: typeof group.matcher === "string" ? group.matcher : undefined,
                    hooks,
                });
        });
        if (parsed.length > 0) table.set(name as AppHookEventName, parsed);
    }
    return table;
}

function handlerParse(
    value: unknown,
    where: string,
    issues: string[],
): Omit<AppHookCommand, "id"> | undefined {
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

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}
