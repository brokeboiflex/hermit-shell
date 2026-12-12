import { type CSSProperties } from "react";
import { CircleQuestionMarkIcon, ClockIcon } from "lucide-react";
import { Spinner } from "./components/ui/spinner";
import { partitionComponentProps } from "./componentProps";
import { elapsedTimeFormat } from "./elapsedTimeFormat";
import { cn } from "./lib/utils";
import { ShimmerText } from "./ShimmerText";
import { TypedText } from "./TypedText";
import { WaitRing, waitFinishDateLabel, waitRemainingLabel } from "./WaitRing";

export type AgentWorkingPhase =
    | "waiting"
    | "working"
    | "thinking"
    | "generatingTools"
    | "callingTools"
    | "texting"
    /** The turn itself has ended and only the agents it delegated to are still working. */
    | "delegating";

export interface AgentWorkingStatusProps {
    /** Paints the status without changing its stable layout slot or DOM identity. */
    readonly active?: boolean;
    /**
     * The turn is blocked on a structured answer, so a still question mark
     * stands where the loader would and no work animation is shown.
     */
    readonly awaitingInput?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
    /** Elapsed time from request send, supplied by the owning surface clock. */
    readonly elapsedMs?: number;
    /**
     * Humanized activity text from the agent, shown instead of the phase word.
     * Falls back to the phase label when the agent says nothing about its work.
     */
    readonly label?: string;
    /**
     * `typewriter` (default) retypes the phase word when it changes; `calm`
     * changes it in place under one continuous shimmer.
     */
    readonly motion?: "typewriter" | "calm";
    /** Current work projected by the owning product store. */
    readonly phase?: AgentWorkingPhase;
    /**
     * The scheduled wait this turn is sitting inside, measured against the
     * owning surface's clock. While one is running it replaces the spinner, the
     * agent's own "waiting until <time>" label, and the turn clock: a reader
     * watching a wait wants how much longer, not three numbers to subtract.
     */
    readonly wait?: AgentWaitStatus;
    /**
     * The turn is sitting inside a scheduled wait whose end this surface was
     * not told. It is deliberately doing nothing, so a still clock takes the
     * loader's box and the phase reads "Waiting" without shimmer or retyping.
     * A known `wait` outranks it with the ring and the countdown.
     */
    readonly waiting?: boolean;
    readonly style?: CSSProperties;
}

/** One scheduled wait, as both of its ends plus the clock it is measured against. */
export interface AgentWaitStatus {
    /** Epoch ms the wait began at. */
    readonly startedAt: number;
    /** Epoch ms the wait ends at. */
    readonly dueAt: number;
    /** Current time from the owning surface's clock. */
    readonly now: number;
}

/** Fixed virtualized row height, including the status's 4px leading clearance. */
export const AGENT_WORKING_STATUS_ROW_HEIGHT = 36;

const PHASE_LABELS: Readonly<Record<AgentWorkingPhase, string>> = {
    waiting: "Waiting for model",
    working: "Working",
    thinking: "Thinking",
    generatingTools: "Generating tools",
    callingTools: "Calling tools",
    texting: "Texting",
    delegating: "Working in subagents",
};

/** The phase word a scheduled wait shows in place of "Thinking". */
function waitLabel(wait: AgentWaitStatus): string {
    const remaining = wait.dueAt - wait.now;
    return remaining > 0 ? `Wait for ${waitRemainingLabel(remaining)}` : "Wait ending";
}

/** Live footer for one active agent turn: loader, elapsed clock, and phase. */
export function AgentWorkingStatus(props: AgentWorkingStatusProps) {
    const [local] = partitionComponentProps(props, [
        "active",
        "awaitingInput",
        "className",
        "data-testid",
        "elapsedMs",
        "label",
        "motion",
        "phase",
        "style",
        "wait",
        "waiting",
    ]);
    const label = local.label ?? PHASE_LABELS[local.phase ?? "working"];
    return (
        <div
            aria-hidden={local.active === false ? "true" : undefined}
            aria-live={local.active === false ? undefined : "polite"}
            // The running footer reads at the transcript's 16px/24px body
            // measure in its quiet ink. It keeps its slot and DOM identity while
            // inactive, collapsed and hidden. Its width, flex and insets are the
            // owning transcript's placement (agent-working-status.css).
            className={cn(
                "happy-agent-working-status pointer-events-none invisible relative flex h-0 items-center overflow-hidden text-base whitespace-nowrap text-muted-foreground opacity-0 data-active:visible data-active:h-8 data-active:opacity-100",
                local.className,
            )}
            data-active={local.active === false ? undefined : ""}
            data-awaiting-input={local.awaitingInput ? "" : undefined}
            data-happy-desktop-ui="agent-working-status"
            data-testid={local["data-testid"]}
            style={local.style}
        >
            {/* One typographic run after the loader: clock, separator, and
                phase share one family, size, line box and baseline. The glyph
                takes the 16px column every activity row's TraceIcon takes, and
                the text starts the same 8px past it. */}
            <span
                className="flex min-w-0 flex-[0_1_auto] items-baseline gap-2"
                data-happy-desktop-ui="agent-working-status-state"
            >
                {local.awaitingInput ? (
                    <>
                        <CircleQuestionMarkIcon className="size-4 shrink-0 self-center text-destructive" />
                        <span
                            className="min-w-0 truncate"
                            data-happy-desktop-ui="agent-working-status-phase"
                        >
                            Waiting for answer
                        </span>
                    </>
                ) : (
                    <>
                        {/* A wait takes the loader's box, because the share of a
                            known interval already spent is the honest version
                            of the same glyph. */}
                        {local.wait ? (
                            <WaitRing
                                className="shrink-0 self-center"
                                finishAt={local.wait.dueAt}
                                now={local.wait.now}
                                size={16}
                                startedAt={local.wait.startedAt}
                            />
                        ) : local.waiting ? (
                            <ClockIcon className="size-4 shrink-0 self-center" />
                        ) : (
                            <Spinner aria-label={label} className="shrink-0 self-center" />
                        )}
                        {local.elapsedMs === undefined ? null : (
                            <>
                                <span
                                    className="shrink-0 tabular-nums"
                                    data-happy-desktop-ui="agent-working-status-timer"
                                >
                                    {elapsedTimeFormat(local.elapsedMs)}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className="shrink-0 text-muted-foreground/60"
                                >
                                    ·
                                </span>
                            </>
                        )}
                        {local.wait ? (
                            <span
                                className="min-w-0 truncate tabular-nums"
                                data-happy-desktop-ui="agent-working-status-phase"
                                title={`Until ${waitFinishDateLabel(local.wait.dueAt)}`}
                            >
                                {waitLabel(local.wait)}
                            </span>
                        ) : local.waiting ? (
                            <span
                                className="min-w-0 truncate"
                                data-happy-desktop-ui="agent-working-status-phase"
                            >
                                Waiting
                            </span>
                        ) : (
                            /* The typed label clips its overflow, which moves an
                               inline-block's baseline to its bottom edge; top
                               aligned, it shares the clock's baseline. */
                            <span
                                className="min-w-0 truncate [&_.happy-typed-text]:min-w-0 [&_.happy-typed-text]:align-top [&_.happy-typed-text]:font-sans"
                                data-happy-desktop-ui="agent-working-status-phase-slot"
                            >
                                {local.motion === "calm" ? (
                                    <ShimmerText
                                        data-happy-desktop-ui="agent-working-status-phase"
                                        sweep="sheen"
                                        tone="muted"
                                    >
                                        {label}
                                    </ShimmerText>
                                ) : (
                                    <TypedText
                                        data-happy-desktop-ui="agent-working-status-phase"
                                        value={label}
                                    />
                                )}
                            </span>
                        )}
                    </>
                )}
            </span>
        </div>
    );
}
