import { chatWallpaperSyncedImageValid } from "happy-desktop-state";

/**
 * The longest edge a chosen wallpaper keeps. The chat lane rarely shows more at
 * 2x, the picture sits under a veil that hides finer detail, and the host keeps
 * it in window storage, where every byte counts against a few megabytes.
 */
const LONGEST_EDGE = 1920;

/**
 * Reads a picture file the person chose as their chat wallpaper into a JPEG
 * data URL no longer than 1920px on either edge, as `ThemeScope` paints it and
 * the host keeps it. The file is decoded with its own orientation applied, so a
 * photo taken on its side stands as it was taken.
 */
export async function chatWallpaperImageRead(file: Blob): Promise<string> {
    const bitmap = await createImageBitmap(file);
    try {
        const scale = Math.min(1, LONGEST_EDGE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("The picture could not be drawn.");
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", 0.82);
    } finally {
        bitmap.close();
    }
}

/**
 * The sizes and qualities tried, largest first, when the person's picture is
 * shrunk for their other devices. Under the 82% veil the chat paints over it,
 * a 1280px JPEG at 0.7 already looks the same as the full picture; the
 * smaller steps exist only so an unusually detailed picture still fits.
 */
const SHRINK_STEPS: readonly { readonly edge: number; readonly quality: number }[] = [
    { edge: 1280, quality: 0.7 },
    { edge: 1280, quality: 0.55 },
    { edge: 1024, quality: 0.55 },
    { edge: 1024, quality: 0.4 },
    { edge: 800, quality: 0.4 },
    { edge: 640, quality: 0.4 },
    { edge: 480, quality: 0.35 },
];

/**
 * Shrinks a wallpaper picture, given as an image URL, to a JPEG data URL of at
 * most `maxLength` characters, so it fits in one of the person's synced user
 * settings. A JPEG data URL that already fits is returned unchanged, so a
 * picture received from another device is not compressed twice.
 */
export async function chatWallpaperImageShrink(image: string, maxLength: number): Promise<string> {
    if (
        image.startsWith("data:image/jpeg;base64,") &&
        chatWallpaperSyncedImageValid(image, maxLength)
    )
        return image;
    // Decoded as an image, not fetched: the window's content security policy
    // lets images load data URLs and keeps fetch from reading them.
    const element = new Image();
    element.src = image;
    await element.decode();
    const bitmap = await createImageBitmap(element);
    try {
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) throw new Error("The picture could not be drawn.");
        for (const step of SHRINK_STEPS) {
            const scale = Math.min(1, step.edge / Math.max(bitmap.width, bitmap.height));
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            const shrunk = canvas.toDataURL("image/jpeg", step.quality);
            if (chatWallpaperSyncedImageValid(shrunk, maxLength)) return shrunk;
        }
        throw new Error("The picture is too detailed to share with your other devices.");
    } finally {
        bitmap.close();
    }
}
