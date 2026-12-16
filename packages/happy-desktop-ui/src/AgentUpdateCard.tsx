import { ArrowUpRightIcon, ChevronDownIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import { cn } from "./lib/utils";
import { LottieScene } from "./LottieScene";
import { ScrollArea } from "./Scrollbar";
import { SegmentedProgress, type SegmentedProgressSegment } from "./SegmentedProgress";

/** The steps an update runs through, in the order it runs them. */
export type AgentUpdateStep = "draining" | "stopping" | "starting" | "reconnecting";

/** One agent the update is still waiting on, as the daemon named it. */
export interface AgentUpdateCardAgent {
    readonly id: string;
    /** The daemon's stage for it. */
    readonly stage: "inference" | "tools" | "compaction" | "settlement";
    /** The conversation's title, when this window knows the conversation. */
    readonly name?: string;
    /** Opens that conversation. Absent when this window cannot address it. */
    onSelect?(): void;
}

/**
 * What the card is about: moving onto another version, or coming back on the
 * same one. Only the words that close it differ.
 */
export type AgentUpdateCardReason = "update" | "restart";

export type AgentUpdateCardView =
    | {
          readonly kind: "draining";
          /** How long the whole restart has been going, from its own start. */
          readonly elapsedMs?: number;
          /** The waiting agents the reader would recognise, in the daemon's order. */
          readonly agents: readonly AgentUpdateCardAgent[];
          /**
           * How many such agents are waiting in all: the list, plus any the
           * daemon left out of a long one. Internal workers are not counted.
           */
          readonly agentCount: number;
          /** Other work still open, such as internal workers and API writes. */
          readonly operationCount: number;
          /** The share of the drain already finished, once the daemon has reported one. */
          readonly fraction?: number;
      }
    | { readonly kind: "stopping"; readonly killed: boolean; readonly elapsedMs?: number }
    | { readonly kind: "starting"; readonly elapsedMs?: number }
    | { readonly kind: "reconnecting"; readonly elapsedMs?: number }
    /** `tookMs` is present only when the update's start is known. */
    | { readonly kind: "done"; readonly tookMs?: number; readonly reason?: AgentUpdateCardReason }
    | {
          readonly kind: "failed";
          readonly failedAt: AgentUpdateStep;
          readonly message: string;
          readonly reason?: AgentUpdateCardReason;
      };

export interface AgentUpdateCardProps {
    readonly view: AgentUpdateCardView;
    /**
     * Folds the card away. While the update runs it can be opened again from
     * the footer; once it has finished or failed, folding it away clears it.
     */
    onCollapse(): void;
    /** Runs the update again. Offered only on a failed card. */
    onRetry?(): void;
    /**
     * Hands the failure to the Chief of Staff. Absent while the Chief of Staff
     * cannot be reached, so the card never offers a link that goes nowhere.
     */
    onChiefOfStaffAsk?(): void;
    /** The handoff is being written; the link waits for it. */
    chiefOfStaffPending?: boolean;
    /** The Chief of Staff bot's live name. Defaults to "Chief of Staff". */
    chiefOfStaffName?: string;
    /**
     * Stops waiting for the work still running and restarts at once. Offered
     * only while work is finishing; the link says what it costs.
     */
    onRestartNow?(): void;
    /** The restart was asked for; the link waits for the daemon to stop. */
    restartNowPending?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
}

/** What an agent is doing, named the way a status is named. */
const STAGE_WORDS: Record<AgentUpdateCardAgent["stage"], string> = {
    compaction: "Compacting history",
    inference: "Thinking",
    settlement: "Finishing up",
    tools: "Running a tool",
};

const STEPS: readonly { readonly id: AgentUpdateStep; readonly label: string }[] = [
    { id: "draining", label: "Finishing work" },
    { id: "stopping", label: "Shutting down" },
    { id: "starting", label: "Starting" },
    { id: "reconnecting", label: "Reconnecting" },
];

/** Every card has exactly this many detail lines, filled or not. */
const DETAIL_LINES = 3;

/**
 * What skipping the drain costs, said beside the action. A shell command or a
 * file edit still running is stopped and recorded as interrupted, and is not
 * run again after the restart; a read-only tool is, and a reply being written
 * picks up from what was saved.
 */
const RESTART_COST = "stops tools";

const RESTART_LINE = { kind: "restart" } as const;
/** The narrow card's cost of "Restart now", on its own line under the action. */
const RESTART_COST_LINE = { kind: "text", text: "Stops running tools" } as const;

type Line =
    | { readonly kind: "empty" }
    | { readonly kind: "text"; readonly text: string }
    | { readonly kind: "error"; readonly text: string }
    | { readonly kind: "agent"; readonly agent: AgentUpdateCardAgent }
    | { readonly kind: "more"; readonly count: number }
    | { readonly kind: "restart" }
    /** "Try again", and beside it whether the previous version is still serving. */
    | { readonly kind: "retry"; readonly previousRunning: boolean }
    | { readonly kind: "ask" };

/**
 * C-288 AgentUpdateCard — a Happy Agent update, told while the window keeps
 * working, as a stock Card (size sm): the step as the CardTitle with how long
 * the update has been going as its CardDescription, the fold control in the
 * CardAction, the snail beside three detail lines in the CardContent, and the
 * four-step bar in the CardFooter.
 *
 * The width is its host's — the sidebar column it sits in — and every line
 * truncates inside it. The description and the three detail lines are fixed
 * slots whose words change, so a phase change only rewrites text and the card
 * never moves under the pointer while the update runs on its own. A failed card
 * grows to show a few lines of selectable, scrollable error text.
 *
 * While work is finishing the slots list what is still running first, and
 * "Restart now", which stops waiting, takes the last slot below them. On a
 * narrow card (under 240px) the slots summarise the agents in one line and say
 * what restarting costs on a line of its own, and the snail draws smaller.
 *
 * The clock is measured from the update's own start, which its owner supplies,
 * so a card shown part-way through still counts from the beginning. The bar
 * says where in the sequence the step is, so it carries no labels of its own.
 * The snail is mounted once and loops while the update runs; when it finishes
 * or fails, the cycle under way plays out and holds.
 */
export function AgentUpdateCard(props: AgentUpdateCardProps) {
    const { view } = props;
    const settled = view.kind === "done" || view.kind === "failed";
    const elapsed = settled ? undefined : view.elapsedMs;
    const detail = (line: Line, index: number) => (
        <DetailLine
            // Slots, not entities: the lines are fixed positions whose words
            // change.
            key={index}
            line={line}
            onChiefOfStaffAsk={props.onChiefOfStaffAsk}
            chiefOfStaffPending={props.chiefOfStaffPending === true}
            chiefOfStaffName={props.chiefOfStaffName ?? "Chief of Staff"}
            onRestartNow={props.onRestartNow}
            restartNowPending={props.restartNowPending === true}
            onRetry={props.onRetry}
        />
    );
    return (
        /* The card's own width decides its narrow form, so the wrapper is the
           container the detail lines query. */
        <div
            className={cn("@container w-full min-w-0 select-none", props.className)}
            data-testid={props["data-testid"]}
        >
            <Card
                aria-live="polite"
                data-happy-desktop-ui="agent-update-card"
                data-phase={view.kind}
                role="status"
                size="sm"
            >
                <CardHeader>
                    <CardTitle data-happy-desktop-ui="agent-update-card-heading">
                        <span
                            className={cn(
                                "block truncate",
                                view.kind === "failed" && "text-destructive",
                            )}
                            data-happy-desktop-ui="agent-update-card-title"
                            data-tone={view.kind === "failed" ? "failed" : undefined}
                        >
                            {title(view)}
                        </span>
                    </CardTitle>
                    <CardDescription data-happy-desktop-ui="agent-update-card-elapsed">
                        {/* Tabular figures, so the clock ticking never nudges
                            anything; a settled card keeps the line empty. */}
                        <span className="block truncate tabular-nums">
                            {elapsed === undefined ? "\u00a0" : clockText(elapsed)}
                        </span>
                    </CardDescription>
                    <CardAction>
                        <Button
                            aria-label={settled ? "Dismiss" : "Hide update progress"}
                            data-happy-desktop-ui="agent-update-card-collapse"
                            onClick={props.onCollapse}
                            size="icon-sm"
                            variant="ghost"
                        >
                            <ChevronDownIcon />
                        </Button>
                    </CardAction>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center gap-3">
                        <span
                            aria-hidden="true"
                            className="flex size-14 shrink-0 items-center justify-center @max-[240px]:size-10 @max-[240px]:*:scale-[calc(40/56)]"
                        >
                            <LottieScene
                                loop={!settled}
                                name="snail"
                                replayLabel="Play the snail again"
                                size={56}
                            />
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col">
                            {view.kind === "draining" && props.onRestartNow ? (
                                /* What is still running fills the slots first,
                                   and the way out takes the last one. The narrow
                                   card cannot fit the cost beside the action, so
                                   it says it on a line of its own. */
                                <>
                                    <div className="flex min-w-0 flex-col @max-[240px]:hidden">
                                        {[
                                            ...slots(
                                                drainLines(view, DETAIL_LINES - 1),
                                                DETAIL_LINES - 1,
                                            ),
                                            RESTART_LINE,
                                        ].map(detail)}
                                    </div>
                                    <div className="hidden min-w-0 flex-col @max-[240px]:flex">
                                        {[
                                            drainSummaryNarrow(view),
                                            RESTART_LINE,
                                            RESTART_COST_LINE,
                                        ].map(detail)}
                                    </div>
                                </>
                            ) : (
                                slots(linesFilled(view), DETAIL_LINES).map(detail)
                            )}
                        </div>
                    </div>
                </CardContent>
                <CardFooter>
                    <SegmentedProgress
                        label="Update progress"
                        labels="hidden"
                        segments={segments(view)}
                    />
                </CardFooter>
            </Card>
        </div>
    );
}

/** One detail slot: a fixed-height line that truncates inside the card. */
const LINE = "flex h-6 min-w-0 items-center gap-1.5 overflow-hidden whitespace-nowrap";

function DetailLine(props: {
    line: Line;
    onRetry: (() => void) | undefined;
    onChiefOfStaffAsk: (() => void) | undefined;
    chiefOfStaffPending: boolean;
    chiefOfStaffName: string;
    onRestartNow: (() => void) | undefined;
    restartNowPending: boolean;
}) {
    const { line } = props;
    switch (line.kind) {
        case "restart":
            return (
                <div
                    className={LINE}
                    data-happy-desktop-ui="agent-update-card-line"
                    title="Restart without waiting. Running commands and file edits are stopped and not run again."
                >
                    <Button
                        className="-ml-2"
                        data-happy-desktop-ui="agent-update-card-restart-now"
                        disabled={props.restartNowPending}
                        onClick={props.onRestartNow}
                        size="xs"
                        variant="link"
                    >
                        {props.restartNowPending ? "Restarting…" : "Restart now"}
                    </Button>
                    <span className="truncate text-muted-foreground @max-[240px]:hidden">{`· ${RESTART_COST}`}</span>
                </div>
            );
        case "empty":
            return (
                <div
                    aria-hidden="true"
                    className={LINE}
                    data-happy-desktop-ui="agent-update-card-line"
                />
            );
        case "error":
            return (
                <ScrollArea
                    className="max-h-20 min-h-6"
                    data-detail="error"
                    data-happy-desktop-ui="agent-update-card-line"
                    title={line.text}
                    viewportClassName="overscroll-contain"
                    viewportProps={{
                        "aria-label": "Restart or update error",
                        role: "region",
                        tabIndex: 0,
                    }}
                >
                    <div className="py-0.5 break-words whitespace-pre-wrap text-muted-foreground select-text">
                        {line.text}
                    </div>
                </ScrollArea>
            );
        case "text":
            return (
                <div
                    className={LINE}
                    data-detail="text"
                    data-happy-desktop-ui="agent-update-card-line"
                    title={line.text}
                >
                    <span className="truncate text-muted-foreground">{line.text}</span>
                </div>
            );
        case "agent": {
            // Only the name is shown, so it gets the whole row; the stage is
            // still read out to a screen reader.
            const name = line.agent.name ?? "Agent";
            const status = STAGE_WORDS[line.agent.stage];
            return (
                <div className={LINE} data-happy-desktop-ui="agent-update-card-line">
                    {line.agent.onSelect ? (
                        <Button
                            aria-label={`Open ${name} — ${status}`}
                            className="-ml-2 min-w-0 shrink"
                            data-happy-desktop-ui="agent-update-card-agent"
                            onClick={line.agent.onSelect}
                            size="xs"
                            title={name}
                            variant="link"
                        >
                            <span className="truncate">{name}</span>
                            <ArrowUpRightIcon data-icon="inline-end" />
                        </Button>
                    ) : (
                        <span
                            className="truncate font-medium"
                            data-happy-desktop-ui="agent-update-card-agent"
                            title={name}
                        >
                            {name}
                        </span>
                    )}
                </div>
            );
        }
        case "more":
            return (
                <div className={LINE} data-happy-desktop-ui="agent-update-card-line">
                    <span
                        className="truncate text-muted-foreground"
                        data-happy-desktop-ui="agent-update-card-more"
                    >
                        {`+${String(line.count)} more`}
                    </span>
                </div>
            );
        case "retry":
            return (
                <div className={LINE} data-happy-desktop-ui="agent-update-card-line">
                    {props.onRetry ? (
                        <Button
                            className="-ml-2"
                            data-happy-desktop-ui="agent-update-card-retry"
                            onClick={props.onRetry}
                            size="xs"
                            variant="link"
                        >
                            Try again
                        </Button>
                    ) : null}
                    {line.previousRunning ? (
                        <span
                            className={cn(
                                "truncate text-muted-foreground",
                                props.onRetry && "@max-[240px]:hidden",
                            )}
                            title="The previous version is still running."
                        >
                            {props.onRetry
                                ? "· old version still running"
                                : "Old version still running"}
                        </span>
                    ) : null}
                </div>
            );
        case "ask":
            return (
                <div className={LINE} data-happy-desktop-ui="agent-update-card-line">
                    {props.onChiefOfStaffAsk ? (
                        <Button
                            className="-ml-2"
                            data-happy-desktop-ui="agent-update-card-ask"
                            disabled={props.chiefOfStaffPending}
                            onClick={props.onChiefOfStaffAsk}
                            size="xs"
                            variant="ghost"
                        >
                            Ask {props.chiefOfStaffName}
                        </Button>
                    ) : null}
                </div>
            );
    }
}

function title(view: AgentUpdateCardView): string {
    switch (view.kind) {
        case "draining":
            return "Finishing work";
        case "stopping":
            return "Shutting down";
        case "starting":
            return "Starting";
        case "reconnecting":
            return "Reconnecting";
        case "done":
            return view.reason === "restart" ? "Restarted" : "Updated";
        case "failed":
            return view.reason === "restart" ? "Restart failed" : "Update failed";
    }
}

/** Exactly `count` slots, filled from the top. */
function slots(filled: readonly Line[], count: number): readonly Line[] {
    return Array.from({ length: count }, (_, index): Line => filled[index] ?? { kind: "empty" });
}

/**
 * What the drain is waiting on, in the one slot a narrow card has above
 * "Restart now": the agent when there is only one, otherwise counted.
 */
function drainSummaryNarrow(view: Extract<AgentUpdateCardView, { kind: "draining" }>): Line {
    const total = Math.max(view.agentCount, view.agents.length);
    const only = view.agents.length === 1 && total === 1 ? view.agents[0] : undefined;
    if (total === 0)
        return {
            kind: "text",
            text: view.operationCount === 0 ? "Nothing new starts." : "Background only.",
        };
    if (only) return { agent: only, kind: "agent" };
    return { kind: "text", text: `${String(total)} ${total === 1 ? "agent" : "agents"} working` };
}

/** What a drain is waiting on, in `count` lines; past that the last one counts the rest. */
function drainLines(
    view: Extract<AgentUpdateCardView, { kind: "draining" }>,
    count: number,
): readonly Line[] {
    const total = Math.max(view.agentCount, view.agents.length);
    if (total === 0)
        return [
            {
                kind: "text",
                // Internal work has no name worth reading, so it is said once
                // rather than counted.
                text:
                    view.operationCount === 0 ? "Nothing new is started." : "Background work only.",
            },
        ];
    // Everything fits only when every waiting agent was listed; past that the
    // last slot becomes the count of the rest.
    if (total <= count && view.agents.length === total)
        return view.agents.map((agent): Line => ({ kind: "agent", agent }));
    const shown = view.agents.slice(0, count - 1);
    return [
        ...shown.map((agent): Line => ({ kind: "agent", agent })),
        { kind: "more", count: total - shown.length },
    ];
}

function linesFilled(view: AgentUpdateCardView): readonly Line[] {
    switch (view.kind) {
        case "draining":
            return drainLines(view, DETAIL_LINES);
        case "stopping":
            return view.killed
                ? [
                      { kind: "text", text: "Tools stopped." },
                      { kind: "text", text: "Edits, commands not rerun." },
                  ]
                : [
                      { kind: "text", text: "All work is done." },
                      { kind: "text", text: "Nothing was lost." },
                  ];
        case "starting":
            return [{ kind: "text", text: "Your work is kept." }];
        case "reconnecting":
            return [{ kind: "text", text: "Restoring sessions." }];
        case "done":
            return view.tookMs === undefined
                ? []
                : [{ kind: "text", text: `Took ${durationText(view.tookMs)}` }];
        case "failed":
            return [
                { kind: "error", text: view.message },
                // Only a drain that failed leaves the old daemon in place. Past
                // that it has been stopped, and saying otherwise would be untrue.
                view.failedAt === "draining"
                    ? { kind: "retry", previousRunning: true }
                    : { kind: "retry", previousRunning: false },
                // A line of its own: beside "Try again" it would not fit the
                // sidebar.
                { kind: "ask" },
            ];
    }
}

function segments(view: AgentUpdateCardView): readonly SegmentedProgressSegment[] {
    const at =
        view.kind === "done"
            ? STEPS.length
            : view.kind === "failed"
              ? STEPS.findIndex((step) => step.id === view.failedAt)
              : STEPS.findIndex((step) => step.id === view.kind);
    return STEPS.map((step, index) => {
        const state =
            index < at
                ? "done"
                : index === at
                  ? view.kind === "failed"
                      ? "failed"
                      : "running"
                  : "pending";
        const fraction =
            state === "running" && view.kind === "draining" ? view.fraction : undefined;
        return {
            id: step.id,
            label: step.label,
            state,
            ...(fraction === undefined ? {} : { fraction }),
        };
    });
}

/** "0:42", "4:12", "1:03:09": a running clock, as a stopwatch reads it. */
function clockText(ms: number): string {
    const seconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(seconds / 60);
    const two = (value: number) => String(value).padStart(2, "0");
    if (minutes < 60) return `${String(minutes)}:${two(seconds % 60)}`;
    return `${String(Math.floor(minutes / 60))}:${two(minutes % 60)}:${two(seconds % 60)}`;
}

/** "42s", "1m 42s", "1h 3m": the measured time, to the second under an hour. */
function durationText(ms: number): string {
    const seconds = Math.max(1, Math.round(ms / 1000));
    if (seconds < 60) return `${String(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${String(minutes)}m ${String(seconds % 60)}s`;
    return `${String(Math.floor(minutes / 60))}h ${String(minutes % 60)}m`;
}
