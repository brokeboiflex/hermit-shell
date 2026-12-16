import {
    HappyAgentApiError,
    type AgentCapabilitiesResponse,
    type AgentCheckpointsResponse,
    type ExternalSessionSummary,
    type HappyAgentClient,
    type HappyAgentEvent,
    type HarnessAgentCapabilities,
    type HarnessCheckpointSummary,
    type HarnessCompactionCapability,
    type HarnessFileRewindCoverage,
    type HarnessPlanEntryPriority,
    type HarnessPlanEntryStatus,
    type HarnessPlanUpdate,
    type HarnessRewindResult,
    type HarnessRewindScope,
    type HarnessSteeringMode,
    type HarnessSummary,
    type HarnessTurnDiffUpdate,
    type ImportExternalHarnessSessionRequest,
    type ListExternalHarnessSessionsQuery,
    type RewindAgentRequest,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { deepEqual, happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import type { HappyAgentGroupId, HappyAgentSessionId } from "./happyAgentTypes.js";

/** How a harness session handles mid-turn steering input. */
export type HappyAgentHarnessSteeringMode = HarnessSteeringMode;

/** How a harness compacts conversation history. */
export type HappyAgentHarnessCompactionCapability = HarnessCompactionCapability;

/** What file mutations a rewind operation can roll back. */
export type HappyAgentHarnessFileRewindCoverage = HarnessFileRewindCoverage;

/** Which layers a rewind operation targets. */
export type HappyAgentHarnessRewindScope = HarnessRewindScope;

/** Closed rewind capability descriptor for one focused agent. */
export interface HappyAgentHarnessRewindCapabilities {
    readonly conversation: boolean;
    readonly files: boolean;
    readonly fileCoverage: HappyAgentHarnessFileRewindCoverage;
    readonly dryRun: boolean;
}

/** Derived capability summary for the focused agent, free of vendor/harness branching. */
export interface HappyAgentHarnessCapabilities {
    readonly steering: HappyAgentHarnessSteeringMode;
    readonly compaction: HappyAgentHarnessCompactionCapability;
    readonly rewind: HappyAgentHarnessRewindCapabilities;
    readonly fork: boolean;
    readonly redo: boolean;
    readonly nativeCommands: boolean;
    readonly externalSessions: boolean;
}

/** One active turn checkpoint summary for the focused agent. */
export interface HappyAgentHarnessCheckpointSummary {
    readonly id: string;
    readonly turnIndex: number;
    readonly canRewindConversation: boolean;
    readonly canRewindFiles: boolean;
    readonly fileCoverage: HappyAgentHarnessFileRewindCoverage;
    readonly canFork: boolean;
}

/** Completion state of one harness-reported execution plan step. */
export type HappyAgentHarnessPlanEntryStatus = HarnessPlanEntryStatus;

/** Optional priority hint on one harness-reported execution plan step. */
export type HappyAgentHarnessPlanEntryPriority = HarnessPlanEntryPriority;

/** One step inside a harness-reported execution plan. */
export interface HappyAgentHarnessPlanEntry {
    readonly id?: string;
    readonly content: string;
    readonly status: HappyAgentHarnessPlanEntryStatus;
    readonly priority?: HappyAgentHarnessPlanEntryPriority;
}

/** Live execution plan snapshot for the focused agent. */
export interface HappyAgentHarnessPlan {
    readonly entries: readonly HappyAgentHarnessPlanEntry[];
    readonly planId?: string;
    readonly turnId?: string;
    readonly explanation?: string;
}

/** Live unified diff snapshot emitted for the focused agent's active or latest turn. */
export interface HappyAgentHarnessDiff {
    readonly diff: string;
    readonly turnId?: string;
}

/** Enabled foreign harness configured on this Happy Agent daemon. */
export interface HappyAgentHarnessSummary {
    readonly id: string;
    readonly name: string;
    readonly type: string;
    readonly providerId: string;
    readonly externalSessions: boolean;
}

/** One external session discovered from a configured foreign harness. */
export interface HappyAgentHarnessExternalSession {
    readonly id: string;
    readonly cwd: string | null;
    readonly title: string | null;
    readonly updatedAt: number | null;
    readonly createdAt: number | null;
    readonly messageCount: number | null;
}

/** Dry-run preview of a rewind operation before confirmation. */
export interface HappyAgentHarnessRewindPreview {
    readonly canRewind: boolean;
    readonly filesChanged: readonly string[];
    readonly insertions: number;
    readonly deletions: number;
    readonly skippedLinks: number;
    readonly fileCoverage: HappyAgentHarnessFileRewindCoverage;
    readonly error: string | null;
}

/** Modal state for previewing and confirming a checkpoint rewind on the focused session. */
export type HappyAgentHarnessRewindDialogState =
    | { readonly open: false }
    | {
          readonly open: true;
          readonly targetCheckpointId: string | null;
          readonly targetTurnIndex: number;
          readonly scope: HappyAgentHarnessRewindScope;
          readonly previewLoading: boolean;
          readonly preview: HappyAgentHarnessRewindPreview | null;
          readonly executing: boolean;
          readonly error: string | null;
      };

/** Modal state for browsing and importing native sessions from configured foreign harnesses. */
export type HappyAgentHarnessExternalSessionsDialogState =
    | { readonly open: false }
    | {
          readonly open: true;
          readonly selectedHarnessId: string | null;
          readonly loading: boolean;
          readonly loadingMore: boolean;
          readonly sessions: readonly HappyAgentHarnessExternalSession[];
          readonly nextCursor: string | null;
          readonly importingSessionId: string | null;
          readonly error: string | null;
      };

/** Immutable product snapshot for native harness capabilities, checkpoints, plan, diff, and import. */
export interface HappyAgentHarnessSnapshot {
    readonly supported: boolean;
    readonly sessionId: HappyAgentSessionId | null;
    readonly loading: boolean;
    readonly capabilities: HappyAgentHarnessCapabilities | null;
    readonly checkpoints: readonly HappyAgentHarnessCheckpointSummary[];
    readonly activeTurnIndex: number;
    readonly activeCheckpointId: string | null;
    readonly canRedo: boolean;
    readonly plan: HappyAgentHarnessPlan | null;
    readonly planExpanded: boolean;
    readonly diff: HappyAgentHarnessDiff | null;
    readonly harnesses: readonly HappyAgentHarnessSummary[];
    readonly redoPending: boolean;
    readonly forkPending: boolean;
    readonly actionError: string | null;
    readonly rewindDialog: HappyAgentHarnessRewindDialogState;
    readonly externalSessionsDialog: HappyAgentHarnessExternalSessionsDialogState;
}

/**
 * Capability-gated surface store for native harness controls on one Happy Agent
 * connection: derived per-session capabilities, turn checkpoints, dry-run rewind,
 * redo, fork, live execution plan and turn diff, and external session import.
 */
export interface HappyAgentHarnessStore {
    get(): HappyAgentHarnessSnapshot;
    subscribe(listener: () => void): () => void;
    /** Focuses the store on the active conversation and workspace context. */
    sessionFocus(
        sessionId: HappyAgentSessionId | null,
        workspaceId?: string | null,
        workspaceCwd?: string | null,
    ): void;
    /** Toggles expansion of the live execution plan bar. */
    planExpandedToggle(): void;
    /** Opens the rewind confirmation dialog targeting the requested or latest rewindable checkpoint. */
    rewindDialogOpen(checkpointId?: string): void;
    /** Closes the rewind confirmation dialog and aborts any in-flight preview. */
    rewindDialogClose(): void;
    /** Selects a target checkpoint or pre-turn-0 (`null`, `-1`) inside the rewind dialog. */
    rewindTargetSelect(checkpointId: string | null, turnIndex: number): void;
    /** Updates the rewind scope inside the rewind dialog and refreshes the dry-run preview. */
    rewindScopeUpdate(scope: HappyAgentHarnessRewindScope): void;
    /** Executes the confirmed rewind operation against the focused session. */
    rewindExecute(): void;
    /** Undoes the latest soft rewind on the focused session. */
    redoExecute(): void;
    /** Forks the focused session at its active head or an earlier checkpoint. */
    forkExecute(upToCheckpointId?: string): void;
    /** Opens the external harness session browser and loads the first page. */
    externalSessionsDialogOpen(): void;
    /** Closes the external harness session browser and aborts any in-flight read. */
    externalSessionsDialogClose(): void;
    /** Switches the active harness inside the external session browser. */
    externalSessionsHarnessSelect(harnessId: string): void;
    /** Loads the next cursor page for the selected harness inside the browser. */
    externalSessionsLoadMore(): void;
    /** Imports one discovered external session into a new Happy agent and opens it. */
    externalSessionImport(sessionId: string): void;
    /** Clears the latest top-level harness action error. */
    actionErrorClear(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentHarnessStoreDeps {
    readonly sync: HappyAgentSync;
    readonly client: Pick<
        HappyAgentClient,
        | "getHealth"
        | "listHarnesses"
        | "getAgentCapabilities"
        | "getAgentCheckpoints"
        | "rewindAgent"
        | "redoAgent"
        | "forkAgent"
        | "listExternalHarnessSessions"
        | "importExternalHarnessSession"
    >;
    readonly onSessionOpen?: (sessionId: HappyAgentSessionId, groupId?: HappyAgentGroupId) => void;
}

const REWIND_DIALOG_CLOSED: HappyAgentHarnessRewindDialogState = { open: false };
const EXTERNAL_SESSIONS_DIALOG_CLOSED: HappyAgentHarnessExternalSessionsDialogState = {
    open: false,
};
const NO_CHECKPOINTS: readonly HappyAgentHarnessCheckpointSummary[] = [];
const NO_HARNESSES: readonly HappyAgentHarnessSummary[] = [];
const NO_EXTERNAL_SESSIONS: readonly HappyAgentHarnessExternalSession[] = [];

const INITIAL: HappyAgentHarnessSnapshot = {
    supported: false,
    sessionId: null,
    loading: false,
    capabilities: null,
    checkpoints: NO_CHECKPOINTS,
    activeTurnIndex: -1,
    activeCheckpointId: null,
    canRedo: false,
    plan: null,
    planExpanded: false,
    diff: null,
    harnesses: NO_HARNESSES,
    redoPending: false,
    forkPending: false,
    actionError: null,
    rewindDialog: REWIND_DIALOG_CLOSED,
    externalSessionsDialog: EXTERNAL_SESSIONS_DIALOG_CLOSED,
};

/** The Happy Agent daemon does not serve harness routes. */
const UNSUPPORTED = Symbol("unsupported");
/** The currently focused session returned a permanent non-retryable client error. */
const AGENT_UNAVAILABLE = Symbol("agent_unavailable");
const NON_RETRYABLE_SESSION_STATUSES = new Set([400, 403, 404, 501]);
const NON_RETRYABLE_HARNESS_LIST_STATUSES = new Set([400, 403, 501]);

interface SessionReadPayload {
    readonly capabilitiesResponse: AgentCapabilitiesResponse;
    readonly checkpointsResponse: AgentCheckpointsResponse;
}

interface PendingMutationKey {
    readonly targetKey: string;
    readonly mutationId: string;
}

function normalizeNonEmpty(value: string | null | undefined): string | null {
    if (value === undefined || value === null) return null;
    return value.trim() === "" ? null : value;
}

function valuePreserve<T>(previous: T, next: T): T {
    return deepEqual(previous, next) ? previous : next;
}

function capabilitiesProject(raw: HarnessAgentCapabilities): HappyAgentHarnessCapabilities {
    return {
        steering: raw.steering,
        compaction: raw.compaction,
        rewind: {
            conversation: raw.rewind.conversation,
            files: raw.rewind.files,
            fileCoverage: raw.rewind.fileCoverage,
            dryRun: raw.rewind.dryRun,
        },
        fork: raw.fork,
        redo: raw.redo,
        nativeCommands: raw.nativeCommands,
        externalSessions: raw.externalSessions,
    };
}

function checkpointProject(raw: HarnessCheckpointSummary): HappyAgentHarnessCheckpointSummary {
    return {
        id: raw.id,
        turnIndex: raw.turnIndex,
        canRewindConversation: raw.canRewindConversation,
        canRewindFiles: raw.canRewindFiles,
        fileCoverage: raw.fileCoverage,
        canFork: raw.canFork,
    };
}

function planProject(raw: HarnessPlanUpdate | null): HappyAgentHarnessPlan | null {
    if (raw === null || raw.removed === true || raw.entries.length === 0) return null;
    return {
        entries: raw.entries.map((entry) => ({
            ...(entry.id === undefined ? {} : { id: entry.id }),
            content: entry.content,
            status: entry.status,
            ...(entry.priority === undefined ? {} : { priority: entry.priority }),
        })),
        ...(raw.planId === undefined ? {} : { planId: raw.planId }),
        ...(raw.turnId === undefined ? {} : { turnId: raw.turnId }),
        ...(raw.explanation === undefined ? {} : { explanation: raw.explanation }),
    };
}

function diffProject(raw: HarnessTurnDiffUpdate | null): HappyAgentHarnessDiff | null {
    if (raw === null) return null;
    return {
        diff: raw.diff,
        ...(raw.turnId === undefined ? {} : { turnId: raw.turnId }),
    };
}

function harnessSummaryProject(raw: HarnessSummary): HappyAgentHarnessSummary {
    return {
        id: raw.id,
        name: raw.name,
        type: raw.type,
        providerId: raw.providerId,
        externalSessions: raw.externalSessions,
    };
}

function externalSessionProject(raw: ExternalSessionSummary): HappyAgentHarnessExternalSession {
    return {
        id: raw.id,
        cwd: raw.cwd,
        title: raw.title,
        updatedAt: raw.updatedAt,
        createdAt: raw.createdAt,
        messageCount: raw.messageCount ?? null,
    };
}

function rewindPreviewProject(raw: HarnessRewindResult): HappyAgentHarnessRewindPreview {
    return {
        canRewind: raw.canRewind,
        filesChanged: raw.filesChanged === undefined ? [] : [...raw.filesChanged],
        insertions: raw.insertions ?? 0,
        deletions: raw.deletions ?? 0,
        skippedLinks: raw.skippedLinks ?? 0,
        fileCoverage: raw.fileCoverage,
        error: raw.error ?? null,
    };
}

function rewindTargetResolve(
    state: HappyAgentHarnessSnapshot,
    checkpointId?: string,
): { readonly targetCheckpointId: string | null; readonly targetTurnIndex: number } | null {
    if (state.activeTurnIndex < 0) return null;
    if (checkpointId !== undefined) {
        const requested = state.checkpoints.find((entry) => entry.id === checkpointId);
        if (
            requested !== undefined &&
            (requested.canRewindConversation || requested.canRewindFiles)
        ) {
            return { targetCheckpointId: requested.id, targetTurnIndex: requested.turnIndex };
        }
    }
    // Prefer the most recent checkpoint that can actually be rewound (before the active tip).
    for (let index = state.checkpoints.length - 1; index >= 0; index -= 1) {
        const candidate = state.checkpoints[index]!;
        if (candidate.canRewindConversation || candidate.canRewindFiles) {
            return { targetCheckpointId: candidate.id, targetTurnIndex: candidate.turnIndex };
        }
    }
    // When no earlier checkpoint is rewindable and at least turn 0 is active, target pre-turn-0.
    if (
        state.capabilities !== null &&
        (state.capabilities.rewind.conversation || state.capabilities.rewind.files)
    ) {
        return { targetCheckpointId: null, targetTurnIndex: -1 };
    }
    return null;
}

function rewindAllowedScopesForTarget(
    state: HappyAgentHarnessSnapshot,
    targetCheckpointId: string | null,
): { readonly conversation: boolean; readonly files: boolean } {
    if (targetCheckpointId !== null) {
        const checkpoint = state.checkpoints.find((entry) => entry.id === targetCheckpointId);
        if (checkpoint === undefined) {
            return { conversation: false, files: false };
        }
        return {
            conversation: checkpoint.canRewindConversation,
            files: checkpoint.canRewindFiles,
        };
    }
    if (state.activeTurnIndex < 0 || state.capabilities === null) {
        return { conversation: false, files: false };
    }
    return {
        conversation: state.capabilities.rewind.conversation,
        files: state.capabilities.rewind.files,
    };
}

function rewindBestScope(allowed: {
    readonly conversation: boolean;
    readonly files: boolean;
}): HappyAgentHarnessRewindScope {
    if (allowed.conversation && allowed.files) return "both";
    if (allowed.conversation) return "conversation";
    if (allowed.files) return "files";
    return "conversation";
}

function rewindClampScope(
    preferred: HappyAgentHarnessRewindScope,
    allowed: { readonly conversation: boolean; readonly files: boolean },
): HappyAgentHarnessRewindScope {
    if (preferred === "both" && allowed.conversation && allowed.files) return "both";
    if (preferred === "conversation" && allowed.conversation) return "conversation";
    if (preferred === "files" && allowed.files) return "files";
    return rewindBestScope(allowed);
}

function rewindRequestBuild(
    targetCheckpointId: string | null,
    targetTurnIndex: number,
    scope: HappyAgentHarnessRewindScope,
    dryRun: boolean,
    mutationId?: string,
): RewindAgentRequest {
    if (targetCheckpointId !== null) {
        return {
            ...(mutationId === undefined ? {} : { mutationId }),
            checkpointId: targetCheckpointId,
            scope,
            dryRun,
        };
    }
    return {
        ...(mutationId === undefined ? {} : { mutationId }),
        targetTurnIndex,
        scope,
        dryRun,
    };
}

/**
 * Creates the native harness store for one Happy Agent connection.
 *
 * The constructor opens no transport, timers, or subscriptions. On the first
 * subscriber it checks `capabilities.harnesses` on daemon health, reads the
 * configured harness catalog and focused session state, and follows live SSE
 * events (`agent.checkpoints.updated`, `agent.plan.updated`, `agent.diff.updated`,
 * `config.updated`, and `agent.created`) without polling.
 */
export function happyAgentHarnessStoreCreate(
    deps: HappyAgentHarnessStoreDeps,
): HappyAgentHarnessStore {
    const store = createStore<HappyAgentHarnessSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    const nextMutationId = cuid2Create(Date.now);

    let followController: AbortController | undefined;
    let sessionController: AbortController | undefined;
    let previewController: AbortController | undefined;
    let externalSessionsController: AbortController | undefined;
    let disposed = false;

    let focusedSessionId: HappyAgentSessionId | null = null;
    let focusedWorkspaceId: string | null = null;
    let focusedWorkspaceCwd: string | null = null;

    let sessionGeneration = 0;
    let previewGeneration = 0;
    let rewindExecutionGeneration = 0;
    // Separate list-read cancellation from dialog/import lifetime so unsubscribing
    // aborts in-flight list reads without wedging an active session import.
    let externalSessionsReadGeneration = 0;
    let externalSessionsDialogGeneration = 0;

    // Track per-session live SSE arrivals and latest checkpoint cursor so earlier
    // in-flight HTTP responses cannot overwrite fresher realtime updates.
    let checkpointsSseVersion = 0;
    let planSseVersion = 0;
    let diffSseVersion = 0;
    let lastCheckpointsSseCursor: string | null = null;

    // Idempotency keys reused across retries of the same logical mutation.
    let rewindPendingKey: PendingMutationKey | undefined;
    let redoPendingKey: PendingMutationKey | undefined;
    let forkPendingKey: PendingMutationKey | undefined;
    let importPendingKey: PendingMutationKey | undefined;

    // Self-healing flags set when an open dialog's read is aborted on last
    // unsubscribe or skipped during an unsubscribed workspace switch.
    let externalSessionsReloadPending = false;
    let rewindPreviewReloadPending = false;

    const mutationIdReuse = (
        current: PendingMutationKey | undefined,
        targetKey: string,
    ): PendingMutationKey =>
        current !== undefined && current.targetKey === targetKey
            ? current
            : { targetKey, mutationId: nextMutationId() };

    const previewAbort = (): void => {
        previewGeneration += 1;
        previewController?.abort();
        previewController = undefined;
    };

    const externalSessionsReadAbort = (): void => {
        externalSessionsReadGeneration += 1;
        externalSessionsController?.abort();
        externalSessionsController = undefined;
    };

    const externalSessionsDialogReset = (): void => {
        externalSessionsReadAbort();
        externalSessionsDialogGeneration += 1;
        externalSessionsReloadPending = false;
        importPendingKey = undefined;
    };

    const sessionAbort = (): void => {
        sessionController?.abort();
        sessionController = undefined;
    };

    const cursorAllowsHttpAdopt = (responseCursor: string): boolean =>
        lastCheckpointsSseCursor === null || lastCheckpointsSseCursor <= responseCursor;

    const markUnsupported = (): void => {
        if (disposed) return;
        sessionAbort();
        previewAbort();
        externalSessionsDialogReset();
        sessionGeneration += 1;
        rewindExecutionGeneration += 1;
        lastCheckpointsSseCursor = null;
        externalSessionsReloadPending = false;
        rewindPreviewReloadPending = false;
        rewindPendingKey = undefined;
        redoPendingKey = undefined;
        forkPendingKey = undefined;
        const current = store.getState();
        if (
            !current.supported &&
            !current.loading &&
            current.capabilities === null &&
            current.checkpoints.length === 0 &&
            current.activeTurnIndex === -1 &&
            current.activeCheckpointId === null &&
            !current.canRedo &&
            current.plan === null &&
            current.diff === null &&
            current.harnesses.length === 0 &&
            !current.redoPending &&
            !current.forkPending &&
            current.actionError === null &&
            !current.rewindDialog.open &&
            !current.externalSessionsDialog.open
        ) {
            return;
        }
        store.setState({
            supported: false,
            loading: false,
            capabilities: null,
            checkpoints: NO_CHECKPOINTS,
            activeTurnIndex: -1,
            activeCheckpointId: null,
            canRedo: false,
            plan: null,
            diff: null,
            harnesses: NO_HARNESSES,
            redoPending: false,
            forkPending: false,
            actionError: null,
            rewindDialog: REWIND_DIALOG_CLOSED,
            externalSessionsDialog: EXTERNAL_SESSIONS_DIALOG_CLOSED,
        });
    };

    const rewindDialogReconcile = (): void => {
        const state = store.getState();
        const dialog = state.rewindDialog;
        if (disposed || !dialog.open || dialog.executing || state.sessionId === null) return;
        const canRewindAny =
            state.capabilities !== null &&
            (state.capabilities.rewind.conversation || state.capabilities.rewind.files);
        if (!canRewindAny || state.activeTurnIndex < 0) {
            previewAbort();
            rewindPreviewReloadPending = false;
            rewindPendingKey = undefined;
            store.setState({ rewindDialog: REWIND_DIALOG_CLOSED });
            return;
        }
        let targetCheckpointId = dialog.targetCheckpointId;
        let targetTurnIndex = dialog.targetTurnIndex;
        let targetValid = false;
        if (targetCheckpointId === null) {
            targetValid = targetTurnIndex === -1;
        } else {
            const match = state.checkpoints.find((entry) => entry.id === targetCheckpointId);
            targetValid =
                match !== undefined &&
                match.turnIndex === targetTurnIndex &&
                (match.canRewindConversation || match.canRewindFiles);
        }
        if (!targetValid) {
            const fallback = rewindTargetResolve(state);
            if (fallback === null) {
                previewAbort();
                rewindPreviewReloadPending = false;
                rewindPendingKey = undefined;
                store.setState({ rewindDialog: REWIND_DIALOG_CLOSED });
                return;
            }
            targetCheckpointId = fallback.targetCheckpointId;
            targetTurnIndex = fallback.targetTurnIndex;
        }
        const allowed = rewindAllowedScopesForTarget(state, targetCheckpointId);
        if (!allowed.conversation && !allowed.files) {
            previewAbort();
            rewindPreviewReloadPending = false;
            rewindPendingKey = undefined;
            store.setState({ rewindDialog: REWIND_DIALOG_CLOSED });
            return;
        }
        const scope = rewindClampScope(dialog.scope, allowed);
        if (listeners.size === 0) {
            previewAbort();
            rewindPreviewReloadPending = state.capabilities?.rewind.dryRun === true;
            if (
                dialog.targetCheckpointId !== targetCheckpointId ||
                dialog.targetTurnIndex !== targetTurnIndex ||
                dialog.scope !== scope ||
                dialog.previewLoading ||
                dialog.preview !== null ||
                dialog.error !== null
            ) {
                store.setState({
                    rewindDialog: {
                        open: true,
                        targetCheckpointId,
                        targetTurnIndex,
                        scope,
                        previewLoading: false,
                        preview: null,
                        executing: false,
                        error: null,
                    },
                });
            }
            return;
        }
        rewindPreviewRun(state.sessionId, targetCheckpointId, targetTurnIndex, scope);
    };

    const harnessesAdopt = (nextRaw: readonly HarnessSummary[]): void => {
        if (disposed) return;
        const current = store.getState();
        const projected = nextRaw.map(harnessSummaryProject);
        const harnesses = referencesPreserve(current.harnesses, projected);
        if (!current.supported || current.harnesses !== harnesses) {
            store.setState({ supported: true, harnesses });
        }
        if (disposed || listeners.size === 0) return;
        const dialog = store.getState().externalSessionsDialog;
        if (!dialog.open || dialog.importingSessionId !== null) return;
        const selectedValid =
            dialog.selectedHarnessId !== null &&
            harnesses.some(
                (harness) => harness.id === dialog.selectedHarnessId && harness.externalSessions,
            );
        if (selectedValid) {
            if (externalSessionsReloadPending && dialog.selectedHarnessId !== null) {
                externalSessionsPageLoad(dialog.selectedHarnessId, null);
            }
            return;
        }
        const fallback = harnesses.find((harness) => harness.externalSessions) ?? null;
        if (fallback !== null) {
            externalSessionsPageLoad(fallback.id, null);
            return;
        }
        externalSessionsReadAbort();
        externalSessionsReloadPending = false;
        if (
            dialog.selectedHarnessId !== null ||
            dialog.loading ||
            dialog.loadingMore ||
            dialog.sessions.length > 0 ||
            dialog.nextCursor !== null ||
            dialog.error !== null
        ) {
            store.setState({
                externalSessionsDialog: {
                    open: true,
                    selectedHarnessId: null,
                    loading: false,
                    loadingMore: false,
                    sessions: NO_EXTERNAL_SESSIONS,
                    nextCursor: null,
                    importingSessionId: null,
                    error: null,
                },
            });
        }
    };

    const checkpointsAdopt = (
        payload: {
            readonly checkpoints: readonly HarnessCheckpointSummary[];
            readonly activeTurnIndex: number;
            readonly activeCheckpointId: string | null;
            readonly canRedo: boolean;
            readonly capabilities?: HarnessAgentCapabilities;
        },
        reconcileDialog: boolean,
    ): boolean => {
        if (disposed) return false;
        const current = store.getState();
        const projectedCheckpoints = payload.checkpoints.map(checkpointProject);
        const checkpoints = referencesPreserve(current.checkpoints, projectedCheckpoints);
        const capabilities =
            payload.capabilities === undefined
                ? current.capabilities
                : valuePreserve(current.capabilities, capabilitiesProject(payload.capabilities));
        if (
            current.checkpoints === checkpoints &&
            current.activeTurnIndex === payload.activeTurnIndex &&
            current.activeCheckpointId === payload.activeCheckpointId &&
            current.canRedo === payload.canRedo &&
            current.capabilities === capabilities
        ) {
            return false;
        }
        // Advance version before reconciling any open dialog so a newly spawned
        // preview captures this baseline instead of self-invalidating.
        checkpointsSseVersion += 1;
        store.setState({
            checkpoints,
            activeTurnIndex: payload.activeTurnIndex,
            activeCheckpointId: payload.activeCheckpointId,
            canRedo: payload.canRedo,
            capabilities,
        });
        if (reconcileDialog) rewindDialogReconcile();
        return true;
    };

    const planAdopt = (raw: HarnessPlanUpdate | null): void => {
        if (disposed) return;
        const current = store.getState();
        const plan = valuePreserve(current.plan, planProject(raw));
        if (current.plan === plan) return;
        store.setState({ plan });
    };

    const diffAdopt = (raw: HarnessTurnDiffUpdate | null): void => {
        if (disposed) return;
        const current = store.getState();
        const diff = valuePreserve(current.diff, diffProject(raw));
        if (current.diff === diff) return;
        store.setState({ diff });
    };

    const sessionSnapshotAdopt = (
        payload: SessionReadPayload,
        baseline: {
            readonly checkpointsVer: number;
            readonly planVer: number;
            readonly diffVer: number;
        },
    ): void => {
        if (disposed) return;
        const current = store.getState();
        const useCheckpoints = baseline.checkpointsVer === checkpointsSseVersion;
        const usePlan = baseline.planVer === planSseVersion;
        const useDiff = baseline.diffVer === diffSseVersion;

        const capabilities = useCheckpoints
            ? valuePreserve(
                  current.capabilities,
                  capabilitiesProject(payload.capabilitiesResponse.capabilities),
              )
            : current.capabilities;
        const checkpoints = useCheckpoints
            ? referencesPreserve(
                  current.checkpoints,
                  payload.checkpointsResponse.checkpoints.map(checkpointProject),
              )
            : current.checkpoints;
        const activeTurnIndex = useCheckpoints
            ? payload.checkpointsResponse.activeTurnIndex
            : current.activeTurnIndex;
        const activeCheckpointId = useCheckpoints
            ? payload.checkpointsResponse.activeCheckpointId
            : current.activeCheckpointId;
        const canRedo = useCheckpoints ? payload.checkpointsResponse.canRedo : current.canRedo;
        const plan = usePlan
            ? valuePreserve(current.plan, planProject(payload.capabilitiesResponse.plan))
            : current.plan;
        const diff = useDiff
            ? valuePreserve(current.diff, diffProject(payload.capabilitiesResponse.diff))
            : current.diff;

        const checkpointsOrCapabilitiesChanged =
            current.capabilities !== capabilities ||
            current.checkpoints !== checkpoints ||
            current.activeTurnIndex !== activeTurnIndex ||
            current.activeCheckpointId !== activeCheckpointId ||
            current.canRedo !== canRedo;

        if (
            !current.loading &&
            !checkpointsOrCapabilitiesChanged &&
            current.plan === plan &&
            current.diff === diff
        ) {
            if (rewindPreviewReloadPending) rewindDialogReconcile();
            return;
        }
        store.setState({
            loading: false,
            capabilities,
            checkpoints,
            activeTurnIndex,
            activeCheckpointId,
            canRedo,
            plan,
            diff,
        });
        if ((useCheckpoints && checkpointsOrCapabilitiesChanged) || rewindPreviewReloadPending) {
            rewindDialogReconcile();
        }
    };

    const harnessesFetch = async (
        signal: AbortSignal,
    ): Promise<readonly HarnessSummary[] | typeof UNSUPPORTED> =>
        happyAgentSyncRead(
            signal,
            async () => {
                try {
                    return (await deps.client.listHarnesses({ signal })).harnesses;
                } catch (error) {
                    if (error instanceof HappyAgentApiError) {
                        if (error.status === 404) return UNSUPPORTED;
                        if (NON_RETRYABLE_HARNESS_LIST_STATUSES.has(error.status)) {
                            return NO_HARNESSES;
                        }
                    }
                    throw error;
                }
            },
            () => undefined,
        );

    const sessionFetch = async (
        sessionId: HappyAgentSessionId,
        signal: AbortSignal,
    ): Promise<SessionReadPayload | typeof AGENT_UNAVAILABLE | undefined> => {
        try {
            return await happyAgentSyncRead(
                signal,
                async () => {
                    try {
                        const [capabilitiesResponse, checkpointsResponse] = await Promise.all([
                            deps.client.getAgentCapabilities(sessionId, { signal }),
                            deps.client.getAgentCheckpoints(sessionId, { signal }),
                        ]);
                        return { capabilitiesResponse, checkpointsResponse };
                    } catch (error) {
                        if (
                            error instanceof HappyAgentApiError &&
                            NON_RETRYABLE_SESSION_STATUSES.has(error.status)
                        ) {
                            return AGENT_UNAVAILABLE;
                        }
                        throw error;
                    }
                },
                () => undefined,
            );
        } catch {
            return undefined;
        }
    };

    const sessionLoad = async (sessionId: HappyAgentSessionId): Promise<void> => {
        if (
            disposed ||
            listeners.size === 0 ||
            !store.getState().supported ||
            focusedSessionId !== sessionId
        ) {
            return;
        }
        sessionAbort();
        const activeSessionController = new AbortController();
        sessionController = activeSessionController;
        const generation = sessionGeneration;
        const baseline = {
            checkpointsVer: checkpointsSseVersion,
            planVer: planSseVersion,
            diffVer: diffSseVersion,
        };
        const current = store.getState();
        if (current.capabilities === null && !current.loading) {
            store.setState({ loading: true });
        }
        if (disposed || activeSessionController.signal.aborted) return;
        const signal =
            followController === undefined
                ? activeSessionController.signal
                : AbortSignal.any([followController.signal, activeSessionController.signal]);
        const result = await sessionFetch(sessionId, signal);
        if (sessionController === activeSessionController) {
            sessionController = undefined;
        }
        if (
            disposed ||
            activeSessionController.signal.aborted ||
            generation !== sessionGeneration ||
            focusedSessionId !== sessionId
        ) {
            return;
        }
        if (result === undefined || result === AGENT_UNAVAILABLE) {
            if (store.getState().loading) store.setState({ loading: false });
            return;
        }
        sessionSnapshotAdopt(result, baseline);
    };

    const reconcile = async (signal: AbortSignal): Promise<void> => {
        const health = await happyAgentSyncRead(
            signal,
            async () => deps.sync.health() ?? (await deps.client.getHealth({ signal })),
            () => undefined,
        );
        if (signal.aborted || disposed) return;
        if (!happyAgentHealthCapability(health, "harnesses")) {
            markUnsupported();
            return;
        }

        const harnessesResult = await harnessesFetch(signal);
        if (signal.aborted || disposed) return;
        if (harnessesResult === UNSUPPORTED) {
            markUnsupported();
            return;
        }
        harnessesAdopt(harnessesResult);
        if (signal.aborted || disposed) return;

        // Launch per-session reads asynchronously so transient per-session retries
        // never block `supported: true`, `harnesses`, or live SSE delivery.
        if (focusedSessionId !== null) {
            void sessionLoad(focusedSessionId);
        }
    };

    const harnessesRefresh = async (signal: AbortSignal): Promise<void> => {
        if (!store.getState().supported) return;
        const result = await harnessesFetch(signal);
        if (signal.aborted || disposed) return;
        if (result === UNSUPPORTED) {
            markUnsupported();
            return;
        }
        harnessesAdopt(result);
    };

    const eventApply = async (event: HappyAgentEvent, signal: AbortSignal): Promise<void> => {
        if (disposed || signal.aborted) return;
        switch (event.type) {
            case "agent.checkpoints.updated":
                if (event.payload.agentId !== focusedSessionId) return;
                if (lastCheckpointsSseCursor !== null && event.cursor <= lastCheckpointsSseCursor) {
                    return;
                }
                lastCheckpointsSseCursor = event.cursor;
                checkpointsAdopt(event.payload, true);
                return;
            case "agent.plan.updated":
                if (event.payload.agentId !== focusedSessionId) return;
                planSseVersion += 1;
                planAdopt(event.payload.plan);
                return;
            case "agent.diff.updated":
                if (event.payload.agentId !== focusedSessionId) return;
                diffSseVersion += 1;
                diffAdopt(event.payload.diff);
                return;
            case "agent.created":
                if (
                    event.payload.agent.id === focusedSessionId &&
                    store.getState().supported &&
                    store.getState().capabilities === null &&
                    sessionController === undefined
                ) {
                    void sessionLoad(focusedSessionId);
                }
                return;
            case "config.updated":
                await harnessesRefresh(signal);
                return;
            default:
                return;
        }
    };

    const follow = async (active: AbortController): Promise<void> => {
        for await (const input of deps.sync.follow({
            signal: active.signal,
            events: [
                "agent.checkpoints.updated",
                "agent.plan.updated",
                "agent.diff.updated",
                "agent.created",
                "config.updated",
            ],
        })) {
            if (active.signal.aborted || disposed) return;
            try {
                if (input.kind === "error") throw input.error;
                if (input.kind === "bootstrap") {
                    lastCheckpointsSseCursor = null;
                    await reconcile(active.signal);
                } else if (input.kind === "reconcile" || input.update.kind === "connected") {
                    await reconcile(active.signal);
                } else if (input.update.kind === "event") {
                    await eventApply(input.update.event, active.signal);
                }
            } catch {
                if (active.signal.aborted || disposed) return;
                // Keep last confirmed state across transient sync failures; next reconnect reconciles.
            }
        }
    };

    const followEnsure = (): void => {
        if (disposed || listeners.size === 0 || followController !== undefined) return;
        const active = new AbortController();
        followController = active;
        void follow(active)
            .catch(() => undefined)
            .finally(() => {
                if (followController === active) followController = undefined;
            });
    };

    const rewindPreviewRun = (
        sessionId: HappyAgentSessionId,
        targetCheckpointId: string | null,
        targetTurnIndex: number,
        scope: HappyAgentHarnessRewindScope,
    ): void => {
        rewindPreviewReloadPending = false;
        previewAbort();
        const supportsDryRun = store.getState().capabilities?.rewind.dryRun === true;
        const activePreviewController = supportsDryRun ? new AbortController() : undefined;
        if (activePreviewController !== undefined) {
            previewController = activePreviewController;
        }
        const currentSessionGen = sessionGeneration;
        const currentPreviewGen = previewGeneration;
        const baselineCheckpointsVer = checkpointsSseVersion;
        store.setState({
            rewindDialog: {
                open: true,
                targetCheckpointId,
                targetTurnIndex,
                scope,
                previewLoading: supportsDryRun,
                preview: null,
                executing: false,
                error: null,
            },
        });
        if (
            activePreviewController === undefined ||
            disposed ||
            activePreviewController.signal.aborted
        ) {
            return;
        }

        const request = rewindRequestBuild(targetCheckpointId, targetTurnIndex, scope, true);

        void deps.client
            .rewindAgent(sessionId, request, { signal: activePreviewController.signal })
            .then(
                (response) => {
                    if (previewController === activePreviewController) {
                        previewController = undefined;
                    }
                    if (
                        disposed ||
                        activePreviewController.signal.aborted ||
                        currentSessionGen !== sessionGeneration ||
                        currentPreviewGen !== previewGeneration
                    ) {
                        return;
                    }
                    const current = store.getState().rewindDialog;
                    if (!current.open || current.executing) return;
                    if (baselineCheckpointsVer !== checkpointsSseVersion) {
                        rewindDialogReconcile();
                        return;
                    }
                    if (cursorAllowsHttpAdopt(response.cursor)) {
                        checkpointsAdopt(response, false);
                    }
                    if (
                        disposed ||
                        activePreviewController.signal.aborted ||
                        currentSessionGen !== sessionGeneration ||
                        currentPreviewGen !== previewGeneration
                    ) {
                        return;
                    }
                    const settled = store.getState().rewindDialog;
                    if (!settled.open || settled.executing) return;
                    store.setState({
                        rewindDialog: {
                            ...settled,
                            previewLoading: false,
                            preview: rewindPreviewProject(response.result),
                            error: null,
                        },
                    });
                },
                (error: unknown) => {
                    if (previewController === activePreviewController) {
                        previewController = undefined;
                    }
                    if (
                        disposed ||
                        activePreviewController.signal.aborted ||
                        currentSessionGen !== sessionGeneration ||
                        currentPreviewGen !== previewGeneration
                    ) {
                        return;
                    }
                    const current = store.getState().rewindDialog;
                    if (!current.open || current.executing) return;
                    if (baselineCheckpointsVer !== checkpointsSseVersion) {
                        rewindDialogReconcile();
                        return;
                    }
                    store.setState({
                        rewindDialog: {
                            ...current,
                            previewLoading: false,
                            preview: null,
                            error: happyAgentUserError(error).message,
                        },
                    });
                },
            );
    };

    const externalSessionsPageLoad = (harnessId: string, cursor: string | null): void => {
        const loadingMore = cursor !== null;
        let activeListController: AbortController;
        let readGen: number;
        let dialogGen: number;
        if (!loadingMore) {
            externalSessionsReloadPending = false;
            externalSessionsReadAbort();
            activeListController = new AbortController();
            externalSessionsController = activeListController;
            readGen = externalSessionsReadGeneration;
            dialogGen = externalSessionsDialogGeneration;
            store.setState({
                externalSessionsDialog: {
                    open: true,
                    selectedHarnessId: harnessId,
                    loading: true,
                    loadingMore: false,
                    sessions: NO_EXTERNAL_SESSIONS,
                    nextCursor: null,
                    importingSessionId: null,
                    error: null,
                },
            });
        } else {
            const current = store.getState().externalSessionsDialog;
            if (
                !current.open ||
                current.selectedHarnessId !== harnessId ||
                current.importingSessionId !== null
            ) {
                return;
            }
            externalSessionsReadAbort();
            activeListController = new AbortController();
            externalSessionsController = activeListController;
            readGen = externalSessionsReadGeneration;
            dialogGen = externalSessionsDialogGeneration;
            store.setState({
                externalSessionsDialog: {
                    ...current,
                    loadingMore: true,
                    error: null,
                },
            });
        }
        if (disposed || activeListController.signal.aborted) return;

        const query: ListExternalHarnessSessionsQuery = {
            ...(focusedWorkspaceCwd === null ? {} : { cwd: focusedWorkspaceCwd }),
            ...(cursor === null ? {} : { cursor }),
        };

        void deps.client
            .listExternalHarnessSessions(harnessId, query, { signal: activeListController.signal })
            .then(
                (response) => {
                    if (externalSessionsController === activeListController) {
                        externalSessionsController = undefined;
                    }
                    if (
                        disposed ||
                        activeListController.signal.aborted ||
                        readGen !== externalSessionsReadGeneration ||
                        dialogGen !== externalSessionsDialogGeneration
                    ) {
                        return;
                    }
                    const current = store.getState().externalSessionsDialog;
                    if (!current.open || current.selectedHarnessId !== harnessId) return;
                    const projected = response.sessions.map(externalSessionProject);
                    let sessions: readonly HappyAgentHarnessExternalSession[];
                    if (!loadingMore) {
                        sessions = referencesPreserve(current.sessions, projected);
                    } else {
                        const seen = new Set(current.sessions.map((item) => item.id));
                        const appended = projected.filter((item) => {
                            if (seen.has(item.id)) return false;
                            seen.add(item.id);
                            return true;
                        });
                        sessions =
                            appended.length === 0
                                ? current.sessions
                                : [...current.sessions, ...appended];
                    }
                    store.setState({
                        externalSessionsDialog: {
                            ...current,
                            loading: false,
                            loadingMore: false,
                            sessions,
                            nextCursor: response.nextCursor,
                            error: null,
                        },
                    });
                },
                (error: unknown) => {
                    if (externalSessionsController === activeListController) {
                        externalSessionsController = undefined;
                    }
                    if (
                        disposed ||
                        activeListController.signal.aborted ||
                        readGen !== externalSessionsReadGeneration ||
                        dialogGen !== externalSessionsDialogGeneration
                    ) {
                        return;
                    }
                    const current = store.getState().externalSessionsDialog;
                    if (!current.open || current.selectedHarnessId !== harnessId) return;
                    store.setState({
                        externalSessionsDialog: {
                            ...current,
                            loading: false,
                            loadingMore: false,
                            error: happyAgentUserError(error).message,
                        },
                    });
                },
            );
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            followEnsure();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (disposed || listeners.size !== 0) return;
                followController?.abort();
                followController = undefined;
                sessionAbort();
                previewAbort();
                // Abort only list reads on unsubscribe; preserve dialog/import lifetime
                // so an in-flight importExternalHarnessSession still settles cleanly.
                externalSessionsReadAbort();
                const current = store.getState();
                if (current.rewindDialog.open && current.rewindDialog.previewLoading) {
                    rewindPreviewReloadPending = true;
                }
                if (
                    current.externalSessionsDialog.open &&
                    current.externalSessionsDialog.loading &&
                    current.externalSessionsDialog.importingSessionId === null
                ) {
                    externalSessionsReloadPending = true;
                }
                const nextRewindDialog =
                    current.rewindDialog.open && current.rewindDialog.previewLoading
                        ? { ...current.rewindDialog, previewLoading: false }
                        : current.rewindDialog;
                const nextExternalDialog =
                    current.externalSessionsDialog.open &&
                    (current.externalSessionsDialog.loading ||
                        current.externalSessionsDialog.loadingMore)
                        ? {
                              ...current.externalSessionsDialog,
                              loading: false,
                              loadingMore: false,
                          }
                        : current.externalSessionsDialog;
                if (
                    current.loading ||
                    nextRewindDialog !== current.rewindDialog ||
                    nextExternalDialog !== current.externalSessionsDialog
                ) {
                    store.setState({
                        loading: false,
                        rewindDialog: nextRewindDialog,
                        externalSessionsDialog: nextExternalDialog,
                    });
                }
            };
        },
        sessionFocus(sessionId, workspaceId, workspaceCwd) {
            if (disposed) return;
            const nextWorkspaceId =
                workspaceId === undefined ? focusedWorkspaceId : normalizeNonEmpty(workspaceId);
            const nextWorkspaceCwd =
                workspaceCwd === undefined ? focusedWorkspaceCwd : normalizeNonEmpty(workspaceCwd);
            const workspaceChanged =
                nextWorkspaceId !== focusedWorkspaceId || nextWorkspaceCwd !== focusedWorkspaceCwd;
            focusedWorkspaceId = nextWorkspaceId;
            focusedWorkspaceCwd = nextWorkspaceCwd;

            if (sessionId !== focusedSessionId) {
                focusedSessionId = sessionId;
                sessionGeneration += 1;
                rewindExecutionGeneration += 1;
                checkpointsSseVersion = 0;
                planSseVersion = 0;
                diffSseVersion = 0;
                lastCheckpointsSseCursor = null;
                rewindPreviewReloadPending = false;
                rewindPendingKey = undefined;
                redoPendingKey = undefined;
                forkPendingKey = undefined;
                sessionAbort();
                previewAbort();

                const willLoad =
                    sessionId !== null && listeners.size > 0 && store.getState().supported;
                store.setState({
                    sessionId,
                    loading: willLoad,
                    capabilities: null,
                    checkpoints: NO_CHECKPOINTS,
                    activeTurnIndex: -1,
                    activeCheckpointId: null,
                    canRedo: false,
                    plan: null,
                    diff: null,
                    redoPending: false,
                    forkPending: false,
                    actionError: null,
                    rewindDialog: REWIND_DIALOG_CLOSED,
                });
                if (willLoad) void sessionLoad(sessionId);
            }

            if (disposed) return;
            if (
                workspaceChanged &&
                focusedWorkspaceId === nextWorkspaceId &&
                focusedWorkspaceCwd === nextWorkspaceCwd
            ) {
                const current = store.getState();
                const dialog = current.externalSessionsDialog;
                if (dialog.open && dialog.importingSessionId === null) {
                    if (
                        listeners.size > 0 &&
                        current.supported &&
                        dialog.selectedHarnessId !== null
                    ) {
                        externalSessionsPageLoad(dialog.selectedHarnessId, null);
                    } else {
                        externalSessionsReadAbort();
                        if (dialog.selectedHarnessId !== null) {
                            externalSessionsReloadPending = true;
                        }
                        if (
                            dialog.loading ||
                            dialog.loadingMore ||
                            dialog.sessions.length > 0 ||
                            dialog.nextCursor !== null ||
                            dialog.error !== null
                        ) {
                            store.setState({
                                externalSessionsDialog: {
                                    ...dialog,
                                    loading: false,
                                    loadingMore: false,
                                    sessions: NO_EXTERNAL_SESSIONS,
                                    nextCursor: null,
                                    error: null,
                                },
                            });
                        }
                    }
                }
            }
        },
        planExpandedToggle() {
            if (disposed) return;
            store.setState((state) => ({ planExpanded: !state.planExpanded }));
        },
        rewindDialogOpen(checkpointId) {
            const state = store.getState();
            if (
                disposed ||
                !state.supported ||
                state.sessionId === null ||
                state.activeTurnIndex < 0 ||
                state.capabilities === null ||
                (!state.capabilities.rewind.conversation && !state.capabilities.rewind.files) ||
                (state.rewindDialog.open && state.rewindDialog.executing)
            ) {
                return;
            }
            const target = rewindTargetResolve(state, checkpointId);
            if (target === null) return;
            const allowed = rewindAllowedScopesForTarget(state, target.targetCheckpointId);
            if (!allowed.conversation && !allowed.files) return;
            const scope = rewindBestScope(allowed);
            rewindPreviewRun(
                state.sessionId,
                target.targetCheckpointId,
                target.targetTurnIndex,
                scope,
            );
        },
        rewindDialogClose() {
            if (disposed) return;
            const current = store.getState().rewindDialog;
            if (!current.open || current.executing) return;
            previewAbort();
            rewindPreviewReloadPending = false;
            rewindPendingKey = undefined;
            store.setState({ rewindDialog: REWIND_DIALOG_CLOSED });
        },
        rewindTargetSelect(checkpointId, turnIndex) {
            const state = store.getState();
            const dialog = state.rewindDialog;
            if (
                disposed ||
                !state.supported ||
                state.sessionId === null ||
                state.activeTurnIndex < 0 ||
                !dialog.open ||
                dialog.executing
            ) {
                return;
            }
            if (checkpointId === null) {
                if (turnIndex !== -1) return;
            } else {
                const checkpoint = state.checkpoints.find((entry) => entry.id === checkpointId);
                if (
                    checkpoint === undefined ||
                    checkpoint.turnIndex !== turnIndex ||
                    (!checkpoint.canRewindConversation && !checkpoint.canRewindFiles)
                ) {
                    return;
                }
            }
            if (dialog.targetCheckpointId === checkpointId && dialog.targetTurnIndex === turnIndex)
                return;
            const allowed = rewindAllowedScopesForTarget(state, checkpointId);
            if (!allowed.conversation && !allowed.files) return;
            const scope = rewindClampScope(dialog.scope, allowed);
            rewindPreviewRun(state.sessionId, checkpointId, turnIndex, scope);
        },
        rewindScopeUpdate(scope) {
            const state = store.getState();
            const dialog = state.rewindDialog;
            if (
                disposed ||
                !state.supported ||
                state.sessionId === null ||
                state.activeTurnIndex < 0 ||
                !dialog.open ||
                dialog.executing
            ) {
                return;
            }
            const allowed = rewindAllowedScopesForTarget(state, dialog.targetCheckpointId);
            if (!allowed.conversation && !allowed.files) return;
            const nextScope = rewindClampScope(scope, allowed);
            if (nextScope === dialog.scope) return;
            rewindPreviewRun(
                state.sessionId,
                dialog.targetCheckpointId,
                dialog.targetTurnIndex,
                nextScope,
            );
        },
        rewindExecute() {
            const state = store.getState();
            const dialog = state.rewindDialog;
            if (
                disposed ||
                !state.supported ||
                state.sessionId === null ||
                state.redoPending ||
                !dialog.open ||
                dialog.executing
            ) {
                return;
            }
            previewAbort();
            rewindPreviewReloadPending = false;
            const sessionId = state.sessionId;
            const generation = sessionGeneration;
            const executionGen = ++rewindExecutionGeneration;
            const targetKey = `${sessionId}:${dialog.targetCheckpointId ?? String(dialog.targetTurnIndex)}:${dialog.scope}`;
            const pendingKey = mutationIdReuse(rewindPendingKey, targetKey);
            rewindPendingKey = pendingKey;
            const request = rewindRequestBuild(
                dialog.targetCheckpointId,
                dialog.targetTurnIndex,
                dialog.scope,
                false,
                pendingKey.mutationId,
            );
            store.setState({
                actionError: null,
                rewindDialog: {
                    ...dialog,
                    previewLoading: false,
                    executing: true,
                    error: null,
                },
            });
            if (
                disposed ||
                generation !== sessionGeneration ||
                executionGen !== rewindExecutionGeneration
            ) {
                return;
            }
            void deps.client.rewindAgent(sessionId, request).then(
                (response) => {
                    if (
                        disposed ||
                        generation !== sessionGeneration ||
                        executionGen !== rewindExecutionGeneration
                    ) {
                        return;
                    }
                    if (cursorAllowsHttpAdopt(response.cursor)) {
                        if (response.result.ok) {
                            lastCheckpointsSseCursor = response.cursor;
                        }
                        if (!checkpointsAdopt(response, false) && response.result.ok) {
                            checkpointsSseVersion += 1;
                        }
                    }
                    if (
                        disposed ||
                        generation !== sessionGeneration ||
                        executionGen !== rewindExecutionGeneration
                    ) {
                        return;
                    }
                    if (response.result.ok) {
                        rewindPendingKey = undefined;
                        store.setState({
                            actionError: null,
                            rewindDialog: REWIND_DIALOG_CLOSED,
                        });
                        return;
                    }
                    const currentDialog = store.getState().rewindDialog;
                    const message = response.result.error ?? "Rewind could not be completed.";
                    if (currentDialog.open) {
                        store.setState({
                            rewindDialog: {
                                ...currentDialog,
                                executing: false,
                                error: message,
                            },
                        });
                    } else {
                        store.setState({ actionError: message });
                    }
                },
                (error: unknown) => {
                    if (
                        disposed ||
                        generation !== sessionGeneration ||
                        executionGen !== rewindExecutionGeneration
                    ) {
                        return;
                    }
                    const message = happyAgentUserError(error).message;
                    const currentDialog = store.getState().rewindDialog;
                    if (currentDialog.open) {
                        store.setState({
                            rewindDialog: {
                                ...currentDialog,
                                executing: false,
                                error: message,
                            },
                        });
                    } else {
                        store.setState({ actionError: message });
                    }
                },
            );
        },
        redoExecute() {
            const state = store.getState();
            if (
                disposed ||
                !state.supported ||
                state.sessionId === null ||
                state.redoPending ||
                !state.canRedo ||
                (state.rewindDialog.open && state.rewindDialog.executing)
            ) {
                return;
            }
            const sessionId = state.sessionId;
            const generation = sessionGeneration;
            const targetKey = `${sessionId}:${state.activeCheckpointId ?? String(state.activeTurnIndex)}`;
            const pendingKey = mutationIdReuse(redoPendingKey, targetKey);
            redoPendingKey = pendingKey;
            store.setState({ redoPending: true, actionError: null });
            if (disposed || generation !== sessionGeneration) return;
            void deps.client.redoAgent(sessionId, { mutationId: pendingKey.mutationId }).then(
                (response) => {
                    if (disposed || generation !== sessionGeneration) return;
                    if (cursorAllowsHttpAdopt(response.cursor)) {
                        if (response.result.ok) {
                            lastCheckpointsSseCursor = response.cursor;
                        }
                        if (!checkpointsAdopt(response, true) && response.result.ok) {
                            checkpointsSseVersion += 1;
                        }
                    }
                    if (disposed || generation !== sessionGeneration) return;
                    if (response.result.ok) {
                        redoPendingKey = undefined;
                        store.setState({ redoPending: false, actionError: null });
                        return;
                    }
                    store.setState({
                        redoPending: false,
                        actionError: response.result.error ?? "Redo could not be completed.",
                    });
                },
                (error: unknown) => {
                    if (disposed || generation !== sessionGeneration) return;
                    store.setState({
                        redoPending: false,
                        actionError: happyAgentUserError(error).message,
                    });
                },
            );
        },
        forkExecute(upToCheckpointId) {
            const state = store.getState();
            if (
                disposed ||
                !state.supported ||
                state.sessionId === null ||
                state.forkPending ||
                state.capabilities?.fork !== true
            ) {
                return;
            }
            if (upToCheckpointId !== undefined) {
                if (upToCheckpointId.trim() === "") return;
                const checkpoint = state.checkpoints.find((entry) => entry.id === upToCheckpointId);
                if (checkpoint !== undefined && !checkpoint.canFork) return;
            }
            const sessionId = state.sessionId;
            const generation = sessionGeneration;
            const targetKey = `${sessionId}:${upToCheckpointId ?? ""}`;
            const pendingKey = mutationIdReuse(forkPendingKey, targetKey);
            forkPendingKey = pendingKey;
            store.setState({ forkPending: true, actionError: null });
            if (disposed || generation !== sessionGeneration) return;
            void deps.client
                .forkAgent(sessionId, {
                    mutationId: pendingKey.mutationId,
                    ...(upToCheckpointId === undefined ? {} : { upToCheckpointId }),
                })
                .then(
                    (response) => {
                        if (disposed || generation !== sessionGeneration) return;
                        forkPendingKey = undefined;
                        store.setState({ forkPending: false, actionError: null });
                        if (disposed || generation !== sessionGeneration) return;
                        deps.onSessionOpen?.(
                            response.agent.id as HappyAgentSessionId,
                            response.agent.workspaceId as HappyAgentGroupId,
                        );
                    },
                    (error: unknown) => {
                        if (disposed || generation !== sessionGeneration) return;
                        store.setState({
                            forkPending: false,
                            actionError: happyAgentUserError(error).message,
                        });
                    },
                );
        },
        externalSessionsDialogOpen() {
            const state = store.getState();
            if (disposed || !state.supported) return;
            if (
                state.externalSessionsDialog.open &&
                state.externalSessionsDialog.importingSessionId !== null
            ) {
                return;
            }
            const defaultHarness =
                state.harnesses.find((harness) => harness.externalSessions) ?? null;
            if (defaultHarness === null) {
                externalSessionsReadAbort();
                store.setState({
                    externalSessionsDialog: {
                        open: true,
                        selectedHarnessId: null,
                        loading: false,
                        loadingMore: false,
                        sessions: NO_EXTERNAL_SESSIONS,
                        nextCursor: null,
                        importingSessionId: null,
                        error: null,
                    },
                });
                return;
            }
            externalSessionsPageLoad(defaultHarness.id, null);
        },
        externalSessionsDialogClose() {
            if (disposed) return;
            const current = store.getState().externalSessionsDialog;
            if (!current.open || current.importingSessionId !== null) return;
            externalSessionsDialogReset();
            store.setState({ externalSessionsDialog: EXTERNAL_SESSIONS_DIALOG_CLOSED });
        },
        externalSessionsHarnessSelect(harnessId) {
            const state = store.getState();
            const dialog = state.externalSessionsDialog;
            if (
                disposed ||
                !state.supported ||
                !dialog.open ||
                dialog.importingSessionId !== null ||
                dialog.selectedHarnessId === harnessId
            ) {
                return;
            }
            const valid = state.harnesses.some(
                (harness) => harness.id === harnessId && harness.externalSessions,
            );
            if (!valid) return;
            externalSessionsPageLoad(harnessId, null);
        },
        externalSessionsLoadMore() {
            const state = store.getState();
            const dialog = state.externalSessionsDialog;
            if (
                disposed ||
                !state.supported ||
                !dialog.open ||
                dialog.selectedHarnessId === null ||
                dialog.importingSessionId !== null ||
                dialog.loading ||
                dialog.loadingMore ||
                dialog.nextCursor === null
            ) {
                return;
            }
            externalSessionsPageLoad(dialog.selectedHarnessId, dialog.nextCursor);
        },
        externalSessionImport(sessionId) {
            const state = store.getState();
            const dialog = state.externalSessionsDialog;
            if (
                disposed ||
                !state.supported ||
                !dialog.open ||
                dialog.selectedHarnessId === null ||
                dialog.importingSessionId !== null
            ) {
                return;
            }
            externalSessionsReadAbort();
            const harnessId = dialog.selectedHarnessId;
            const dialogGen = externalSessionsDialogGeneration;
            const targetKey = `${harnessId}:${sessionId}:${focusedWorkspaceId ?? ""}:${focusedWorkspaceCwd ?? ""}`;
            const pendingKey = mutationIdReuse(importPendingKey, targetKey);
            importPendingKey = pendingKey;
            const request: ImportExternalHarnessSessionRequest = {
                mutationId: pendingKey.mutationId,
                ...(focusedWorkspaceId !== null
                    ? { workspaceId: focusedWorkspaceId }
                    : focusedWorkspaceCwd !== null
                      ? { cwd: focusedWorkspaceCwd }
                      : {}),
            };
            store.setState({
                externalSessionsDialog: {
                    ...dialog,
                    loading: false,
                    loadingMore: false,
                    importingSessionId: sessionId,
                    error: null,
                },
            });
            if (disposed || dialogGen !== externalSessionsDialogGeneration) return;
            void deps.client.importExternalHarnessSession(harnessId, sessionId, request).then(
                (response) => {
                    if (disposed || dialogGen !== externalSessionsDialogGeneration) return;
                    externalSessionsDialogReset();
                    store.setState({ externalSessionsDialog: EXTERNAL_SESSIONS_DIALOG_CLOSED });
                    if (disposed) return;
                    deps.onSessionOpen?.(
                        response.agent.id as HappyAgentSessionId,
                        response.agent.workspaceId as HappyAgentGroupId,
                    );
                },
                (error: unknown) => {
                    if (disposed || dialogGen !== externalSessionsDialogGeneration) return;
                    const current = store.getState().externalSessionsDialog;
                    if (!current.open) return;
                    store.setState({
                        externalSessionsDialog: {
                            ...current,
                            importingSessionId: null,
                            error: happyAgentUserError(error).message,
                        },
                    });
                },
            );
        },
        actionErrorClear() {
            if (disposed || store.getState().actionError === null) return;
            store.setState({ actionError: null });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            sessionGeneration += 1;
            rewindExecutionGeneration += 1;
            followController?.abort();
            followController = undefined;
            sessionAbort();
            previewAbort();
            rewindPreviewReloadPending = false;
            externalSessionsDialogReset();
            listeners.clear();
        },
    };
}

/** Inert harness store for fixtures, Blueprints, and offline/unbacked stubs. */
export const happyAgentHarnessStoreNoop: HappyAgentHarnessStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    sessionFocus: () => undefined,
    planExpandedToggle: () => undefined,
    rewindDialogOpen: () => undefined,
    rewindDialogClose: () => undefined,
    rewindTargetSelect: () => undefined,
    rewindScopeUpdate: () => undefined,
    rewindExecute: () => undefined,
    redoExecute: () => undefined,
    forkExecute: () => undefined,
    externalSessionsDialogOpen: () => undefined,
    externalSessionsDialogClose: () => undefined,
    externalSessionsHarnessSelect: () => undefined,
    externalSessionsLoadMore: () => undefined,
    externalSessionImport: () => undefined,
    actionErrorClear: () => undefined,
    [Symbol.dispose]: () => undefined,
};
