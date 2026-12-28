import {
    happyAgentChiefOfStaffRequestText,
    happyAgentServiceName,
    type HappyAgentChiefOfStaffRequest,
    type HappyAgentMenusSnapshot,
    type HappyAgentModelOption,
    type HappyAgentModelSelection,
    type HappyAgentProviderUsageReading,
    type HappyAgentProviderUsageSnapshot,
    type HappyAgentProviderUsageStore,
    type HappyAgentProviderUsageWindow,
    type HappyAgentSessionId,
    type HappyAgentThinkingLevel,
} from "happy-desktop-state";
import type {
    ComposerModelAccount,
    ComposerModelAccountNotice,
    ComposerModelAccountUsage,
    ComposerModelChoice,
    ComposerModelControlProps,
    ComposerModelService,
    ComposerModelUsage,
    ComposerModelUsageWatch,
    ComposerModelUsageWindow,
} from "./ComposerModelControl";
import { localDayTime } from "./localTime";
import {
    usageAmountLabel,
    usageCreditsLabel,
    usageLimitLabel,
    usageReadingTells,
} from "./usageLimitLabel";
import { usageRunsOutAt } from "./usagePace";

function choiceOf(option: HappyAgentModelOption): ComposerModelChoice {
    const effort =
        option.efforts.length > 0 ? (option.rememberedEffort ?? option.defaultEffort) : undefined;
    return {
        id: option.modelId,
        label: option.name,
        efforts: option.efforts.map((entry) => ({ id: entry.level, label: entry.label })),
        ...(effort === undefined ? {} : { effort }),
        disabled: option.disabled,
    };
}

/**
 * The notice beside the pill for a selection whose account is not an ordinary
 * choice. An unavailable one carries the exact request it would hand the
 * Chief of Staff, so the reader sees it before asking.
 */
function accountNoticeOf(
    menus: HappyAgentMenusSnapshot,
    sessionId: HappyAgentSessionId | undefined,
    ask: ((request: HappyAgentChiefOfStaffRequest) => Promise<void>) | undefined,
): ComposerModelAccountNotice | undefined {
    if (menus.currentAccount === "hidden") return { kind: "hidden" };
    if (menus.currentAccount === "available" || ask === undefined) return undefined;
    const request: HappyAgentChiefOfStaffRequest = {
        kind: "accountUnavailable",
        providerId: menus.currentProviderId,
        modelId: menus.currentModelId,
        reason: menus.currentAccount,
        ...(sessionId === undefined ? {} : { sessionId }),
    };
    const accountName = menus.currentOption?.providerName ?? menus.currentProviderId;
    return {
        kind: "unavailable",
        explanation:
            menus.currentAccount === "disabled"
                ? `The ${accountName} account is switched off, so nothing is sent to it.`
                : `The ${accountName} account is no longer configured on this Hermit Agent.`,
        request: happyAgentChiefOfStaffRequestText(request),
        onAsk: () => ask(request),
    };
}

/**
 * Maps a session menu snapshot into props for the shared composer model pill.
 *
 * Providers sharing a configured type are accounts of one service, listed in
 * catalog order. The service holding the current model opens on that model's
 * provider; any other service opens on its first account. A hidden account is
 * not listed, but a selection on it stays, named beside a grey notice; one
 * that is switched off or gone gets a red notice that can ask the Chief of
 * Staff for help. A pool lists the accounts it routes through under it, hidden
 * ones included.
 */
export function happyAgentComposerModelControlProps(
    menus: HappyAgentMenusSnapshot,
    handlers: {
        readonly onModelChange: (selection: HappyAgentModelSelection) => void;
        readonly onEffortChange: (effort?: HappyAgentThinkingLevel) => void;
        readonly disabled?: boolean;
        readonly usageWatch?: ComposerModelUsageWatch;
        /** The conversation the pill belongs to; absent before it is started. */
        readonly sessionId?: HappyAgentSessionId;
        /** Adds a request to the Chief of Staff's draft and opens it. Nothing is sent. */
        readonly onChiefOfStaffAsk?: (request: HappyAgentChiefOfStaffRequest) => Promise<void>;
        /** The Chief of Staff bot's live name, while this Happy Agent lists one. */
        readonly chiefOfStaffName?: string;
    },
): ComposerModelControlProps {
    const services: (ComposerModelService & { accounts: ComposerModelAccount[] })[] = [];
    for (const option of menus.modelOptions) {
        let service = services.find((candidate) => candidate.id === option.providerType);
        if (service === undefined) {
            service = {
                id: option.providerType,
                label: happyAgentServiceName(option.providerType),
                account: option.providerId,
                accounts: [],
            };
            services.push(service);
        }
        let account = service.accounts.find((candidate) => candidate.id === option.providerId);
        if (account === undefined) {
            account = {
                id: option.providerId,
                label: option.providerName ?? option.providerId,
                models: [],
                ...(option.poolMembers === undefined
                    ? {}
                    : {
                          members: option.poolMembers.map((member) => ({
                              id: member.providerId,
                              label: member.providerName ?? member.providerId,
                          })),
                      }),
            };
            service.accounts.push(account);
        }
        if (option.providerId === menus.currentProviderId) service.account = option.providerId;
        account.models = [...account.models, choiceOf(option)];
    }
    const listed = menus.modelOptions.some(
        (option) =>
            option.providerId === menus.currentProviderId &&
            option.modelId === menus.currentModelId,
    );
    const current = menus.currentOption;
    const effort =
        current !== undefined && current.efforts.length === 0
            ? undefined
            : (menus.currentEffort ?? current?.defaultEffort);
    const accountNotice = accountNoticeOf(menus, handlers.sessionId, handlers.onChiefOfStaffAsk);
    const ask = handlers.onChiefOfStaffAsk;
    return {
        disabled: handlers.disabled,
        services,
        ...(current === undefined || listed ? {} : { selectionModel: choiceOf(current) }),
        ...(accountNotice === undefined ? {} : { accountNotice }),
        ...(handlers.chiefOfStaffName === undefined
            ? {}
            : { chiefOfStaffName: handlers.chiefOfStaffName }),
        ...(ask === undefined ? {} : { onAccountsManage: () => ask({ kind: "accountsManage" }) }),
        selection: {
            service: current?.providerType ?? menus.currentProviderId,
            account: menus.currentProviderId,
            model: menus.currentModelId,
            ...(effort === undefined ? {} : { effort }),
        },
        usageWatch: handlers.usageWatch,
        onSelect: (selection) => {
            const effort = [...menus.modelOptions, ...(current === undefined ? [] : [current])]
                .find(
                    (option) =>
                        option.providerId === selection.account &&
                        option.modelId === selection.model,
                )
                ?.efforts.find((candidate) => candidate.level === selection.effort)?.level;
            if (
                selection.account === menus.currentProviderId &&
                selection.model === menus.currentModelId
            )
                handlers.onEffortChange(effort);
            else
                handlers.onModelChange({
                    providerId: selection.account,
                    modelId: selection.model,
                    ...(effort !== undefined ? { effort } : {}),
                });
        },
    };
}

/** A reported window, its reset told in the viewer's local time. */
function usageWindow(
    label: string,
    window: HappyAgentProviderUsageWindow,
    blocking: readonly HappyAgentProviderUsageWindow[],
    readAt: number,
    now: number,
    amount?: string,
): ComposerModelUsageWindow {
    // Without a clock nothing can be told of the time ahead.
    const runsOutAt =
        now === 0 ? undefined : usageRunsOutAt(window, window.capturedAt ?? readAt, now);
    const notes = [
        amount,
        runsOutAt === undefined
            ? undefined
            : runsOutAt <= now
              ? "May have run out at this pace"
              : `Runs out ${localDayTime(runsOutAt, now)} at this pace`,
    ].filter((part) => part !== undefined);
    return {
        label,
        usedPercent: window.usedPercent,
        ...(window.resetsAt === undefined
            ? {}
            : { resets: `resets ${localDayTime(window.resetsAt, now)}` }),
        ...(window.capturedAt === undefined ? {} : { capturedAt: window.capturedAt }),
        ...(blocking.includes(window) ? { blocking: true } : {}),
        ...(notes.length === 0 ? {} : { note: notes.join(" · ") }),
    };
}

function blockingWindows(reading: HappyAgentProviderUsageReading) {
    if (reading.exhausted !== true) return [];
    const windows = [reading.fiveHour, reading.weekly, reading.monthly].filter(
        (window): window is HappyAgentProviderUsageWindow => window !== undefined,
    );
    const full = windows.filter((window) => window.usedPercent >= 100);
    return full.length > 0
        ? full
        : [...windows].sort((left, right) => right.usedPercent - left.usedPercent).slice(0, 1);
}

function limitResetsAt(blocking: readonly HappyAgentProviderUsageWindow[]): number | undefined {
    const resets = blocking.flatMap((window) =>
        window.resetsAt === undefined ? [] : [window.resetsAt],
    );
    return resets.length === 0 ? undefined : Math.max(...resets);
}

export function happyAgentComposerModelUsageProject(
    snapshot: HappyAgentProviderUsageSnapshot,
    now: number,
): ReadonlyMap<string, ComposerModelAccountUsage> {
    const usage = new Map<string, ComposerModelAccountUsage>();
    for (const entry of snapshot.providers) {
        const reading = entry.usage;
        const hasPlan = usageReadingTells(reading);
        const updatedAt = entry.refreshedAt ?? (hasPlan ? reading.capturedAt : undefined);
        const refreshError = entry.refreshError ?? entry.error;
        const signedOut = entry.signIn === "signed_out";
        if (!hasPlan && !entry.refreshing && refreshError === undefined && !signedOut) continue;
        const blocking = hasPlan ? blockingWindows(reading) : [];
        const readAt = reading?.capturedAt ?? now;
        const row = (label: string, window: HappyAgentProviderUsageWindow | undefined) =>
            hasPlan && window ? usageWindow(label, window, blocking, readAt, now) : undefined;
        const week = row("Week", reading?.weekly);
        const session = row("Session", reading?.fiveHour);
        const month = row("Month", reading?.monthly);
        const further = [
            ...(month === undefined ? [] : [{ id: "monthly", ...month }]),
            ...(reading?.limits ?? []).map((limit) => ({
                id: limit.id,
                ...usageWindow(
                    usageLimitLabel(limit),
                    limit,
                    blocking,
                    readAt,
                    now,
                    usageAmountLabel(limit.amount),
                ),
            })),
        ];
        const limitResets = limitResetsAt(blocking);
        const credits = usageCreditsLabel(reading?.credits);
        usage.set(entry.providerId, {
            ...(week === undefined ? {} : { week }),
            ...(session === undefined ? {} : { session }),
            ...(further.length === 0 ? {} : { further }),
            ...(credits === undefined ? {} : { credits }),
            ...(updatedAt === undefined ? {} : { updatedAt }),
            ...(entry.refreshing ? { refreshing: true } : {}),
            ...(refreshError === undefined ? {} : { refreshError }),
            ...(entry.retryAt === undefined ? {} : { retryAt: entry.retryAt }),
            ...(signedOut ? { signedOut: true } : {}),
            ...(hasPlan && reading.exhausted === true
                ? {
                      limit:
                          limitResets === undefined
                              ? {}
                              : { resets: localDayTime(limitResets, now) },
                  }
                : {}),
        });
    }
    return usage;
}

const USAGE_AGE_TICK_MS = 15_000;

export function happyAgentComposerModelUsageWatch(
    store: HappyAgentProviderUsageStore,
): ComposerModelUsageWatch {
    return {
        subscribe(listener) {
            let last: HappyAgentProviderUsageSnapshot | undefined;
            // Resets and paces are worded by the time, so a tick words them again.
            const tick = () => {
                last = store.get();
                const now = Date.now();
                listener({ accounts: happyAgentComposerModelUsageProject(last, now), now });
            };
            const emit = () => {
                if (store.get() !== last) tick();
            };
            const unsubscribe = store.subscribe(emit);
            emit();
            const timer = setInterval(tick, USAGE_AGE_TICK_MS);
            return () => {
                clearInterval(timer);
                unsubscribe();
            };
        },
        refresh: (accounts) => store.usageRefresh(accounts),
    };
}
