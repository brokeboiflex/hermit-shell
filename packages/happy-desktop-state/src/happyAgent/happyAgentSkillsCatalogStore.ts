import {
    HappyAgentApiError,
    type HappyAgentClient,
    type SkillCatalogEntry,
    type SkillCatalogFolder,
    type SkillCatalogResponse,
    type SkillCatalogScope,
    type SkillCatalogSyncBlockedReason,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";
import { happyAgentSyncedReaderCreate } from "./happyAgentSyncedReader.js";
import type { HappyAgentSlashCommand } from "./happyAgentTypes.js";

export type HappyAgentSkillCatalogOrigin = "project" | "global" | "folder" | "imported" | "builtin";

export type HappyAgentSkillCatalogScopeKind = "master" | "harness";

export type HappyAgentSkillCatalogStatus = "ready" | "invalid" | "unreadable";

export type HappyAgentSkillCatalogFolderSource = "user" | "runtime";

export type HappyAgentSkillCatalogSyncBlockedReason = SkillCatalogSyncBlockedReason;

export interface HappyAgentSkillCatalogPlugin {
    readonly name: string;
}

export interface HappyAgentSkillCatalogScope {
    readonly id: string;
    readonly scope: HappyAgentSkillCatalogScopeKind;
    readonly label: string;
    readonly displayPath: string;
    readonly harnessId: string | null;
    readonly installed: boolean;
    readonly exists: boolean;
    readonly linkedCount: number;
    readonly syncAcrossClis: boolean;
}

export interface HappyAgentSkillCatalogItem {
    readonly key: string;
    readonly name: string;
    readonly description: string;
    readonly origin: HappyAgentSkillCatalogOrigin;
    readonly scopeId: string;
    readonly sourceId: string;
    readonly sourceLabel: string;
    readonly displayPath: string;
    readonly enabled: boolean;
    readonly canToggle: boolean;
    readonly effective: boolean;
    readonly shadowedBy: string | null;
    readonly syncedAcrossClis: boolean;
    readonly syncBlockedReason: HappyAgentSkillCatalogSyncBlockedReason | null;
    readonly disableModelInvocation?: true;
    readonly status: HappyAgentSkillCatalogStatus;
    readonly error: string | null;
    readonly plugin: HappyAgentSkillCatalogPlugin | null;
}

export interface HappyAgentSkillCatalogFolder {
    readonly path: string;
    readonly displayPath: string;
    readonly source: HappyAgentSkillCatalogFolderSource;
}

export type HappyAgentSkillCatalogPreview =
    | { readonly kind: "loading"; readonly key: string; readonly name: string }
    | {
          readonly kind: "ready";
          readonly skill: HappyAgentSkillCatalogItem;
          readonly content: string | null;
          readonly instructions: string | null;
      }
    | {
          readonly kind: "error";
          readonly key: string;
          readonly name: string;
          readonly error: string;
      };

export type HappyAgentSkillsCatalogStatus =
    | { readonly kind: "loading" }
    | { readonly kind: "unsupported" }
    | {
          readonly kind: "ready";
          readonly scopes: readonly HappyAgentSkillCatalogScope[];
          readonly cliSyncSupported: boolean;
          readonly skills: readonly HappyAgentSkillCatalogItem[];
          readonly commands: readonly HappyAgentSlashCommand[];
          readonly folders: readonly HappyAgentSkillCatalogFolder[];
          readonly foldersEditable: boolean;
      };

export interface HappyAgentSkillsCatalogSnapshot {
    readonly status: HappyAgentSkillsCatalogStatus;
    readonly selectedScopeId: string;
    readonly savingKeys: ReadonlySet<string>;
    readonly syncingScopeIds: ReadonlySet<string>;
    readonly syncingSkillKeys: ReadonlySet<string>;
    readonly folderMutating: boolean;
    readonly mutationError?: string;
    readonly preview?: HappyAgentSkillCatalogPreview;
}

export interface HappyAgentSkillsCatalogStore {
    get(): HappyAgentSkillsCatalogSnapshot;
    subscribe(listener: () => void): () => void;
    scopeSelect(scopeId: string): void;
    scopeCliSyncUpdate(scopeId: string, syncAcrossClis: boolean): void;
    skillCliSyncUpdate(key: string, syncedAcrossClis: boolean): void;
    skillEnabledUpdate(key: string, enabled: boolean): void;
    skillPreviewOpen(key: string): void;
    skillPreviewClose(): void;
    skillFolderAdd(path: string): void;
    skillFolderRemove(path: string): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentSkillsCatalogStoreDeps {
    readonly client: Pick<
        HappyAgentClient,
        | "getSkillCatalog"
        | "getSkillCatalogDocument"
        | "setSkillCatalogEnabled"
        | "setSkillCatalogScopeSync"
        | "setSkillCatalogSkillSync"
        | "addSkillFolder"
        | "removeSkillFolder"
    >;
    readonly sync: HappyAgentSync;
}

const EMPTY_SET: ReadonlySet<string> = new Set();

const INITIAL: HappyAgentSkillsCatalogSnapshot = {
    status: { kind: "loading" },
    selectedScopeId: "master",
    savingKeys: EMPTY_SET,
    syncingScopeIds: EMPTY_SET,
    syncingSkillKeys: EMPTY_SET,
    folderMutating: false,
};

const CATALOG_EVENTS = ["skills.updated", "config.updated"] as const;

function projectSkillCatalogScope(scope: SkillCatalogScope): HappyAgentSkillCatalogScope {
    return {
        id: scope.id,
        scope: scope.scope,
        label: scope.label,
        displayPath: scope.displayPath,
        harnessId: scope.harnessId,
        installed: scope.installed,
        exists: scope.exists,
        linkedCount: scope.linkedCount,
        syncAcrossClis: scope.syncAcrossClis,
    };
}

function projectSkillCatalogItem(entry: SkillCatalogEntry): HappyAgentSkillCatalogItem {
    return {
        key: entry.key,
        name: entry.name,
        description: entry.description,
        origin: entry.origin,
        scopeId: entry.scopeId,
        sourceId: entry.sourceId,
        sourceLabel: entry.sourceLabel,
        displayPath: entry.displayPath,
        enabled: entry.enabled,
        canToggle: entry.canToggle,
        effective: entry.effective,
        shadowedBy: entry.shadowedBy,
        syncedAcrossClis: entry.syncedAcrossClis,
        syncBlockedReason: entry.syncBlockedReason,
        ...(entry.disableModelInvocation === true ? { disableModelInvocation: true } : {}),
        status: entry.status,
        error: entry.error,
        plugin: entry.plugin ? { name: entry.plugin.name } : null,
    };
}

function projectSkillCatalogFolder(folder: SkillCatalogFolder): HappyAgentSkillCatalogFolder {
    return {
        path: folder.path,
        displayPath: folder.displayPath,
        source: folder.source,
    };
}

function projectSkillCatalogCommand(
    command: SkillCatalogResponse["commands"][number],
): HappyAgentSlashCommand {
    return {
        name: command.name,
        description: command.description,
        hasArguments: command.hasArguments,
        ...(command.kind === undefined ? {} : { kind: command.kind }),
    };
}

function recomputeEffectiveEntries(
    skills: readonly HappyAgentSkillCatalogItem[],
): readonly HappyAgentSkillCatalogItem[] {
    const winnersByBucket = new Map<string, Map<string, string>>();
    return skills.map((entry) => {
        const bucket = entry.scopeId === "project" ? "master" : entry.scopeId;
        let winners = winnersByBucket.get(bucket);
        if (winners === undefined) {
            winners = new Map<string, string>();
            winnersByBucket.set(bucket, winners);
        }
        const existingWinner = winners.get(entry.name);
        const effective = entry.status === "ready" && entry.enabled && existingWinner === undefined;
        if (effective) winners.set(entry.name, entry.sourceLabel);
        if (entry.effective === effective && entry.shadowedBy === (existingWinner ?? null)) {
            return entry;
        }
        return {
            ...entry,
            effective,
            shadowedBy: existingWinner ?? null,
        };
    });
}

function snapshotWithoutMutationError(
    current: HappyAgentSkillsCatalogSnapshot,
): Omit<HappyAgentSkillsCatalogSnapshot, "mutationError"> {
    const { mutationError: _mutationError, ...rest } = current;
    return rest;
}

export function happyAgentSkillsCatalogStoreCreate(
    deps: HappyAgentSkillsCatalogStoreDeps,
): HappyAgentSkillsCatalogStore {
    const store = createStore<HappyAgentSkillsCatalogSnapshot>()(() => INITIAL);
    const nextMutationId = cuid2Create(Date.now);
    const pendingToggles = new Map<string, boolean>();
    const toggleMutationIds = new Map<
        string,
        { readonly enabled: boolean; readonly mutationId: string }
    >();
    const pendingScopeSync = new Map<string, boolean>();
    const scopeSyncMutationIds = new Map<
        string,
        { readonly syncAcrossClis: boolean; readonly mutationId: string }
    >();
    const pendingSkillSync = new Map<string, boolean>();
    const skillSyncMutationIds = new Map<
        string,
        { readonly syncedAcrossClis: boolean; readonly mutationId: string }
    >();
    const folderMutationIds = new Map<string, string>();
    let previewController: AbortController | undefined;

    const applyPendingScopes = (
        scopes: readonly HappyAgentSkillCatalogScope[],
    ): readonly HappyAgentSkillCatalogScope[] => {
        if (pendingScopeSync.size === 0) return scopes;
        return scopes.map((scope) => {
            const optimistic = pendingScopeSync.get(scope.id);
            return optimistic === undefined || scope.syncAcrossClis === optimistic
                ? scope
                : { ...scope, syncAcrossClis: optimistic };
        });
    };

    const applyPendingSkills = (
        skills: readonly HappyAgentSkillCatalogItem[],
    ): readonly HappyAgentSkillCatalogItem[] => {
        if (pendingToggles.size === 0 && pendingSkillSync.size === 0) return skills;
        return recomputeEffectiveEntries(
            skills.map((item) => {
                const nextEnabled = pendingToggles.get(item.key) ?? item.enabled;
                const nextSynced = pendingSkillSync.get(item.key) ?? item.syncedAcrossClis;
                return nextEnabled === item.enabled && nextSynced === item.syncedAcrossClis
                    ? item
                    : {
                          ...item,
                          enabled: nextEnabled,
                          syncedAcrossClis: nextSynced,
                      };
            }),
        );
    };

    const reader = happyAgentSyncedReaderCreate({
        sync: deps.sync,
        events: CATALOG_EVENTS,
        read: async (signal): Promise<HappyAgentSkillsCatalogStatus> => {
            const response = await deps.client.getSkillCatalog({}, { signal });
            return {
                kind: "ready",
                scopes: response.scopes.map(projectSkillCatalogScope),
                cliSyncSupported: response.cliSyncSupported,
                skills: response.skills.map(projectSkillCatalogItem),
                commands: response.commands.map(projectSkillCatalogCommand),
                folders: response.folders.map(projectSkillCatalogFolder),
                foldersEditable: true,
            };
        },
        onSuccess: (rawStatus) => {
            const nextStatus: HappyAgentSkillsCatalogStatus =
                rawStatus.kind === "ready"
                    ? {
                          ...rawStatus,
                          scopes: applyPendingScopes(rawStatus.scopes),
                          skills: applyPendingSkills(rawStatus.skills),
                      }
                    : rawStatus;
            const current = store.getState();
            const validSelected =
                nextStatus.kind !== "ready" ||
                nextStatus.scopes.some((scope) => scope.id === current.selectedScopeId)
                    ? current.selectedScopeId
                    : (nextStatus.scopes[0]?.id ?? "master");
            if (
                !deepEqual(current.status, nextStatus) ||
                current.selectedScopeId !== validSelected
            ) {
                store.setState(
                    { ...current, selectedScopeId: validSelected, status: nextStatus },
                    true,
                );
            }
        },
        onError: (error) => {
            if (
                error instanceof HappyAgentApiError &&
                (error.status === 404 || error.status === 501)
            ) {
                store.setState({ ...store.getState(), status: { kind: "unsupported" } }, true);
                return true;
            }
            return false;
        },
        onStopWatching: () => {
            previewController?.abort();
            previewController = undefined;
            const current = store.getState();
            if (current.preview !== undefined) {
                const { preview: _preview, ...rest } = current;
                store.setState(rest, true);
            }
        },
    });

    const folderMutate = (
        action: "add" | "remove",
        path: string,
        request: (
            mutationId: string,
            signal: AbortSignal,
        ) => Promise<{ readonly folders: readonly SkillCatalogFolder[] }>,
    ): void => {
        if (reader.isDisposed()) return;
        const current = store.getState();
        if (current.folderMutating) return;

        const idempotencySlot = `${action}:${path}`;
        const mutationId = folderMutationIds.get(idempotencySlot) ?? nextMutationId();
        folderMutationIds.set(idempotencySlot, mutationId);

        reader.invalidateInFlight();
        store.setState(
            {
                ...snapshotWithoutMutationError(current),
                folderMutating: true,
            },
            true,
        );

        const mutation = reader.mutationBegin();
        void request(mutationId, mutation.signal).then(
            (response) => {
                mutation.finish();
                if (reader.isDisposed() || mutation.signal.aborted) return;
                folderMutationIds.delete(idempotencySlot);
                const folders = response.folders.map(projectSkillCatalogFolder);
                const latest = store.getState();
                store.setState(
                    {
                        ...latest,
                        folderMutating: false,
                        ...(latest.status.kind === "ready"
                            ? { status: { ...latest.status, folders } }
                            : {}),
                    },
                    true,
                );
                reader.invalidateInFlight({ reloadNow: true });
            },
            (error: unknown) => {
                mutation.finish();
                if (reader.isDisposed() || mutation.signal.aborted) return;
                store.setState(
                    {
                        ...store.getState(),
                        folderMutating: false,
                        mutationError: happyAgentUserError(error).message,
                    },
                    true,
                );
            },
        );
    };

    return {
        get: () => store.getState(),
        subscribe: (listener) => reader.subscribe(store.subscribe, listener),
        scopeSelect(scopeId) {
            if (reader.isDisposed()) return;
            const current = store.getState();
            if (current.selectedScopeId === scopeId) return;
            store.setState({ ...current, selectedScopeId: scopeId }, true);
        },
        scopeCliSyncUpdate(scopeId, syncAcrossClis) {
            if (reader.isDisposed()) return;
            const current = store.getState();
            if (
                current.status.kind !== "ready" ||
                !current.status.cliSyncSupported ||
                current.syncingScopeIds.has(scopeId)
            ) {
                return;
            }
            const targetScope = current.status.scopes.find((entry) => entry.id === scopeId);
            if (
                targetScope === undefined ||
                targetScope.scope !== "harness" ||
                targetScope.syncAcrossClis === syncAcrossClis
            ) {
                return;
            }

            const existing = scopeSyncMutationIds.get(scopeId);
            const mutationId =
                existing !== undefined && existing.syncAcrossClis === syncAcrossClis
                    ? existing.mutationId
                    : nextMutationId();
            scopeSyncMutationIds.set(scopeId, { syncAcrossClis, mutationId });
            pendingScopeSync.set(scopeId, syncAcrossClis);

            reader.invalidateInFlight();
            const syncingScopeIds = new Set(current.syncingScopeIds);
            syncingScopeIds.add(scopeId);
            store.setState(
                {
                    ...snapshotWithoutMutationError(current),
                    syncingScopeIds,
                    status: {
                        ...current.status,
                        scopes: current.status.scopes.map((entry) =>
                            entry.id === scopeId ? { ...entry, syncAcrossClis } : entry,
                        ),
                    },
                },
                true,
            );

            const mutation = reader.mutationBegin();
            void deps.client
                .setSkillCatalogScopeSync(
                    { scopeId, syncAcrossClis, mutationId },
                    { signal: mutation.signal },
                )
                .then(
                    () => {
                        mutation.finish();
                        if (reader.isDisposed() || mutation.signal.aborted) return;
                        pendingScopeSync.delete(scopeId);
                        if (scopeSyncMutationIds.get(scopeId)?.mutationId === mutationId) {
                            scopeSyncMutationIds.delete(scopeId);
                        }
                        const latest = store.getState();
                        const nextSyncing = new Set(latest.syncingScopeIds);
                        nextSyncing.delete(scopeId);
                        store.setState({ ...latest, syncingScopeIds: nextSyncing }, true);
                        reader.invalidateInFlight({ reloadNow: true });
                    },
                    (error: unknown) => {
                        mutation.finish();
                        if (reader.isDisposed() || mutation.signal.aborted) return;
                        pendingScopeSync.delete(scopeId);
                        const latest = store.getState();
                        const nextSyncing = new Set(latest.syncingScopeIds);
                        nextSyncing.delete(scopeId);
                        store.setState(
                            {
                                ...latest,
                                syncingScopeIds: nextSyncing,
                                mutationError: happyAgentUserError(error).message,
                                ...(latest.status.kind === "ready"
                                    ? {
                                          status: {
                                              ...latest.status,
                                              scopes: latest.status.scopes.map((entry) =>
                                                  entry.id === scopeId
                                                      ? {
                                                            ...entry,
                                                            syncAcrossClis:
                                                                targetScope.syncAcrossClis,
                                                        }
                                                      : entry,
                                              ),
                                          },
                                      }
                                    : {}),
                            },
                            true,
                        );
                    },
                );
        },
        skillCliSyncUpdate(key, syncedAcrossClis) {
            if (reader.isDisposed()) return;
            const current = store.getState();
            if (
                current.status.kind !== "ready" ||
                !current.status.cliSyncSupported ||
                current.syncingSkillKeys.has(key)
            ) {
                return;
            }
            const entry = current.status.skills.find((item) => item.key === key);
            if (
                entry === undefined ||
                entry.syncBlockedReason !== null ||
                entry.syncedAcrossClis === syncedAcrossClis
            ) {
                return;
            }

            const existing = skillSyncMutationIds.get(key);
            const mutationId =
                existing !== undefined && existing.syncedAcrossClis === syncedAcrossClis
                    ? existing.mutationId
                    : nextMutationId();
            skillSyncMutationIds.set(key, { syncedAcrossClis, mutationId });
            pendingSkillSync.set(key, syncedAcrossClis);

            reader.invalidateInFlight();
            const syncingSkillKeys = new Set(current.syncingSkillKeys);
            syncingSkillKeys.add(key);
            store.setState(
                {
                    ...snapshotWithoutMutationError(current),
                    syncingSkillKeys,
                    status: {
                        ...current.status,
                        skills: current.status.skills.map((item) =>
                            item.key === key ? { ...item, syncedAcrossClis } : item,
                        ),
                    },
                },
                true,
            );

            const mutation = reader.mutationBegin();
            void deps.client
                .setSkillCatalogSkillSync(
                    { key, syncedAcrossClis, mutationId },
                    { signal: mutation.signal },
                )
                .then(
                    () => {
                        mutation.finish();
                        if (reader.isDisposed() || mutation.signal.aborted) return;
                        pendingSkillSync.delete(key);
                        if (skillSyncMutationIds.get(key)?.mutationId === mutationId) {
                            skillSyncMutationIds.delete(key);
                        }
                        const latest = store.getState();
                        const nextSyncing = new Set(latest.syncingSkillKeys);
                        nextSyncing.delete(key);
                        store.setState({ ...latest, syncingSkillKeys: nextSyncing }, true);
                        reader.invalidateInFlight({ reloadNow: true });
                    },
                    (error: unknown) => {
                        mutation.finish();
                        if (reader.isDisposed() || mutation.signal.aborted) return;
                        pendingSkillSync.delete(key);
                        const latest = store.getState();
                        const nextSyncing = new Set(latest.syncingSkillKeys);
                        nextSyncing.delete(key);
                        store.setState(
                            {
                                ...latest,
                                syncingSkillKeys: nextSyncing,
                                mutationError: happyAgentUserError(error).message,
                                ...(latest.status.kind === "ready"
                                    ? {
                                          status: {
                                              ...latest.status,
                                              skills: latest.status.skills.map((item) =>
                                                  item.key === key
                                                      ? {
                                                            ...item,
                                                            syncedAcrossClis:
                                                                entry.syncedAcrossClis,
                                                        }
                                                      : item,
                                              ),
                                          },
                                      }
                                    : {}),
                            },
                            true,
                        );
                    },
                );
        },
        skillEnabledUpdate(key, enabled) {
            if (reader.isDisposed()) return;
            const current = store.getState();
            if (current.status.kind !== "ready" || current.savingKeys.has(key)) return;
            const entry = current.status.skills.find((item) => item.key === key);
            if (entry === undefined || !entry.canToggle || entry.enabled === enabled) return;

            const existing = toggleMutationIds.get(key);
            const mutationId =
                existing !== undefined && existing.enabled === enabled
                    ? existing.mutationId
                    : nextMutationId();
            toggleMutationIds.set(key, { enabled, mutationId });
            pendingToggles.set(key, enabled);

            reader.invalidateInFlight();

            const optimisticSkills = recomputeEffectiveEntries(
                current.status.skills.map((item) =>
                    item.key === key ? { ...item, enabled } : item,
                ),
            );
            const savingKeys = new Set(current.savingKeys);
            savingKeys.add(key);
            store.setState(
                {
                    ...snapshotWithoutMutationError(current),
                    savingKeys,
                    status: { ...current.status, skills: optimisticSkills },
                },
                true,
            );

            const mutation = reader.mutationBegin();
            void deps.client
                .setSkillCatalogEnabled({ key, enabled, mutationId }, { signal: mutation.signal })
                .then(
                    () => {
                        mutation.finish();
                        if (reader.isDisposed() || mutation.signal.aborted) return;
                        pendingToggles.delete(key);
                        if (toggleMutationIds.get(key)?.mutationId === mutationId) {
                            toggleMutationIds.delete(key);
                        }
                        const latest = store.getState();
                        const nextSaving = new Set(latest.savingKeys);
                        nextSaving.delete(key);
                        store.setState({ ...latest, savingKeys: nextSaving }, true);
                        reader.invalidateInFlight({ reloadNow: true });
                    },
                    (error: unknown) => {
                        mutation.finish();
                        if (reader.isDisposed() || mutation.signal.aborted) return;
                        pendingToggles.delete(key);
                        const latest = store.getState();
                        const nextSaving = new Set(latest.savingKeys);
                        nextSaving.delete(key);
                        store.setState(
                            {
                                ...latest,
                                savingKeys: nextSaving,
                                mutationError: happyAgentUserError(error).message,
                                ...(latest.status.kind === "ready"
                                    ? {
                                          status: {
                                              ...latest.status,
                                              skills: recomputeEffectiveEntries(
                                                  latest.status.skills.map((item) =>
                                                      item.key === key
                                                          ? { ...item, enabled: entry.enabled }
                                                          : item,
                                                  ),
                                              ),
                                          },
                                      }
                                    : {}),
                            },
                            true,
                        );
                    },
                );
        },
        skillPreviewOpen(key) {
            if (reader.isDisposed()) return;
            previewController?.abort();
            const current = store.getState();
            const known =
                current.status.kind === "ready"
                    ? current.status.skills.find((item) => item.key === key)
                    : undefined;
            const name = known?.name ?? key;
            const controller = new AbortController();
            previewController = controller;
            store.setState(
                {
                    ...current,
                    preview: { kind: "loading", key, name },
                },
                true,
            );

            void deps.client.getSkillCatalogDocument({ key }, { signal: controller.signal }).then(
                (doc) => {
                    if (reader.isDisposed() || previewController !== controller) return;
                    store.setState(
                        {
                            ...store.getState(),
                            preview: {
                                kind: "ready",
                                skill: projectSkillCatalogItem(doc.skill),
                                content: doc.content,
                                instructions: doc.instructions,
                            },
                        },
                        true,
                    );
                },
                (error: unknown) => {
                    if (
                        reader.isDisposed() ||
                        previewController !== controller ||
                        controller.signal.aborted
                    ) {
                        return;
                    }
                    store.setState(
                        {
                            ...store.getState(),
                            preview: {
                                kind: "error",
                                key,
                                name,
                                error: happyAgentUserError(error).message,
                            },
                        },
                        true,
                    );
                },
            );
        },
        skillPreviewClose() {
            if (reader.isDisposed()) return;
            previewController?.abort();
            previewController = undefined;
            const current = store.getState();
            if (current.preview === undefined) return;
            const { preview: _preview, ...rest } = current;
            store.setState(rest, true);
        },
        skillFolderAdd(path) {
            const trimmed = path.trim();
            if (trimmed.length === 0) return;
            folderMutate("add", trimmed, (mutationId, signal) =>
                deps.client.addSkillFolder({ path: trimmed, mutationId }, { signal }),
            );
        },
        skillFolderRemove(path) {
            if (path.length === 0) return;
            folderMutate("remove", path, (mutationId, signal) =>
                deps.client.removeSkillFolder({ path, mutationId }, { signal }),
            );
        },
        [Symbol.dispose]() {
            previewController?.abort();
            previewController = undefined;
            pendingToggles.clear();
            toggleMutationIds.clear();
            pendingScopeSync.clear();
            scopeSyncMutationIds.clear();
            pendingSkillSync.clear();
            skillSyncMutationIds.clear();
            folderMutationIds.clear();
            reader.dispose();
        },
    };
}

export const happyAgentSkillsCatalogStoreNoop: HappyAgentSkillsCatalogStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    scopeSelect: () => undefined,
    scopeCliSyncUpdate: () => undefined,
    skillCliSyncUpdate: () => undefined,
    skillEnabledUpdate: () => undefined,
    skillPreviewOpen: () => undefined,
    skillPreviewClose: () => undefined,
    skillFolderAdd: () => undefined,
    skillFolderRemove: () => undefined,
    [Symbol.dispose]: () => undefined,
};
