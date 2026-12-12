import { CircleAlertIcon, CircleCheckIcon, TerminalIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Progress, ProgressLabel, ProgressValue } from "./components/ui/progress";
import { ScrollArea } from "./components/ui/scroll-area";
import { Spinner } from "./components/ui/spinner";
import { cn } from "./lib/utils";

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
 * the percent, the latest single log line, the retained log in a ScrollArea,
 * and on failure a destructive Alert with a Retry button.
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
            <div className="flex min-w-0 items-center gap-3">
                <h3
                    className="min-w-0 truncate text-base font-semibold"
                    data-happy-desktop-ui="build-progress-title"
                >
                    {props.title}
                </h3>
                <Badge className="ml-auto" data-happy-desktop-ui="badge" variant={badge.variant}>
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
                    className="flex min-w-0 items-center gap-2 text-muted-foreground"
                    data-happy-desktop-ui="build-progress-current"
                >
                    <TerminalIcon className="size-3 shrink-0" />
                    <span
                        className="min-w-0 flex-1 truncate font-mono text-xs"
                        data-happy-desktop-ui="build-progress-current-text"
                    >
                        {props.currentLogLine}
                    </span>
                </div>
            ) : null}

            {props.log ? (
                <div
                    className="flex flex-col gap-2"
                    data-happy-desktop-ui="build-progress-log-block"
                >
                    {props.logTruncated ? (
                        <span
                            className="text-xs font-medium text-muted-foreground"
                            data-happy-desktop-ui="build-progress-truncated"
                        >
                            Earlier log truncated
                        </span>
                    ) : null}
                    <ScrollArea
                        className="h-72 rounded-md border"
                        data-happy-desktop-ui="build-progress-log"
                    >
                        <pre className="p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-muted-foreground">
                            <code>{props.log}</code>
                        </pre>
                    </ScrollArea>
                </div>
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
