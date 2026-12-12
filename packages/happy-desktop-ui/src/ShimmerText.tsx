import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";
import { cn } from "./lib/utils";

export type ShimmerTextTone = "default" | "muted" | "accent" | "inherit";
export type ShimmerTextSweep = "lift" | "sheen";
export type ShimmerTextProps = {
    className?: string;
    "data-happy-desktop-ui"?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** The text to shimmer. */
    children: ReactNode;
    /**
     * The text colour the sweep is built from. The default is ordinary text;
     * `muted` is the usual choice for a label that is waiting on something;
     * `accent` is the primary colour; `inherit` keeps whatever colour the
     * surface around it decided, so turning the shimmer on never repaints the
     * text, it only adds the travelling band.
     */
    tone?: ShimmerTextTone;
    /**
     * Kept for callers. shadcn's shimmer has one look, a pale band through
     * letters at their own colour, so both values draw it.
     */
    sweep?: ShimmerTextSweep;
    /**
     * Lets the run wrap like the prose around it. By default the shimmer is one
     * unbreakable box, which suits a label on a line of its own. A run inside a
     * paragraph — a link in a message — breaks exactly where its words would
     * without the shimmer, so turning the sweep on and off never reflows it.
     */
    inline?: boolean;
    /** One sweep, in milliseconds. */
    durationMs?: number;
    /**
     * Freezes the sweep at one position, `0` to `1` across the loop, for a
     * fixture or a screenshot that has to photograph identically every time.
     * Live surfaces leave it out and the sweep runs.
     */
    phase?: number;
};

/** shadcn's `shimmer` utility runs one sweep in this long unless told otherwise. */
const SHIMMER_DEFAULT_MS = 2000;

const TONE_CLASS: Record<ShimmerTextTone, string | undefined> = {
    default: "text-foreground",
    muted: "text-muted-foreground",
    accent: "text-primary",
    inherit: undefined,
};

/**
 * C-254 ShimmerText — a band of light travelling through a line of text, for a
 * label that is waiting on something whose progress cannot be counted.
 *
 * It is shadcn's own `shimmer` utility (shadcn/tailwind.css, the one the
 * Marker docs put on "Thinking..."): the letters stay exactly where they are
 * and readable throughout, the sweep only moves colour through them. The
 * animation is decorative; assistive technology is given the text, and a
 * reader who asked for reduced motion gets the resting colour.
 */
export function ShimmerText(props: ShimmerTextProps) {
    const [local] = partitionComponentProps(props, [
        "children",
        "className",
        "data-happy-desktop-ui",
        "data-testid",
        "durationMs",
        "inline",
        "phase",
        "style",
        "sweep",
        "tone",
    ]);
    const tone = local.tone ?? "default";
    const paused = local.phase !== undefined;
    const duration = local.durationMs ?? SHIMMER_DEFAULT_MS;
    // Wrapped into the loop rather than clamped, so a fixture may step past the
    // end — or before the start — and still land on a real frame of the sweep.
    const offset = (((local.phase ?? 0) % 1) + 1) % 1;
    return (
        <span
            className={cn(
                "happy-shimmer-text shimmer",
                local.inline ? "inline" : "inline-block",
                TONE_CLASS[tone],
                paused && "paused",
                local.className,
            )}
            data-happy-desktop-ui={local["data-happy-desktop-ui"] ?? "shimmer-text"}
            data-inline={local.inline ? "" : undefined}
            data-paused={paused ? "" : undefined}
            data-sweep={local.sweep ?? "lift"}
            data-testid={local["data-testid"]}
            data-tone={tone}
            style={
                {
                    ...local.style,
                    ...(local.durationMs === undefined
                        ? {}
                        : { "--shimmer-duration": `${String(duration)}ms` }),
                    ...(paused ? { animationDelay: `${String(-offset * duration)}ms` } : {}),
                } as CSSProperties
            }
        >
            {local.children}
        </span>
    );
}
