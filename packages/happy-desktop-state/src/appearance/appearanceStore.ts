import type { ChatWallpaper } from "./chatWallpaper.js";

/**
 * The appearance surface: the window's scrollbar visibility behavior, whether
 * avatar placeholders move, the picture behind every chat, and whether that
 * picture is shared with the person's other devices (`chatWallpaperSync.ts`
 * does the sharing).
 *
 * Light, dark and system, and the colour palette, are not here: the
 * `ThemeProvider` from shadcn-theme-provider around the app owns both, keeps
 * them in the window's storage and puts `.dark` on `<html>`. Components read
 * them with its `useTheme()`.
 *
 * Following the state principles, the constructor opens nothing.
 */
export type ScrollbarVisibility = "always" | "automatic";

export interface AppearanceSnapshot {
    /** Whether overflowing surfaces keep their scrollbar visible at rest. */
    readonly scrollbarVisibility: ScrollbarVisibility;
    /**
     * Animated avatars, as on the phone: placeholders are drawn live by their
     * shader rather than shown as their stills. Kept by this window, on unless
     * turned off.
     */
    readonly avatarsAnimated: boolean;
    /**
     * The picture behind every chat, kept by this window; `none` until one is
     * picked. `custom` is chosen only while `chatWallpaperImage` is present.
     */
    readonly chatWallpaper: ChatWallpaper;
    /** The person's own picture, as an image URL; kept after another wallpaper is chosen. */
    readonly chatWallpaperImage?: string;
    /**
     * Sync wallpaper: whether this window shares its chat wallpaper with the
     * person's other devices through their Hermit Agents, and takes theirs.
     * Kept by this window, on unless turned off.
     */
    readonly chatWallpaperSync: boolean;
}

/**
 * What the person did to the appearance, told to the store's creator after
 * the store has changed. A wallpaper taken from another device is not output.
 */
export type AppearanceOutput =
    | {
          readonly type: "chatWallpaperSelected";
          readonly wallpaper: ChatWallpaper;
          /** The picture shown, present exactly when the wallpaper is `custom`. */
          readonly image?: string;
      }
    | { readonly type: "chatWallpaperSyncUpdated"; readonly enabled: boolean };

export interface AppearanceStore {
    get(): AppearanceSnapshot;
    subscribe(listener: () => void): () => void;
    scrollbarVisibilitySelect(visibility: ScrollbarVisibility): void;
    avatarsAnimatedUpdate(animated: boolean): void;
    /** Chooses a wallpaper; `custom` only once a picture of the person's own exists. */
    chatWallpaperSelect(wallpaper: ChatWallpaper): void;
    /** Keeps a picture of the person's own, as an image URL, and chooses it. */
    chatWallpaperImageUpdate(image: string): void;
    /** Turns Sync wallpaper on or off for this window. */
    chatWallpaperSyncUpdate(enabled: boolean): void;
    [Symbol.dispose](): void;
}

/** Private input from the host that owns the desktop config document. */
export interface AppearanceWriter {
    configReceived(config: { readonly scrollbarVisibility: ScrollbarVisibility }): void;
    /**
     * A wallpaper the person chose on another device, which this window now
     * shows. `custom` without its picture is ignored.
     */
    chatWallpaperReceived(choice: {
        readonly wallpaper: ChatWallpaper;
        readonly image?: string;
    }): void;
    /** Sync wallpaper changed in another window on this machine. */
    chatWallpaperSyncReceived(enabled: boolean): void;
}

export interface AppearanceStoreOptions {
    /** Initial scrollbar behavior; defaults to automatic. */
    readonly scrollbarVisibility?: ScrollbarVisibility;
    /** Initial Animated avatars; defaults to on. */
    readonly avatarsAnimated?: boolean;
    /** Initial chat wallpaper; defaults to none. */
    readonly chatWallpaper?: ChatWallpaper;
    /** The person's own picture kept from before, as an image URL. */
    readonly chatWallpaperImage?: string;
    /** Initial Sync wallpaper; defaults to on. */
    readonly chatWallpaperSync?: boolean;
    /** Receives what the person did; defaults to nothing. */
    readonly onOutput?: (output: AppearanceOutput) => void;
}

/** Creates an appearance store whose config no host delivers. */
export function appearanceStoreCreate(options: AppearanceStoreOptions = {}): AppearanceStore {
    return appearanceStoreOwnedCreate(options).store;
}

/**
 * Creates an appearance store with the writer its host delivers the config
 * through. Listeners are notified only when the snapshot actually changes.
 */
export function appearanceStoreOwnedCreate(options: AppearanceStoreOptions = {}): {
    readonly store: AppearanceStore;
    readonly writer: AppearanceWriter;
} {
    const output = options.onOutput ?? ((): void => undefined);

    const listeners = new Set<() => void>();
    let scrollbarVisibility: ScrollbarVisibility = options.scrollbarVisibility ?? "automatic";
    let avatarsAnimated = options.avatarsAnimated ?? true;
    let chatWallpaperImage = options.chatWallpaperImage;
    let chatWallpaper: ChatWallpaper =
        options.chatWallpaper === "custom" && chatWallpaperImage === undefined
            ? "none"
            : (options.chatWallpaper ?? "none");
    let chatWallpaperSync = options.chatWallpaperSync ?? true;
    const resolve = (): AppearanceSnapshot => ({
        scrollbarVisibility,
        avatarsAnimated,
        chatWallpaper,
        ...(chatWallpaperImage === undefined ? {} : { chatWallpaperImage }),
        chatWallpaperSync,
    });
    let snapshot = resolve();
    let disposed = false;

    const publish = (): void => {
        if (disposed) return;
        const next = resolve();
        if (
            snapshot.scrollbarVisibility === next.scrollbarVisibility &&
            snapshot.avatarsAnimated === next.avatarsAnimated &&
            snapshot.chatWallpaper === next.chatWallpaper &&
            snapshot.chatWallpaperImage === next.chatWallpaperImage &&
            snapshot.chatWallpaperSync === next.chatWallpaperSync
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const store: AppearanceStore = {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        scrollbarVisibilitySelect(next) {
            scrollbarVisibility = next;
            publish();
        },
        avatarsAnimatedUpdate(animated) {
            avatarsAnimated = animated;
            publish();
        },
        chatWallpaperSelect(next) {
            if (next === "custom" && chatWallpaperImage === undefined) return;
            chatWallpaper = next;
            publish();
            output(
                next === "custom" && chatWallpaperImage !== undefined
                    ? { type: "chatWallpaperSelected", wallpaper: next, image: chatWallpaperImage }
                    : { type: "chatWallpaperSelected", wallpaper: next },
            );
        },
        chatWallpaperImageUpdate(image) {
            chatWallpaperImage = image;
            chatWallpaper = "custom";
            publish();
            output({ type: "chatWallpaperSelected", wallpaper: "custom", image });
        },
        chatWallpaperSyncUpdate(enabled) {
            if (chatWallpaperSync === enabled) return;
            chatWallpaperSync = enabled;
            publish();
            output({ type: "chatWallpaperSyncUpdated", enabled });
        },
        [Symbol.dispose]() {
            disposed = true;
            listeners.clear();
        },
    };
    const writer: AppearanceWriter = {
        configReceived(config) {
            scrollbarVisibility = config.scrollbarVisibility;
            publish();
        },
        chatWallpaperReceived(choice) {
            if (choice.wallpaper === "custom") {
                if (choice.image === undefined) return;
                chatWallpaperImage = choice.image;
            }
            chatWallpaper = choice.wallpaper;
            publish();
        },
        chatWallpaperSyncReceived(enabled) {
            if (chatWallpaperSync === enabled) return;
            chatWallpaperSync = enabled;
            publish();
        },
    };
    return { store, writer };
}
