import { useRef, useState, type CSSProperties } from "react";
import type { ConversationComputeState } from "happy-desktop-state";
import {
    BoxIcon,
    CircleAlertIcon,
    CircleCheckIcon,
    CircleStopIcon,
    CloudOffIcon,
    HourglassIcon,
    type LucideIcon,
} from "lucide-react";
import {
    Trace,
    TraceCollapsible,
    TraceCollapsibleContent,
    TraceCollapsibleTrigger,
    TraceDescription,
    TraceIcon,
    TraceLine,
    TraceTitle,
} from "./components/ui/trace";
import { CopyButton } from "./CopyButton";
import { cn } from "./lib/utils";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
import { ScrollingText } from "./ScrollingText";

export interface ConversationComputeEventProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    /** Time spent preparing so far, when the daemon measured it. */
    readonly elapsedMs?: number;
    /** The instance every event of one materialization shares. */
    readonly instanceId: string;
    /** The provider's own sentence about this step. */
    readonly message: string;
    /** Start with the detail list open (blueprint/tests). */
    readonly defaultExpanded?: boolean;
    /** Controlled disclosure state for a virtualized transcript row. */
    readonly expanded?: boolean;
    /** Reports disclosure changes so an owner can rebuild modeled row geometry. */
    readonly onExpandedChange?: (expanded: boolean) => void;
    /** Materialization progress, when the provider reports one. */
    readonly percent?: number;
    /** The provider's step name inside the lifecycle, such as `pulling_image`. */
    readonly phase: string;
    /** The compute provider plugin that owns the instance. */
    readonly provider: string;
    readonly state: ConversationComputeState;
    readonly style?: CSSProperties;
    /** The daemon's complete line, copied verbatim when a reader reports it. */
    readonly text: string;
}

/**
 * What each lifecycle state is called and what it is drawn with. The wording is
 * the reader's, not the protocol's: a person waiting on a session wants to know
 * whether the machine is coming, here, gone, or broken.
 */
const STATES: Record<
    ConversationComputeState,
    {
        readonly label: string;
        readonly glyph: LucideIcon;
        readonly tone: "busy" | "done" | "idle" | "error";
    }
> = {
    unprovisioned: { label: "Compute not started", glyph: BoxIcon, tone: "idle" },
    provisioning: { label: "Preparing compute", glyph: HourglassIcon, tone: "busy" },
    ready: { label: "Compute ready", glyph: CircleCheckIcon, tone: "done" },
    /* No machine can be had at all — a different thing from one that broke on
       the way up, and the only one of these a reader cannot wait out. */
    unavailable: { label: "Compute unavailable", glyph: CloudOffIcon, tone: "error" },
    stopped: { label: "Compute stopped", glyph: CircleStopIcon, tone: "idle" },
    failed: { label: "Compute failed", glyph: CircleAlertIcon, tone: "error" },
};

/** A duration a reader can read at a glance, from Happy Agent's millisecond measure. */
function elapsedLabel(elapsedMs: number): string {
    const seconds = Math.round(elapsedMs / 1_000);
    if (seconds < 60) return `${String(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    return `${String(minutes)}m ${String(seconds % 60)}s`;
}

/**
 * ConversationComputeEvent — one durable compute lifecycle row in a transcript.
 *
 * A session whose workspace has to be materialized first spends its opening
 * seconds waiting on a machine, and when a provider breaks it never gets one at
 * all. Both belong in the transcript, in order, beside the messages they hold
 * up: this row is a stock Trace line, the same one a tool call is, so a run of
 * progress notices reads as a list rather than as an interruption, and a
 * failure takes the line's error status so it cannot be skimmed past.
 *
 * The line a reader always gets is the daemon's own sentence. The provider,
 * phase, and instance behind it are one disclosure away rather than crowding the
 * row, and they are the fields a reader repeats when reporting a broken
 * provider. Nothing here is derived from anything but the values Happy Agent published.
 */
export function ConversationComputeEvent(props: ConversationComputeEventProps) {
    const [ownOpen, setOwnOpen] = useState(props.defaultExpanded ?? false);
    const disclosureAnchor = useMessageListDisclosureAnchor();
    const trigger = useRef<HTMLButtonElement>(null);
    const open = props.expanded ?? ownOpen;
    const setOpen = (next: boolean) => {
        if (trigger.current) disclosureAnchor?.(trigger.current);
        if (props.expanded === undefined) setOwnOpen(next);
        props.onExpandedChange?.(next);
    };
    const state = STATES[props.state];
    const Glyph = state.glyph;
    const progress =
        props.percent === undefined ? undefined : `${String(Math.round(props.percent))}%`;
    const elapsed = props.elapsedMs === undefined ? undefined : elapsedLabel(props.elapsedMs);
    return (
        <div
            className={cn(
                // A compute row keeps a tool row's place: 6px above and below its
                // 20px line, the transcript's 30px leading inset and prose's
                // trailing edge, or the inset of the Message that opens its turn.
                "happy-conversation-compute group/compute flex w-full flex-col py-1.5 pr-24 pl-7.5 in-[.happy-message--activity-lead]:pr-0 in-[.happy-message--activity-lead]:pl-0",
                props.className,
            )}
            data-happy-desktop-ui="conversation-compute"
            data-state={props.state}
            data-testid={props["data-testid"]}
            data-tone={state.tone}
            style={props.style}
        >
            <Trace>
                <TraceCollapsible onOpenChange={setOpen} open={open}>
                    <div
                        className="flex min-w-0 items-center gap-1"
                        data-happy-desktop-ui="conversation-compute-row"
                    >
                        <TraceCollapsibleTrigger
                            aria-label={`${state.label}: ${open ? "hide details" : "details"}`}
                            data-happy-desktop-ui="conversation-compute-toggle"
                            ref={trigger}
                        >
                            <TraceLine
                                status={
                                    state.tone === "error"
                                        ? "error"
                                        : state.tone === "busy"
                                          ? "running"
                                          : undefined
                                }
                            >
                                <TraceIcon data-happy-desktop-ui="conversation-compute-icon">
                                    <Glyph />
                                </TraceIcon>
                                <TraceTitle
                                    className="shrink-0"
                                    data-happy-desktop-ui="conversation-compute-label"
                                >
                                    {state.label}
                                </TraceTitle>
                                {/* The provider's sentence scrolls sideways rather
                                    than ending in an ellipsis: a failure a reader
                                    cannot finish reading is not a report. */}
                                <ScrollingText data-happy-desktop-ui="conversation-compute-message">
                                    <span
                                        className={
                                            state.tone === "busy"
                                                ? "shimmer motion-reduce:shimmer-none"
                                                : undefined
                                        }
                                    >
                                        {props.message}
                                    </span>
                                </ScrollingText>
                                {progress === undefined ? null : (
                                    <TraceDescription data-happy-desktop-ui="conversation-compute-percent">
                                        {progress}
                                    </TraceDescription>
                                )}
                                {elapsed === undefined ? null : (
                                    <TraceDescription data-happy-desktop-ui="conversation-compute-elapsed">
                                        {elapsed}
                                    </TraceDescription>
                                )}
                            </TraceLine>
                        </TraceCollapsibleTrigger>
                        <span className="flex shrink-0 opacity-0 transition-opacity group-focus-within/compute:opacity-100 group-hover/compute:opacity-100">
                            <CopyButton
                                className="-my-0.5"
                                data-happy-desktop-ui="conversation-compute-copy"
                                label="Copy compute event"
                                text={props.text}
                            />
                        </span>
                    </div>
                    <TraceCollapsibleContent>
                        <dl
                            className="flex flex-wrap items-center gap-x-4 gap-y-1"
                            data-happy-desktop-ui="conversation-compute-details"
                        >
                            <ComputeDetail label="Provider" value={props.provider} />
                            <ComputeDetail label="Phase" value={props.phase} />
                            <ComputeDetail label="Instance" value={props.instanceId} />
                            {elapsed === undefined ? null : (
                                <ComputeDetail label="Elapsed" value={elapsed} />
                            )}
                        </dl>
                    </TraceCollapsibleContent>
                </TraceCollapsible>
            </Trace>
        </div>
    );
}

/** One field a reader quotes when reporting a provider: its name, then its value as written. */
function ComputeDetail(props: { readonly label: string; readonly value: string }) {
    return (
        <div
            className="flex min-w-0 items-baseline gap-1.5 text-xs"
            data-happy-desktop-ui="conversation-compute-detail"
        >
            <dt className="shrink-0 font-medium text-muted-foreground">{props.label}</dt>
            <dd className="min-w-0 font-mono wrap-anywhere text-foreground">{props.value}</dd>
        </div>
    );
}
