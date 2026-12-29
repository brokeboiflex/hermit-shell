/** A portable custom theme: validated light/dark palettes plus an optional wallpaper. */
export interface HermitThemeDocument {
    readonly version: 1;
    readonly name: string;
    readonly theme: {
        readonly light: HermitThemePalette;
        readonly dark: HermitThemePalette;
    };
    readonly wallpaper: HermitThemeWallpaper;
}

export interface HermitThemePalette {
    readonly background: string;
    readonly foreground: string;
    readonly surface: string;
    readonly accent: string;
    readonly accentForeground: string;
    readonly mutedForeground: string;
    readonly border: string;
    readonly destructive: string;
}

export type HermitThemeWallpaper =
    | { readonly style: "none" }
    | { readonly style: "picture"; readonly dataUrl: string; readonly strength?: number }
    | { readonly style: "video"; readonly dataUrl: string; readonly strength?: number }
    | { readonly style: "shader"; readonly source: string; readonly strength?: number };

export const HERMIT_THEME_MAX_BYTES = 24 * 1024 * 1024;
const HERMIT_THEME_NAME_MAX_LENGTH = 64;
const HERMIT_THEME_SHADER_MAX_LENGTH = 32 * 1024;
const MEDIA_RAW_MAX_BYTES = 16 * 1024 * 1024;
const MEDIA_DATA_URL_MAX_LENGTH = Math.ceil(MEDIA_RAW_MAX_BYTES / 3) * 4 + 32;

const PICTURE_PREFIX = /^data:(image\/(?:jpeg|png|webp));base64,/u;
const VIDEO_PREFIX = /^data:(video\/(?:mp4|webm));base64,/u;
const BASE64_BODY = /^[A-Za-z0-9+/]*={0,2}$/u;
const DEFAULT_DESTRUCTIVE = { light: "#B91C1C", dark: "#F87171" } as const;

function parseDataUrl(
    dataUrl: string,
    prefix: RegExp,
): { readonly mime: string; readonly body: string } | undefined {
    if (dataUrl.length > MEDIA_DATA_URL_MAX_LENGTH) return undefined;
    const match = prefix.exec(dataUrl);
    if (!match) return undefined;
    const body = dataUrl.slice(match[0].length);
    if (body.length === 0 || body.length % 4 !== 0 || !BASE64_BODY.test(body)) return undefined;
    const padding = body.endsWith("==") ? 2 : body.endsWith("=") ? 1 : 0;
    if ((body.length / 4) * 3 - padding > MEDIA_RAW_MAX_BYTES) return undefined;
    return { mime: match[1]!, body };
}

function fields(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        throw new Error(`${path} must be an object.`);
    const proto: unknown = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null)
        throw new Error(`${path} must be plain data.`);
    for (const key of Object.keys(value))
        if (!keys.includes(key)) throw new Error(`${path} contains an unsupported field.`);
    return value as Record<string, unknown>;
}

function hex(value: unknown, path: string): string {
    if (typeof value !== "string" || value.length !== 7 || !/^#[0-9a-f]{6}$/iu.test(value))
        throw new Error(`${path} must be a six-digit hex color (#RRGGBB).`);
    return value.toUpperCase();
}

function rgb(color: string): [number, number, number] {
    return [
        Number.parseInt(color.slice(1, 3), 16),
        Number.parseInt(color.slice(3, 5), 16),
        Number.parseInt(color.slice(5, 7), 16),
    ];
}

/** WCAG relative luminance from opaque sRGB. */
function rgbLuminance(channels: readonly number[]): number {
    const channel = (v: number) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return (
        0.2126 * channel(channels[0]!) +
        0.7152 * channel(channels[1]!) +
        0.0722 * channel(channels[2]!)
    );
}

const luminance = (color: string) => rgbLuminance(rgb(color));
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

function requireContrast(ink: string, paper: string, pair: string): void {
    if (contrast(luminance(ink), luminance(paper)) < 4.5)
        throw new Error(`${pair} needs at least 4.5:1 contrast.`);
}

/** Maximum opacity for arbitrary wallpaper art over `palette.background` while keeping every ink >= 4.5:1. */
export function hermitThemeWallpaperOpacity(palette: HermitThemePalette): number {
    const paper = rgb(palette.background);
    const paperLum = rgbLuminance(paper);
    const inks = [
        palette.foreground,
        palette.mutedForeground,
        palette.accent,
        palette.destructive,
    ].map(luminance);
    const readable = (opacity: number): boolean => {
        const lower = rgbLuminance(paper.map((base) => Math.floor(base * (1 - opacity))));
        const upper = rgbLuminance(paper.map((base) => Math.ceil(base + (255 - base) * opacity)));
        return inks.every((ink) =>
            ink < paperLum
                ? ink < lower && contrast(ink, lower) >= 4.5
                : ink > upper && contrast(ink, upper) >= 4.5,
        );
    };
    if (readable(1)) return 1;
    let safe = 0;
    let unsafe = 1;
    for (let i = 0; i < 10; i += 1) {
        const mid = (safe + unsafe) / 2;
        if (readable(mid)) safe = mid;
        else unsafe = mid;
    }
    return safe;
}

function palette(value: unknown, mode: "light" | "dark"): HermitThemePalette {
    const source = fields(value, mode, [
        "background",
        "foreground",
        "surface",
        "accent",
        "accentForeground",
        "mutedForeground",
        "border",
        "destructive",
    ]);
    const result: HermitThemePalette = Object.freeze({
        background: hex(source.background, `${mode}.background`),
        foreground: hex(source.foreground, `${mode}.foreground`),
        surface: hex(source.surface, `${mode}.surface`),
        accent: hex(source.accent, `${mode}.accent`),
        accentForeground: hex(source.accentForeground, `${mode}.accentForeground`),
        mutedForeground: hex(source.mutedForeground, `${mode}.mutedForeground`),
        border: hex(source.border, `${mode}.border`),
        destructive: Object.hasOwn(source, "destructive")
            ? hex(source.destructive, `${mode}.destructive`)
            : DEFAULT_DESTRUCTIVE[mode],
    });
    const bgLum = luminance(result.background);
    const fgLum = luminance(result.foreground);
    const surfaceLum = luminance(result.surface);
    if (
        mode === "light" &&
        (bgLum <= fgLum || surfaceLum <= fgLum || bgLum < 0.55 || surfaceLum < 0.55)
    )
        throw new Error(
            "light mode background and surface must be light (luminance >= 0.55) and lighter than foreground.",
        );
    if (
        mode === "dark" &&
        (bgLum >= fgLum || surfaceLum >= fgLum || bgLum > 0.06 || surfaceLum > 0.06)
    )
        throw new Error(
            "dark mode background and surface must be dark (luminance <= 0.06) and darker than foreground.",
        );
    for (const paper of ["background", "surface"] as const)
        for (const ink of ["foreground", "mutedForeground", "accent", "destructive"] as const)
            requireContrast(result[ink], result[paper], `${mode}.${ink} on ${paper}`);
    requireContrast(result.accentForeground, result.accent, `${mode}.accentForeground on accent`);
    // Selected/hovered surfaces blend 8% foreground into surface.
    const surfaceRgb = rgb(result.surface);
    const fgRgb = rgb(result.foreground);
    const hoverRgb = surfaceRgb.map((c, i) => Math.round(c * 0.92 + fgRgb[i]! * 0.08));
    const hoverLum = rgbLuminance(hoverRgb);
    for (const [label, lum] of [
        ["foreground", fgLum],
        ["accent", luminance(result.accent)],
        ["mutedForeground", luminance(result.mutedForeground)],
        [
            "foreground at 70% alpha",
            rgbLuminance(hoverRgb.map((c, i) => Math.round(fgRgb[i]! * 0.7 + c * 0.3))),
        ],
    ] as const) {
        if (contrast(lum, hoverLum) < 4.5)
            throw new Error(`${mode}.${label} on selected surface needs at least 4.5:1 contrast.`);
    }
    return result;
}

function strengthOf(source: Record<string, unknown>): { strength?: number } {
    const { strength } = source;
    if (strength === undefined) return {};
    if (typeof strength !== "number" || !(strength >= 0.05 && strength <= 1))
        throw new Error("wallpaper.strength must be a number from 0.05 to 1.");
    return { strength };
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
    return String.fromCharCode(...bytes.subarray(start, end));
}

function isAnimatedPicture(bytes: Uint8Array, mime: string): boolean {
    if (mime === "image/webp")
        return bytes.length >= 21 && ascii(bytes, 12, 16) === "VP8X" && (bytes[20]! & 0x02) !== 0;
    if (mime !== "image/png") return false;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 8;
    while (offset + 12 <= bytes.length) {
        const len = view.getUint32(offset, false);
        const chunk = ascii(bytes, offset + 4, offset + 8);
        if (chunk === "acTL") return true;
        if (chunk === "IDAT" || chunk === "IEND") return false;
        const next = offset + 12 + len;
        if (next <= offset || next > bytes.length) return false;
        offset = next;
    }
    return false;
}

/** Decodes a validated theme media data URL via `atob` (never `fetch(data:)` so CSP stays tight). */
export function hermitThemeDataUrlBlob(dataUrl: string): Blob {
    const parsed = parseDataUrl(dataUrl, PICTURE_PREFIX) ?? parseDataUrl(dataUrl, VIDEO_PREFIX);
    if (!parsed) throw new Error("Unsupported media data URL.");
    const binary = atob(parsed.body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    if (parsed.mime.startsWith("image/") && isAnimatedPicture(bytes, parsed.mime))
        throw new Error("Animated pictures are not supported. Use a static picture or a video.");
    return new Blob([bytes], { type: parsed.mime });
}

function wallpaper(value: unknown): HermitThemeWallpaper {
    const source = fields(value, "wallpaper", ["style", "dataUrl", "source", "strength"]);
    const { style } = source;
    if (style === "none") {
        fields(source, "wallpaper", ["style"]);
        return Object.freeze({ style });
    }
    if (style === "picture" || style === "video") {
        fields(source, "wallpaper", ["style", "dataUrl", "strength"]);
        const { dataUrl } = source;
        const prefix = style === "picture" ? PICTURE_PREFIX : VIDEO_PREFIX;
        if (typeof dataUrl !== "string" || !parseDataUrl(dataUrl, prefix)) {
            throw new Error(
                style === "picture"
                    ? "wallpaper.dataUrl must be a base64 JPEG, PNG, or WebP data URL (up to 16 MB)."
                    : "wallpaper.dataUrl must be a base64 MP4 or WebM data URL (up to 16 MB).",
            );
        }
        return Object.freeze({ style, dataUrl, ...strengthOf(source) });
    }
    if (style === "shader") {
        fields(source, "wallpaper", ["style", "source", "strength"]);
        const code = source.source;
        if (typeof code !== "string" || code.length > HERMIT_THEME_SHADER_MAX_LENGTH)
            throw new Error("wallpaper.source must be GLSL of at most 32 KiB.");
        if (!/\bvoid\s+mainImage\s*\(/u.test(code))
            throw new Error(
                "wallpaper.source must define void mainImage(out vec4 fragColor, in vec2 fragCoord).",
            );
        return Object.freeze({ style, source: code, ...strengthOf(source) });
    }
    throw new Error("wallpaper.style must be none, picture, video, or shader.");
}

export function validateHermitThemeDocument(value: unknown): HermitThemeDocument {
    const source = fields(value, "Theme", ["version", "name", "theme", "wallpaper"]);
    if (source.version !== 1) throw new Error("Unsupported Hermit theme version.");
    if (
        typeof source.name !== "string" ||
        source.name.length > HERMIT_THEME_NAME_MAX_LENGTH ||
        !source.name.trim() ||
        /[<>\p{Cc}\p{Zl}\p{Zp}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u.test(source.name)
    ) {
        throw new Error(
            `Theme name must be 1–${HERMIT_THEME_NAME_MAX_LENGTH} characters of plain text.`,
        );
    }
    const colors = fields(source.theme, "theme", ["light", "dark"]);
    return Object.freeze({
        version: 1,
        name: source.name.trim(),
        theme: Object.freeze({
            light: palette(colors.light, "light"),
            dark: palette(colors.dark, "dark"),
        }),
        wallpaper: wallpaper(source.wallpaper),
    });
}

export function parseHermitThemeDocument(json: string): HermitThemeDocument {
    if (
        json.length > HERMIT_THEME_MAX_BYTES ||
        new TextEncoder().encode(json).byteLength > HERMIT_THEME_MAX_BYTES
    )
        throw new Error("Theme file exceeds the 24 MB limit.");
    let value: unknown;
    try {
        value = JSON.parse(json);
    } catch {
        throw new Error("The theme is not valid JSON.");
    }
    return validateHermitThemeDocument(value);
}
