/**
 * The picture painted behind every chat, chosen for the window as Animated
 * avatars is. `none` keeps the plain surface; `custom` is a picture of the
 * person's own, which the host keeps and delivers as an image URL. Every other
 * id is a coding-monogram pattern bundled in `happy-desktop-ui`, whose
 * `chatWallpaperUrls` and `ChatWallpaperPicker` labels are typed against this
 * list, so adding an id here does not compile until both have it.
 */
export const CHAT_WALLPAPERS = ["none", "braces", "tags", "prompt", "lambda", "custom"] as const;

export type ChatWallpaper = (typeof CHAT_WALLPAPERS)[number];

/** A bundled pattern: every wallpaper but none and the person's own picture. */
export type ChatWallpaperPattern = Exclude<ChatWallpaper, "none" | "custom">;

/** Reads a stored id back; an id this build does not ship reads as nothing. */
export function chatWallpaperParse(value: unknown): ChatWallpaper | undefined {
    return CHAT_WALLPAPERS.find((wallpaper) => wallpaper === value);
}

/**
 * The user setting under which the person's Hermit Agents keep their chat
 * wallpaper, so every device of theirs that syncs it shows the same one. The
 * phone reads this key and value shape too; change neither without it.
 */
export const CHAT_WALLPAPER_SETTING_KEY = "happy-desktop.appearance.chatWallpaper";

/**
 * The most a synced picture may take as a data URL. A user setting holds at
 * most 64 KiB of compact JSON; this leaves room for the rest of the value.
 */
export const CHAT_WALLPAPER_SYNCED_IMAGE_MAX_LENGTH = 60_000;

/**
 * One wallpaper choice as it travels between the person's devices: what was
 * chosen and when. The newest choice anywhere wins, so a device that comes
 * back online with an older one takes the newer instead of reverting it.
 */
export interface ChatWallpaperChoice {
    readonly wallpaper: ChatWallpaper;
    /**
     * The picture `custom` shows, a JPEG data URL no longer than
     * `CHAT_WALLPAPER_SYNCED_IMAGE_MAX_LENGTH`; present exactly when the
     * wallpaper is `custom`.
     */
    readonly image?: string;
    /** When the person chose it, in milliseconds since the epoch. */
    readonly chosenAt: number;
}

/**
 * The only raster data-URL format a synced custom wallpaper may carry:
 * base64-encoded JPEG, PNG, or WebP (never SVG, quotes, or CSS syntax).
 */
const CHAT_WALLPAPER_DATA_URL_PATTERN = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/u;

/**
 * Whether `value` is a base64 JPEG, PNG, or WebP data URL within `maxLength`
 * characters (defaults to `CHAT_WALLPAPER_SYNCED_IMAGE_MAX_LENGTH`).
 */
export function chatWallpaperSyncedImageValid(
    value: unknown,
    maxLength: number = CHAT_WALLPAPER_SYNCED_IMAGE_MAX_LENGTH,
): value is string {
    return (
        typeof value === "string" &&
        value.length <= maxLength &&
        CHAT_WALLPAPER_DATA_URL_PATTERN.test(value)
    );
}

/**
 * Whether `value` is a valid raster wallpaper data URL (no length cap, for
 * un-shrunk local pictures kept in window storage).
 */
export function chatWallpaperDataUrlValid(value: unknown): value is string {
    return typeof value === "string" && CHAT_WALLPAPER_DATA_URL_PATTERN.test(value);
}

function chosenAtValid(value: unknown): value is number {
    return (
        typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value >= 0 &&
        value < Number.MAX_SAFE_INTEGER
    );
}

/**
 * Reads a synced choice back. A value that is not one — an id this build does
 * not ship, `custom` without a valid bounded raster data URL, or a `chosenAt`
 * outside `[0, Number.MAX_SAFE_INTEGER)` — reads as nothing, so no device
 * paints half a choice or accepts unsafe input.
 */
export function chatWallpaperChoiceParse(value: unknown): ChatWallpaperChoice | undefined {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
    const fields = value as Record<string, unknown>;
    const wallpaper = chatWallpaperParse(fields["wallpaper"]);
    const chosenAt = fields["chosenAt"];
    if (wallpaper === undefined || !chosenAtValid(chosenAt)) return undefined;
    if (wallpaper !== "custom") return { wallpaper, chosenAt };
    const image = fields["image"];
    if (!chatWallpaperSyncedImageValid(image)) return undefined;
    return { wallpaper, image, chosenAt };
}

/**
 * Reads a safe-integer `chosenAt` in `[0, Number.MAX_SAFE_INTEGER)` from an
 * unrecognized setting object, so older builds can still order a newer build's
 * choice against their own without overwriting it or overflowing on `+ 1`.
 */
export function chatWallpaperChoiceTimestampParse(value: unknown): number | undefined {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
    const chosenAt = (value as Record<string, unknown>)["chosenAt"];
    return chosenAtValid(chosenAt) ? chosenAt : undefined;
}

/** The setting value a choice is kept as; `chatWallpaperChoiceParse` reads it back. */
export function chatWallpaperChoiceSerialize(choice: ChatWallpaperChoice): {
    readonly wallpaper: ChatWallpaper;
    readonly image?: string;
    readonly chosenAt: number;
} {
    return choice.wallpaper === "custom" && choice.image !== undefined
        ? { wallpaper: choice.wallpaper, image: choice.image, chosenAt: choice.chosenAt }
        : { wallpaper: choice.wallpaper, chosenAt: choice.chosenAt };
}

/** Whether two choices are the same choice, made at the same moment. */
export function chatWallpaperChoiceEqual(
    left: ChatWallpaperChoice | undefined,
    right: ChatWallpaperChoice | undefined,
): boolean {
    return (
        left === right ||
        (left !== undefined &&
            right !== undefined &&
            left.wallpaper === right.wallpaper &&
            left.image === right.image &&
            left.chosenAt === right.chosenAt)
    );
}
