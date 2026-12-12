import type { CSSProperties } from "react";
import { Button } from "./components/ui/button";
import { Progress, ProgressLabel } from "./components/ui/progress";
import { cn } from "./lib/utils";

/**
 * Where one step of a sequence has got to.
 *
 * `running` is deliberately two things — a step that can measure itself and one
 * that cannot — because most steps of a real sequence cannot. A step draws its
 * fraction once it has one to draw, and sweeps while it has none or none of it
 * is done. `failed` is where a sequence stopped, not a step that finished badly.
 */
export type SegmentedProgressState = "pending" | "running" | "done" | "failed";

/** One step of the sequence, as one segment of the bar. */
export interface SegmentedProgressSegment {
    readonly id: string;
    readonly label: string;
    readonly state: SegmentedProgressState;
    /**
     * The share of this step provably done, 0 to 1. Present only on a `running`
     * step that genuinely counts something; a step that cannot measure itself
     * leaves it out. Zero is honest and worth reporting, and it draws the same
     * as absent: nothing has finished either way, so the segment sweeps until
     * there is a share of it to show.
     */
    readonly fraction?: number;
    /**
     * Returns to this step. Present only on a step the sequence can actually go
     * back to; its name becomes the button that goes there.
     */
    onSelect?(): void;
}

export interface SegmentedProgressProps {
    /** User-paced steps highlight the current stage without implying background work. */
    readonly mode?: "progress" | "steps";
    /**
     * `inverse` is for a host that draws the bar over its own backdrop: the step
     * names take the backdrop's ink rather than the page's. The tracks are the
     * stock Progress in either tone.
     */
    readonly tone?: "default" | "inverse";
    /**
     * Whether each step names itself beside its track. `hidden` is for a host that
     * already names the live step in its own words; the tracks keep their names
     * for a screen reader either way. Defaults to `visible`.
     */
    readonly labels?: "visible" | "hidden";
    /** Placement only (width, margin, flex item). */
    readonly className?: string;
    readonly "data-testid"?: string;
    /** Placement only, like `className`. */
    readonly style?: CSSProperties;
    /** Names the whole sequence for a screen reader; each segment names itself. */
    readonly label: string;
    readonly segments: readonly SegmentedProgressSegment[];
}

/**
 * The sweep of a live step with nothing in it yet: a bar of the indicator's ink
 * travelling across its track. Module-level, so React sees one ref callback for
 * the element's whole life and the animation is started once.
 */
function sweep(element: HTMLSpanElement | null): (() => void) | undefined {
    if (!element) return undefined;
    // Nothing to animate, and nothing to imply: the empty track says the same
    // thing without the movement.
    if (element.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches)
        return undefined;
    const animation = element.animate(
        [{ transform: "translateX(-100%)" }, { transform: "translateX(250%)" }],
        { duration: 1150, easing: "ease-in-out", iterations: Number.POSITIVE_INFINITY },
    );
    return () => animation.cancel();
}

/**
 * C-271 SegmentedProgress — a sequence of named steps, as a row of stock
 * Progress bars, one per step.
 *
 * A single bar can only say how far along something is; this says which part of
 * it is happening. That matters when the steps are not interchangeable — someone
 * watching an agent restart cares whether their work is still finishing or the
 * process is already gone, and one continuous bar at 40% answers neither.
 *
 * Every segment is the same width, because the steps are not comparable in
 * duration and pretending otherwise would make the bar a schedule it cannot
 * keep. The bar reports the sequence's shape and which step of it is live; only
 * a step that counts something reports a position inside itself.
 *
 * A live step with nothing in it yet sweeps, whether or not it can count. The
 * bar is watched while it advances on its own, and an empty track holding still
 * is read as one that has died — which is the wrong thing to say at the exact
 * moment the step has only just begun. In `steps` mode the current step is half
 * filled: begun, and not finished.
 *
 * Props only: which steps exist and where each one stands belong to whatever is
 * running them.
 */
export function SegmentedProgress(props: SegmentedProgressProps) {
    const steps = props.mode === "steps";
    const hidden = props.labels === "hidden";
    return (
        <div
            aria-label={props.label}
            className={cn(
                "happy-segmented-progress flex w-full flex-none items-start",
                hidden ? "gap-1.5" : "gap-2",
                props.className,
            )}
            data-happy-desktop-ui="segmented-progress"
            data-labels={hidden ? "hidden" : undefined}
            data-mode={props.mode}
            data-testid={props["data-testid"]}
            data-tone={props.tone}
            role={steps ? "list" : "group"}
            style={props.style}
        >
            {props.segments.map((segment) => {
                const fraction = segmentFraction(segment, steps);
                // Whether this segment has any ink in it, which decides between a
                // position and a sweep. Zero counts as empty: a measured step that
                // has not finished anything yet has exactly as much to show as an
                // unmeasured one.
                const empty = (fraction ?? 0) === 0;
                const sweeping = !steps && empty && segment.state === "running";
                // The step's name, dimmed until it begins and red where the
                // sequence stopped. Its weight never changes, so nothing reflows
                // as a step lights.
                const name = (
                    <span
                        className={cn(
                            "block truncate",
                            segment.state === "pending" && "opacity-50",
                            segment.state === "failed" && "text-destructive",
                        )}
                        data-happy-desktop-ui="segmented-progress-label"
                    >
                        {segment.label}
                    </span>
                );
                const stateText =
                    segment.state === "done"
                        ? "complete"
                        : segment.state === "pending"
                          ? "upcoming"
                          : segment.state === "failed"
                            ? "needs attention"
                            : "current step";
                const track = (
                    <div
                        className="relative min-w-0"
                        data-happy-desktop-ui="segmented-progress-track"
                    >
                        <Progress
                            aria-hidden={steps ? true : undefined}
                            // A number here would be invented exactly where
                            // nothing is known: a step running without counting,
                            // and a step the sequence stopped on.
                            value={fraction === undefined ? null : Math.round(fraction * 100)}
                        >
                            {steps ? null : (
                                <ProgressLabel className={hidden ? "sr-only" : "min-w-0"}>
                                    {name}
                                </ProgressLabel>
                            )}
                        </Progress>
                        {sweeping ? (
                            // Laid over the stock track (the last 4px of the
                            // Progress), so a step that starts counting part-way
                            // through leaves zero exactly once.
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 bottom-0 h-1 overflow-hidden rounded-full"
                            >
                                <span
                                    className="block h-full w-2/5 rounded-full bg-primary"
                                    ref={sweep}
                                />
                            </span>
                        ) : null}
                    </div>
                );
                if (!steps)
                    return (
                        <div
                            className="min-w-0 flex-1 basis-0"
                            data-empty={empty ? "true" : "false"}
                            data-happy-desktop-ui="segmented-progress-segment"
                            data-state={segment.state}
                            key={segment.id}
                        >
                            {track}
                        </div>
                    );
                const spoken = `${segment.label}: ${stateText}`;
                return (
                    <div
                        aria-current={
                            segment.state === "running" || segment.state === "failed"
                                ? "step"
                                : undefined
                        }
                        aria-label={segment.onSelect ? undefined : spoken}
                        className="flex min-w-0 flex-1 basis-0 flex-col gap-1"
                        data-empty={empty ? "true" : "false"}
                        data-happy-desktop-ui="segmented-progress-segment"
                        data-selectable={segment.onSelect ? "" : undefined}
                        data-state={segment.state}
                        key={segment.id}
                        role="listitem"
                    >
                        {track}
                        {hidden ? null : segment.onSelect ? (
                            /* Its margins cancel the stock xs Button's padding,
                               border and height, so its name starts on the bar's
                               edge and on the plain labels' line beside it. */
                            <Button
                                aria-label={`${spoken}, go back to this step`}
                                className="-mx-2.25 -my-1 max-w-[calc(100%+18px)] self-start"
                                onClick={segment.onSelect}
                                size="xs"
                                variant="link"
                            >
                                {name}
                            </Button>
                        ) : (
                            <span aria-hidden="true" className="text-xs font-medium">
                                {name}
                            </span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

/**
 * How much of one segment is filled, or nothing when no share is known.
 *
 * A failed step fills nothing: the fill is what has been done, and the segment
 * says the sequence ended here through its name instead. Filling it would
 * claim the step completed, which is the one thing that did not happen.
 */
function segmentFraction(segment: SegmentedProgressSegment, steps: boolean): number | undefined {
    switch (segment.state) {
        case "pending":
            return 0;
        case "done":
            return 1;
        case "failed":
            return steps ? 0 : undefined;
        case "running":
            if (steps) return 0.5;
            return segment.fraction === undefined
                ? undefined
                : Math.min(1, Math.max(0, segment.fraction));
    }
}
