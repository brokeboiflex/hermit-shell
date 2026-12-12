import type { CSSProperties } from "react";
import { Progress } from "./components/ui/progress";

/**
 * How a usage ring is coloured: quiet while there is room, a warning when
 * little is left, and red when almost nothing is or the account cannot be
 * used until the window starts over.
 */
export type UsageRingTone = "ample" | "low" | "critical";

/** Under this share left a ring turns to its warning colour. */
const LOW_BELOW = 25;
/** Under this share left, or while the account is blocked, a ring turns red. */
const CRITICAL_BELOW = 10;

/** The tone for a window with `left` percent remaining, as the native menu bar colours it. */
export function usageRingTone(left: number, blocked = false): UsageRingTone {
    if (blocked || left < CRITICAL_BELOW) return "critical";
    return left < LOW_BELOW ? "low" : "ample";
}

export type UsageRingProps = {
    /** The share of the window left, 0–100. Absent draws an indeterminate bar: nothing measured, not nothing left. */
    left?: number;
    tone?: UsageRingTone;
    /** @deprecated Ignored: the gauge is the stock Progress at its own height. */
    size?: number;
    className?: string;
    /** Layout placement only (margin, position). */
    style?: CSSProperties;
};

/**
 * UsageRing — how much of a usage window is left, read like a battery: a stock
 * Progress whose value is the share left, so it drains as the window is spent.
 * It carries no text; the row it sits in sets the number beside it, and the
 * tone (how close the window is to running out) is said there too.
 */
export function UsageRing(props: UsageRingProps) {
    const left = props.left === undefined ? undefined : Math.min(100, Math.max(0, props.left));
    return (
        <span
            className={["inline-flex w-8 flex-none", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="usage-ring"
            data-left={left === undefined ? undefined : Math.round(left)}
            data-tone={props.tone ?? "ample"}
            style={props.style}
        >
            <Progress
                aria-label={left === undefined ? "Usage not measured" : `${Math.round(left)}% left`}
                className="w-full"
                value={left ?? null}
            />
        </span>
    );
}
