import { type CSSProperties } from "react";
import type { ConversationError, ConversationErrorAssistance } from "happy-desktop-state";
import { CircleAlertIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import { conversationErrorAssistanceText } from "./conversationErrorAssistanceText";
import { partitionComponentProps } from "./componentProps";
import { cn } from "./lib/utils";
import { SetupCommand } from "./SetupCommand";
import { conversationErrorDetails } from "./conversationErrorDetails";

export interface ConversationErrorCardProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly reason: string;
    readonly style?: CSSProperties;
    readonly title: string;
    readonly tone?: "error" | "warning";
    readonly assistance?: ConversationErrorAssistance;
    readonly error?: ConversationError;
    readonly onAssistanceRequest?: () => void;
}

/** A line of the diagnostic: its hard breaks and indentation kept, and even an unbroken identifier wrapped. */
const DIAGNOSTIC_LINE = "min-w-0 whitespace-pre-wrap wrap-anywhere";

/**
 * A failed turn's complete explanation in the transcript, as a stock Alert:
 * destructive for an error, the default callout for a warning that will be
 * retried. The reason retains its paragraphs and wraps in place. The Chief of
 * Staff receives an unsent diagnostic draft. Server-curated manual commands
 * are text with Copy only; this card never executes them.
 */
export function ConversationErrorCard(props: ConversationErrorCardProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "reason",
        "style",
        "title",
        "tone",
        "assistance",
        "error",
        "onAssistanceRequest",
    ]);
    const tone = local.tone ?? "error";
    const assistance =
        local.assistance && (!local.error || local.error.recovery.actions.includes("ask_chief"))
            ? conversationErrorAssistanceText(local.assistance)
            : undefined;
    return (
        <div
            className={cn(
                // The card keeps a tool row's place in the transcript: 6px above
                // and below, the 30px leading inset and prose's trailing edge, or
                // the inset of the Message that opens its turn.
                "happy-conversation-error-card flex w-full py-1.5 pr-24 pl-7.5 select-text in-[.happy-message--activity-lead]:pr-0 in-[.happy-message--activity-lead]:pl-0",
                local.className,
            )}
            data-happy-desktop-ui="conversation-error-card"
            data-tone={tone}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <Alert
                data-happy-desktop-ui="conversation-error-bubble"
                variant={tone === "error" ? "destructive" : "default"}
            >
                {tone === "warning" ? <TriangleAlertIcon /> : <CircleAlertIcon />}
                <AlertTitle data-happy-desktop-ui="conversation-error-title">
                    {local.title}
                </AlertTitle>
                <AlertDescription data-happy-desktop-ui="conversation-error-content">
                    {/* Greedy wrapping, which the row model lays the text out
                        with, rather than the description's balanced lines. */}
                    <div className="flex min-w-0 flex-col gap-1 text-wrap">
                        <div
                            className={DIAGNOSTIC_LINE}
                            data-happy-desktop-ui="conversation-error-reason"
                        >
                            {local.reason}
                        </div>
                        {conversationErrorDetails(local.error).map((detail, index) => (
                            <div
                                className={DIAGNOSTIC_LINE}
                                data-happy-desktop-ui="conversation-error-detail"
                                key={`detail:${String(index)}`}
                            >
                                {detail}
                            </div>
                        ))}
                        {local.error?.recovery.steps.map((step, index) => (
                            <div
                                className={DIAGNOSTIC_LINE}
                                data-happy-desktop-ui="conversation-error-detail"
                                key={`step:${String(index)}`}
                            >
                                {step}
                            </div>
                        ))}
                        {local.error?.recovery.commands?.map((command, index) => (
                            <div
                                className="flex min-w-0 flex-col gap-1"
                                key={`${String(index)}:${command.command}`}
                            >
                                <div className={DIAGNOSTIC_LINE}>{command.label}</div>
                                <SetupCommand command={command.command} label={command.label} />
                            </div>
                        ))}
                        {assistance ? (
                            <div className="flex min-w-0 flex-col items-start gap-1">
                                {/* A quiet link-style action whose label starts on
                                    the description's own text column. */}
                                <Button
                                    className="-mx-2"
                                    data-happy-desktop-ui="conversation-error-assistance"
                                    disabled={assistance.disabled || !local.onAssistanceRequest}
                                    onClick={local.onAssistanceRequest}
                                    size="xs"
                                    variant="link"
                                >
                                    {assistance.label}
                                </Button>
                                {assistance.detail ? (
                                    <div className={DIAGNOSTIC_LINE}>{assistance.detail}</div>
                                ) : null}
                            </div>
                        ) : null}
                    </div>
                </AlertDescription>
            </Alert>
        </div>
    );
}
