import { partitionComponentProps } from "./componentProps";
import { type CSSProperties } from "react";
import { ActivityIcon, CircleAlertIcon, XIcon } from "lucide-react";
import { agentTraceKindIcon, type AgentTraceRowKind } from "./AgentTraceRow";
import { Badge, type BadgeVariant } from "./Badge";
import { Button } from "./components/ui/button";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "./components/ui/empty";
import { Spinner } from "./components/ui/spinner";
import { Trace, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "./components/ui/trace";
import { Icon } from "./Icon";
import { SURFACE_HEADER_HEIGHT } from "./InfoPanel";
import { cn } from "./lib/utils";
import { ScrollArea } from "./Scrollbar";
import { Toolbar } from "./Toolbar";
export type AgentTracePanelStatus = "pending" | "running" | "complete" | "failed";
export interface AgentTracePanelEntry {
    readonly id: string;
    readonly kind: AgentTraceRowKind;
    readonly title: string;
    readonly detail?: string;
    readonly status: "running" | "complete" | "failed";
    /** Epoch milliseconds when the activity occurred. */
    readonly occurredAt: number;
    readonly completedAt?: number;
}
export interface AgentTracePanelProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    /** Header title, e.g. the agent display name. */
    readonly title: string;
    /** Turn status; drives the header badge. */
    readonly status: AgentTracePanelStatus;
    readonly entries: readonly AgentTracePanelEntry[];
    /** Durable entry count (may equal entries.length). */
    readonly entryCount: number;
    /** Initial load only. */
    readonly loading?: boolean;
    /** Load failure message. */
    readonly error?: string;
    readonly onClose?: () => void;
    readonly closeLabel?: string;
}
type StatusBadge = { variant: BadgeVariant; label: string };
const STATUS_BADGES: Record<AgentTracePanelStatus, StatusBadge> = {
    pending: { variant: "neutral", label: "Pending" },
    running: { variant: "accent", label: "Running" },
    complete: { variant: "success", label: "Complete" },
    failed: { variant: "danger", label: "Failed" },
};
/**
 * HH:MM:SS in UTC via plain epoch math (no Intl, no local time zone), so the
 * same epoch renders one deterministic string in every engine and test run.
 */
function formatUtcClock(epochMs: number): string {
    const totalSeconds = Math.floor(epochMs / 1_000);
    const daySeconds = ((totalSeconds % 86_400) + 86_400) % 86_400;
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${pad(Math.floor(daySeconds / 3_600))}:${pad(Math.floor((daySeconds % 3_600) / 60))}:${pad(daySeconds % 60)}`;
}
/**
 * C-068 AgentTracePanel — the right-sidebar activity trace for one agent turn:
 * an activity log, not a chat. The 56px surface header (shared height with
 * ChannelHeader and InfoPanel) carries the agent title, the step count, a
 * stock Badge for the turn's status and a ghost close Button; below it a
 * full-bleed scrollport holds one stock Trace whose lines are the entries
 * (kind glyph, or a Spinner while running; title; mono detail; UTC time), or
 * a stock Empty for the loading, error and empty states. Props only — the app
 * supplies entries and the close handler; no timers or animation.
 */
export function AgentTracePanel(props: AgentTracePanelProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "title",
        "status",
        "entries",
        "entryCount",
        "loading",
        "error",
        "onClose",
        "closeLabel",
    ]);
    const badge = STATUS_BADGES[local.status];
    const state = local.loading
        ? ({ kind: "loading", title: "Loading activity…" } as const)
        : local.error !== undefined
          ? ({ kind: "error", title: local.error } as const)
          : local.entries.length === 0
            ? ({ kind: "empty", title: "No activity yet" } as const)
            : undefined;
    return (
        <section
            className={cn("flex h-full min-h-0 flex-col", local.className)}
            data-happy-desktop-ui="agent-trace-panel"
            data-status={local.status}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <Toolbar
                className="flex-none"
                height={SURFACE_HEADER_HEIGHT}
                subtitle={`${local.entryCount} ${local.entryCount === 1 ? "step" : "steps"}`}
                title={local.title}
                trailing={
                    <>
                        <Badge label={badge.label} variant={badge.variant} />
                        {local.onClose ? (
                            <Button
                                aria-label={local.closeLabel ?? "Close trace"}
                                onClick={() => local.onClose?.()}
                                size="icon-sm"
                                variant="ghost"
                            >
                                <XIcon />
                            </Button>
                        ) : null}
                    </>
                }
            />
            <ScrollArea
                className="min-h-0 flex-1"
                data-happy-desktop-ui="agent-trace-panel-body"
                viewportClassName="flex flex-col overflow-y-auto"
            >
                {state ? (
                    <Empty data-happy-desktop-ui="agent-trace-panel-state" data-state={state.kind}>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                {state.kind === "loading" ? (
                                    <Spinner />
                                ) : state.kind === "error" ? (
                                    <CircleAlertIcon />
                                ) : (
                                    <ActivityIcon />
                                )}
                            </EmptyMedia>
                            <EmptyTitle>{state.title}</EmptyTitle>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div className="p-3">
                        <Trace data-happy-desktop-ui="agent-trace-panel-entries">
                            {local.entries.map((entry) => (
                                <TraceLine
                                    className="w-full"
                                    data-happy-desktop-ui="agent-trace-panel-entry"
                                    data-kind={entry.kind}
                                    data-entry-status={entry.status}
                                    key={entry.id}
                                    status={
                                        entry.status === "running"
                                            ? "running"
                                            : entry.status === "failed"
                                              ? "error"
                                              : undefined
                                    }
                                >
                                    <TraceIcon data-happy-desktop-ui="agent-trace-panel-entry-icon">
                                        {entry.status === "running" ? (
                                            <Spinner />
                                        ) : (
                                            <Icon name={agentTraceKindIcon(entry.kind)} />
                                        )}
                                    </TraceIcon>
                                    <TraceTitle data-happy-desktop-ui="agent-trace-panel-entry-title">
                                        {entry.title}
                                    </TraceTitle>
                                    {entry.detail !== undefined ? (
                                        <TraceDescription
                                            className="min-w-0 flex-1"
                                            data-happy-desktop-ui="agent-trace-panel-entry-detail"
                                        >
                                            <span className="block truncate font-mono text-xs">
                                                {entry.detail}
                                            </span>
                                        </TraceDescription>
                                    ) : null}
                                    <TraceDescription
                                        className="ml-auto"
                                        data-happy-desktop-ui="agent-trace-panel-entry-time"
                                    >
                                        {formatUtcClock(entry.occurredAt)}
                                    </TraceDescription>
                                </TraceLine>
                            ))}
                        </Trace>
                    </div>
                )}
            </ScrollArea>
        </section>
    );
}
