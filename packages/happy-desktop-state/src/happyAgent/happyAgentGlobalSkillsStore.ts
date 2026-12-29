import { HappyAgentApiError, type HappyAgentClient } from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { deepEqual } from "./happyAgentSupport.js";
import { happyAgentSyncedReaderCreate } from "./happyAgentSyncedReader.js";
import type { HappyAgentSlashCommand } from "./happyAgentTypes.js";

/** One installed skill a composer may offer before any agent exists. */
export interface HappyAgentGlobalSkill {
    readonly name: string;
    readonly description: string;
}

export interface HappyAgentPreAgentSkillsContext {
    readonly workspaceId?: string;
    readonly projectId?: string;
    readonly providerId?: string;
    readonly modelId?: string;
}

export interface HappyAgentGlobalSkillsSnapshot {
    /** Enabled, ready effective skills in precedence order, one per name. */
    readonly skills: readonly HappyAgentGlobalSkill[];
    /** Merged pre-agent slash commands (effective skills + known harness commands). */
    readonly commands: readonly HappyAgentSlashCommand[];
}

/** This Happy Agent's pre-agent skill and command catalog, live while watched. */
export interface HappyAgentGlobalSkillsStore {
    get(): HappyAgentGlobalSkillsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Scopes pre-agent discovery to the open project/worktree and draft model route. */
    contextUpdate(context: HappyAgentPreAgentSkillsContext): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentGlobalSkillsStoreDeps {
    readonly client: Pick<HappyAgentClient, "getSkillCatalog">;
    readonly sync: HappyAgentSync;
}

const EMPTY: HappyAgentGlobalSkillsSnapshot = { skills: [], commands: [] };
const SKILL_EVENTS = ["skills.updated", "config.updated"] as const;

function buildCatalogQuery(context: HappyAgentPreAgentSkillsContext): {
    readonly workspaceId?: string;
    readonly projectId?: string;
    readonly providerId?: string;
    readonly modelId?: string;
} {
    return {
        ...(context.workspaceId === undefined ? {} : { workspaceId: context.workspaceId }),
        ...(context.projectId === undefined ? {} : { projectId: context.projectId }),
        ...(context.providerId === undefined ? {} : { providerId: context.providerId }),
        ...(context.modelId === undefined ? {} : { modelId: context.modelId }),
    };
}

/**
 * Pre-agent skills and harness commands for the composer of a conversation
 * that does not exist yet (`GET /v0/skills/catalog`).
 */
export function happyAgentGlobalSkillsStoreCreate(
    deps: HappyAgentGlobalSkillsStoreDeps,
): HappyAgentGlobalSkillsStore {
    const store = createStore<HappyAgentGlobalSkillsSnapshot>()(() => EMPTY);
    let context: HappyAgentPreAgentSkillsContext = {};

    const settle = (next: HappyAgentGlobalSkillsSnapshot): void => {
        if (deepEqual(store.getState(), next)) return;
        store.setState(next, true);
    };

    const reader = happyAgentSyncedReaderCreate({
        sync: deps.sync,
        events: SKILL_EVENTS,
        read: async (signal): Promise<HappyAgentGlobalSkillsSnapshot> => {
            const catalog = await deps.client.getSkillCatalog(buildCatalogQuery(context), {
                signal,
            });
            const hasRoute = context.providerId !== undefined || context.modelId !== undefined;
            const seenNames = new Set<string>();
            const skills: HappyAgentGlobalSkill[] = [];
            for (const entry of catalog.skills) {
                if (!entry.effective) continue;
                if (!hasRoute && entry.scopeId !== "project" && entry.scopeId !== "master") {
                    continue;
                }
                if (seenNames.has(entry.name)) continue;
                seenNames.add(entry.name);
                skills.push({ name: entry.name, description: entry.description });
            }
            const commands: HappyAgentSlashCommand[] = catalog.commands.map((command) => ({
                name: command.name,
                description: command.description,
                hasArguments: command.hasArguments,
                ...(command.kind === undefined ? {} : { kind: command.kind }),
            }));
            return { skills, commands };
        },
        onSuccess: settle,
        onError: (error) => {
            if (
                error instanceof HappyAgentApiError &&
                (error.status === 404 || error.status === 501)
            ) {
                settle(EMPTY);
                return true;
            }
            return false;
        },
    });

    return {
        get: () => store.getState(),
        subscribe: (listener) => reader.subscribe(store.subscribe, listener),
        contextUpdate(nextContext) {
            if (reader.isDisposed() || deepEqual(context, nextContext)) return;
            context = nextContext;
            settle(EMPTY);
            reader.invalidateInFlight({ reloadNow: true });
        },
        [Symbol.dispose]() {
            reader.dispose();
        },
    };
}
