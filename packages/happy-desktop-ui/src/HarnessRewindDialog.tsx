import type { CSSProperties } from "react";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "./components/ui/empty";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "./components/ui/item";
import { Spinner } from "./components/ui/spinner";
import { HarnessDialogFrame } from "./HarnessDialogFrame";
import { Icon } from "./Icon";
import { cn } from "./lib/utils";
import { ScrollArea } from "./Scrollbar";
import { SegmentedControl, type SegmentedControlSegment } from "./SegmentedControl";

/** What workspace file mutations a rewind can revert. */
export type HarnessRewindFileCoverage = "harness_tracked_tools" | "workspace_snapshot" | "none";

/** Which session layers a rewind operation targets. */
export type HarnessRewindScope = "conversation" | "files" | "both";

/** One selectable turn checkpoint shown inside `HarnessRewindDialog`. */
export type HarnessRewindCheckpointOption = {
    readonly id: string;
    readonly turnIndex: number;
    readonly canRewindConversation: boolean;
    readonly canRewindFiles: boolean;
    readonly fileCoverage: HarnessRewindFileCoverage;
};

/** Which rewind scopes are allowed for the selected target. */
export type HarnessRewindAllowedScopes = {
    readonly conversation: boolean;
    readonly files: boolean;
};

/** Dry-run preview of workspace changes for the selected rewind target and scope. */
export type HarnessRewindPreview = {
    readonly canRewind: boolean;
    readonly filesChanged: readonly string[];
    readonly insertions: number;
    readonly deletions: number;
    readonly skippedLinks: number;
    readonly fileCoverage: HarnessRewindFileCoverage;
    readonly error: string | null;
};

export type HarnessRewindDialogProps = {
    readonly checkpoints: readonly HarnessRewindCheckpointOption[];
    readonly canRewindBeforeTurnZero: boolean;
    readonly targetCheckpointId: string | null;
    readonly targetTurnIndex: number;
    readonly scope: HarnessRewindScope;
    readonly allowedScopes: HarnessRewindAllowedScopes;
    readonly previewLoading: boolean;
    readonly preview: HarnessRewindPreview | null;
    readonly executing: boolean;
    readonly error: string | null;
    /** Disables target/scope selection and confirmation while leaving dismissal enabled. */
    readonly disabled?: boolean;
    /** Whether the session supports restoring rewound turns with Redo. */
    readonly canRedoAfterRewind?: boolean;
    readonly onSelectTarget: (checkpointId: string | null, turnIndex: number) => void;
    readonly onSelectScope: (scope: HarnessRewindScope) => void;
    readonly onConfirm: () => void;
    readonly onClose: () => void;
    readonly className?: string;
    readonly style?: CSSProperties;
    readonly "data-testid"?: string;
};

function coverageLabel(coverage: HarnessRewindFileCoverage): string | null {
    switch (coverage) {
        case "harness_tracked_tools":
            return "Tracked file edits";
        case "workspace_snapshot":
            return "Workspace snapshot";
        case "none":
            return null;
    }
}

function checkpointBadgeLabel(checkpoint: HarnessRewindCheckpointOption): string | null {
    if (checkpoint.canRewindFiles) {
        return coverageLabel(checkpoint.fileCoverage);
    }
    if (checkpoint.canRewindConversation) {
        return "Conversation only";
    }
    return null;
}

/**
 * Confirmation and dry-run preview dialog for rewinding a session's conversation
 * history, workspace files, or both to an earlier checkpoint.
 */
export function HarnessRewindDialog(props: HarnessRewindDialogProps) {
    const rewindableCheckpoints = props.checkpoints
        .filter((checkpoint) => checkpoint.canRewindConversation || checkpoint.canRewindFiles)
        .sort((left, right) => right.turnIndex - left.turnIndex);

    const hasTargets = rewindableCheckpoints.length > 0 || props.canRewindBeforeTurnZero;
    const hasSelectedTarget =
        (props.targetCheckpointId === null &&
            props.targetTurnIndex === -1 &&
            props.canRewindBeforeTurnZero) ||
        rewindableCheckpoints.some(
            (checkpoint) =>
                checkpoint.id === props.targetCheckpointId &&
                checkpoint.turnIndex === props.targetTurnIndex,
        );

    const scopeSegments: SegmentedControlSegment[] = [];
    if (props.allowedScopes.conversation && props.allowedScopes.files) {
        scopeSegments.push({ value: "both", label: "Conversation & files" });
    }
    if (props.allowedScopes.conversation) {
        scopeSegments.push({ value: "conversation", label: "Conversation only" });
    }
    if (props.allowedScopes.files) {
        scopeSegments.push({ value: "files", label: "Files only" });
    }

    const scopeAllowed = scopeSegments.some((segment) => segment.value === props.scope);
    const previewBlocked = props.preview !== null && !props.preview.canRewind;
    const alertMessage =
        props.error ??
        (previewBlocked
            ? (props.preview?.error ?? "This checkpoint cannot be rewound with the selected scope.")
            : null);

    const controlsDisabled = props.executing || props.disabled === true;
    const confirmDisabled =
        controlsDisabled ||
        props.previewLoading ||
        previewBlocked ||
        !hasTargets ||
        !hasSelectedTarget ||
        !scopeAllowed;

    const previewCoverage =
        props.preview === null ? null : coverageLabel(props.preview.fileCoverage);

    const dismiss = props.executing ? undefined : props.onClose;

    return (
        <HarnessDialogFrame
            className={props.className}
            data-testid={props["data-testid"]}
            footer={
                <>
                    <Button
                        disabled={props.executing}
                        onClick={props.onClose}
                        type="button"
                        variant="outline"
                    >
                        Cancel
                    </Button>
                    <Button
                        data-happy-desktop-ui="harness-rewind-confirm"
                        disabled={confirmDisabled}
                        onClick={props.onConfirm}
                        type="button"
                        variant={props.scope === "conversation" ? "default" : "destructive"}
                    >
                        {props.executing ? <Spinner data-icon="inline-start" /> : null}
                        Rewind
                    </Button>
                </>
            }
            onClose={dismiss}
            onDismiss={dismiss}
            style={props.style}
            title="Rewind session"
        >
            <div
                className="flex min-w-0 flex-col gap-4"
                data-happy-desktop-ui="harness-rewind-dialog"
            >
                <div className="flex min-w-0 flex-col gap-2">
                    <div className="text-xs font-medium text-muted-foreground">Rewind point</div>
                    {hasTargets ? (
                        <ScrollArea
                            className="max-h-35"
                            data-happy-desktop-ui="harness-rewind-checkpoints"
                        >
                            <div className="flex flex-col p-1">
                                <ItemGroup aria-label="Rewind checkpoints">
                                    {rewindableCheckpoints.map((checkpoint) => {
                                        const selected =
                                            props.targetCheckpointId === checkpoint.id &&
                                            props.targetTurnIndex === checkpoint.turnIndex;
                                        const badge = checkpointBadgeLabel(checkpoint);
                                        return (
                                            <div key={checkpoint.id} role="listitem">
                                                <Item
                                                    className={cn(
                                                        "w-full cursor-pointer text-left hover:bg-muted/50 disabled:pointer-events-none disabled:opacity-50",
                                                        selected &&
                                                            "border-ring bg-accent hover:bg-accent",
                                                    )}
                                                    data-happy-desktop-ui="harness-rewind-checkpoint"
                                                    data-selected={selected ? "" : undefined}
                                                    render={
                                                        <button
                                                            aria-pressed={selected}
                                                            disabled={controlsDisabled}
                                                            onClick={() =>
                                                                props.onSelectTarget(
                                                                    checkpoint.id,
                                                                    checkpoint.turnIndex,
                                                                )
                                                            }
                                                            type="button"
                                                        />
                                                    }
                                                    size="xs"
                                                    variant="outline"
                                                >
                                                    <ItemContent className="min-w-0">
                                                        <ItemTitle>{`Turn ${checkpoint.turnIndex + 1}`}</ItemTitle>
                                                    </ItemContent>
                                                    {badge !== null ? (
                                                        <ItemActions className="shrink-0">
                                                            <Badge variant="outline">{badge}</Badge>
                                                        </ItemActions>
                                                    ) : null}
                                                </Item>
                                            </div>
                                        );
                                    })}
                                    {props.canRewindBeforeTurnZero ? (
                                        <div key="before-turn-zero" role="listitem">
                                            <Item
                                                className={cn(
                                                    "w-full cursor-pointer text-left hover:bg-muted/50 disabled:pointer-events-none disabled:opacity-50",
                                                    props.targetCheckpointId === null &&
                                                        props.targetTurnIndex === -1 &&
                                                        "border-ring bg-accent hover:bg-accent",
                                                )}
                                                data-happy-desktop-ui="harness-rewind-checkpoint"
                                                data-selected={
                                                    props.targetCheckpointId === null &&
                                                    props.targetTurnIndex === -1
                                                        ? ""
                                                        : undefined
                                                }
                                                render={
                                                    <button
                                                        aria-pressed={
                                                            props.targetCheckpointId === null &&
                                                            props.targetTurnIndex === -1
                                                        }
                                                        disabled={controlsDisabled}
                                                        onClick={() =>
                                                            props.onSelectTarget(null, -1)
                                                        }
                                                        type="button"
                                                    />
                                                }
                                                size="xs"
                                                variant="outline"
                                            >
                                                <ItemContent className="min-w-0">
                                                    <ItemTitle>Before first turn</ItemTitle>
                                                </ItemContent>
                                            </Item>
                                        </div>
                                    ) : null}
                                </ItemGroup>
                            </div>
                        </ScrollArea>
                    ) : (
                        <Empty data-happy-desktop-ui="harness-rewind-empty">
                            <EmptyHeader>
                                <EmptyDescription>
                                    No rewind checkpoints are available yet.
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    )}
                </div>

                {scopeSegments.length > 1 ? (
                    <div className="flex min-w-0 flex-col gap-2">
                        <div className="text-xs font-medium text-muted-foreground">Scope</div>
                        <SegmentedControl
                            aria-label="Rewind scope"
                            data-happy-desktop-ui="harness-rewind-scope"
                            disabled={controlsDisabled}
                            fullWidth
                            onChange={(value) => props.onSelectScope(value as HarnessRewindScope)}
                            segments={scopeSegments}
                            size="small"
                            value={props.scope}
                        />
                    </div>
                ) : scopeSegments.length === 1 ? (
                    <div className="flex min-w-0 flex-col gap-2">
                        <div className="text-xs font-medium text-muted-foreground">Scope</div>
                        <div className="flex items-center">
                            <Badge data-happy-desktop-ui="harness-rewind-scope" variant="secondary">
                                {scopeSegments[0]!.label}
                            </Badge>
                        </div>
                    </div>
                ) : null}

                {previewBlocked ? null : (
                    <div
                        className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-muted/40 p-3"
                        data-happy-desktop-ui="harness-rewind-preview"
                    >
                        {props.previewLoading ? (
                            <div
                                className="flex items-center gap-2 text-sm text-muted-foreground"
                                role="status"
                            >
                                <Spinner
                                    className={
                                        props.scope === "conversation" ? "size-4" : "size-3.5"
                                    }
                                />
                                <span>
                                    {props.scope === "conversation"
                                        ? "Checking rewind availability…"
                                        : "Calculating file changes…"}
                                </span>
                            </div>
                        ) : props.scope === "conversation" ? (
                            <p className="text-sm text-muted-foreground">
                                {props.canRedoAfterRewind === true
                                    ? "Workspace files will stay untouched. You can restore the rewound turns with Redo."
                                    : "Workspace files will stay untouched."}
                            </p>
                        ) : props.preview !== null ? (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                                        <span className="font-medium text-foreground">
                                            {props.preview.filesChanged.length === 1
                                                ? "1 file"
                                                : `${props.preview.filesChanged.length} files`}
                                        </span>
                                        <span className="font-mono font-medium text-(color:--git-added-text)">
                                            {`+${props.preview.insertions}`}
                                        </span>
                                        <span className="font-mono font-medium text-(color:--git-removed-text)">
                                            {`-${props.preview.deletions}`}
                                        </span>
                                    </div>
                                    {previewCoverage !== null ? (
                                        <Badge variant="outline">{previewCoverage}</Badge>
                                    ) : null}
                                </div>
                                {props.preview.skippedLinks > 0 ? (
                                    <p className="text-xs text-muted-foreground">
                                        {props.preview.skippedLinks === 1
                                            ? "1 symbolic link skipped."
                                            : `${props.preview.skippedLinks} symbolic links skipped.`}
                                    </p>
                                ) : null}
                                {props.preview.filesChanged.length === 0 ? (
                                    <p className="text-xs text-muted-foreground">
                                        No workspace file changes will be reverted.
                                    </p>
                                ) : (
                                    <ScrollArea
                                        className="max-h-25"
                                        data-happy-desktop-ui="harness-rewind-preview-files"
                                    >
                                        <div className="flex flex-col gap-1 py-0.5" role="list">
                                            {props.preview.filesChanged.map((filePath) => (
                                                <div
                                                    className="min-w-0 truncate font-mono text-xs leading-4 text-foreground"
                                                    key={filePath}
                                                    role="listitem"
                                                    title={filePath}
                                                >
                                                    {filePath}
                                                </div>
                                            ))}
                                        </div>
                                    </ScrollArea>
                                )}
                            </>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                {hasSelectedTarget
                                    ? "File change preview isn’t available for this checkpoint."
                                    : "Select a rewind point to preview file changes."}
                            </p>
                        )}
                    </div>
                )}

                {alertMessage !== null ? (
                    <Alert variant="destructive">
                        <Icon name="alert" />
                        <AlertTitle>Unable to rewind</AlertTitle>
                        <AlertDescription>{alertMessage}</AlertDescription>
                    </Alert>
                ) : null}
            </div>
        </HarnessDialogFrame>
    );
}
