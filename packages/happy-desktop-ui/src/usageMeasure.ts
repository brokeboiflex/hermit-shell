import type { UsageMeasure } from "happy-desktop-state";
import { createContext } from "react";
import type { UsageCreditsLabel } from "./usageLimitLabel";
import { usagePercentClamp } from "./usageTone";

/** Whether every usage figure below it says what is left or what is used. */
export const UsageMeasureContext = createContext<UsageMeasure>("left");

/** A window's share in the reader's measure, such as 62 and "62% left". */
export function usageShare(usedPercent: number, measure: UsageMeasure) {
    const left = Math.round(usagePercentClamp(100 - usedPercent));
    const percent = measure === "left" ? left : 100 - left;
    return { left, percent, label: `${String(percent)}% ${measure}` };
}

/** A balance in words, its share in the reader's measure where that is all there is. */
export function usageCreditsValue(credits: UsageCreditsLabel, measure: UsageMeasure): string {
    return credits.value ?? usageShare(credits.usedPercent ?? 0, measure).label;
}
