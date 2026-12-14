import {
    chatWallpaperParse,
    type ChatWallpaper,
    type ChatWallpaperSyncDocument,
    type ChatWallpaperSyncPersistence,
} from "happy-desktop-state";

const CHAT_WALLPAPER_KEY = "happy.chat-wallpaper.v1";
const CHAT_WALLPAPER_IMAGE_KEY = "happy.chat-wallpaper-image.v1";
const CHAT_WALLPAPER_SYNC_KEY = "happy.chat-wallpaper-sync.v1";
const CHAT_WALLPAPER_SYNCED_KEY = "happy.chat-wallpaper-synced.v1";

/**
 * The picture behind every chat, kept in this machine's window storage as
 * Animated avatars is: how this machine dresses its chats is nothing an
 * account or a Happy Agent holds. None until one is picked; an id a later
 * build stopped shipping reads as none. The person's own picture is kept
 * beside it as the data URL the app already shrank for that purpose.
 *
 * Sync wallpaper is this machine's choice too: whether it shares the
 * wallpaper with the person's other devices. On unless turned off. Beside it
 * is the window's latest choice as it is sent to them, with its time.
 */
export const desktopChatWallpaper = {
    read(): ChatWallpaper {
        try {
            return chatWallpaperParse(localStorage.getItem(CHAT_WALLPAPER_KEY)) ?? "none";
        } catch {
            return "none";
        }
    },
    write(wallpaper: ChatWallpaper): void {
        try {
            localStorage.setItem(CHAT_WALLPAPER_KEY, wallpaper);
        } catch {
            // A storage-denied renderer keeps the choice for this window's lifetime.
        }
    },
    imageRead(): string | undefined {
        try {
            return localStorage.getItem(CHAT_WALLPAPER_IMAGE_KEY) ?? undefined;
        } catch {
            return undefined;
        }
    },
    imageWrite(image: string): void {
        try {
            localStorage.setItem(CHAT_WALLPAPER_IMAGE_KEY, image);
        } catch {
            // Storage full or denied: the picture stays for this window's lifetime.
        }
    },
    syncRead(): boolean {
        try {
            return localStorage.getItem(CHAT_WALLPAPER_SYNC_KEY) !== "false";
        } catch {
            return true;
        }
    },
    syncWrite(enabled: boolean): void {
        try {
            localStorage.setItem(CHAT_WALLPAPER_SYNC_KEY, String(enabled));
        } catch {
            // A storage-denied renderer keeps the choice for this window's lifetime.
        }
    },
    /** The choice as it is sent, which `chatWallpaperSyncCreate` reads and parses. */
    syncPersistence: {
        read(): unknown {
            const kept = localStorage.getItem(CHAT_WALLPAPER_SYNCED_KEY);
            return kept === null ? undefined : JSON.parse(kept);
        },
        write(document: ChatWallpaperSyncDocument): void {
            localStorage.setItem(CHAT_WALLPAPER_SYNCED_KEY, JSON.stringify(document));
        },
    } satisfies ChatWallpaperSyncPersistence,
    /** Watches another window's wallpaper and Sync wallpaper changes through `storage`. */
    subscribe(listener: (change: "wallpaper" | "sync" | "syncedChoice") => void): () => void {
        const onStorage = (event: StorageEvent): void => {
            if (event.storageArea !== null && event.storageArea !== localStorage) return;
            if (event.key === null) {
                listener("sync");
                listener("wallpaper");
                listener("syncedChoice");
                return;
            }
            if (event.key === CHAT_WALLPAPER_SYNC_KEY) listener("sync");
            else if (event.key === CHAT_WALLPAPER_KEY || event.key === CHAT_WALLPAPER_IMAGE_KEY)
                listener("wallpaper");
            else if (event.key === CHAT_WALLPAPER_SYNCED_KEY) listener("syncedChoice");
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    },
};
