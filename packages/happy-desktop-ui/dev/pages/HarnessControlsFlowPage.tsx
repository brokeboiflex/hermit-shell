import { useState, type ReactNode } from "react";
import { agentAuthor, happyAgentOwnerAuthor, type ComposerSnapshot } from "happy-desktop-state";
import { ComposerFooterBar, ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { HarnessActionBar } from "../../src/HarnessActionBar";
import { HarnessDialogContainedContext } from "../../src/HarnessDialogFrame";
import {
    HarnessExternalSessionsDialog,
    type HarnessExternalSessionHarnessOption,
    type HarnessExternalSessionItem,
} from "../../src/HarnessExternalSessionsDialog";
import { HarnessPlanCard, type HarnessPlanCardEntry } from "../../src/HarnessPlanCard";
import {
    HarnessRewindDialog,
    type HarnessRewindCheckpointOption,
    type HarnessRewindPreview,
    type HarnessRewindScope,
} from "../../src/HarnessRewindDialog";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { conversationEntries } from "./happyAgentChatFixtures";

/** The page plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-046";

const noop = () => undefined;

const WINDOW_DEFAULT = { width: 1100, height: 760 } as const;
const WINDOW_MINIMUM = { width: 720, height: 640 } as const;

/** Pinned clock so relative session timestamps are screenshot-deterministic. */
const NOW = Date.UTC(2026, 9, 19, 21, 5);

const TRANSCRIPT = conversationEntries.slice(0, 6);

const COMPOSER: ComposerSnapshot = {
    agentUserIds: [],
    attachments: [],
    capabilities: { commands: [], mentions: false, shellMode: false },
    focused: false,
    mentionCandidates: [],
    revision: 0,
    scopeId: "harness-controls-flow",
    submission: { status: "idle" },
    text: "",
};

const PLAN_ENTRIES: readonly HarnessPlanCardEntry[] = [
    {
        id: "step-1",
        content: "Audit token refresh locking and identify concurrent rotation paths",
        status: "completed",
    },
    {
        id: "step-2",
        content: "Replace non-atomic tryLock with a bounded blocking mutex in refresh.ts",
        status: "completed",
    },
    {
        id: "step-3",
        content: "Record per-turn workspace checkpoints before applying file edits",
        status: "in_progress",
        priority: "high",
    },
    {
        id: "step-4",
        content: "Run end-to-end verification across rewind, redo, and session fork flows",
        status: "pending",
    },
];

const REWIND_CHECKPOINTS: readonly HarnessRewindCheckpointOption[] = [
    {
        id: "ckpt-1",
        turnIndex: 0,
        canRewindConversation: true,
        canRewindFiles: true,
        fileCoverage: "workspace_snapshot",
    },
    {
        id: "ckpt-2",
        turnIndex: 1,
        canRewindConversation: true,
        canRewindFiles: true,
        fileCoverage: "workspace_snapshot",
    },
    {
        id: "ckpt-3",
        turnIndex: 2,
        canRewindConversation: true,
        canRewindFiles: true,
        fileCoverage: "workspace_snapshot",
    },
];

const REWIND_PREVIEW_SNAPSHOT: HarnessRewindPreview = {
    canRewind: true,
    filesChanged: ["src/auth/refresh.ts", "src/auth/backoff.ts", "src/session/checkpoints.ts"],
    insertions: 42,
    deletions: 18,
    skippedLinks: 1,
    fileCoverage: "workspace_snapshot",
    error: null,
};

const REWIND_CHECKPOINTS_MINIMUM: readonly HarnessRewindCheckpointOption[] = [
    {
        id: "min-ckpt-1",
        turnIndex: 0,
        canRewindConversation: true,
        canRewindFiles: true,
        fileCoverage: "harness_tracked_tools",
    },
    {
        id: "min-ckpt-2",
        turnIndex: 1,
        canRewindConversation: true,
        canRewindFiles: true,
        fileCoverage: "harness_tracked_tools",
    },
    {
        id: "min-ckpt-3",
        turnIndex: 2,
        canRewindConversation: true,
        canRewindFiles: true,
        fileCoverage: "harness_tracked_tools",
    },
    {
        id: "min-ckpt-4",
        turnIndex: 3,
        canRewindConversation: true,
        canRewindFiles: true,
        fileCoverage: "harness_tracked_tools",
    },
    {
        id: "min-ckpt-5",
        turnIndex: 4,
        canRewindConversation: true,
        canRewindFiles: false,
        fileCoverage: "none",
    },
];

const REWIND_PREVIEW_TRACKED: HarnessRewindPreview = {
    canRewind: true,
    filesChanged: [
        "packages/happy-agent/sources/session/checkpointStore.ts",
        "packages/happy-agent/sources/session/rewindExecutor.ts",
        "packages/happy-desktop-ui/src/HarnessPlanCard.tsx",
        "packages/happy-desktop-ui/src/HarnessActionBar.tsx",
        "packages/happy-desktop-ui/src/HarnessRewindDialog.tsx",
        "packages/happy-desktop-ui/src/HarnessExternalSessionsDialog.tsx",
    ],
    insertions: 184,
    deletions: 29,
    skippedLinks: 2,
    fileCoverage: "harness_tracked_tools",
    error: null,
};

const EXTERNAL_HARNESSES: readonly HarnessExternalSessionHarnessOption[] = [
    { id: "claude-code", name: "Claude Code" },
    { id: "codex", name: "Codex" },
];

const EXTERNAL_SESSIONS_BY_HARNESS: Readonly<
    Record<string, readonly HarnessExternalSessionItem[]>
> = {
    "claude-code": [
        {
            id: "ext-cc-01",
            title: "Refactor auth refresh mutex and checkpoint rollback",
            cwd: "/Users/developer/workspace/hermit-agent",
            updatedAt: NOW - 12 * 60_000,
            createdAt: NOW - 95 * 60_000,
            messageCount: 18,
        },
        {
            id: "ext-cc-02",
            title: "Investigate flaky WebSocket reconnect under sleep wake",
            cwd: "/Users/developer/workspace/hermit.bot/packages/happy-desktop-state",
            updatedAt: NOW - 3 * 3_600_000,
            createdAt: NOW - 5 * 3_600_000,
            messageCount: 9,
        },
        {
            id: "ext-cc-03",
            title: "Prepare CalVer release notes for desktop preview build",
            cwd: "/Users/developer/workspace/hermit.bot",
            updatedAt: NOW - 2 * 86_400_000,
            createdAt: NOW - 3 * 86_400_000,
            messageCount: 24,
        },
        {
            id: "ext-cc-04",
            title: null,
            cwd: "/Users/developer/workspace/scratch/protocol-bench",
            updatedAt: NOW - 6 * 86_400_000,
            createdAt: NOW - 6 * 86_400_000,
            messageCount: 1,
        },
    ],
    codex: [
        {
            id: "ext-cx-01",
            title: "Add dry-run diff stats to workspace snapshot rewind",
            cwd: "/Users/developer/workspace/hermit-agent",
            updatedAt: NOW - 45 * 60_000,
            createdAt: NOW - 2 * 3_600_000,
            messageCount: 14,
        },
        {
            id: "ext-cx-02",
            title: "Verify cursor pagination for external harness sessions",
            cwd: "/Users/developer/workspace/hermit-agent/packages/happy-agent",
            updatedAt: NOW - 19 * 3_600_000,
            createdAt: NOW - 22 * 3_600_000,
            messageCount: 6,
        },
    ],
};

function HarnessConversationFrame(props: {
    readonly conversationId: string;
    readonly mode: "light" | "dark";
    readonly planExpanded?: boolean;
    readonly onPlanToggle?: () => void;
    readonly onRewind?: () => void;
    readonly onImportSessions?: () => void;
    readonly overlay?: ReactNode;
}) {
    return (
        <ThemeScope mode={props.mode}>
            <div className="relative flex size-full bg-background text-foreground">
                <ConversationView
                    activityTreatment="focused"
                    agentAuthor={agentAuthor}
                    conversationId={props.conversationId}
                    dock={
                        <ConversationDock
                            composer={COMPOSER}
                            composerFooterControl={
                                <ComposerFooterBar
                                    leading={
                                        <HarnessActionBar
                                            canFork
                                            canImportSessions
                                            canRedo
                                            canRewind
                                            onFork={noop}
                                            onImportSessions={props.onImportSessions ?? noop}
                                            onRedo={noop}
                                            onRewind={props.onRewind ?? noop}
                                        />
                                    }
                                    note="Turn 3 checkpoint ready"
                                />
                            }
                            composerPlaceholder="Message Hermit…"
                            onAbort={noop}
                            onComposerSend={noop}
                            onComposerValueChange={noop}
                        />
                    }
                    entries={TRANSCRIPT}
                    motion="calm-typed"
                    notice={
                        <HarnessPlanCard
                            entries={PLAN_ENTRIES}
                            expanded={props.planExpanded ?? true}
                            explanation="Refactor auth token refresh and checkpoint rewind"
                            onToggleExpanded={props.onPlanToggle ?? noop}
                        />
                    }
                    overlay={props.overlay}
                    style={{ flex: "1 1 auto", minWidth: 0 }}
                    subtitle="~/Developer/hermit-agent"
                    title="Token rotation race"
                    viewerId={happyAgentOwnerAuthor.id}
                />
            </div>
        </ThemeScope>
    );
}

function PlanAndActionsScreen(props: { readonly id: string; readonly mode: "light" | "dark" }) {
    const [planExpanded, setPlanExpanded] = useState(true);
    const [openDialog, setOpenDialog] = useState<"rewind" | "import" | null>(null);
    const [scope, setScope] = useState<HarnessRewindScope>("both");
    const [target, setTarget] = useState<{
        readonly id: string | null;
        readonly turnIndex: number;
    }>({ id: "ckpt-2", turnIndex: 1 });
    const [selectedHarnessId, setSelectedHarnessId] = useState("claude-code");

    return (
        <HarnessConversationFrame
            conversationId={props.id}
            mode={props.mode}
            onImportSessions={() => setOpenDialog("import")}
            onPlanToggle={() => setPlanExpanded((current) => !current)}
            onRewind={() => setOpenDialog("rewind")}
            overlay={
                openDialog === "rewind" ? (
                    <HarnessRewindDialog
                        allowedScopes={{ conversation: true, files: true }}
                        canRewindBeforeTurnZero
                        checkpoints={REWIND_CHECKPOINTS}
                        error={null}
                        executing={false}
                        onClose={() => setOpenDialog(null)}
                        onConfirm={() => setOpenDialog(null)}
                        onSelectScope={setScope}
                        onSelectTarget={(checkpointId, turnIndex) =>
                            setTarget({ id: checkpointId, turnIndex })
                        }
                        preview={REWIND_PREVIEW_SNAPSHOT}
                        previewLoading={false}
                        scope={scope}
                        targetCheckpointId={target.id}
                        targetTurnIndex={target.turnIndex}
                    />
                ) : openDialog === "import" ? (
                    <HarnessExternalSessionsDialog
                        error={null}
                        harnesses={EXTERNAL_HARNESSES}
                        hasMore
                        importingSessionId={null}
                        loading={false}
                        loadingMore={false}
                        now={NOW}
                        onClose={() => setOpenDialog(null)}
                        onImport={() => setOpenDialog(null)}
                        onLoadMore={noop}
                        onSelectHarness={setSelectedHarnessId}
                        selectedHarnessId={selectedHarnessId}
                        sessions={EXTERNAL_SESSIONS_BY_HARNESS[selectedHarnessId] ?? []}
                    />
                ) : undefined
            }
            planExpanded={planExpanded}
        />
    );
}

function RewindDialogScreen(props: {
    readonly id: string;
    readonly mode: "light" | "dark";
    readonly checkpoints: readonly HarnessRewindCheckpointOption[];
    readonly initialTargetId: string;
    readonly initialTurnIndex: number;
    readonly preview: HarnessRewindPreview;
}) {
    const [scope, setScope] = useState<HarnessRewindScope>("both");
    const [target, setTarget] = useState<{
        readonly id: string | null;
        readonly turnIndex: number;
    }>({ id: props.initialTargetId, turnIndex: props.initialTurnIndex });

    const selectedCheckpoint =
        target.id === null ? undefined : props.checkpoints.find((entry) => entry.id === target.id);
    const allowedScopes =
        selectedCheckpoint === undefined
            ? { conversation: true, files: true }
            : {
                  conversation: selectedCheckpoint.canRewindConversation,
                  files: selectedCheckpoint.canRewindFiles,
              };
    const effectiveScope: HarnessRewindScope =
        scope === "both" && allowedScopes.conversation && allowedScopes.files
            ? "both"
            : scope === "files" && allowedScopes.files
              ? "files"
              : allowedScopes.conversation
                ? "conversation"
                : "files";

    return (
        <HarnessConversationFrame
            conversationId={props.id}
            mode={props.mode}
            overlay={
                <HarnessDialogContainedContext value={true}>
                    <HarnessRewindDialog
                        allowedScopes={allowedScopes}
                        canRedoAfterRewind
                        canRewindBeforeTurnZero
                        checkpoints={props.checkpoints}
                        error={null}
                        executing={false}
                        onClose={noop}
                        onConfirm={noop}
                        onSelectScope={setScope}
                        onSelectTarget={(checkpointId, turnIndex) =>
                            setTarget({ id: checkpointId, turnIndex })
                        }
                        preview={props.preview}
                        previewLoading={false}
                        scope={effectiveScope}
                        targetCheckpointId={target.id}
                        targetTurnIndex={target.turnIndex}
                    />
                </HarnessDialogContainedContext>
            }
            planExpanded={false}
        />
    );
}

function ExternalSessionsScreen(props: { readonly id: string; readonly mode: "light" | "dark" }) {
    const [selectedHarnessId, setSelectedHarnessId] = useState("claude-code");
    return (
        <HarnessConversationFrame
            conversationId={props.id}
            mode={props.mode}
            overlay={
                <HarnessDialogContainedContext value={true}>
                    <HarnessExternalSessionsDialog
                        error={null}
                        harnesses={EXTERNAL_HARNESSES}
                        hasMore
                        importingSessionId={null}
                        loading={false}
                        loadingMore={false}
                        now={NOW}
                        onClose={noop}
                        onImport={noop}
                        onLoadMore={noop}
                        onSelectHarness={setSelectedHarnessId}
                        selectedHarnessId={selectedHarnessId}
                        sessions={EXTERNAL_SESSIONS_BY_HARNESS[selectedHarnessId] ?? []}
                    />
                </HarnessDialogContainedContext>
            }
            planExpanded={false}
        />
    );
}

export function HarnessControlsFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Capability-gated harness controls composed onto ConversationView and ConversationDock: collapsible execution plan in the notice slot, compact action bar in the composer footer, dry-run checkpoint rewind dialog, and external harness session import dialog in light, dark, and minimum desktop window sizes."
            title="Harness controls flow"
        >
            <FullScreenSpecimen
                detail="1100 × 760 · light · expanded execution plan card and composer footer actions"
                label="Plan and actions · light"
                number="01"
                screen="01-plan-and-actions-light-1100x760"
                window={WINDOW_DEFAULT}
            >
                <PlanAndActionsScreen id="plan-actions-light" mode="light" />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="1100 × 760 · dark · expanded execution plan card and composer footer actions"
                label="Plan and actions · dark"
                number="02"
                screen="02-plan-and-actions-dark-1100x760"
                window={WINDOW_DEFAULT}
            >
                <PlanAndActionsScreen id="plan-actions-dark" mode="dark" />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="1100 × 760 · light · checkpoint selector, scope switch, and workspace snapshot dry-run preview"
                label="Rewind dialog · light"
                number="03"
                screen="03-rewind-dialog-light-1100x760"
                window={WINDOW_DEFAULT}
            >
                <RewindDialogScreen
                    checkpoints={REWIND_CHECKPOINTS}
                    id="rewind-light"
                    initialTargetId="ckpt-2"
                    initialTurnIndex={1}
                    mode="light"
                    preview={REWIND_PREVIEW_SNAPSHOT}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="1100 × 760 · dark · checkpoint selector, scope switch, and workspace snapshot dry-run preview"
                label="Rewind dialog · dark"
                number="04"
                screen="04-rewind-dialog-dark-1100x760"
                window={WINDOW_DEFAULT}
            >
                <RewindDialogScreen
                    checkpoints={REWIND_CHECKPOINTS}
                    id="rewind-dark"
                    initialTargetId="ckpt-2"
                    initialTurnIndex={1}
                    mode="dark"
                    preview={REWIND_PREVIEW_SNAPSHOT}
                />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="1100 × 760 · light · harness switcher, importable session list, and Load more pagination"
                label="External sessions dialog · light"
                number="05"
                screen="05-external-sessions-light-1100x760"
                window={WINDOW_DEFAULT}
            >
                <ExternalSessionsScreen id="external-light" mode="light" />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="1100 × 760 · dark · harness switcher, importable session list, and Load more pagination"
                label="External sessions dialog · dark"
                number="06"
                screen="06-external-sessions-dark-1100x760"
                window={WINDOW_DEFAULT}
            >
                <ExternalSessionsScreen id="external-dark" mode="dark" />
            </FullScreenSpecimen>

            <FullScreenSpecimen
                detail="720 × 640 · Electron minimum window · 5 checkpoints + 6 tracked file paths never overflow or clip"
                label="Rewind dialog · minimum window"
                number="07"
                screen="07-rewind-dialog-minimum-720x640"
                window={WINDOW_MINIMUM}
            >
                <RewindDialogScreen
                    checkpoints={REWIND_CHECKPOINTS_MINIMUM}
                    id="rewind-minimum"
                    initialTargetId="min-ckpt-3"
                    initialTurnIndex={2}
                    mode="light"
                    preview={REWIND_PREVIEW_TRACKED}
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
