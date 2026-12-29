import {
    happyAgentChiefOfStaffRequestText,
    happyAgentServiceName,
    type HappyAgentChiefOfStaffRequest,
    type HappyAgentMenusSnapshot,
    type HappyAgentModelOption,
    type HappyAgentModelProfile,
    type HappyAgentModelSelection,
    type HappyAgentPermissionMode,
    type HappyAgentProviderUsageReading,
    type HappyAgentProviderUsageSnapshot,
    type HappyAgentProviderUsageStore,
    type HappyAgentProviderUsageWindow,
    type HappyAgentServiceTier,
    type HappyAgentSessionId,
    type HappyAgentThinkingLevel,
} from "happy-desktop-state";
import type {
    ComposerModelAccount,
    ComposerModelAccountNotice,
    ComposerModelAccountUsage,
    ComposerModelChoice,
    ComposerModelControlProps,
    ComposerModelProfile,
    ComposerModelService,
    ComposerModelUsageWatch,
    ComposerModelUsageWindow,
} from "./ComposerModelControl";
import { localDayTime } from "./localTime";
import {
    compareHarnessRuntimeOrder,
    resolveHarnessRuntimeLabel,
} from "./modelPicker/harnessRuntime";
import {
    usageAmountLabel,
    usageCreditsLabel,
    usageLimitLabel,
    usageReadingTells,
} from "./usageLimitLabel";
import { usageRunsOutAt } from "./usagePace";

function resolveOptionRuntime(option: HappyAgentModelOption): {
    readonly id: string;
    readonly label: string;
} {
    const id = option.harnessId ?? "happy";
    const label = resolveHarnessRuntimeLabel(id, option.harnessName);
    return { id, label };
}

function choiceOf(option: HappyAgentModelOption, runtimeId: string): ComposerModelChoice {
    const effort =
        option.efforts.length > 0 ? (option.rememberedEffort ?? option.defaultEffort) : undefined;
    const serviceTierOptions = option.serviceTierOptions?.map((entry) => ({
        id: entry.id ?? "",
        label: entry.label,
    }));
    return {
        id: option.modelId,
        label: option.harnessModelName ?? option.name,
        ...(option.rawSlug === undefined ? {} : { rawSlug: option.rawSlug }),
        accountId: option.providerId,
        providerType: option.providerType,
        harnessId: runtimeId,
        efforts: option.efforts.map((entry) => ({ id: entry.level, label: entry.label })),
        ...(serviceTierOptions === undefined ? {} : { serviceTierOptions }),
        ...(effort === undefined ? {} : { effort }),
        disabled: option.disabled,
    };
}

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
 * Maps a session menu snapshot into props for the Paseo two-pane composer model picker.
 *
 * Groups routes by authoritative harness runtime (`Hermit` for Happy's own loop, plus separate
 * tabs for `Claude Code`, `Codex`, `OpenCode`, `Antigravity`, and custom ACP harnesses) so foreign
 * CLI harnesses are never disguised inside direct API/OAuth accounts.
 */
export function happyAgentComposerModelControlProps(
    menus: HappyAgentMenusSnapshot,
    handlers: {
        readonly onModelChange: (selection: HappyAgentModelSelection) => void;
        readonly onEffortChange: (effort?: HappyAgentThinkingLevel) => void;
        readonly onPermissionModeChange?: (mode: HappyAgentPermissionMode) => void;
        readonly onServiceTierChange?: (tier?: HappyAgentServiceTier) => void;
        readonly variant?: "outline" | "ghost";
        readonly disabled?: boolean;
        readonly usageWatch?: ComposerModelUsageWatch;
        readonly sessionId?: HappyAgentSessionId;
        readonly onChiefOfStaffAsk?: (request: HappyAgentChiefOfStaffRequest) => Promise<void>;
        readonly chiefOfStaffName?: string;
        readonly onOpenSettings?: () => void;
        readonly profiles?: readonly HappyAgentModelProfile[];
        readonly onProfileSave?: (profile: HappyAgentModelProfile) => void;
        readonly onProfileRemove?: (profileId: string) => void;
    },
): ComposerModelControlProps {
    type MutableAccount = Omit<ComposerModelAccount, "models"> & { models: ComposerModelChoice[] };
    type MutableService = Omit<ComposerModelService, "accounts"> & {
        accounts: MutableAccount[];
    };
    const servicesMap = new Map<string, MutableService>();

    for (const option of menus.modelOptions) {
        const runtime = resolveOptionRuntime(option);
        let service = servicesMap.get(runtime.id);
        if (service === undefined) {
            service = {
                id: runtime.id,
                label: runtime.label,
                account: option.providerId,
                accounts: [],
            };
            servicesMap.set(runtime.id, service);
        }
        let account = service.accounts.find((candidate) => candidate.id === option.providerId);
        if (account === undefined) {
            account = {
                id: option.providerId,
                label: option.providerName ?? option.providerId,
                family: option.providerType,
                familyLabel: happyAgentServiceName(option.providerType),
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
        if (
            option.providerId === menus.currentProviderId &&
            option.modelId === menus.currentModelId
        ) {
            service.account = option.providerId;
        }
        account.models.push(choiceOf(option, runtime.id));
    }

    const services = [...servicesMap.values()].sort((left, right) =>
        compareHarnessRuntimeOrder(left.id, left.label, right.id, right.label),
    );

    const listed = menus.modelOptions.some(
        (option) =>
            option.providerId === menus.currentProviderId &&
            option.modelId === menus.currentModelId,
    );
    const current = menus.currentOption;
    const currentRuntime = current ? resolveOptionRuntime(current).id : "happy";
    const effort =
        current !== undefined && current.efforts.length === 0
            ? undefined
            : (menus.currentEffort ?? current?.defaultEffort);
    const accountNotice = accountNoticeOf(menus, handlers.sessionId, handlers.onChiefOfStaffAsk);
    const ask = handlers.onChiefOfStaffAsk;

    const allOptions = [...menus.modelOptions, ...(current === undefined ? [] : [current])];
    const applyModelAndEffort = (
        providerId: string,
        modelId: string,
        requestedEffort: string | undefined,
    ): void => {
        const targetOption = allOptions.find(
            (option) => option.providerId === providerId && option.modelId === modelId,
        );
        const validatedEffort =
            requestedEffort !== undefined && targetOption !== undefined
                ? targetOption.efforts.find((candidate) => candidate.level === requestedEffort)
                      ?.level
                : (requestedEffort as HappyAgentThinkingLevel | undefined);
        if (providerId === menus.currentProviderId && modelId === menus.currentModelId) {
            if (validatedEffort !== menus.currentEffort) {
                handlers.onEffortChange(validatedEffort);
            }
        } else {
            handlers.onModelChange({
                providerId,
                modelId,
                ...(validatedEffort !== undefined ? { effort: validatedEffort } : {}),
            });
        }
    };

    const mappedProfiles: ComposerModelProfile[] | undefined =
        handlers.profiles === undefined
            ? undefined
            : handlers.profiles.map((profile) => ({
                  id: profile.id,
                  name: profile.name,
                  service: profile.harnessId ?? "happy",
                  account: profile.providerId,
                  model: profile.modelId,
                  ...(profile.effort ? { effort: profile.effort } : {}),
                  ...(profile.permissionMode ? { permissionMode: profile.permissionMode } : {}),
                  ...(profile.serviceTier ? { serviceTier: profile.serviceTier } : {}),
              }));

    return {
        ...(handlers.variant === undefined ? {} : { variant: handlers.variant }),
        disabled: handlers.disabled,
        services,
        ...(current === undefined || listed
            ? {}
            : { selectionModel: choiceOf(current, currentRuntime) }),
        ...(accountNotice === undefined ? {} : { accountNotice }),
        ...(handlers.chiefOfStaffName === undefined
            ? {}
            : { chiefOfStaffName: handlers.chiefOfStaffName }),
        ...(ask === undefined ? {} : { onAccountsManage: () => ask({ kind: "accountsManage" }) }),
        ...(handlers.onOpenSettings === undefined
            ? {}
            : { onOpenSettings: handlers.onOpenSettings }),
        ...(mappedProfiles === undefined ? {} : { profiles: mappedProfiles }),
        permissionOptions: menus.permissionModeOptions.map((option) => ({
            id: option.mode,
            label: option.label,
        })),
        currentPermissionMode: menus.currentPermissionMode,
        ...(menus.currentServiceTier ? { currentServiceTier: menus.currentServiceTier } : {}),
        ...(handlers.onProfileSave === undefined
            ? {}
            : {
                  onProfileSave: (profile) =>
                      handlers.onProfileSave!({
                          id: profile.id,
                          name: profile.name,
                          providerId: profile.account,
                          modelId: profile.model,
                          harnessId: profile.service,
                          ...(profile.effort
                              ? { effort: profile.effort as HappyAgentThinkingLevel }
                              : {}),
                          ...(profile.permissionMode
                              ? {
                                    permissionMode:
                                        profile.permissionMode as HappyAgentPermissionMode,
                                }
                              : {}),
                          ...(profile.serviceTier
                              ? { serviceTier: profile.serviceTier as HappyAgentServiceTier }
                              : {}),
                      }),
              }),
        ...(handlers.onProfileRemove === undefined
            ? {}
            : { onProfileRemove: handlers.onProfileRemove }),
        ...(mappedProfiles === undefined && handlers.onProfileSave === undefined
            ? {}
            : {
                  onProfileApply: (profile) => {
                      applyModelAndEffort(profile.account, profile.model, profile.effort);
                      if (profile.permissionMode !== undefined && handlers.onPermissionModeChange) {
                          const validPermission =
                              menus.permissionModeOptions.length === 0 ||
                              menus.permissionModeOptions.some(
                                  (option) => option.mode === profile.permissionMode,
                              );
                          if (
                              validPermission &&
                              profile.permissionMode !== menus.currentPermissionMode
                          ) {
                              handlers.onPermissionModeChange(
                                  profile.permissionMode as HappyAgentPermissionMode,
                              );
                          }
                      }
                      if (handlers.onServiceTierChange) {
                          const targetOption = allOptions.find(
                              (option) =>
                                  option.providerId === profile.account &&
                                  option.modelId === profile.model,
                          );
                          const nextTier: HappyAgentServiceTier | undefined =
                              profile.serviceTier === undefined
                                  ? undefined
                                  : targetOption !== undefined
                                    ? targetOption.serviceTierOptions !== undefined &&
                                      targetOption.serviceTierOptions.length > 1 &&
                                      targetOption.serviceTierOptions.some(
                                          (option) => option.id === profile.serviceTier,
                                      )
                                        ? (profile.serviceTier as HappyAgentServiceTier)
                                        : undefined
                                    : menus.serviceTierOptions.length > 1 &&
                                        menus.serviceTierOptions.some(
                                            (option) => option.tier === profile.serviceTier,
                                        )
                                      ? (profile.serviceTier as HappyAgentServiceTier)
                                      : menus.serviceTierOptions.length === 0
                                        ? (profile.serviceTier as HappyAgentServiceTier)
                                        : undefined;
                          if (nextTier !== menus.currentServiceTier) {
                              handlers.onServiceTierChange(nextTier);
                          }
                      }
                  },
              }),
        selection: {
            service: currentRuntime,
            account: menus.currentProviderId,
            model: menus.currentModelId,
            ...(effort === undefined ? {} : { effort }),
        },
        usageWatch: handlers.usageWatch,
        onSelect: (selection) => {
            applyModelAndEffort(selection.account, selection.model, selection.effort);
        },
    };
}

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
