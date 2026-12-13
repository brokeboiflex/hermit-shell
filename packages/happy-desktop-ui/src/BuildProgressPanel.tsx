import { CircleAlertIcon, CircleCheckIcon, TerminalIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "./components/ui/card";
import { Progress, ProgressLabel, ProgressValue } from "./components/ui/progress";
import { Spinner } from "./components/ui/spinner";
import { cn } from "./lib/utils";
import { ScrollArea } from "./Scrollbar";

export type BuildProgressStatus = "pending" | "building" | "ready" | "failed";
export type BuildProgressPanelProps = {
    /** Placement only (width, margin). */
    className?: string;
    "data-testid"?: string;
    title: string;
    status: BuildProgressStatus;
    progress: number;
    statusLabel: string;
    currentLogLine?: string;
    log?: string;
    logTruncated?: boolean;
    error?: string;
    retrying?: boolean;
    onRetry?: () => void;
};

const statusBadges = {
    pending: { variant: "outline", label: "Queued" },
    building: { variant: "secondary", label: "Building" },
    ready: { variant: "secondary", label: "Ready" },
    failed: { variant: "destructive", label: "Failed" },
} as const;

/**
 * C-063 BuildProgressPanel — onboarding-sized live view of one durable agent
 * base-image build, in stock shadcn parts: the title beside a Badge for the
 * phase, a Progress whose label is the current human phase and whose value is
 * the percent, the latest single log line, the retained log in a Card with a
 * native scrollbar, and on failure a destructive Alert with a Retry button.
 *
 * Props only: the bar is driven purely by `progress` (clamped 0..100), and
 * `retrying` turns the Retry button into a disabled one with a Spinner.
 */
export function BuildProgressPanel(props: BuildProgressPanelProps) {
    const percent = Math.round(Math.max(0, Math.min(100, props.progress)));
    const badge = statusBadges[props.status];
    return (
        <div
            className={cn("flex w-full flex-col gap-4", props.className)}
            data-happy-desktop-ui="build-progress"
            data-status={props.status}
            data-testid={props["data-testid"]}
        >
            <div className="flex w-full min-w-0 items-center justify-between gap-2">
                <h2
                    className="flex min-w-0 flex-1 items-center text-sm leading-snug font-medium text-foreground"
                    data-happy-desktop-ui="build-progress-title"
                >
                    <span className="truncate">{props.title}</span>
                </h2>
                <Badge data-happy-desktop-ui="badge" variant={badge.variant}>
                    {props.status === "ready" ? <CircleCheckIcon data-icon="inline-start" /> : null}
                    <span data-happy-desktop-ui="badge-label">{badge.label}</span>
                </Badge>
            </div>

            <Progress
                data-happy-desktop-ui="build-progress-track"
                value={props.status === "ready" ? 100 : percent}
            >
                <ProgressLabel className="min-w-0 flex-1">
                    <span
                        className="block truncate"
                        data-happy-desktop-ui="build-progress-status-label"
                    >
                        {props.statusLabel}
                    </span>
                </ProgressLabel>
                <ProgressValue data-happy-desktop-ui="build-progress-percent">
                    {() => `${String(percent)}%`}
                </ProgressValue>
            </Progress>

            {props.currentLogLine && props.status !== "ready" ? (
                <div
                    className="flex w-full min-w-0 items-center gap-2 text-xs text-muted-foreground"
                    data-happy-desktop-ui="build-progress-current"
                >
                    <TerminalIcon aria-hidden="true" className="size-4 shrink-0" />
                    <span
                        className="min-w-0 flex-1 truncate font-mono"
                        data-happy-desktop-ui="build-progress-current-text"
                    >
                        {props.currentLogLine}
                    </span>
                </div>
            ) : null}

            {props.log ? (
                <Card data-happy-desktop-ui="build-progress-log-block" size="sm">
                    {props.logTruncated ? (
                        <CardHeader>
                            <CardDescription data-happy-desktop-ui="build-progress-truncated">
                                Earlier log truncated
                            </CardDescription>
                        </CardHeader>
                    ) : null}
                    <CardContent className="px-0">
                        <ScrollArea
                            className="h-72 w-full"
                            data-happy-desktop-ui="build-progress-log"
                            viewportClassName="overflow-auto"
                        >
                            <pre className="m-0 px-3 py-1 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
                                <code>{props.log}</code>
                            </pre>
                        </ScrollArea>
                    </CardContent>
                </Card>
            ) : null}

            {props.status === "failed" ? (
                <div
                    className="flex flex-col items-start gap-3"
                    data-happy-desktop-ui="build-progress-error"
                >
                    <Alert variant="destructive">
                        <CircleAlertIcon />
                        <AlertTitle>The build failed</AlertTitle>
                        {props.error ? (
                            <AlertDescription data-happy-desktop-ui="build-progress-error-text">
                                {props.error}
                            </AlertDescription>
                        ) : null}
                    </Alert>
                    <Button
                        disabled={props.retrying}
                        onClick={() => props.onRetry?.()}
                        variant="outline"
                    >
                        {props.retrying ? <Spinner data-icon="inline-start" /> : null}
                        Retry build
                    </Button>
                </div>
            ) : null}
        </div>
    );
}
