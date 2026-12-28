import type {
    HappyAgentProviderUsageAmount,
    HappyAgentProviderUsageCredits,
    HappyAgentProviderUsageEntry,
    HappyAgentProviderUsageLimit,
    HappyAgentProviderUsageReading,
} from "happy-desktop-state";

const PERIODS = { fiveHour: "Session", weekly: "Weekly", monthly: "Monthly" } as const;

/** A further limit as its row names it, such as "Weekly · Opus" or "Spend limit". */
export function usageLimitLabel(limit: HappyAgentProviderUsageLimit): string {
    return limit.period === undefined ? limit.name : `${PERIODS[limit.period]} · ${limit.name}`;
}

function figure(value: number, currency: string | undefined): string {
    return new Intl.NumberFormat(
        "en-US",
        currency === undefined
            ? { maximumFractionDigits: 2 }
            : {
                  style: "currency",
                  currency,
                  // Spending under one unit keeps the digits rounding would erase.
                  ...(value !== 0 && Math.abs(value) < 1 ? { maximumFractionDigits: 4 } : {}),
              },
    ).format(value);
}

/** What stands behind a percentage, such as "€12.50 of €50.00 spent" or "1,234 credits left". */
export function usageAmountLabel(
    amount: HappyAgentProviderUsageAmount | undefined,
): string | undefined {
    if (amount === undefined) return undefined;
    const { currency, used, limit, remaining } = amount;
    const unit = (value: number) =>
        currency !== undefined ? "" : value === 1 ? " credit" : " credits";
    if (used !== undefined && limit !== undefined)
        return `${figure(used, currency)} of ${figure(limit, currency)}${unit(limit)} spent`;
    if (remaining !== undefined) return `${figure(remaining, currency)}${unit(remaining)} left`;
    if (used !== undefined) return `${figure(used, currency)}${unit(used)} spent`;
    return limit === undefined ? undefined : `${figure(limit, currency)}${unit(limit)} at most`;
}

/** Whether a reading tells anything of the account itself, beyond the tokens it spent. */
export function usageReadingTells(
    reading: HappyAgentProviderUsageReading | undefined,
): reading is HappyAgentProviderUsageReading {
    return (
        reading !== undefined &&
        (reading.fiveHour !== undefined ||
            reading.weekly !== undefined ||
            reading.monthly !== undefined ||
            reading.limits !== undefined ||
            reading.planName !== undefined ||
            reading.exhausted === true ||
            usageCreditsLabel(reading.credits) !== undefined)
    );
}

/** Whether an account has a reading, a failed read or a lost login to tell of. */
export function usageEntryTells(entry: Omit<HappyAgentProviderUsageEntry, "refreshing">): boolean {
    return (
        usageReadingTells(entry.usage) ||
        (entry.refreshError ?? entry.error) !== undefined ||
        entry.signIn === "signed_out"
    );
}

/** A balance by name, and in words unless only the share of it that is spent is known. */
export interface UsageCreditsLabel {
    readonly label: string;
    readonly value?: string;
    readonly usedPercent?: number;
}

/** An account's spendable balance; nothing when it has none to spend. */
export function usageCreditsLabel(
    credits: HappyAgentProviderUsageCredits | undefined,
): UsageCreditsLabel | undefined {
    if (credits === undefined || (!credits.available && !credits.unlimited)) return undefined;
    const { amount, remainingCents, usedPercent } = credits;
    const label = amount !== undefined && amount.currency === undefined ? "Credits" : "Extra usage";
    if (credits.unlimited) return { label, value: "Unlimited" };
    const value =
        usageAmountLabel(amount) ??
        (remainingCents === undefined ? undefined : `${figure(remainingCents / 100, "USD")} left`);
    if (value === undefined && usedPercent !== undefined) return { label, usedPercent };
    return { label, value: value ?? "Enabled" };
}
