import type { CSSProperties } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import type { DelegatedAgentSummary } from "happy-desktop-state";
import { CpuIcon } from "lucide-react";
import { CompactActivityRow } from "./CompactActivityRow";
import { Spinner } from "./components/ui/spinner";
import { Trace, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "./components/ui/trace";
import { elapsedTimeFormat } from "./elapsedTimeFormat";
import { cn } from "./lib/utils";

export type DelegatedAgentActivityProps = {
    child: DelegatedAgentSummary;
    /**
     * Reference epoch millis a running child clocks its elapsed time against.
     * The owner supplies one shared clock so no row runs a timer of its own.
     */
    now?: number;
    /** @deprecated The stock Spinner has no parked frames; kept so fixtures compile. */
    spinnerFrame?: number;
    /** Opens the selected child session. */
    onSelect?: (sessionId: string) => void;
    /** The side panel draws the child as one of its list items. */
    placement?: "transcript" | "panel";
    /** Optional panel wording for a settled child. */
    completedLabel?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const STATUS_LABELS: Record<DelegatedAgentSummary["status"], string> = {
    idle: "Idle",
    queued: "Queued",
    running: "Running",
    completed: "Completed",
    aborted: "Stopped",
    suspended: "Suspended",
    error: "Failed",
    archived: "Closed",
};

const TOKENS = new Intl.NumberFormat("en-US");

function taskLabel(child: DelegatedAgentSummary): string {
    return child.taskName ?? child.description;
}

/**
 * How long this child has been working. A run still going counts up from when
 * it started against the shared clock; a settled one keeps what it recorded.
 */
function childElapsed(child: DelegatedAgentSummary, now: number | undefined): number | undefined {
    if (child.status === "running" && child.activeSince !== undefined && now !== undefined)
        return (child.elapsedMs ?? 0) + Math.max(0, now - child.activeSince);
    return child.elapsedMs;
}

/** Compact visible state label used in the row's facts. */
function statusLabel(status: DelegatedAgentSummary["status"]): string {
    return STATUS_LABELS[status].toLocaleLowerCase("en-US");
}

/**
 * One delegated child in the same grammar as ordinary tool activity: in the
 * transcript a stock Trace line — the Agent call, its task and model, then its
 * status, elapsed time and tokens — and in the activity panel one of the
 * panel's stock Items. Only a child still being prepared spins.
 */
export function DelegatedAgentActivity(props: DelegatedAgentActivityProps) {
    const child = props.child;
    const preparing = child.status === "idle" || child.status === "queued";
    const elapsed = childElapsed(child, props.now);
    const status =
        child.status === "completed"
            ? (props.completedLabel ?? STATUS_LABELS.completed).toLocaleLowerCase("en-US")
            : statusLabel(child.status);
    const label = taskLabel(child);
    const accessibleFacts = [
        `model ${child.modelId}`,
        child.status === "completed"
            ? (props.completedLabel ?? STATUS_LABELS.completed)
            : STATUS_LABELS[child.status],
        ...(elapsed === undefined ? [] : [elapsedTimeFormat(elapsed)]),
        ...(child.totalTokens === undefined ? [] : [`${TOKENS.format(child.totalTokens)} tokens`]),
    ];
    const accessibleLabel = `${props.onSelect ? "Open delegated task" : "Delegated task"} ${label}, ${accessibleFacts.join(", ")}`;
    const facts = [
        status,
        ...(elapsed === undefined ? [] : [elapsedTimeFormat(elapsed)]),
        ...(child.totalTokens === undefined ? [] : [`${TOKENS.format(child.totalTokens)} tokens`]),
    ];

    if (props.placement === "panel")
        return (
            <CompactActivityRow
                accessibleLabel={accessibleLabel}
                arguments={[label, child.modelId]}
                className={props.className}
                data-testid={props["data-testid"]}
                icon="agents"
                meta={facts}
                {...(props.onSelect ? { onClick: () => props.onSelect?.(child.sessionId) } : {})}
                placement="panel"
                preparing={preparing}
                preparingLabel={`Preparing ${label}`}
                style={props.style}
                verb="Agent"
            />
        );

    const line = (
        <TraceLine status={preparing ? "running" : child.status === "error" ? "error" : undefined}>
            <TraceIcon data-happy-desktop-ui="delegated-agent-glyph">
                {preparing ? <Spinner aria-label={`Preparing ${label}`} /> : <CpuIcon />}
            </TraceIcon>
            <TraceTitle className="shrink-0">Agent</TraceTitle>
            <TraceTitle data-happy-desktop-ui="delegated-agent-arguments">
                {label} · {child.modelId}
            </TraceTitle>
            <TraceDescription data-happy-desktop-ui="delegated-agent-meta">
                {facts.join(" · ")}
            </TraceDescription>
        </TraceLine>
    );
    return (
        <div
            className={cn(
                // A tool row's place: 6px above and below its 20px line, the
                // 30px text column, and the inset of the Message that opens its
                // turn — or none at the trailing edge beside a trace control.
                "happy-delegated-agent flex w-full min-w-0 py-1.5 pr-5 pl-7.5 in-[.happy-delegated-agent-entry--trace]:pr-0 in-[.happy-message--activity-lead]:pr-0 in-[.happy-message--activity-lead]:pl-0",
                props.className,
            )}
            data-happy-desktop-ui="delegated-agent"
            data-placement="transcript"
            data-status={child.status}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <Trace>
                {props.onSelect ? (
                    <ButtonPrimitive
                        aria-label={accessibleLabel}
                        onClick={() => props.onSelect?.(child.sessionId)}
                    >
                        {line}
                    </ButtonPrimitive>
                ) : (
                    <span aria-label={accessibleLabel} role="group">
                        {line}
                    </span>
                )}
            </Trace>
        </div>
    );
}
