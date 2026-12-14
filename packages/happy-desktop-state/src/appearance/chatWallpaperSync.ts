/**
 * Cross-device chat wallpaper sync contract (desktop and iPhone must match):
 *
 * 1. Image validation: `custom` wallpaper `image` must match
 *    `^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$` with length at most
 *    `CHAT_WALLPAPER_SYNCED_IMAGE_MAX_LENGTH` (60,000 chars); SVG, quotes, CSS
 *    breakouts, or oversized payloads are treated as unrecognized (never known).
 * 2. Safe-integer `chosenAt`: accept only `Number.isSafeInteger(chosenAt) &&
 *    chosenAt >= 0 && chosenAt < Number.MAX_SAFE_INTEGER`. Any other timestamp
 *    (including `Number.MAX_SAFE_INTEGER`, floats, or `1e20`) is unrecognized
 *    with no readable `chosenAt`. Clamp outbound `updatedAt` to
 *    `Number.MAX_SAFE_INTEGER`.
 * 3. Clock skew: a local pick stamps `chosenAt = max(now(), heldChosenAt + 1)`
 *    against the highest valid `chosenAt` known locally or on any connected
 *    agent (including a valid `chosenAt` on an unrecognized remote value), so
 *    a skewed remote clock never locks out local changes.
 * 4. Unknown or invalid remote values: distinguish an empty setting from a
 *    present unrecognized value, keeping its valid `chosenAt` when readable.
 *    Never overwrite an unrecognized value except on an explicit new local
 *    choice; show `"none"` locally meanwhile so two builds never ping-pong.
 * 5. Stale `200 OK` & `updatedAt`: once a `chosenAt` has been sent to a
 *    connection, never re-send that same `chosenAt` automatically (even on a
 *    `200 OK` returning an older stored entry); adopt what the agent returned
 *    if its `chosenAt` is newer. Clear the per-connection sent mark only when
 *    Sync turns off, the connection re-bootstraps empty, or its owner changes.
 *    Send `updatedAt` at least as large as `max(chosenAt, storedUpdatedAt)`,
 *    clamped to `Number.MAX_SAFE_INTEGER` (the daemon clamps future times to
 *    its own clock), so a newer `chosenAt` is not refused when this clock lags.
 * 6. Undated `chosenAt: 0`: means never chosen. Never push it to any agent or
 *    persist it as a synced choice; any real remote choice (`chosenAt > 0`)
 *    beats it.
 */
import type { UserSettingValue } from "@slopus/happy-agent-client";
import {
    happyAgentUserSettingsCreate,
    type HappyAgentUserSettingsSource,
} from "../happyAgent/happyAgentUserSettings.js";
import {
    CHAT_WALLPAPER_SETTING_KEY,
    chatWallpaperChoiceEqual,
    chatWallpaperChoiceParse,
    chatWallpaperChoiceSerialize,
    chatWallpaperChoiceTimestampParse,
    chatWallpaperSyncedImageValid,
    type ChatWallpaper,
    type ChatWallpaperChoice,
} from "./chatWallpaper.js";

/** What this window keeps between launches: its own latest choice, ready to send. */
export interface ChatWallpaperSyncDocument {
    readonly choice?: ChatWallpaperChoice;
}

export interface ChatWallpaperSyncPersistence {
    read(): unknown;
    write(document: ChatWallpaperSyncDocument): void;
}

export interface ChatWallpaperSyncOptions {
    /** Sync wallpaper as the window starts. */
    readonly enabled: boolean;
    /**
     * The wallpaper the window shows as it starts. Taken as `chosenAt: 0`
     * (never chosen) when nothing was kept, so it is never pushed and any real
     * remote choice (`chosenAt > 0`) beats it.
     */
    readonly initial: { readonly wallpaper: ChatWallpaper; readonly image?: string };
    readonly persistence?: ChatWallpaperSyncPersistence;
    /**
     * Shrinks the person's own picture to a JPEG data URL no longer than
     * `CHAT_WALLPAPER_SYNCED_IMAGE_MAX_LENGTH`, which one user setting holds.
     * The window keeps its full picture; other devices get this copy, which
     * they show under the same veil that hides finer detail.
     */
    readonly imageShrink: (image: string) => Promise<string>;
    /** A newer choice from another device, which the window now shows. */
    readonly received: (choice: {
        readonly wallpaper: ChatWallpaper;
        readonly image?: string;
    }) => void;
    readonly now?: () => number;
}

export interface ChatWallpaperSync {
    /** The person chose a wallpaper in this window. */
    wallpaperChosen(wallpaper: ChatWallpaper, image?: string): void;
    /** Sync wallpaper was turned on or off in this window. */
    enabledUpdate(enabled: boolean): void;
    /** Reloads a newer choice written to shared window storage by another window. */
    persistedChoiceReload(): void;
    /** Follows one Hermit Agent's copy of the choice until the returned function is called. */
    connectionFollow(connectionId: string, source: HappyAgentUserSettingsSource): () => void;
    [Symbol.dispose](): void;
}

type RemoteSetting =
    | { readonly kind: "empty" }
    | { readonly kind: "known"; readonly choice: ChatWallpaperChoice }
    | { readonly kind: "unrecognized"; readonly raw: UserSettingValue; readonly chosenAt?: number };

const REMOTE_EMPTY: RemoteSetting = { kind: "empty" };

function remoteSettingDecode(values: ReadonlyMap<string, UserSettingValue>): RemoteSetting {
    const raw = values.get(CHAT_WALLPAPER_SETTING_KEY);
    if (raw === undefined || raw === null) return REMOTE_EMPTY;
    const choice = chatWallpaperChoiceParse(raw);
    if (choice !== undefined) return { kind: "known", choice };
    const chosenAt = chatWallpaperChoiceTimestampParse(raw);
    return chosenAt === undefined
        ? { kind: "unrecognized", raw }
        : { kind: "unrecognized", raw, chosenAt };
}

function remoteSettingEncode(setting: RemoteSetting): ReadonlyMap<string, UserSettingValue> {
    if (setting.kind === "known")
        return new Map([
            [CHAT_WALLPAPER_SETTING_KEY, chatWallpaperChoiceSerialize(setting.choice)],
        ]);
    if (setting.kind === "unrecognized")
        return new Map([[CHAT_WALLPAPER_SETTING_KEY, setting.raw]]);
    return new Map([[CHAT_WALLPAPER_SETTING_KEY, null]]);
}

function remoteSettingEqual(left: RemoteSetting, right: RemoteSetting): boolean {
    if (left === right) return true;
    if (left.kind !== right.kind) return false;
    if (left.kind === "empty") return true;
    if (left.kind === "known" && right.kind === "known")
        return chatWallpaperChoiceEqual(left.choice, right.choice);
    if (left.kind === "unrecognized" && right.kind === "unrecognized")
        return (
            left.chosenAt === right.chosenAt &&
            JSON.stringify(left.raw) === JSON.stringify(right.raw)
        );
    return false;
}

/**
 * Shares the window's chat wallpaper with the person's other devices. Every
 * Hermit Agent the window connects to keeps the choice as one of the person's
 * user settings (`CHAT_WALLPAPER_SETTING_KEY`), which their phone and their
 * other computers read.
 *
 * It is not a UI store. The appearance store owns what is shown and whether
 * Sync wallpaper is on; its output feeds this, and what this receives goes
 * back through the appearance writer. While Sync wallpaper is off nothing is
 * sent or taken, pending writes are cancelled, and the window's own choices
 * keep their times so turning it back on settles on whichever choice is newest.
 */
export function chatWallpaperSyncCreate(options: ChatWallpaperSyncOptions): ChatWallpaperSync {
    const now = options.now ?? Date.now;
    let enabled = options.enabled;
    let disposed = false;
    const kept = keptChoiceRead();
    /**
     * The window's latest known choice. `chosenAt: 0` means never chosen and is
     * never pushed; `custom` has no image while its copy is being shrunk.
     */
    let choice: ChatWallpaperChoice = kept ?? {
        wallpaper: options.initial.wallpaper,
        chosenAt: 0,
    };
    /**
     * Set only when the person explicitly chooses a wallpaper in this window.
     * Only an explicit new local choice may overwrite an unrecognized remote
     * value on an agent.
     */
    let explicitLocalChosenAt = 0;
    /** Highest valid `chosenAt` observed on an unrecognized remote setting. */
    let unrecognizedCeiling = 0;
    /** Avoids repeating `options.received({ wallpaper: "none" })` for an unrecognized remote. */
    let unrecognizedFallbackShown = false;
    /** The shrink in flight; a newer choice abandons it. */
    let shrinking: object | undefined;
    /**
     * The `chosenAt` last sent to each agent. Once sent, that same `chosenAt`
     * is never re-sent automatically to that agent, even if the agent answered
     * `200 OK` with an older stored setting. Cleared when Sync turns off, the
     * connection re-bootstraps empty, or the connection's owner changes.
     */
    const sent = new Map<string, number>();
    /** Tracks each connection's last observed generations to detect owner change or empty re-bootstrap. */
    const observedGenerations = new Map<
        string,
        { readonly ownerGeneration: number; readonly bootstrapGeneration: number }
    >();
    /** Active unfollowers so disposing this sync also stops and forgets every connection. */
    const activeStops = new Set<() => void>();

    const driver = happyAgentUserSettingsCreate<RemoteSetting>({
        empty: REMOTE_EMPTY,
        keyAccept: (key) => key === CHAT_WALLPAPER_SETTING_KEY,
        equal: remoteSettingEqual,
        decode: remoteSettingDecode,
        encode: remoteSettingEncode,
        // An agent that keeps no user settings has nothing to share with.
        deviceParse: () => REMOTE_EMPTY,
        deviceSerialize: () => undefined,
        now,
    });

    function keptChoiceRead(): ChatWallpaperChoice | undefined {
        try {
            const stored = options.persistence?.read();
            if (typeof stored !== "object" || stored === null) return undefined;
            const parsed = chatWallpaperChoiceParse((stored as { choice?: unknown }).choice);
            return parsed !== undefined && parsed.chosenAt > 0 ? parsed : undefined;
        } catch {
            return undefined;
        }
    }
    function choiceKeep(): void {
        // Never persist an undated choice, or a custom choice still being shrunk.
        if (choice.chosenAt <= 0) return;
        if (choice.wallpaper === "custom" && choice.image === undefined) return;
        try {
            options.persistence?.write({ choice });
        } catch {
            // Storage denied: the choice is still sent while the window lives.
        }
    }
    function maxKnownChosenAt(): number {
        let highest = Math.max(choice.chosenAt, unrecognizedCeiling);
        for (const connection of driver.get().connections.values()) {
            if (connection.support !== "supported") continue;
            const held = connection.choices;
            if (held.kind === "known" && held.choice.chosenAt > highest)
                highest = held.choice.chosenAt;
            else if (
                held.kind === "unrecognized" &&
                held.chosenAt !== undefined &&
                held.chosenAt > highest
            )
                highest = held.chosenAt;
        }
        return highest;
    }
    function shrinkStart(image: string): void {
        const token = {};
        shrinking = token;
        const chosenAt = choice.chosenAt;
        void options.imageShrink(image).then(
            (shrunk) => {
                if (disposed || shrinking !== token) return;
                shrinking = undefined;
                if (!chatWallpaperSyncedImageValid(shrunk)) {
                    console.error("Shrunk chat wallpaper is not a valid raster data URL.");
                    return;
                }
                choice = { wallpaper: "custom", image: shrunk, chosenAt };
                choiceKeep();
                reconcile();
            },
            (error: unknown) => {
                if (shrinking === token) shrinking = undefined;
                console.error(
                    "Could not prepare the chat wallpaper for your other devices.",
                    error,
                );
            },
        );
    }
    function choiceTake(
        wallpaper: ChatWallpaper,
        image: string | undefined,
        chosenAt: number,
    ): void {
        shrinking = undefined;
        unrecognizedFallbackShown = false;
        if (wallpaper === "custom") {
            // A custom choice without a picture shows nothing, so it is not one.
            if (image === undefined) return;
            explicitLocalChosenAt = chosenAt;
            choice = { wallpaper, chosenAt };
            shrinkStart(image);
            return;
        }
        explicitLocalChosenAt = chosenAt;
        choice = { wallpaper, chosenAt };
        choiceKeep();
        reconcile();
    }

    /**
     * Shows the newest choice any connected agent holds if it is newer than
     * the window's, then sends the window's choice to every agent holding an
     * older one. Only agents whose settings were read take part, so a stale
     * choice is never sent over a newer one the window has not seen yet.
     */
    function reconcile(): void {
        if (!enabled || disposed) return;
        const connections = driver.get().connections;
        let newestKnown: ChatWallpaperChoice | undefined;
        let newestUnrecognizedAt: number | undefined;
        let hasUndatedUnrecognized = false;

        for (const [connectionId, connection] of connections) {
            if (connection.support !== "supported") {
                observedGenerations.delete(connectionId);
                sent.delete(connectionId);
                continue;
            }
            const previous = observedGenerations.get(connectionId);
            if (previous !== undefined) {
                const ownerChanged = previous.ownerGeneration !== connection.ownerGeneration;
                const rebootstrappedEmpty =
                    previous.bootstrapGeneration !== connection.bootstrapGeneration &&
                    !connection.saving &&
                    connection.choices.kind === "empty";
                if (ownerChanged || rebootstrappedEmpty) sent.delete(connectionId);
            }
            observedGenerations.set(connectionId, {
                ownerGeneration: connection.ownerGeneration,
                bootstrapGeneration: connection.bootstrapGeneration,
            });
            const held = connection.choices;
            if (held.kind === "known") {
                if (
                    held.choice.chosenAt > 0 &&
                    (newestKnown === undefined || held.choice.chosenAt > newestKnown.chosenAt)
                )
                    newestKnown = held.choice;
            } else if (held.kind === "unrecognized") {
                if (held.chosenAt !== undefined) {
                    if (newestUnrecognizedAt === undefined || held.chosenAt > newestUnrecognizedAt)
                        newestUnrecognizedAt = held.chosenAt;
                } else {
                    hasUndatedUnrecognized = true;
                }
            }
        }

        const isExplicitLocal =
            explicitLocalChosenAt > 0 && choice.chosenAt === explicitLocalChosenAt;
        const highestKnownAt = Math.max(choice.chosenAt, newestKnown?.chosenAt ?? 0);
        const unrecognizedWins =
            (newestUnrecognizedAt !== undefined && newestUnrecognizedAt > highestKnownAt) ||
            (hasUndatedUnrecognized && !isExplicitLocal && newestKnown === undefined);

        if (unrecognizedWins) {
            shrinking = undefined;
            if (newestUnrecognizedAt !== undefined && newestUnrecognizedAt > unrecognizedCeiling)
                unrecognizedCeiling = newestUnrecognizedAt;
            if (!unrecognizedFallbackShown) {
                unrecognizedFallbackShown = true;
                options.received({ wallpaper: "none" });
            }
            return;
        }

        if (newestKnown !== undefined && newestKnown.chosenAt > choice.chosenAt) {
            shrinking = undefined;
            unrecognizedFallbackShown = false;
            choice = newestKnown;
            choiceKeep();
            options.received(
                newestKnown.image === undefined
                    ? { wallpaper: newestKnown.wallpaper }
                    : { wallpaper: newestKnown.wallpaper, image: newestKnown.image },
            );
        }

        // `chosenAt: 0` means never chosen; never push it.
        if (choice.chosenAt <= 0) return;
        // A custom choice is sent once its picture has been shrunk.
        if (choice.wallpaper === "custom" && choice.image === undefined) return;

        const canOverwriteUnrecognized =
            explicitLocalChosenAt > 0 && choice.chosenAt === explicitLocalChosenAt;

        for (const [connectionId, connection] of connections) {
            if (connection.support !== "supported") continue;
            if (sent.get(connectionId) === choice.chosenAt) continue;
            const held = connection.choices;
            if (held.kind === "known" && held.choice.chosenAt >= choice.chosenAt) continue;
            if (held.kind === "unrecognized") {
                if (!canOverwriteUnrecognized) continue;
                if (held.chosenAt !== undefined && held.chosenAt >= choice.chosenAt) continue;
            }
            sent.set(connectionId, choice.chosenAt);
            driver.choicesUpdate(connectionId, { kind: "known", choice }, choice.chosenAt);
        }
    }

    const driverUnsubscribe = driver.subscribe(reconcile);

    return {
        wallpaperChosen(wallpaper, image) {
            if (disposed) return;
            const localNow = now();
            const saneNow = Number.isFinite(localNow)
                ? Math.min(Number.MAX_SAFE_INTEGER - 1, Math.max(0, Math.trunc(localNow)))
                : 0;
            const chosenAt = Math.min(
                Number.MAX_SAFE_INTEGER - 1,
                Math.max(saneNow, maxKnownChosenAt() + 1),
            );
            choiceTake(wallpaper, image, chosenAt);
        },
        enabledUpdate(next) {
            if (disposed || enabled === next) return;
            enabled = next;
            if (!enabled) {
                driver.pendingWritesCancel();
                sent.clear();
                return;
            }
            reconcile();
        },
        persistedChoiceReload() {
            if (disposed) return;
            const reloaded = keptChoiceRead();
            if (reloaded === undefined || reloaded.chosenAt <= choice.chosenAt) return;
            shrinking = undefined;
            unrecognizedFallbackShown = false;
            choice = reloaded;
            reconcile();
        },
        connectionFollow(connectionId, source) {
            const stopDriver = driver.connectionFollow(connectionId, source);
            let stopped = false;
            const stop = (): void => {
                if (stopped) return;
                stopped = true;
                activeStops.delete(stop);
                stopDriver();
                sent.delete(connectionId);
                observedGenerations.delete(connectionId);
                driver.connectionForget(connectionId);
            };
            activeStops.add(stop);
            return stop;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            shrinking = undefined;
            driverUnsubscribe();
            for (const stop of activeStops) stop();
        },
    };
}
