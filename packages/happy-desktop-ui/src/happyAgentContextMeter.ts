import {
    happyAgentServiceName,
    type HappyAgentMenusSnapshot,
    type HappyAgentProviderUsageSnapshot,
    type HappyAgentProviderUsageWindow,
    type HappyAgentSessionUsage,
} from "happy-desktop-state";
import type {
    ContextMeterProviderUsage,
    ContextMeterQuotaWindow,
    ContextMeterSessionUsage,
} from "./ContextMeter";
import {
    usageAmountLabel,
    usageCreditsLabel,
    usageEntryTells,
    usageLimitLabel,
    usageReadingTells,
} from "./usageLimitLabel";

/** Aggregates session-wide input, output, cache, and cost metrics for `ContextMeter`. */
export function happyAgentContextMeterSessionUsage(
    usage: HappyAgentSessionUsage | undefined,
): ContextMeterSessionUsage | undefined {
    if (usage === undefined) return undefined;
    let inputTokens = 0;
    let outputTokens = 0;
    let cacheReadTokens = 0;
    let cacheWriteTokens = 0;
    for (const group of usage.groups) {
        inputTokens += group.inputTokens;
        outputTokens += group.outputTokens;
        cacheReadTokens += group.cacheReadTokens;
        cacheWriteTokens += group.cacheWriteTokens;
    }
    if (
        inputTokens === 0 &&
        outputTokens === 0 &&
        cacheReadTokens === 0 &&
        cacheWriteTokens === 0 &&
        usage.totalCost === 0
    ) {
        return undefined;
    }
    return {
        inputTokens,
        outputTokens,
        cacheReadTokens,
        cacheWriteTokens,
        totalCost: usage.totalCost,
    };
}

/**
 * Resolves the concrete provider account id to query/refresh for the context meter.
 * Prefers the live session's active provider (which resolves pools to the member
 * serving the run), and falls back to the selected menu account or its first pool member.
 */
export function happyAgentContextMeterProviderId(
    menus: HappyAgentMenusSnapshot | undefined,
    providerSnapshot: HappyAgentProviderUsageSnapshot,
    sessionUsage: HappyAgentSessionUsage | undefined,
): string | undefined {
    if (sessionUsage?.currentProviderId !== undefined) return sessionUsage.currentProviderId;
    if (menus === undefined || menus.currentAccount === "missing") return undefined;
    const direct = menus.currentProviderId;
    const tells = (id: string) =>
        providerSnapshot.providers.some(
            (entry) => entry.providerId === id && usageEntryTells(entry),
        );
    if (direct !== undefined && tells(direct)) return direct;
    const poolMembers = menus.currentOption?.poolMembers;
    if (poolMembers !== undefined && poolMembers.length > 0) {
        const matchedMember = poolMembers.find((member) => tells(member.providerId));
        return matchedMember?.providerId ?? poolMembers[0]!.providerId;
    }
    return direct;
}

/**
 * Projects active provider plan, quota windows, credits, exhaustion, and freshness
 * for `ContextMeter` from `HappyAgentProviderUsageSnapshot` and `HappyAgentSessionUsage`.
 *
 * Does not fabricate a provider section solely because a refresh is in flight, so
 * opening the popover on an account with no limits never changes popover height.
 */
export function happyAgentContextMeterProviderUsage(
    menus: HappyAgentMenusSnapshot | undefined,
    providerSnapshot: HappyAgentProviderUsageSnapshot,
    sessionUsage: HappyAgentSessionUsage | undefined,
): ContextMeterProviderUsage | undefined {
    const providerId = happyAgentContextMeterProviderId(menus, providerSnapshot, sessionUsage);
    if (providerId === undefined) return undefined;

    const currentOption = menus?.currentOption;
    const poolMember = currentOption?.poolMembers?.find(
        (member) => member.providerId === providerId,
    );
    const matchingOption =
        currentOption?.providerId === providerId
            ? currentOption
            : menus?.modelOptions.find((option) => option.providerId === providerId);
    const sessionQuota = sessionUsage?.quotas.find((quota) => quota.providerId === providerId);
    const entry = providerSnapshot.providers.find(
        (candidate) => candidate.providerId === providerId,
    );
    const reading = entry?.usage;

    const windows: ContextMeterQuotaWindow[] = [];
    const windowAdd = (
        id: string,
        label: string,
        window: HappyAgentProviderUsageWindow | undefined,
        amount?: string,
    ) => {
        if (reading === undefined || window === undefined) return;
        windows.push({
            id,
            label,
            usedPercent: window.usedPercent,
            measuredAt: window.capturedAt ?? reading.capturedAt,
            ...(window.durationMs === undefined ? {} : { durationMs: window.durationMs }),
            ...(window.resetsAt === undefined ? {} : { resetsAt: window.resetsAt }),
            ...(amount === undefined ? {} : { amount }),
        });
    };
    windowAdd("fiveHour", "Session", reading?.fiveHour);
    windowAdd("weekly", "Weekly", reading?.weekly);
    windowAdd("monthly", "Monthly", reading?.monthly);
    for (const limit of reading?.limits ?? [])
        windowAdd(limit.id, usageLimitLabel(limit), limit, usageAmountLabel(limit.amount));
    if (windows.length === 0 && sessionQuota !== undefined) {
        for (const quotaWindow of sessionQuota.windows) {
            windows.push({
                id: quotaWindow.kind,
                label: quotaWindow.kind === "fiveHour" ? "Session" : "Weekly",
                usedPercent: quotaWindow.usedPercent,
                resetsAt: quotaWindow.resetsAt,
            });
        }
    }

    const refreshError = entry?.refreshError ?? entry?.error;
    const signedOut = entry?.signIn === "signed_out";
    const credits = reading?.credits;
    // Money is left but may not be spent: the account has it switched off.
    const creditsDisabled =
        credits !== undefined &&
        !credits.available &&
        !credits.unlimited &&
        (credits.amount?.remaining ?? 0) > 0;
    const creditsLabel = creditsDisabled
        ? { label: "Extra usage", value: "Disabled" }
        : usageCreditsLabel(credits);
    const hasProviderData =
        windows.length > 0 || usageReadingTells(reading) || refreshError !== undefined || signedOut;
    if (!hasProviderData) return undefined;

    const providerType =
        matchingOption?.providerType ??
        sessionQuota?.providerType ??
        (poolMember !== undefined ? currentOption?.providerType : undefined);
    const accountName =
        poolMember?.providerName ??
        matchingOption?.providerName ??
        sessionQuota?.providerName ??
        providerId;
    const serviceName =
        providerType !== undefined ? happyAgentServiceName(providerType) : accountName;
    const updatedAt =
        entry?.refreshedAt ?? (usageReadingTells(reading) ? reading.capturedAt : undefined);

    return {
        serviceName,
        accountLabel: reading?.accountEmail ?? accountName,
        ...(reading?.planName === undefined ? {} : { planName: reading.planName }),
        ...(reading?.exhausted === true ? { exhausted: true } : {}),
        windows,
        ...(credits === undefined || creditsLabel === undefined
            ? {}
            : {
                  credits: {
                      available: credits.available,
                      unlimited: credits.unlimited,
                      ...(credits.usedPercent === undefined
                          ? {}
                          : { usedPercent: credits.usedPercent }),
                      ...creditsLabel,
                  },
              }),
        ...(updatedAt === undefined ? {} : { updatedAt }),
        ...(entry?.retryAt === undefined ? {} : { retryAt: entry.retryAt }),
        ...(entry?.refreshing ? { refreshing: true } : {}),
        ...(refreshError === undefined ? {} : { refreshError }),
        ...(signedOut ? { signedOut: true } : {}),
    };
}
