import {
    happyAgentSyncRead,
    type HappyAgentClient,
    type HappyAgentSync,
    type happyAgentProtocol,
} from "happy-desktop-state";

/**
 * One limit of one provider account has started over: a window such as `fiveHour` or `weekly`, or a
 * further limit by its ID, such as `weekly-model-opus`.
 */
export interface UsageLimitReset {
    readonly providerId: string;
    readonly limit: string;
}

/**
 * Reports each spent usage limit of one Happy Agent's accounts once it has started over.
 *
 * It listens to the account readings the daemon announces, and reads the ones the daemon holds
 * once per connection and whenever announcements may have been missed. It never makes the daemon
 * ask a provider.
 *
 * A limit has reset when it was measured after its reset time and is no longer full. The time
 * alone proves nothing, neither does an earlier measurement, since vendors round differently near
 * 100%, and a reading that leaves the limit out did not measure it.
 */
export function usageLimitResetsFollow(
    client: Pick<HappyAgentClient, "getUsage">,
    sync: HappyAgentSync,
    reset: (reset: UsageLimitReset) => void,
): () => void {
    const controller = new AbortController();
    const signal = controller.signal;
    /** Each account's latest reading time, and when each of its spent limits resets. */
    const accounts = new Map<string, { capturedAt: number; spent: Map<string, number> }>();

    const read = (providerId: string, usage: happyAgentProtocol.ProviderAccountUsage): void => {
        const account = accounts.get(providerId) ?? { capturedAt: 0, spent: new Map() };
        // An announcement queued behind a read can be older than what the read returned.
        if (usage.capturedAt < account.capturedAt) return;
        account.capturedAt = usage.capturedAt;
        accounts.set(providerId, account);
        const limits = [
            ...Object.entries(usage.windows),
            ...(usage.limits ?? []).map((limit) => [limit.id, limit] as const),
        ];
        for (const [limit, window] of limits) {
            if (!window) continue;
            if (window.usedPercent >= 100) {
                if (window.resetsAt !== null) account.spent.set(limit, window.resetsAt);
                continue;
            }
            const resetsAt = account.spent.get(limit);
            if (resetsAt === undefined) continue;
            if ((window.capturedAt ?? usage.capturedAt) < resetsAt) continue;
            account.spent.delete(limit);
            reset({ providerId, limit });
        }
    };

    const follow = async (): Promise<void> => {
        /** The feed broke since the last read, so a reset may have been announced to nobody. */
        let dropped = false;
        for await (const input of sync.follow({ signal, events: ["provider.usage.updated"] })) {
            const update = input.kind === "update" ? input.update : undefined;
            if (
                input.kind === "error" ||
                update?.kind === "disconnected" ||
                update?.kind === "state_lost"
            ) {
                dropped = true;
            } else if (
                input.kind === "bootstrap" ||
                input.kind === "reconcile" ||
                (update?.kind === "connected" && dropped)
            ) {
                dropped = false;
                const held = await happyAgentSyncRead(
                    signal,
                    () => client.getUsage({ signal }),
                    () => undefined,
                );
                if (signal.aborted) return;
                for (const { providerId, usage } of held.providers ?? [])
                    if (usage) read(providerId, usage);
            } else if (
                !signal.aborted &&
                update?.kind === "event" &&
                update.event.type === "provider.usage.updated"
            ) {
                const { providerId, usage } = update.event.payload;
                if (usage) read(providerId, usage);
            }
        }
    };
    void follow().catch(() => undefined);
    return () => controller.abort();
}
