/** Whether a limit is told by the share still left or by the share already used. */
export type UsageMeasure = "left" | "used";

/** One limit of one account the reader keeps in the sidebar. */
export interface UsagePin {
    readonly providerId: string;
    /** The limit's own id, or `fiveHour`, `weekly`, `monthly` or `credits`. */
    readonly limitId: string;
    /** The limit's name when it was pinned, shown until its account has been read. */
    readonly label: string;
}

/**
 * How this window shows usage. Accounts are named by their configured id, so on
 * every machine the same id is shown the same way.
 */
export interface UsageDisplaySnapshot {
    readonly measure: UsageMeasure;
    /**
     * In the order they were pinned. Until the reader chooses, only what the
     * sidebar last showed, which holds its place until the accounts are read.
     */
    readonly pins: readonly UsagePin[];
    /** The reader pinned or unpinned something, so `pins` is theirs, even when empty. */
    readonly pinsChosen: boolean;
    readonly hiddenAccounts: readonly string[];
    /** The accounts the reader arranged, in their order; every other one follows. */
    readonly accountOrder: readonly string[];
}

export interface UsageDisplayPersistence {
    read(): unknown;
    write(document: UsageDisplaySnapshot): void;
}

export interface UsageDisplayStore {
    get(): UsageDisplaySnapshot;
    subscribe(listener: () => void): () => void;
    measureSelect(measure: UsageMeasure): void;
    /** Pins the limit, or unpins it when it is among `shown`, the pins the reader sees now. */
    pinToggle(pin: UsagePin, shown: readonly UsagePin[]): void;
    /** What the sidebar shows while the reader has chosen nothing; without effect once they have. */
    defaultPinsUpdate(pins: readonly UsagePin[]): void;
    accountShownUpdate(providerId: string, shown: boolean): void;
    accountOrderUpdate(providerIds: readonly string[]): void;
}

const DEFAULT: UsageDisplaySnapshot = {
    measure: "left",
    pins: [],
    pinsChosen: false,
    hiddenAccounts: [],
    accountOrder: [],
};

export function usagePinSame(
    left: Pick<UsagePin, "providerId" | "limitId">,
    right: Pick<UsagePin, "providerId" | "limitId">,
): boolean {
    return left.providerId === right.providerId && left.limitId === right.limitId;
}

/** Where the reader put this account; one they never arranged comes after all they did. */
export function usageAccountRank(order: readonly string[], providerId: string): number {
    const index = order.indexOf(providerId);
    return index < 0 ? order.length : index;
}

export function usageDisplayStoreCreate(persistence?: UsageDisplayPersistence): UsageDisplayStore {
    let snapshot = usageDisplayParse(persistence?.read());
    const listeners = new Set<() => void>();
    const commit = (change: Partial<UsageDisplaySnapshot>): void => {
        snapshot = { ...snapshot, ...change };
        persistence?.write(snapshot);
        for (const listener of listeners) listener();
    };
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        measureSelect(measure) {
            if (snapshot.measure !== measure) commit({ measure });
        },
        pinToggle(pin, shown) {
            const others = shown.filter((candidate) => !usagePinSame(candidate, pin));
            commit({
                pins: others.length < shown.length ? others : [...others, pin],
                pinsChosen: true,
            });
        },
        defaultPinsUpdate(pins) {
            if (snapshot.pinsChosen) return;
            const held = snapshot.pins;
            if (
                held.length === pins.length &&
                held.every((pin, at) => usagePinSame(pin, pins[at]!))
            )
                return;
            commit({ pins });
        },
        accountShownUpdate(providerId, shown) {
            if (snapshot.hiddenAccounts.includes(providerId) !== shown) return;
            const others = snapshot.hiddenAccounts.filter((id) => id !== providerId);
            commit({ hiddenAccounts: shown ? others : [...others, providerId] });
        },
        accountOrderUpdate(providerIds) {
            // An account that is not on screen now, such as another machine's, keeps its place after.
            commit({ accountOrder: [...new Set([...providerIds, ...snapshot.accountOrder])] });
        },
    };
}

/** A hand-edited or missing record keeps the defaults field by field. */
function usageDisplayParse(document: unknown): UsageDisplaySnapshot {
    const stored = (document ?? {}) as Partial<Record<keyof UsageDisplaySnapshot, unknown>>;
    return {
        measure: stored.measure === "used" ? "used" : DEFAULT.measure,
        pins: Array.isArray(stored.pins) ? stored.pins.filter(usagePinIs) : DEFAULT.pins,
        pinsChosen: stored.pinsChosen === true,
        hiddenAccounts: idsParse(stored.hiddenAccounts),
        accountOrder: idsParse(stored.accountOrder),
    };
}

function usagePinIs(value: unknown): value is UsagePin {
    const pin = (value ?? {}) as Partial<Record<keyof UsagePin, unknown>>;
    return (
        typeof pin.providerId === "string" &&
        typeof pin.limitId === "string" &&
        typeof pin.label === "string"
    );
}

function idsParse(value: unknown): readonly string[] {
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
}

export const usageDisplayStoreNoop: UsageDisplayStore = {
    get: () => DEFAULT,
    subscribe: () => () => undefined,
    measureSelect: () => undefined,
    pinToggle: () => undefined,
    defaultPinsUpdate: () => undefined,
    accountShownUpdate: () => undefined,
    accountOrderUpdate: () => undefined,
};
