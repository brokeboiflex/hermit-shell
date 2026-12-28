import {
    happyAgentServiceName,
    type HappyAgentMenusSnapshot,
    type HappyAgentProviderUsageEntry,
    type HappyAgentProviderUsageSnapshot,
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
    if (reading?.fiveHour !== undefined) {
        windows.push({
            id: "fiveHour",
            label: "Session",
            usedPercent: reading.fiveHour.usedPercent,
            ...(reading.fiveHour.resetsAt === undefined
                ? {}
                : { resetsAt: reading.fiveHour.resetsAt }),
        });
    }
    if (reading?.weekly !== undefined) {
        windows.push({
            id: "weekly",
            label: "Weekly",
            usedPercent: reading.weekly.usedPercent,
            ...(reading.weekly.resetsAt === undefined ? {} : { resetsAt: reading.weekly.resetsAt }),
        });
    }
    if (reading?.monthly !== undefined) {
        windows.push({
            id: "monthly",
            label: "Monthly",
            usedPercent: reading.monthly.usedPercent,
            ...(reading.monthly.resetsAt === undefined
                ? {}
                : { resetsAt: reading.monthly.resetsAt }),
        });
    }
    for (const limit of reading?.limits ?? []) {
        const amount = usageAmountLabel(limit.amount);
        windows.push({
            id: limit.id,
            label: usageLimitLabel(limit),
            usedPercent: limit.usedPercent,
            ...(amount === undefined ? {} : { amount }),
            ...(limit.resetsAt === undefined ? {} : { resetsAt: limit.resetsAt }),
        });
    }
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
    const creditsLabel = usageCreditsLabel(credits);
    const hasProviderData =
        windows.length > 0 || usageReadingTells(reading) || refreshError !== undefined || signedOut;
    if (!hasProviderData) return undefined;

    const providerType =
        matchingOption?.providerType ??
        sessionQuota?.providerType ??
        (poolMember !== undefined ? currentOption?.providerType : undefined);
    const accountLabel =
        poolMember?.providerName ??
        matchingOption?.providerName ??
        sessionQuota?.providerName ??
        providerId;
    const serviceName =
        providerType !== undefined ? happyAgentServiceName(providerType) : accountLabel;
    const updatedAt =
        entry?.refreshedAt ?? (usageReadingTells(reading) ? reading.capturedAt : undefined);

    return {
        serviceName,
        accountLabel,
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
        ...(entry?.refreshing ? { refreshing: true } : {}),
        ...(refreshError === undefined ? {} : { refreshError }),
        ...(signedOut ? { signedOut: true } : {}),
    };
}
