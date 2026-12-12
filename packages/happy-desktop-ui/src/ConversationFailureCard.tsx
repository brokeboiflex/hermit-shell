import { type CSSProperties } from "react";
import type { ConversationErrorAssistance, ConversationFailure } from "happy-desktop-state";
import { ArrowLeftRightIcon, RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import { CopyButton } from "./CopyButton";
import { ConversationSwitchButton } from "./ConversationSwitchButton";
import {
    conversationFailureCardLayout,
    conversationFailureLineAction,
    conversationFailureMessage,
    type ConversationFailureClock,
} from "./conversationFailureText";
import type { ConversationSwitchTarget } from "./conversationSwitchTargets";
import { cn } from "./lib/utils";

/** Without the owner's clock a reset time always carries its date. */
const NO_CLOCK: ConversationFailureClock = {};

/** Which of a failure card's actions its owner can carry out. */
export interface ConversationFailureActions {
    readonly onRetry?: () => void;
    readonly onNewChat?: () => void;
    readonly onSwitch?: (target: ConversationSwitchTarget) => void;
}

export interface ConversationFailureCardProps extends ConversationFailureActions {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    readonly failure: ConversationFailure;
    /** Absent tells the time on the viewer's clock at render. */
    readonly clock?: ConversationFailureClock;
    /**
     * Whether the card still offers its actions. A failure the conversation has
     * since moved past keeps its message, and offers only Ask Chief of Staff.
     */
    readonly current: boolean;
    /**
     * Every account the turn can continue on, read live from the model
     * picker's own catalog and usage. Absent or empty offers no switch.
     */
    readonly switchTargets?: readonly ConversationSwitchTarget[];
    /** The picked switch target's key; the first target when absent. */
    readonly target?: string;
    readonly onTargetChange?: (key: string) => void;
    /** The switch list was opened: the moment to read every account's usage again. */
    readonly onSwitchOpen?: () => void;
    /** The moment the switch list tells its usage's age from. */
    readonly usageNow?: number;
    readonly assistance?: ConversationErrorAssistance;
    readonly onAssistanceRequest?: () => void;
    /** Seeds the switch list open, and the row drawn as hovered, for a blueprint or test. */
    readonly previewMenu?: { readonly active?: string };
}

/**
 * A failed turn, written by the client from the failure's kind, as a stock
 * Alert: the message with its own action and Ask Chief of Staff after it as
 * small buttons, then the switch split button on a row of its own. Exactly one
 * button is primary: the switch when it is offered, otherwise the message's own
 * action. Once acted on, the card stays in the transcript and records what was
 * done. Every gap here is mirrored in `conversationRowHeight.ts`, which models
 * this card without mounting it.
 */
export function ConversationFailureCard(props: ConversationFailureCardProps) {
    const clock = props.clock ?? NO_CLOCK;
    const layout = conversationFailureCardLayout(props.failure, {
        current: props.current,
        actions: {
            retry: props.onRetry !== undefined,
            newChat: props.onNewChat !== undefined,
            switch: props.onSwitch !== undefined,
        },
        ...(props.switchTargets ? { targets: props.switchTargets } : {}),
        ...(props.assistance ? { assistance: props.assistance } : {}),
    });
    const lineAction = conversationFailureLineAction(props.failure);
    return (
        <div
            className={cn(
                // The card keeps a tool row's 6px above and below and prose's
                // text column; opening its turn, the Message around it already
                // supplies that column.
                "happy-conversation-error-card happy-conversation-failure-card flex w-full py-1.5 pr-16 pl-7.5 select-text in-[.happy-message--activity-lead]:pr-0 in-[.happy-message--activity-lead]:pl-0",
                props.className,
            )}
            data-happy-desktop-ui="conversation-error-card"
            data-kind={props.failure.kind}
            data-testid={props["data-testid"]}
            data-tone="warning"
            style={props.style}
        >
            <Alert
                data-ends={layout.switchTargets ? "control" : "text"}
                data-happy-desktop-ui="conversation-failure-frame"
                data-resolved={layout.resolution !== undefined ? "" : undefined}
            >
                <TriangleAlertIcon />
                {/* min-w-0: the stock grid's 1fr column would otherwise grow to
                    the switch button's min-content and leave the Alert. */}
                <AlertDescription
                    className="min-w-0"
                    data-happy-desktop-ui="conversation-error-content"
                >
                    {/* Greedy wrapping, which the row model lays the text out
                        with, rather than the description's balanced lines. */}
                    <div
                        className={cn(
                            "@container/failure flex min-w-0 flex-col text-wrap",
                            layout.resolution !== undefined ? "gap-1.5" : "gap-3",
                        )}
                    >
                        {/* From a 24rem column up, the message's own action and Ask
                            Chief of Staff hang 4px over and under its first 20px
                            line, so the line keeps the icon's height and the
                            message wraps beside them. In a narrower column they
                            would squeeze the message to a word per line, so they
                            sit under it instead. The row model makes the same cut. */}
                        <div
                            className="flex min-w-0 flex-col items-start gap-2 @sm/failure:flex-row"
                            data-happy-desktop-ui="conversation-failure-line"
                        >
                            <span
                                className="min-w-0 flex-[0_1_auto] text-foreground wrap-anywhere"
                                data-happy-desktop-ui="conversation-error-reason"
                            >
                                {conversationFailureMessage(props.failure, clock).map(
                                    (segment, index) =>
                                        segment.kind === "text" ? (
                                            segment.text
                                        ) : (
                                            /* A command with its copy button is one
                                               unbreakable box on the 20px line. */
                                            <span
                                                className="inline-flex h-5 items-center gap-0.5 align-top whitespace-nowrap"
                                                data-happy-desktop-ui="conversation-failure-code"
                                                key={`code:${String(index)}`}
                                            >
                                                <code className="rounded-sm bg-muted px-1 font-mono text-[13px] leading-5">
                                                    {segment.text}
                                                </code>
                                                <CopyButton
                                                    className="-my-0.5"
                                                    label={`Copy ${segment.text}`}
                                                    text={segment.text}
                                                />
                                            </span>
                                        ),
                                )}
                            </span>
                            {layout.lineAction || layout.assistance ? (
                                <span
                                    className="flex shrink-0 items-center gap-1 @sm/failure:-my-1"
                                    data-happy-desktop-ui="conversation-failure-line-actions"
                                >
                                    {layout.lineAction ? (
                                        <Button
                                            data-happy-desktop-ui="conversation-failure-line-action"
                                            onClick={
                                                lineAction === "retry"
                                                    ? props.onRetry
                                                    : props.onNewChat
                                            }
                                            size="sm"
                                            variant={
                                                layout.lineAction.primary ? "default" : "ghost"
                                            }
                                        >
                                            {layout.lineAction.label}
                                        </Button>
                                    ) : null}
                                    {layout.assistance ? (
                                        <Button
                                            data-happy-desktop-ui="conversation-failure-ask"
                                            disabled={
                                                layout.assistance.disabled ||
                                                !props.onAssistanceRequest
                                            }
                                            onClick={props.onAssistanceRequest}
                                            size="sm"
                                            variant="ghost"
                                        >
                                            {layout.assistance.label}
                                        </Button>
                                    ) : null}
                                </span>
                            ) : null}
                        </div>
                        {layout.assistance?.detail ? (
                            <div className="min-w-0 whitespace-pre-wrap wrap-anywhere">
                                {layout.assistance.detail}
                            </div>
                        ) : null}
                        {layout.switchTargets ? (
                            <div
                                className="flex min-w-0 flex-wrap items-center gap-2"
                                data-happy-desktop-ui="conversation-failure-actions"
                            >
                                <ConversationSwitchButton
                                    {...(props.previewMenu
                                        ? {
                                              defaultOpen: true,
                                              ...(props.previewMenu.active === undefined
                                                  ? {}
                                                  : { previewActive: props.previewMenu.active }),
                                          }
                                        : {})}
                                    onOpen={props.onSwitchOpen}
                                    onSwitch={props.onSwitch}
                                    onTargetChange={props.onTargetChange}
                                    target={props.target}
                                    targets={layout.switchTargets}
                                    usageNow={props.usageNow}
                                />
                            </div>
                        ) : null}
                        {layout.resolution !== undefined ? (
                            <span
                                className="flex min-w-0 items-start gap-2"
                                data-happy-desktop-ui="conversation-failure-resolution"
                            >
                                <span
                                    aria-hidden="true"
                                    className="flex h-5 shrink-0 items-center"
                                    data-happy-desktop-ui="conversation-failure-resolution-icon"
                                >
                                    {props.failure.resolution?.action === "switched" ? (
                                        <ArrowLeftRightIcon className="size-3.5" />
                                    ) : (
                                        <RefreshCwIcon className="size-3.5" />
                                    )}
                                </span>
                                <span
                                    className="min-w-0 wrap-anywhere"
                                    data-happy-desktop-ui="conversation-failure-resolution-text"
                                >
                                    {layout.resolution}
                                </span>
                            </span>
                        ) : null}
                    </div>
                </AlertDescription>
            </Alert>
        </div>
    );
}
