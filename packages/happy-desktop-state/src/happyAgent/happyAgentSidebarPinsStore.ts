import type { UserSettingValue } from "@slopus/happy-agent-client";
import {
    happyAgentUserSettingsCreate,
    type HappyAgentUserSettingsDocument,
    type HappyAgentUserSettingsPersistence,
} from "./happyAgentUserSettings.js";

/** One row the reader keeps in the sidebar's Pinned section. */
export interface HappyAgentSidebarPin {
    readonly kind: "project" | "session";
    /** The project's or the session's own id. */
    readonly id: string;
}

/** The setting a person's pins on one Happy Agent are saved under, in their order. */
export const HAPPY_AGENT_SIDEBAR_PINS_SETTING_KEY = "happy-desktop.pinned";

export type HappyAgentSidebarPinsDocument = HappyAgentUserSettingsDocument;
export type HappyAgentSidebarPinsPersistence = HappyAgentUserSettingsPersistence;

export interface HappyAgentSidebarPinsSnapshot {
    readonly connections: ReadonlyMap<string, readonly HappyAgentSidebarPin[]>;
}

/**
 * What one person pinned on each Happy Agent, kept by that Happy Agent so it
 * follows them to another window. A pin outlives its row: a session archived
 * and restored comes back pinned, and one the host is not listing right now has
 * not been unpinned by going missing.
 */
export interface HappyAgentSidebarPinsStore {
    get(): HappyAgentSidebarPinsSnapshot;
    subscribe(listener: () => void): () => void;
    /** Pins a row at the end of the section, so nothing already pinned moves. */
    pinAdd(connectionId: string, pin: HappyAgentSidebarPin): void;
    pinRemove(connectionId: string, pin: HappyAgentSidebarPin): void;
    /** Moves one pin to just after `after`, or first when null. */
    pinReorder(
        connectionId: string,
        pin: HappyAgentSidebarPin,
        after: HappyAgentSidebarPin | null,
    ): void;
}

export interface HappyAgentSidebarPinsStoreOptions {
    readonly persistence?: HappyAgentSidebarPinsPersistence;
    readonly now?: () => number;
}

/** Keeps the setting far under the host's size limit; past it the oldest pin is let go. */
const PINS_MAX = 128;

const NO_PINS: readonly HappyAgentSidebarPin[] = [];
const EMPTY: HappyAgentSidebarPinsSnapshot = { connections: new Map() };

const pinSame = (left: HappyAgentSidebarPin, right: HappyAgentSidebarPin): boolean =>
    left.kind === right.kind && left.id === right.id;

const pinsSame = (
    left: readonly HappyAgentSidebarPin[],
    right: readonly HappyAgentSidebarPin[],
): boolean =>
    left === right ||
    (left.length === right.length && left.every((pin, index) => pinSame(pin, right[index]!)));

/** The setting is shared with other clients and device storage is editable, so both are parsed. */
function pinsParse(value: unknown): readonly HappyAgentSidebarPin[] {
    if (!Array.isArray(value)) return NO_PINS;
    const pins: HappyAgentSidebarPin[] = [];
    for (const entry of value as readonly unknown[]) {
        if (typeof entry !== "object" || entry === null) continue;
        const { kind, id } = entry as { readonly kind?: unknown; readonly id?: unknown };
        if ((kind !== "project" && kind !== "session") || typeof id !== "string" || id === "")
            continue;
        const pin: HappyAgentSidebarPin = { kind, id };
        if (!pins.some((existing) => pinSame(existing, pin))) pins.push(pin);
    }
    return pins.length === 0 ? NO_PINS : pins.slice(-PINS_MAX);
}

export function happyAgentSidebarPins(
    snapshot: HappyAgentSidebarPinsSnapshot,
    connectionId: string,
): readonly HappyAgentSidebarPin[] {
    return snapshot.connections.get(connectionId) ?? NO_PINS;
}

/** One saved list per connection, with a durable offline queue. */
export function happyAgentSidebarPinsStoreOwnedCreate(
    options: HappyAgentSidebarPinsStoreOptions = {},
) {
    const driver = happyAgentUserSettingsCreate<readonly HappyAgentSidebarPin[]>({
        empty: NO_PINS,
        equal: pinsSame,
        keyAccept: (key) => key === HAPPY_AGENT_SIDEBAR_PINS_SETTING_KEY,
        decode: (values) => pinsParse(values.get(HAPPY_AGENT_SIDEBAR_PINS_SETTING_KEY)),
        encode: (pins) =>
            new Map<string, UserSettingValue>([
                [
                    HAPPY_AGENT_SIDEBAR_PINS_SETTING_KEY,
                    pins.length === 0 ? null : pins.map(({ kind, id }) => ({ kind, id })),
                ],
            ]),
        deviceParse: pinsParse,
        deviceSerialize: (pins) => pins,
        persistence: options.persistence,
        now: options.now,
        requireOwnerIdentity: true,
    });
    let previous: ReturnType<typeof driver.get> | undefined;
    let snapshot = EMPTY;
    const get = (): HappyAgentSidebarPinsSnapshot => {
        const current = driver.get();
        if (current !== previous) {
            previous = current;
            const before = snapshot.connections;
            // An unchanged list keeps its identity, which is what the sidebar's
            // arrangement is memoized by.
            snapshot = {
                connections: new Map(
                    [...current.connections].map(([id, { choices }]) => {
                        const held = before.get(id);
                        return [id, held && pinsSame(held, choices) ? held : choices];
                    }),
                ),
            };
        }
        return snapshot;
    };
    const store: HappyAgentSidebarPinsStore = {
        get,
        subscribe: driver.subscribe,
        pinAdd(connectionId, pin) {
            const pins = happyAgentSidebarPins(get(), connectionId);
            if (pins.some((existing) => pinSame(existing, pin))) return;
            driver.choicesUpdate(connectionId, [...pins, pin].slice(-PINS_MAX));
        },
        pinRemove(connectionId, pin) {
            const pins = happyAgentSidebarPins(get(), connectionId);
            const next = pins.filter((existing) => !pinSame(existing, pin));
            if (next.length !== pins.length) driver.choicesUpdate(connectionId, next);
        },
        pinReorder(connectionId, pin, after) {
            const pins = happyAgentSidebarPins(get(), connectionId);
            const rest = pins.filter((existing) => !pinSame(existing, pin));
            if (rest.length === pins.length) return;
            const index = after === null ? 0 : rest.findIndex((entry) => pinSame(entry, after)) + 1;
            if (after !== null && index === 0) return;
            driver.choicesUpdate(connectionId, [
                ...rest.slice(0, index),
                pin,
                ...rest.slice(index),
            ]);
        },
    };
    return { store, connectionFollow: driver.connectionFollow };
}

export function happyAgentSidebarPinsStoreCreate(
    options?: HappyAgentSidebarPinsStoreOptions,
): HappyAgentSidebarPinsStore {
    return happyAgentSidebarPinsStoreOwnedCreate(options).store;
}

export const happyAgentSidebarPinsStoreNoop: HappyAgentSidebarPinsStore = {
    get: () => EMPTY,
    subscribe: () => () => {},
    pinAdd: () => {},
    pinRemove: () => {},
    pinReorder: () => {},
};
