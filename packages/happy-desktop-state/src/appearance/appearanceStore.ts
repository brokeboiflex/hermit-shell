import type { ChatWallpaper } from "./chatWallpaper.js";

/**
 * The appearance surface: the window's scrollbar visibility behavior, whether
 * avatar placeholders move, and the picture behind every chat.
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
}

export interface AppearanceStore {
    get(): AppearanceSnapshot;
    subscribe(listener: () => void): () => void;
    scrollbarVisibilitySelect(visibility: ScrollbarVisibility): void;
    avatarsAnimatedUpdate(animated: boolean): void;
    /** Chooses a wallpaper; `custom` only once a picture of the person's own exists. */
    chatWallpaperSelect(wallpaper: ChatWallpaper): void;
    /** Keeps a picture of the person's own, as an image URL, and chooses it. */
    chatWallpaperImageUpdate(image: string): void;
    [Symbol.dispose](): void;
}

/** Private input from the host that owns the desktop config document. */
export interface AppearanceWriter {
    configReceived(config: { readonly scrollbarVisibility: ScrollbarVisibility }): void;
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
    const listeners = new Set<() => void>();
    let scrollbarVisibility: ScrollbarVisibility = options.scrollbarVisibility ?? "automatic";
    let avatarsAnimated = options.avatarsAnimated ?? true;
    let chatWallpaperImage = options.chatWallpaperImage;
    let chatWallpaper: ChatWallpaper =
        options.chatWallpaper === "custom" && chatWallpaperImage === undefined
            ? "none"
            : (options.chatWallpaper ?? "none");
    const resolve = (): AppearanceSnapshot => ({
        scrollbarVisibility,
        avatarsAnimated,
        chatWallpaper,
        ...(chatWallpaperImage === undefined ? {} : { chatWallpaperImage }),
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
            snapshot.chatWallpaperImage === next.chatWallpaperImage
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
        },
        chatWallpaperImageUpdate(image) {
            chatWallpaperImage = image;
            chatWallpaper = "custom";
            publish();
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
    };
    return { store, writer };
}
