import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type MouseEvent } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { Button } from "./components/ui/button";
import { Trace, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "./components/ui/trace";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
import { agentTraceMetaStats, agentTraceMetaTitle } from "./agentTraceMeta";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
export type AgentTraceRowKind =
    | "reasoning"
    | "response"
    | "tool"
    | "subagent"
    | "terminal"
    | "status";
export type AgentTraceRowStatus = "running" | "complete" | "failed";
export interface AgentTraceRowProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    readonly status: AgentTraceRowStatus;
    /** Latest meaningful activity while running. */
    readonly kind?: AgentTraceRowKind;
    readonly title?: string;
    readonly detail?: string;
    readonly entryCount: number;
    /** Tool invocations when known (shown beside “View traces” in the message meta row). */
    readonly toolCallCount?: number;
    /** Turn token total when the producer reports it. */
    readonly totalTokens?: number;
    /** The trace panel is currently showing this turn. */
    readonly open?: boolean;
    readonly onOpen?: () => void;
    /**
     * Clicking closes the trace again rather than opening a panel, so an open row
     * offers to hide it. Owners that only ever open a panel leave this off.
     */
    readonly toggles?: boolean;
    /** Accessible name, default "Agent activity". */
    readonly label?: string;
    /** A compact metadata link placed beside an assistant name. */
    readonly variant?: "meta" | "row";
    /** Closing the trace takes this row away too, so what stays put is what is above it. */
    readonly foldsAway?: boolean;
    /** The same fold affordance for another transcript body. */
    readonly toggleLabels?: { readonly closed: string; readonly open: string };
    readonly disclosureHold?: "row-start" | "row-start-or-control";
}
const KIND_ICONS: Record<AgentTraceRowKind, IconName> = {
    reasoning: "spark",
    response: "check-circle",
    tool: "terminal",
    subagent: "branch",
    terminal: "terminal",
    status: "check-circle",
};
/** Existing Icon glyph for a trace activity kind (shared with AgentTracePanel). */
export function agentTraceKindIcon(kind: AgentTraceRowKind): IconName {
    return KIND_ICONS[kind];
}

/**
 * C-067 AgentTraceRow — the control that shows or hides one agent turn's trace.
 *
 * `meta`, the form a transcript uses: a stock ghost `xs` Button on the
 * message's meta line reading "View traces" (or "Hide traces" while open, when
 * the owner made it a toggle) with the turn's tool and token counts. Its
 * negative margins give the meta line the label's own 16px box and width, so
 * the line around it keeps its geometry and only the hover fill reaches past
 * the words.
 *
 * `row`: a stock Trace line. While the turn runs it shows only the latest
 * activity — its kind glyph, title, and detail — and once the turn settles it
 * reads "View traces" with the step count.
 *
 * Clicking fires `onOpen`; `aria-expanded` reflects whether the trace is
 * currently shown. Props only — no local state or timers.
 */
export function AgentTraceRow(props: AgentTraceRowProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "status",
        "kind",
        "title",
        "detail",
        "entryCount",
        "toolCallCount",
        "totalTokens",
        "open",
        "onOpen",
        "toggles",
        "label",
        "variant",
        "foldsAway",
        "toggleLabels",
        "disclosureHold",
    ]);
    const disclosureAnchor = useMessageListDisclosureAnchor();
    const running = local.status === "running";
    const meta = local.variant === "meta";
    const stats = agentTraceMetaStats(local.toolCallCount, local.totalTokens);
    const linkLabel = local.toggleLabels
        ? local.open
            ? local.toggleLabels.open
            : local.toggleLabels.closed
        : agentTraceMetaTitle(local.toggles && local.open);
    const shared = {
        "aria-expanded": local.open === true,
        "aria-label":
            local.label ??
            (meta && stats ? `${linkLabel}, ${stats}` : meta ? linkLabel : "Agent activity"),
        "data-happy-desktop-ui": "agent-trace-row",
        "data-status": local.status,
        "data-testid": local["data-testid"],
        "data-variant": meta ? "meta" : "row",
        onClick: (event: MouseEvent<HTMLButtonElement>) => {
            /* A disclosure is a reading action. Its owner chooses the visible
               point held while the body opens or closes. */
            if (local.toggles)
                disclosureAnchor?.(
                    event.currentTarget,
                    local.disclosureHold ?? (local.foldsAway && local.open ? "above" : undefined),
                );
            local.onOpen?.();
        },
        style: local.style,
    } as const;
    if (meta)
        return (
            <Button
                {...shared}
                className={cn("-mx-[9px] -my-1", local.className)}
                size="xs"
                type="button"
                variant="ghost"
            >
                <span data-happy-desktop-ui="agent-trace-row-title-label">{linkLabel}</span>
                {stats ? (
                    <>
                        <span
                            aria-hidden="true"
                            className="happy-agent-trace-row__meta-separator size-0.5 shrink-0 rounded-full bg-current opacity-60"
                            data-happy-desktop-ui="agent-trace-row-meta-separator"
                        />
                        <span data-happy-desktop-ui="agent-trace-row-meta-stats-label">
                            {stats}
                        </span>
                    </>
                ) : null}
            </Button>
        );
    return (
        <Trace className={local.className}>
            <ButtonPrimitive {...shared}>
                <TraceLine
                    status={running ? "running" : local.status === "failed" ? "error" : undefined}
                >
                    <TraceIcon data-happy-desktop-ui="agent-trace-row-icon">
                        <Icon
                            name={
                                running && local.kind !== undefined
                                    ? agentTraceKindIcon(local.kind)
                                    : local.status === "failed"
                                      ? "alert"
                                      : "check-circle"
                            }
                        />
                    </TraceIcon>
                    <TraceTitle data-happy-desktop-ui="agent-trace-row-title">
                        {running ? (local.title ?? "Working") : linkLabel}
                    </TraceTitle>
                    {running && local.detail !== undefined ? (
                        <TraceDescription
                            className="min-w-0 flex-1"
                            data-happy-desktop-ui="agent-trace-row-detail"
                        >
                            <span className="block truncate">{local.detail}</span>
                        </TraceDescription>
                    ) : null}
                    {!running ? (
                        <TraceDescription data-happy-desktop-ui="agent-trace-row-count">
                            {`${local.entryCount} steps`}
                        </TraceDescription>
                    ) : null}
                </TraceLine>
            </ButtonPrimitive>
        </Trace>
    );
}
