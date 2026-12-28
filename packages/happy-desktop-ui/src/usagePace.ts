import type { HappyAgentProviderUsageWindow } from "happy-desktop-state";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

export type UsagePace =
    | { readonly kind: "unknown" | "reached" | "tight" | "onTrack" }
    | { readonly kind: "runsOut"; readonly at: number };

/**
 * Whether a window lasts until its reset if it keeps being spent as fast as it has been since it
 * opened, and when it runs out if not. Unknown when it was measured too early in the window to
 * tell. The pace is taken when the window was measured, so an old reading does not look slower
 * with time.
 */
export function usagePace(
    window: Pick<HappyAgentProviderUsageWindow, "usedPercent" | "resetsAt" | "durationMs">,
    measuredAt: number,
    now: number,
): UsagePace {
    const { usedPercent: used, resetsAt, durationMs } = window;
    if (resetsAt !== undefined && resetsAt <= now) return { kind: "unknown" };
    if (used >= 100) return { kind: "reached" };
    if (resetsAt === undefined || durationMs === undefined || durationMs <= 0)
        return { kind: "unknown" };
    const elapsed = measuredAt - (resetsAt - durationMs);
    if (
        measuredAt >= resetsAt ||
        elapsed < Math.max(MINUTE_MS, Math.min(durationMs * 0.01, HOUR_MS))
    )
        return { kind: "unknown" };
    const atReset = (used / elapsed) * durationMs;
    if (atReset > 100) return { kind: "runsOut", at: measuredAt + ((100 - used) / used) * elapsed };
    return { kind: atReset >= 90 ? "tight" : "onTrack" };
}

/** When a window runs out at its pace, or undefined when it lasts or cannot be told. */
export function usageRunsOutAt(
    window: HappyAgentProviderUsageWindow,
    measuredAt: number,
    now: number,
): number | undefined {
    const pace = usagePace(window, measuredAt, now);
    return pace.kind === "runsOut" ? pace.at : undefined;
}
