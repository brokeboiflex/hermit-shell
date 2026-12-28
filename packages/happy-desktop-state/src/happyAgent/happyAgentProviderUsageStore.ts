import { createStore } from "zustand/vanilla";
import type { UserError } from "../types.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/** One rate-limit or spend window a provider reports, as a share already spent. */
export interface HappyAgentProviderUsageWindow {
    /** How much of the window is gone, 0–100. */
    readonly usedPercent: number;
    /** When the window starts over, in milliseconds. */
    readonly resetsAt?: number;
    /** When the current window began, in milliseconds. */
    readonly startsAt?: number;
    /** How long one window lasts, in milliseconds. */
    readonly durationMs?: number;
    /**
     * When the vendor last reported this window, in milliseconds. A refresh can
     * update one window and keep another from an earlier reading, so a window
     * may be older than the reading it belongs to.
     */
    readonly capturedAt?: number;
}

/** The figures behind a percentage, each absent when the vendor does not report it. */
export interface HappyAgentProviderUsageAmount {
    /** ISO 4217 code of the money counted, in whole units. Absent for the vendor's own credits. */
    readonly currency?: string;
    readonly used?: number;
    readonly limit?: number;
    readonly remaining?: number;
}

/** A limit on part of what an account can do, such as one model; the rest works without it. */
export interface HappyAgentProviderUsageLimit extends HappyAgentProviderUsageWindow {
    /** Stable within the account. */
    readonly id: string;
    /** What the limit covers, such as "Opus" or "Code review". */
    readonly name: string;
    /** Absent when the vendor names no period or an unusual one. */
    readonly period?: "fiveHour" | "weekly" | "monthly";
    readonly amount?: HappyAgentProviderUsageAmount;
}

/** Money the account can still spend once its rate-limit window is used up. */
export interface HappyAgentProviderUsageCredits {
    readonly available: boolean;
    readonly unlimited: boolean;
    readonly remainingCents?: number;
    readonly usedPercent?: number;
    /** The balance as the vendor counts it. */
    readonly amount?: HappyAgentProviderUsageAmount;
}

/** One provider reading, carrying plan quota or absolute token usage when reported. */
export interface HappyAgentProviderUsageReading {
    /** When the daemon took this reading, in milliseconds. */
    readonly capturedAt: number;
    readonly planName?: string;
    /** The email address of the account that was read. */
    readonly accountEmail?: string;
    /** True when every window this account has is spent. */
    readonly exhausted?: boolean;
    readonly fiveHour?: HappyAgentProviderUsageWindow;
    readonly weekly?: HappyAgentProviderUsageWindow;
    readonly monthly?: HappyAgentProviderUsageWindow;
    /** Every further limit, in the vendor's order. */
    readonly limits?: readonly HappyAgentProviderUsageLimit[];
    readonly credits?: HappyAgentProviderUsageCredits;
    /**
     * Absolute token counts reported by Happy Agent. These stay separated by
     * model because tokens from different models are not comparable.
     */
    readonly models?: readonly HappyAgentProviderModelTokenUsage[];
}

export interface HappyAgentProviderTokenCounts {
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly cacheReadTokens: number;
    readonly cacheWriteTokens: number;
}

export interface HappyAgentProviderModelTokenUsage {
    readonly modelId: string;
    readonly hour?: HappyAgentProviderTokenCounts;
    readonly day?: HappyAgentProviderTokenCounts;
    readonly week?: HappyAgentProviderTokenCounts;
    readonly month?: HappyAgentProviderTokenCounts;
}

/**
 * One provider account as the usage surface shows it. A provider with no reading
 * is still listed: knowing an account is configured but unread is different from
 * not having it at all, and the reason lives on the same row.
 *
 * The account is named by its configured id, which is the only name it has. Two
 * accounts with the same vendor behind them are two rows here, so the id is what
 * tells them apart and nothing may collapse them onto a vendor's name.
 */
export interface HappyAgentProviderUsageEntry {
    readonly providerId: string;
    readonly usage?: HappyAgentProviderUsageReading;
    /** When the daemon last tried this provider, in milliseconds. */
    readonly checkedAt?: number;
    /** Why a daemon older than protocol 29 last failed to read this provider; see `refreshError`. */
    readonly error?: string;
    /**
     * When the daemon last read this account successfully, in milliseconds.
     * Absent from a daemon older than protocol 29, which dates the reading only
     * by `usage.capturedAt`.
     */
    readonly refreshedAt?: number;
    /** Why the last refresh failed, even while an older reading is still kept. */
    readonly refreshError?: string;
    /** The daemon will not read this account again before this moment, in milliseconds. */
    readonly retryAt?: number;
    /** True while the daemon is reading this account now. */
    readonly refreshing?: boolean;
    /**
     * Whether the account is signed in, as the latest check that could tell
     * found it. Absent when nothing has told the daemon yet, from a pool, which
     * is not an account, and from a daemon too old to say.
     */
    readonly signIn?: "signed_in" | "signed_out";
}

/**
 * One reading of every provider account, with how that read went.
 *
 * The source reads every account once and then follows the daemon's change
 * events for as long as something is watching. State says where that is:
 * `loading` is only true before the first answer, and a later failure leaves
 * the readings already held in place, because a read that could not reach the
 * daemon does not make what we last saw untrue.
 */
export interface HappyAgentProviderUsageSourceReading {
    readonly providers: readonly HappyAgentProviderUsageEntry[];
    readonly loading: boolean;
    /** When the last successful read finished, in milliseconds. */
    readonly loadedAt?: number;
    /** Why the last attempt failed, when it failed. */
    readonly error?: string;
    /**
     * Whether the daemon asks vendors about usage at all. Absent until it has said, and always from
     * a daemon too old to be told to stop.
     */
    readonly checksEnabled?: boolean;
}

/**
 * The provider-usage feed for one Happy Agent. Subscribing reads every account and
 * follows their changes; releasing the last subscriber stops both, so a
 * machine nobody is looking at is not read.
 */
export interface HappyAgentProviderUsageSource {
    subscribe(
        listener: (reading: HappyAgentProviderUsageSourceReading) => void,
        onError: (error: unknown) => void,
    ): () => void;
    /**
     * Asks the daemon to read these accounts again, or every account when none
     * are named, where its reading is older than a few minutes. The daemon
     * decides what is actually stale; the outcome arrives through `subscribe`,
     * never as an answer here. `force` is a person asking to check now, however
     * fresh the reading is; never set it on a timer.
     */
    refresh(providerIds?: readonly string[], options?: { readonly force?: boolean }): void;
    /** Turns asking vendors about usage on or off; rejects when the daemon refuses. */
    checksEnabledUpdate(enabled: boolean): Promise<void>;
    /**
     * A surface shows these accounts' readings, or every account's when none are
     * named, until the returned release, so they are kept fresh: refreshed at
     * once, and again whenever they turn a few minutes old while the window is
     * visible.
     */
    accountsFollow(providerIds?: readonly string[]): () => void;
    /**
     * A surface shows token counts until the returned release. They move with
     * every finished run, which no account event carries, so only while one is
     * followed does a finished run make the source read the whole list again;
     * counts already older than a few seconds are read again at once.
     */
    tokensFollow(): () => void;
}

export interface HappyAgentProviderUsageSnapshot {
    /** Every configured provider account, in the order the daemon reports them. */
    readonly providers: readonly HappyAgentProviderUsageEntry[];
    /** True until the first reading arrives, so "no providers" is not claimed early. */
    readonly loading: boolean;
    /** When the last successful reading was taken, in milliseconds. */
    readonly loadedAt?: number;
    /** Set when the feed itself failed; the retained readings stay visible beneath it. */
    readonly error?: UserError;
    /** The reader's role may not see this usage, so it is never read. */
    readonly forbidden?: boolean;
    /** Whether vendors are asked about usage; absent where that cannot be changed. */
    readonly checksEnabled?: boolean;
    /** Why the last change to `checksEnabled` was refused. */
    readonly checksError?: UserError;
}

export interface HappyAgentProviderUsageStore {
    get(): HappyAgentProviderUsageSnapshot;
    /**
     * Someone is about to look at these accounts' usage, or at every account's
     * when none are named. Asks the daemon to read again the ones it last read a
     * while ago; fresh readings arrive as ordinary snapshots, and nothing here
     * claims they are already on the way.
     */
    usageRefresh(providerIds?: readonly string[]): void;
    /** A person asked to check these accounts now, however fresh their readings are. */
    usageRecheck(providerIds: readonly string[]): void;
    /** Turns usage checks on or off at once, and back when the daemon refuses, with `checksError`. */
    checksEnabledUpdate(enabled: boolean): void;
    /**
     * Someone is looking at these accounts' readings, or at every account's when
     * none are named, until the returned release, so the source keeps them fresh
     * for as long as they stay on screen.
     */
    accountsFollow(providerIds?: readonly string[]): () => void;
    /**
     * Someone shows token counts until the returned release, so finished runs
     * read them again. Account readings are followed without it.
     */
    tokensFollow(): () => void;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

/** How long the source keeps following after its last subscriber leaves. */
const SOURCE_LINGER_MS = 30_000;

export interface HappyAgentProviderUsageStoreDeps {
    readonly source: HappyAgentProviderUsageSource;
    /**
     * Whether the reader may see this usage, asked before the source is first
     * followed; absent, the usage is always read. A failed answer reads it
     * anyway, since the server still refuses what the reader may not see.
     */
    readonly allowed?: () => Promise<boolean>;
}

/**
 * How much of each provider account's plan this Happy Agent has spent, as one surface.
 *
 * The source reads the daemon and follows its change events while anything is
 * subscribed, and every reading it reports replaces the list wholesale.
 *
 * The source outlives its last subscriber by `SOURCE_LINGER_MS`. A surface
 * that is remounted, like the model pill of every conversation opened in turn,
 * takes the source over still following, rather than making it read every
 * account again; only a source nobody came back to stops.
 *
 * The last successful reading outlives the source for the life of the store,
 * so a surface that reopens later shows it at once while the source reads
 * again. A new source cycle does not blank it: its opening "loading" report
 * says nothing about the accounts, so only a successful reading replaces them.
 * The source starts with the first subscriber however recent the held reading
 * is: a refresh asked for on opening reports its progress and result only as
 * events, which a source that is not following would miss. Usage itself is read,
 * never changed: the one thing written is whether vendors are asked about it.
 */
export function happyAgentProviderUsageStoreCreate(
    deps: HappyAgentProviderUsageStoreDeps,
): HappyAgentProviderUsageStore {
    const store = createStore<HappyAgentProviderUsageSnapshot>()(() => ({
        providers: [],
        loading: true,
    }));

    const listeners = new Set<() => void>();
    let unsubscribeSource: (() => void) | undefined;
    let stopTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    /** Whether the reader may see the usage: unasked, being asked, or answered. */
    let access: "unknown" | "asking" | "allowed" | "forbidden" = deps.allowed
        ? "unknown"
        : "allowed";
    /** Only the answer to the latest question may land. */
    let question = 0;
    /** What the daemon last said, and what the reader chose while the daemon has not answered. */
    let checksReported: boolean | undefined;
    let checksChosen: boolean | undefined;
    let checksChange = 0;
    /** Changes reach the daemon one at a time, in the order they were made. */
    let checksWrites = Promise.resolve();

    /** What surfaces ask the source to keep fresh, which it does only for a reader who may see it. */
    const leases = new Set<{ readonly begin: () => () => void; end?: (() => void) | undefined }>();
    const lease = (begin: () => () => void): (() => void) => {
        if (disposed) return () => undefined;
        const held = { begin, end: access === "allowed" ? begin() : undefined };
        leases.add(held);
        return () => {
            if (leases.delete(held)) held.end?.();
        };
    };
    const leasesEnd = (): void => {
        for (const held of leases) {
            held.end?.();
            held.end = undefined;
        }
    };

    const start = (): void => {
        clearTimeout(stopTimer);
        stopTimer = undefined;
        if (disposed || unsubscribeSource || access === "forbidden" || access === "asking") return;
        if (access === "unknown" && deps.allowed) {
            access = "asking";
            const asked = ++question;
            void deps.allowed().then(
                (allowed) => answered(asked, allowed),
                () => answered(asked, true),
            );
            return;
        }
        unsubscribeSource = deps.source.subscribe(
            (incoming) => {
                if (disposed) return;
                const current = store.getState();
                const checksHeld = checksReported;
                if (incoming.checksEnabled !== undefined) checksReported = incoming.checksEnabled;
                const checksEnabled = checksChosen ?? checksReported;
                // A refusal is told until the setting changes after all, here or elsewhere.
                const checksError = checksReported === checksHeld ? current.checksError : undefined;
                // Until the cycle succeeds, the accounts already held are still the latest known.
                const reading =
                    incoming.loadedAt === undefined && current.loadedAt !== undefined
                        ? {
                              ...incoming,
                              providers: current.providers,
                              loading: false,
                              loadedAt: current.loadedAt,
                          }
                        : incoming;
                const error =
                    reading.error === undefined
                        ? undefined
                        : current.error?.message === reading.error
                          ? current.error
                          : happyAgentUserError(reading.error);
                if (
                    current.providers === reading.providers &&
                    current.loading === reading.loading &&
                    current.loadedAt === reading.loadedAt &&
                    current.error === error &&
                    current.checksEnabled === checksEnabled &&
                    current.checksError === checksError
                )
                    return;
                store.setState(
                    {
                        providers: reading.providers,
                        loading: reading.loading,
                        ...(reading.loadedAt === undefined ? {} : { loadedAt: reading.loadedAt }),
                        ...(error === undefined ? {} : { error }),
                        ...(checksEnabled === undefined ? {} : { checksEnabled }),
                        ...(checksError === undefined ? {} : { checksError }),
                    },
                    true,
                );
            },
            (error) => {
                if (disposed) return;
                const current = store.getState();
                const failure = happyAgentUserError(error);
                if (current.loading === false && current.error?.message === failure.message) return;
                store.setState({ error: failure, loading: false }, false);
            },
        );
    };

    const answered = (asked: number, allowed: boolean): void => {
        if (disposed || asked !== question) return;
        access = allowed ? "allowed" : "forbidden";
        if (allowed) {
            if (listeners.size > 0) start();
            for (const held of leases) held.end ??= held.begin();
            return;
        }
        leasesEnd();
        store.setState({ providers: [], loading: false, forbidden: true }, true);
    };

    const stop = (): void => {
        clearTimeout(stopTimer);
        stopTimer = undefined;
        unsubscribeSource?.();
        unsubscribeSource = undefined;
        // A role can change while nobody looks, so the next look asks again.
        if (deps.allowed) {
            question += 1;
            access = "unknown";
        }
    };

    return {
        get: () => store.getState(),
        usageRefresh(providerIds) {
            if (disposed || access === "forbidden" || providerIds?.length === 0) return;
            deps.source.refresh(providerIds);
        },
        usageRecheck(providerIds) {
            if (disposed || access === "forbidden" || providerIds.length === 0) return;
            deps.source.refresh(providerIds, { force: true });
        },
        checksEnabledUpdate(enabled) {
            const { checksError: _cleared, ...current } = store.getState();
            if (disposed || current.checksEnabled === undefined) return;
            const change = ++checksChange;
            checksChosen = enabled;
            store.setState({ ...current, checksEnabled: enabled }, true);
            const settle = (error?: unknown): void => {
                // Every accepted change is what a later refused one falls back to.
                if (error === undefined) checksReported = enabled;
                // Only the latest choice settles; an earlier one was already replaced on screen.
                if (disposed || change !== checksChange) return;
                checksChosen = undefined;
                if (access === "forbidden") return;
                // The choice is already on screen, so agreeing with it changes nothing.
                if (error === undefined && store.getState().checksEnabled === checksReported)
                    return;
                store.setState(
                    {
                        ...(checksReported === undefined ? {} : { checksEnabled: checksReported }),
                        ...(error === undefined ? {} : { checksError: happyAgentUserError(error) }),
                    },
                    false,
                );
            };
            checksWrites = checksWrites.then(() =>
                deps.source.checksEnabledUpdate(enabled).then(() => settle(), settle),
            );
        },
        accountsFollow: (providerIds) =>
            providerIds?.length === 0
                ? () => undefined
                : lease(() => deps.source.accountsFollow(providerIds)),
        tokensFollow: () => lease(() => deps.source.tokensFollow()),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            start();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0 && !disposed)
                    stopTimer ??= setTimeout(stop, SOURCE_LINGER_MS);
            };
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            stop();
            leasesEnd();
            leases.clear();
            listeners.clear();
        },
    };
}

const INERT_SNAPSHOT: HappyAgentProviderUsageSnapshot = { providers: [], loading: false };

/**
 * Usage for a Happy Agent that reports none. It is permanently empty and settled rather
 * than loading, so a surface that must subscribe unconditionally reads "nothing
 * to report" instead of waiting forever for a reading that is not coming.
 */
export const happyAgentProviderUsageStoreNoop: HappyAgentProviderUsageStore = {
    get: () => INERT_SNAPSHOT,
    usageRefresh: () => undefined,
    usageRecheck: () => undefined,
    checksEnabledUpdate: () => undefined,
    accountsFollow: () => () => undefined,
    tokensFollow: () => () => undefined,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
};
