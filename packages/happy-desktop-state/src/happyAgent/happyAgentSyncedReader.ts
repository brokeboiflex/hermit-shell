import type { HappyAgentEvent } from "@slopus/happy-agent-client";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";

const DEFAULT_RETRY_MS = 4_000;

export interface HappyAgentSyncedReaderOptions<T> {
    readonly sync: HappyAgentSync;
    readonly events: readonly HappyAgentEvent["type"][];
    readonly retryMs?: number;
    readonly read: (signal: AbortSignal) => Promise<T>;
    readonly onSuccess: (value: T) => void;
    /** Return `true` to suppress retry scheduling (for example on permanent 404/501). */
    readonly onError?: (error: unknown) => boolean | void;
    /** Invoked when the last subscriber detaches or the reader is disposed. */
    readonly onStopWatching?: () => void;
}

export interface HappyAgentSyncedMutationScope {
    readonly signal: AbortSignal;
    readonly finish: () => void;
}

export interface HappyAgentSyncedReader {
    isDisposed(): boolean;
    /**
     * Aborts any in-flight read immediately so a pre-mutation or pre-context-change
     * response cannot overwrite newer state, optionally kicking off a fresh read.
     */
    invalidateInFlight(options?: { readonly reloadNow?: boolean }): void;
    /** Tracks an in-flight mutation controller so disposal aborts active writes cleanly. */
    mutationBegin(): HappyAgentSyncedMutationScope;
    /** Ref-counted store subscription that follows `sync` only while at least one listener is attached. */
    subscribe(
        storeSubscribe: (listener: () => void) => () => void,
        listener: () => void,
    ): () => void;
    dispose(): void;
}

/**
 * Shared SSE-driven reader lifecycle for daemon-backed surface stores:
 * - Parks until `sync.follow` yields `bootstrap` or `reconcile` (no duplicate pre-follow GET).
 * - Coalesces overlapping invalidations (`readAgain`).
 * - Aborts stale reads on context changes, mutations, last unsubscribe, or disposal.
 * - Schedules bounded retries on transient read failures and reconciles after SSE reconnects.
 */
export function happyAgentSyncedReaderCreate<T>(
    options: HappyAgentSyncedReaderOptions<T>,
): HappyAgentSyncedReader {
    const retryMs = options.retryMs ?? DEFAULT_RETRY_MS;
    const mutations = new Set<AbortController>();
    let subscriberCount = 0;
    let disposed = false;
    let greeted = false;
    let failed = false;
    let disconnected = false;
    let follower: AbortController | undefined;
    let readController: AbortController | undefined;
    let readAgain = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const retryCancel = (): void => {
        if (retryTimer === undefined) return;
        clearTimeout(retryTimer);
        retryTimer = undefined;
    };

    const retrySchedule = (): void => {
        if (disposed || subscriberCount === 0 || retryTimer !== undefined) return;
        retryTimer = setTimeout(() => {
            retryTimer = undefined;
            load();
        }, retryMs);
    };

    const readFinish = (): void => {
        if (!readAgain || readController !== undefined) return;
        readAgain = false;
        load();
    };

    const load = (): void => {
        if (disposed || !greeted || subscriberCount === 0) return;
        if (readController !== undefined) {
            readAgain = true;
            return;
        }
        retryCancel();
        const controller = new AbortController();
        readController = controller;
        void options.read(controller.signal).then(
            (value) => {
                if (disposed || readController !== controller || controller.signal.aborted) return;
                readController = undefined;
                failed = false;
                options.onSuccess(value);
                readFinish();
            },
            (error: unknown) => {
                if (disposed || readController !== controller || controller.signal.aborted) return;
                readController = undefined;
                const suppressRetry = options.onError?.(error) === true;
                failed = !suppressRetry;
                readFinish();
                if (!suppressRetry && readController === undefined) retrySchedule();
            },
        );
    };

    const follow = (): void => {
        if (disposed || follower !== undefined || subscriberCount === 0) return;
        const active = new AbortController();
        follower = active;
        greeted = false;
        failed = false;
        disconnected = false;
        void (async () => {
            for await (const input of options.sync.follow({
                signal: active.signal,
                events: options.events,
            })) {
                if (disposed || follower !== active || active.signal.aborted) return;
                if (input.kind === "error") continue;
                if (input.kind === "bootstrap" || input.kind === "reconcile") {
                    greeted = true;
                    failed = false;
                    disconnected = false;
                    load();
                } else if (input.update.kind === "disconnected") {
                    disconnected = true;
                } else if (input.update.kind === "event") {
                    load();
                } else if (input.update.kind === "connected") {
                    const shouldReload = failed || disconnected;
                    disconnected = false;
                    if (shouldReload) load();
                }
            }
        })()
            .catch(() => undefined)
            .finally(() => {
                if (follower === active) follower = undefined;
            });
    };

    const stopWatching = (): void => {
        follower?.abort();
        follower = undefined;
        greeted = false;
        failed = false;
        disconnected = false;
        retryCancel();
        readController?.abort();
        readController = undefined;
        readAgain = false;
        options.onStopWatching?.();
    };

    return {
        isDisposed: () => disposed,
        invalidateInFlight(invalidateOptions) {
            retryCancel();
            readController?.abort();
            readController = undefined;
            readAgain = false;
            if (
                invalidateOptions?.reloadNow === true &&
                !disposed &&
                greeted &&
                subscriberCount > 0
            ) {
                load();
            }
        },
        mutationBegin() {
            const controller = new AbortController();
            if (disposed) {
                controller.abort();
                return { signal: controller.signal, finish: () => undefined };
            }
            mutations.add(controller);
            return {
                signal: controller.signal,
                finish: () => {
                    mutations.delete(controller);
                },
            };
        },
        subscribe(storeSubscribe, listener) {
            if (disposed) return () => undefined;
            subscriberCount += 1;
            const unsubscribe = storeSubscribe(listener);
            if (subscriberCount === 1) follow();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                subscriberCount = Math.max(0, subscriberCount - 1);
                unsubscribe();
                if (subscriberCount === 0) stopWatching();
            };
        },
        dispose() {
            if (disposed) return;
            disposed = true;
            subscriberCount = 0;
            stopWatching();
            for (const controller of mutations) controller.abort();
            mutations.clear();
        },
    };
}
