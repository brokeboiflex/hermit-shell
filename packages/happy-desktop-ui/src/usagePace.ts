import type { HappyAgentProviderUsageWindow } from "happy-desktop-state";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * When a window runs out if it keeps being spent as fast as it has been since it opened, or
 * undefined when it lasts until its reset or was measured too early in the window to tell. The
 * pace is taken when the window was measured, so an old reading does not look slower with time.
 */
export function usageRunsOutAt(
    window: HappyAgentProviderUsageWindow,
    measuredAt: number,
    now: number,
): number | undefined {
    const { usedPercent: used, resetsAt, durationMs } = window;
    if (resetsAt === undefined || durationMs === undefined || durationMs <= 0) return undefined;
    if (resetsAt <= now || measuredAt >= resetsAt || used <= 0 || used >= 100) return undefined;
    const elapsed = measuredAt - (resetsAt - durationMs);
    if (elapsed < Math.max(MINUTE_MS, Math.min(durationMs * 0.01, HOUR_MS))) return undefined;
    const runsOutAt = measuredAt + ((100 - used) / used) * elapsed;
    return runsOutAt < resetsAt ? runsOutAt : undefined;
}
