import type {
    ConfigImports,
    ConfigImportsPatch,
    DaemonConfig,
    HappyAgentClient,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentHealth, HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { deepEqual, happyAgentActionFailed, happyAgentUserError } from "./happyAgentSupport.js";

/**
 * Protocol 39 adds the configuration a Hermit Agent imports from other coding
 * agents on its machine: its status in `GET /v0/config` and
 * `POST /v0/config/imports/sync`. An older daemon answers the route with `404`,
 * so it is never asked.
 */
export const HAPPY_AGENT_CONFIG_IMPORTS_PROTOCOL_VERSION = 39;

/**
 * Protocol 40 adds per-source enable/disable controls, the explicit
 * `instructionsSource` picker (`PATCH /v0/config`), and daemon-owned source
 * labels and instruction filenames.
 */
export const HAPPY_AGENT_CONFIG_IMPORTS_CONTROLS_PROTOCOL_VERSION = 40;

/** Whether a Hermit Agent imports at all, from its health; `checking` before it has said. */
export type HappyAgentConfigImportsSupport = "checking" | "supported" | "unsupported";

export function happyAgentConfigImportsSupport(
    health: HappyAgentHealth | undefined,
): HappyAgentConfigImportsSupport {
    const protocol = health?.version.protocol;
    if (protocol === undefined) return "checking";
    return protocol >= HAPPY_AGENT_CONFIG_IMPORTS_PROTOCOL_VERSION ? "supported" : "unsupported";
}

/** Whether a Hermit Agent supports per-source toggles and the instructions picker. */
export function happyAgentConfigImportsControlsSupported(
    health: HappyAgentHealth | undefined,
): boolean {
    const protocol = health?.version.protocol;
    return (
        protocol !== undefined && protocol >= HAPPY_AGENT_CONFIG_IMPORTS_CONTROLS_PROTOCOL_VERSION
    );
}

/** A tool whose user-level configuration the Hermit Agent reads as its own. */
export type HappyAgentConfigImportSource = string;

/**
 * Which source supplies imported global instructions: `"auto"` (highest-precedence
 * enabled source with an instructions file), `"none"`, or a specific source ID.
 */
export type HappyAgentConfigImportInstructionsSource = string;

/** What kind of item a source has that was not imported. */
export type HappyAgentConfigImportSkippedKind = "mcpServer" | "skill" | "instructions";

/**
 * Why an item was not imported: `"hermit"` (Hermit Agent's own configuration),
 * a higher-precedence source ID, or `"unsupported"`.
 */
export type HappyAgentConfigImportSkippedReason = string;

export interface HappyAgentConfigImportSkipped {
    readonly kind: HappyAgentConfigImportSkippedKind;
    /** The server name, the skill name, or the instructions file name. */
    readonly name: string;
    readonly because: HappyAgentConfigImportSkippedReason;
}

/** What was imported from one source. A source that is not `found` imports nothing. */
export interface HappyAgentConfigImportSourceStatus {
    readonly source: HappyAgentConfigImportSource;
    /** Display label reported by the Hermit Agent (fallback derived on protocol 39). */
    readonly label: string;
    /** Whether any of the source's files exists on the Hermit Agent's machine. */
    readonly found: boolean;
    /** Whether importing from this source is turned on (`true` on protocol 39). */
    readonly enabled: boolean;
    /** How many of its MCP servers were imported, disabled ones included. */
    readonly mcpServers: number;
    /** Whether its instructions file was imported. */
    readonly instructions: boolean;
    /**
     * Basename of the detected instructions file (for example `"CLAUDE.md"` or
     * `"GEMINI.md"`), or `null` when none exists or the daemon did not report one.
     */
    readonly instructionsFile: string | null;
    /**
     * How many skills its skill folder holds, before precedence: those listed
     * in `skipped` are counted too.
     */
    readonly skills: number;
    /**
     * How many of those skills agents are offered, after precedence. Absent
     * where the Hermit Agent did not say, as one built before it counted them.
     */
    readonly skillsImported?: number;
    /** What was left out: at most 200 items, beyond which the Hermit Agent lists none. */
    readonly skipped: readonly HappyAgentConfigImportSkipped[];
    /** Why a file of the source that exists could not be read, in the Hermit Agent's words. */
    readonly error: string | null;
}

export interface HappyAgentConfigImports {
    /**
     * When the Hermit Agent last read the files, in epoch milliseconds. Absent
     * where it reported nothing imported.
     */
    readonly syncedAt?: number;
    /**
     * Why the Hermit Agent read the files but could not put what changed into
     * use, in its own words; agents keep the configuration they had. `null`
     * once a later sync succeeds, and where it reported none.
     */
    readonly applyError: string | null;
    /**
     * Which source supplies imported global instructions (`"auto"`, `"none"`,
     * or a source ID). Defaults to `"auto"` on protocol 39.
     */
    readonly instructionsSource: HappyAgentConfigImportInstructionsSource;
    /** Sources in precedence order, as the Hermit Agent lists them. */
    readonly sources: readonly HappyAgentConfigImportSourceStatus[];
}

/** What is known of one Hermit Agent's imports. */
export type HappyAgentConfigImportsStatus =
    | { readonly kind: "loading" }
    /** It speaks a protocol older than 39 and imports nothing. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    | { readonly kind: "ready"; readonly imports: HappyAgentConfigImports };

export interface HappyAgentConfigImportsSnapshot {
    readonly status: HappyAgentConfigImportsStatus;
    /** Whether per-source toggles and the instructions picker are supported (protocol 40+). */
    readonly controlsSupported: boolean;
    /** A sync the person asked for is on its way to the Hermit Agent. */
    readonly syncing: boolean;
    /**
     * Why the last sync the person asked for failed. Cleared by the next one,
     * and by any status the Hermit Agent reports that was asked for after it
     * failed: a bootstrap, a read of its configuration, a quiet sync's answer.
     */
    readonly syncError?: UserError;
    /** A settings change (source toggle or instructions picker) is on its way. */
    readonly saving: boolean;
    /** Why the last settings change failed. Cleared on the next change. */
    readonly saveError?: UserError;
}

/**
 * What one Hermit Agent imports from other coding agents on its own machine,
 * syncing those files again, and choosing which sources and instructions to use.
 */
export interface HappyAgentConfigImportsStore {
    /**
     * The status. While nothing subscribes, it is first brought up to what the
     * connection already holds, so a page about to subscribe opens on that
     * rather than on `loading`.
     */
    get(): HappyAgentConfigImportsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Asks the Hermit Agent to read imported source files again now, because
     * the person asked. Returns at once: `syncing` holds while it runs, its
     * answer becomes the status unless a newer one is already shown, and
     * `syncError` says why one failed. Does nothing while such a sync is
     * running, or where the Hermit Agent has not said it speaks protocol 39.
     */
    importsSync(): void;
    /**
     * Asks the Hermit Agent to read the files again without the person having
     * asked, as the app does when it starts. Returns at once. Its answer
     * becomes the status unless a newer one is already shown; it never shows
     * `syncing` and never leaves a `syncError`, since its failure is nobody's
     * to act on: a team member who is not the owner is refused, and a Hermit
     * Agent that has only just started may not answer yet. Does nothing while
     * another sync is running, or where the Hermit Agent has not said it
     * speaks protocol 39.
     */
    importsSyncQuiet(): void;
    /**
     * Enables or disables importing from one source via `PATCH /v0/config`
     * (protocol 40+). Returns at once; `saving` holds while in flight and
     * `saveError` reports failure.
     */
    sourceEnabledUpdate(source: HappyAgentConfigImportSource, enabled: boolean): void;
    /**
     * Sets which source supplies imported global instructions (`"auto"`,
     * `"none"`, or a source ID) via `PATCH /v0/config` (protocol 40+).
     */
    instructionsSourceUpdate(source: HappyAgentConfigImportInstructionsSource): void;
    /**
     * Stops following the connection and cancels a read or a sync still on its
     * way; neither then changes the status or leaves an error.
     */
    [Symbol.dispose](): void;
}

export interface HappyAgentConfigImportsStoreDeps {
    readonly client: Pick<HappyAgentClient, "getConfig" | "patchConfig" | "syncConfigImports">;
    readonly sync: HappyAgentSync;
    /**
     * The configuration the connection holds, when it is current: undefined
     * while a changed one is still being read.
     */
    readonly config: () => DaemonConfig | undefined;
}

const LOADING: HappyAgentConfigImportsStatus = { kind: "loading" };
const UNSUPPORTED: HappyAgentConfigImportsStatus = { kind: "unsupported" };
const INITIAL: HappyAgentConfigImportsSnapshot = {
    status: LOADING,
    controlsSupported: false,
    syncing: false,
    saving: false,
};
/** An absent `imports` means nothing was imported, as the protocol says. */
const IMPORTS_NONE: HappyAgentConfigImports = {
    applyError: null,
    instructionsSource: "auto",
    sources: [],
};
const FALLBACK_SOURCE_LABELS: Readonly<Record<string, string>> = {
    claude_code: "Claude Code",
    codex: "Codex",
    antigravity: "Antigravity",
    opencode: "OpenCode",
    grok: "Grok CLI",
};
const CONFIG_EVENTS = ["config.updated"] as const;
/**
 * How long a failed read first waits before it is tried again, while the
 * status is watched and the connection is up. Each failure after it waits
 * twice as long as the one before, up to `READ_RETRY_MAX_MS`.
 */
const READ_RETRY_MS = 4_000;
/**
 * The longest a failed read waits. The window watches every session's status
 * for its whole life, so a failure that persists while the connection is up is
 * asked about this often, not every few seconds for as long as it lasts.
 */
const READ_RETRY_MAX_MS = 120_000;

/** The client's import status as this build's closed contract. */
export function happyAgentConfigImportsProject(
    imports: ConfigImports | undefined,
): HappyAgentConfigImports {
    if (imports === undefined) return IMPORTS_NONE;
    return {
        syncedAt: imports.syncedAt,
        // Absent means none, as the protocol says.
        applyError: imports.applyError ?? null,
        instructionsSource: imports.instructionsSource ?? "auto",
        sources: imports.sources.map((source) => ({
            source: source.source,
            label: source.label ?? FALLBACK_SOURCE_LABELS[source.source] ?? source.source,
            found: source.found,
            enabled: source.enabled ?? true,
            mcpServers: source.mcpServers,
            instructions: source.instructions,
            instructionsFile: source.instructionsFile ?? null,
            skills: source.skills,
            ...(source.skillsImported === undefined
                ? {}
                : { skillsImported: source.skillsImported }),
            skipped: source.skipped.map(({ kind, name, because }) => ({ kind, name, because })),
            error: source.error,
        })),
    };
}

function withoutSyncError(state: HappyAgentConfigImportsSnapshot): HappyAgentConfigImportsSnapshot {
    const { syncError: _dropped, ...rest } = state;
    return rest;
}

function withoutSaveError(state: HappyAgentConfigImportsSnapshot): HappyAgentConfigImportsSnapshot {
    const { saveError: _dropped, ...rest } = state;
    return rest;
}

/**
 * The status after imports the Hermit Agent reported, or `current` itself when
 * they change nothing. A read that left before a newer answer and arrived
 * after it changes nothing, unless `replace` says it is the newest there is.
 */
function statusAdopt(
    current: HappyAgentConfigImportsStatus,
    next: HappyAgentConfigImports,
    replace: boolean,
): HappyAgentConfigImportsStatus {
    if (current.kind === "ready") {
        const held = current.imports.syncedAt;
        if (!replace && held !== undefined && (next.syncedAt === undefined || next.syncedAt < held))
            return current;
        if (deepEqual(current.imports, next)) return current;
    }
    return { kind: "ready", imports: next };
}

/** A failed sync or settings change as the reader's reason. */
function actionFailure(error: unknown): UserError {
    const failure = happyAgentActionFailed(error);
    if (!failure.ok && failure.failure === "offline")
        return new UserError(
            "Hermit Agent is unreachable. Try again once it is back.",
            "offline",
            error,
        );
    return happyAgentUserError(error);
}

/**
 * Creates the imports store for one Hermit Agent connection.
 *
 * The constructor opens nothing. Until something subscribes, the status is the
 * configuration the connection already holds, read from memory. Every
 * subscriber then has `GET /v0/config` read as it arrives, even where the
 * window already watches the store for apply errors: a sync that changed only
 * counts, skipped items, or errors (a skill added to a folder already
 * imported, or another client's sync) emits no `config.updated`, so neither
 * the connection's copy nor the last read need be current when the settings
 * page opens. While anything subscribes, the store follows the connection: a
 * bootstrap carries the configuration, and a later reconcile or a
 * `config.updated` is answered by one read of `GET /v0/config`. Nothing here
 * polls. A failed read is tried again after a pause only while the connection
 * is up, each pause twice the one before up to a cap; while it is away, its
 * return (`connected`, or a bootstrap) reads again instead. The pause starts
 * short again on a read that succeeds, a bootstrap, `connected`,
 * `config.updated`, and a new subscriber. A sync's own answer is the status
 * too, whether or not anything is watching, so a sync that changed nothing
 * still shows when it happened.
 */
export function happyAgentConfigImportsStoreCreate(
    deps: HappyAgentConfigImportsStoreDeps,
): HappyAgentConfigImportsStore {
    const store = createStore<HappyAgentConfigImportsSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    let disposed = false;
    /**
     * The store's own lifetime: a sync still on its way when it is disposed,
     * as its connection leaves the window, is cancelled with it.
     */
    const lifetime = new AbortController();
    let follower: AbortController | undefined;
    let readController: AbortController | undefined;
    /** A hint arrived while a read was out, so the read may predate what it hinted at. */
    let readAgain = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    /**
     * The follower last heard the connection come up, so a failed read can be
     * tried again on a timer; while it is away, its return reads again instead.
     */
    let connected = false;
    /** The last read failed and no read has been asked for since. */
    let readFailed = false;
    /**
     * How many failed reads have been tried again on a timer since the pause
     * last started short, so the next waits twice as long as the last.
     */
    let readRetries = 0;
    /** A quiet sync is on its way; the snapshot does not say so. */
    let quietSyncing = false;
    /**
     * How many syncs the person asked for have failed, so a status can say
     * whether it was asked for after the last of them.
     */
    let syncFailures = 0;

    /**
     * The private writer: imports the Hermit Agent reported. `failures` is
     * `syncFailures` as it stood when the report was asked for: a report asked
     * for after the last failed sync also clears that sync's `syncError`. The
     * connection's own copy, asked for at no time this store knows, passes
     * `undefined` and clears nothing.
     */
    const adopt = (
        next: HappyAgentConfigImports,
        replace: boolean,
        failures: number | undefined,
    ): void => {
        if (disposed) return;
        const state = store.getState();
        const status = statusAdopt(state.status, next, replace);
        if (state.syncError !== undefined && failures === syncFailures)
            store.setState({ ...withoutSyncError(state), status }, true);
        else if (status !== state.status) store.setState({ status });
    };

    /** Shows whether the Hermit Agent imports at all (and supports controls); true when it imports. */
    const supportApply = (): boolean => {
        const health = deps.sync.health();
        const support = happyAgentConfigImportsSupport(health);
        const controlsSupported = happyAgentConfigImportsControlsSupported(health);
        const state = store.getState();
        if (support === "unsupported") {
            if (state.status !== UNSUPPORTED || state.controlsSupported)
                store.setState({ status: UNSUPPORTED, controlsSupported: false });
            return false;
        }
        if (support === "checking") return false;
        // A replacement daemon that speaks protocol 39+ has its imports read anew.
        const status = state.status === UNSUPPORTED ? LOADING : state.status;
        if (status !== state.status || controlsSupported !== state.controlsSupported)
            store.setState({ status, controlsSupported });
        return true;
    };

    const retryCancel = (): void => {
        if (retry === undefined) return;
        clearTimeout(retry);
        retry = undefined;
    };

    const retrySchedule = (): void => {
        if (disposed || listeners.size === 0 || !connected || retry !== undefined) return;
        const delay = Math.min(READ_RETRY_MS * 2 ** readRetries, READ_RETRY_MAX_MS);
        // Counted only up to the cap, so the power never grows past it.
        if (delay < READ_RETRY_MAX_MS) readRetries += 1;
        retry = setTimeout(() => {
            retry = undefined;
            load();
        }, delay);
    };

    /**
     * The next failed read is tried again after the shortest pause: something
     * other than the timer says the Hermit Agent may answer now.
     */
    const retryBackoffReset = (): void => {
        readRetries = 0;
    };

    const readFinish = (): void => {
        readController = undefined;
        if (!readAgain) return;
        readAgain = false;
        load();
    };

    /** Reads the configuration once, or once more after the read already out. */
    const load = (): void => {
        if (disposed || listeners.size === 0 || !supportApply()) return;
        if (readController !== undefined) {
            readAgain = true;
            return;
        }
        retryCancel();
        readFailed = false;
        const controller = new AbortController();
        readController = controller;
        const failures = syncFailures;
        void deps.client.getConfig({ signal: controller.signal }).then(
            (response) => {
                if (disposed || readController !== controller) return;
                retryBackoffReset();
                // An older read that lands after a newer answer changes nothing.
                adopt(happyAgentConfigImportsProject(response.config.imports), false, failures);
                readFinish();
            },
            (error: unknown) => {
                if (disposed || readController !== controller || controller.signal.aborted) return;
                readFailed = true;
                // A failed refresh keeps what is already known; only a first
                // read has nothing to show instead.
                if (store.getState().status.kind !== "ready")
                    store.setState({
                        status: {
                            kind: "read-failed",
                            message: happyAgentUserError(error).message,
                        },
                    });
                readFinish();
                if (readController === undefined) retrySchedule();
            },
        );
    };

    /**
     * Shows the configuration the connection already holds, from memory and
     * opening nothing, so the page does not open on a spinner that then snaps
     * to what was known all along.
     */
    const heldShow = (): void => {
        if (disposed) return;
        const config = deps.config();
        if (config !== undefined && supportApply())
            adopt(happyAgentConfigImportsProject(config.imports), false, undefined);
    };

    /** Shows what the connection holds, then reads the Hermit Agent's own. */
    const open = (): void => {
        heldShow();
        load();
    };

    const follow = (): void => {
        if (disposed || follower !== undefined || listeners.size === 0) return;
        const active = new AbortController();
        follower = active;
        void (async () => {
            let greeted = false;
            for await (const input of deps.sync.follow({
                signal: active.signal,
                events: CONFIG_EVENTS,
            })) {
                const greeting = !greeted;
                greeted = true;
                if (input.kind === "error") continue;
                if (input.kind === "bootstrap") {
                    // Its health was recorded first, and its configuration is
                    // the newest the connection has heard.
                    if (supportApply()) {
                        adopt(
                            happyAgentConfigImportsProject(input.bootstrap.config.imports),
                            true,
                            syncFailures,
                        );
                        readFailed = false;
                        retryCancel();
                        retryBackoffReset();
                    }
                } else if (input.kind === "reconcile") {
                    // The subscription reconciles as this follower is installed,
                    // right after `open` asked for the configuration itself.
                    if (!greeting) load();
                } else if (input.update.kind === "connected") {
                    connected = true;
                    retryBackoffReset();
                    // A read that failed while it was away is asked for again
                    // now; one still out answers by itself.
                    if (readFailed) load();
                } else if (
                    input.update.kind === "disconnected" ||
                    input.update.kind === "draining"
                ) {
                    // Nothing is asked for while it is away.
                    connected = false;
                    retryCancel();
                } else if (
                    input.update.kind === "event" &&
                    input.update.event.type === "config.updated"
                ) {
                    retryBackoffReset();
                    load();
                }
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follower === active) follower = undefined;
            });
    };

    const stop = (): void => {
        follower?.abort();
        follower = undefined;
        // The next follower hears the connection's state as it is installed.
        connected = false;
        retryCancel();
        readController?.abort();
        readController = undefined;
        readAgain = false;
        readFailed = false;
        retryBackoffReset();
    };

    const patchImports = (patch: ConfigImportsPatch): void => {
        const state = store.getState();
        if (disposed || state.saving || state.syncing) return;
        if (!happyAgentConfigImportsControlsSupported(deps.sync.health())) return;
        // Abort an in-flight read so an older snapshot cannot race this write.
        readController?.abort();
        readController = undefined;
        readAgain = false;
        retryCancel();
        store.setState({ ...withoutSaveError(state), saving: true }, true);
        void deps.client.patchConfig({ imports: patch }, { signal: lifetime.signal }).then(
            (response) => {
                if (disposed) return;
                const current = store.getState();
                const next = happyAgentConfigImportsProject(response.config.imports);
                store.setState(
                    {
                        ...withoutSyncError(withoutSaveError(current)),
                        status: statusAdopt(current.status, next, true),
                        saving: false,
                    },
                    true,
                );
            },
            (error: unknown) => {
                if (disposed || lifetime.signal.aborted) return;
                store.setState({ saving: false, saveError: actionFailure(error) });
            },
        );
    };

    heldShow();

    return {
        get() {
            // Unwatched, nothing follows the connection, so the status is
            // brought up to what it holds now. Unchanged, the snapshot stays
            // the same object.
            if (listeners.size === 0) heldShow();
            return store.getState();
        },
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            // A new surface is a reason to ask again soon if a read fails.
            retryBackoffReset();
            if (listeners.size === 1) {
                open();
                follow();
            } else {
                // A surface arriving beside one already watching wants what
                // the Hermit Agent holds now, not what was last read.
                load();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) stop();
            };
        },
        importsSync() {
            const state = store.getState();
            if (disposed || state.syncing || state.saving) return;
            if (happyAgentConfigImportsSupport(deps.sync.health()) !== "supported") return;
            store.setState({ ...withoutSyncError(state), syncing: true }, true);
            void deps.client.syncConfigImports({ signal: lifetime.signal }).then(
                (response) => {
                    if (disposed) return;
                    // The answer is the status right after the files were read,
                    // unless a newer one arrived first, such as another
                    // client's sync read while this answer was on its way.
                    const next = happyAgentConfigImportsProject(response.imports);
                    store.setState({
                        status: statusAdopt(store.getState().status, next, false),
                        syncing: false,
                    });
                },
                (error: unknown) => {
                    // Cancelled with the store, it failed for nobody.
                    if (disposed || lifetime.signal.aborted) return;
                    syncFailures += 1;
                    store.setState({ syncing: false, syncError: actionFailure(error) });
                },
            );
        },
        importsSyncQuiet() {
            const state = store.getState();
            if (disposed || quietSyncing || state.syncing || state.saving) return;
            if (happyAgentConfigImportsSupport(deps.sync.health()) !== "supported") return;
            quietSyncing = true;
            const failures = syncFailures;
            void deps.client
                .syncConfigImports({ signal: lifetime.signal })
                .then(
                    // Nobody asked for this one, so a newer status already
                    // shown, such as the person's own sync, stays.
                    (response) =>
                        adopt(happyAgentConfigImportsProject(response.imports), false, failures),
                    // Nobody asked, so nobody is told.
                    () => undefined,
                )
                .finally(() => {
                    quietSyncing = false;
                });
        },
        sourceEnabledUpdate(source, enabled) {
            patchImports({ sources: { [source]: { enabled } } });
        },
        instructionsSourceUpdate(source) {
            patchImports({ instructionsSource: source });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            stop();
            lifetime.abort();
            listeners.clear();
        },
    };
}

/** What a connection's apply-error notice tells its creator. */
export type HappyAgentConfigImportsApplyNoticeOutput =
    /** A failure to tell the person about, in the Hermit Agent's own words. */
    | { readonly type: "importsApplyFailed"; readonly message: string }
    /** The failure last told about is gone: a later sync put the change into use. */
    | { readonly type: "importsApplyRecovered" }
    /**
     * The failure last told about is taken back unresolved: the connection it
     * is about left the window, or its Hermit Agent was replaced by one older
     * than protocol 39 that imports nothing, so nothing it told still stands.
     */
    | { readonly type: "importsApplyWithdrawn" };

/**
 * Tells the person, once, about imports one connection's Hermit Agent read but
 * could not put into use. A window keeps one per connection for as long as the
 * connection is in it and has it follow each of that connection's sessions in
 * turn, so what was told outlives a reconnect and a reopened connection.
 */
export interface HappyAgentConfigImportsApplyNotice {
    /**
     * Follows one session's imports. Keeps the store watched, so it follows
     * `config.updated` and every bootstrap and reads what the Hermit Agent
     * holds, until the returned function is called. `importsApplyFailed` is
     * told whenever `applyError` becomes a message not told since it last
     * cleared, whether it arrived in a sync's answer (the person's or the
     * quiet one at launch), a bootstrap, or a read; a re-read, a reconnect, or
     * the settings page opening on the same message tells nothing. A status
     * that is not known, while loading or after a failed read, neither tells
     * nor clears, and a sync that failed carries no status at all. A Hermit
     * Agent that turns out to import nothing at all, one older than protocol
     * 39 that replaced it, takes back a failure still told, as
     * `importsApplyWithdrawn`.
     */
    follow(store: HappyAgentConfigImportsStore): () => void;
    /**
     * The connection left the window: stops every follow still running and
     * takes back a failure still told, as `importsApplyWithdrawn`; nothing
     * else is said. Then it is as new, so the same connection added again
     * tells its failure afresh.
     */
    importsApplyWithdraw(): void;
}

export function happyAgentConfigImportsApplyNoticeCreate(
    onOutput: (output: HappyAgentConfigImportsApplyNoticeOutput) => void,
): HappyAgentConfigImportsApplyNotice {
    /** The message last told, until the Hermit Agent reported none. */
    let told: string | null = null;
    /** The follows still running, each stopped by its function. */
    const follows = new Set<() => void>();
    /** Takes back a failure still told, unresolved. */
    const withdraw = (): void => {
        if (told === null) return;
        told = null;
        onOutput({ type: "importsApplyWithdrawn" });
    };
    return {
        follow(store) {
            const check = (): void => {
                const { status } = store.get();
                // A Hermit Agent that imports nothing has no failure to apply
                // what it imports, so one told about no longer stands.
                if (status.kind === "unsupported") {
                    withdraw();
                    return;
                }
                if (status.kind !== "ready") return;
                const error = status.imports.applyError;
                if (error === told) return;
                told = error;
                // Unequal, a `null` here means a told message just cleared.
                onOutput(
                    error === null
                        ? { type: "importsApplyRecovered" }
                        : { type: "importsApplyFailed", message: error },
                );
            };
            const unsubscribe = store.subscribe(check);
            let following = true;
            const unfollow = (): void => {
                if (!following) return;
                following = false;
                follows.delete(unfollow);
                unsubscribe();
            };
            follows.add(unfollow);
            // What subscribing brought up from the connection's own copy may
            // not have changed the snapshot, so it is looked at once here.
            check();
            return unfollow;
        },
        importsApplyWithdraw() {
            for (const unfollow of follows) unfollow();
            withdraw();
        },
    };
}

/** A stand-in where this window has no Hermit Agent connection to ask. */
export const happyAgentConfigImportsStoreNoop: HappyAgentConfigImportsStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    importsSync: () => undefined,
    importsSyncQuiet: () => undefined,
    sourceEnabledUpdate: () => undefined,
    instructionsSourceUpdate: () => undefined,
    [Symbol.dispose]: () => undefined,
};
