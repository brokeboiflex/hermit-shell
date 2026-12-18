import type { CSSProperties } from "react";
import { Button } from "./components/ui/button";
import { Spinner } from "./components/ui/spinner";
import { Icon } from "./Icon";
import { cn } from "./lib/utils";
import { Tooltip } from "./Tooltip";

export type HarnessActionBarProps = {
    readonly canRewind: boolean;
    readonly canRedo: boolean;
    readonly canFork: boolean;
    readonly canImportSessions: boolean;
    readonly running?: boolean;
    readonly disabled?: boolean;
    readonly redoPending?: boolean;
    readonly forkPending?: boolean;
    readonly onRewind?: () => void;
    readonly onRedo?: () => void;
    readonly onFork?: () => void;
    readonly onImportSessions?: () => void;
    readonly size?: "xs" | "sm";
    readonly className?: string;
    readonly style?: CSSProperties;
    readonly "data-testid"?: string;
};

const RUNNING_TOOLTIP = "Wait for the current turn to finish";

/**
 * Capability-gated row of compact session actions designed to sit cleanly in
 * the chat composer footer or header. Renders nothing when no action is enabled.
 */
export function HarnessActionBar(props: HarnessActionBarProps) {
    if (!props.canRewind && !props.canRedo && !props.canFork && !props.canImportSessions) {
        return null;
    }

    const running = props.running === true;
    const disabled = props.disabled === true;
    const redoPending = props.redoPending === true;
    const forkPending = props.forkPending === true;
    const runningLabel = running ? RUNNING_TOOLTIP : undefined;
    const size = props.size ?? "xs";

    return (
        <div
            aria-label="Session actions"
            className={cn("flex min-w-0 flex-none items-center gap-1", props.className)}
            data-happy-desktop-ui="harness-action-bar"
            data-testid={props["data-testid"]}
            role="group"
            style={props.style}
        >
            {props.canRewind ? (
                <Tooltip label={runningLabel}>
                    <Button
                        className="text-muted-foreground hover:text-foreground"
                        data-happy-desktop-ui="harness-action-rewind"
                        disabled={
                            disabled || running || redoPending || props.onRewind === undefined
                        }
                        onClick={props.onRewind}
                        size={size}
                        type="button"
                        variant="ghost"
                    >
                        <Icon data-icon="inline-start" name="undo" />
                        Rewind
                    </Button>
                </Tooltip>
            ) : null}
            {props.canRedo ? (
                <Tooltip label={runningLabel}>
                    <Button
                        className="text-muted-foreground hover:text-foreground"
                        data-happy-desktop-ui="harness-action-redo"
                        disabled={disabled || running || redoPending || props.onRedo === undefined}
                        onClick={props.onRedo}
                        size={size}
                        type="button"
                        variant="ghost"
                    >
                        {redoPending ? (
                            <Spinner data-icon="inline-start" />
                        ) : (
                            <Icon data-icon="inline-start" name="redo" />
                        )}
                        Redo
                    </Button>
                </Tooltip>
            ) : null}
            {props.canFork ? (
                <Button
                    className="text-muted-foreground hover:text-foreground"
                    data-happy-desktop-ui="harness-action-fork"
                    disabled={disabled || forkPending || props.onFork === undefined}
                    onClick={props.onFork}
                    size={size}
                    type="button"
                    variant="ghost"
                >
                    {forkPending ? (
                        <Spinner data-icon="inline-start" />
                    ) : (
                        <Icon data-icon="inline-start" name="branch" />
                    )}
                    Fork
                </Button>
            ) : null}
            {props.canImportSessions ? (
                <Button
                    className="text-muted-foreground hover:text-foreground"
                    data-happy-desktop-ui="harness-action-import"
                    disabled={disabled || props.onImportSessions === undefined}
                    onClick={props.onImportSessions}
                    size={size}
                    type="button"
                    variant="ghost"
                >
                    <Icon data-icon="inline-start" name="import" />
                    Import
                </Button>
            ) : null}
        </div>
    );
}
