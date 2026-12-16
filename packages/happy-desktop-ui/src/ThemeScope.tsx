import {
    createContext,
    use,
    useSyncExternalStore,
    type CSSProperties,
    type ReactNode,
    type Ref,
} from "react";
import { chatWallpaperDataUrlValid, type ChatWallpaper } from "happy-desktop-state";
import type { ThemeMode } from "./themes";
import { chatWallpaperUrls } from "./assets";
import { AvatarsAnimatedContext } from "./AvatarPlaceholder";
import { TooltipProvider } from "./components/ui/tooltip";
import { cn } from "./lib/utils";

export type { ThemeMode };
export type ScrollbarVisibility = "always" | "automatic";

/**
 * The mode a specimen's ThemeScope pins, for artwork that reads it; undefined
 * where the subtree follows the window's ThemeProvider.
 */
export const ThemeAppearanceContext = createContext<ThemeMode | undefined>(undefined);

/** The scheme the nearest ThemeScope is drawn in, for artwork drawn in a light and a dark file. */
export const ThemeSchemeContext = createContext<"dark" | "light">("light");

/**
 * The scrollbar visibility the nearest ThemeScope sets, carried through React
 * context so portaled surfaces (dialogs, popovers in `document.body`) inherit
 * the same setting as in-tree scrollports.
 */
export const ScrollbarVisibilityContext = createContext<ScrollbarVisibility | undefined>(undefined);

/** The scheme the nearest ThemeScope is drawn in: diff and code themes, paired artwork. */
export function useThemeScheme(): "dark" | "light" {
    return use(ThemeSchemeContext);
}

/** Whether a ThemeScope already encloses this one: only the outermost provides the tooltip root. */
const ThemeScopeNestedContext = createContext(false);

const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";
const systemDarkGet = () => window.matchMedia(SYSTEM_DARK_QUERY).matches;
const systemDarkServerGet = () => false;
const systemDarkSubscribe = (listener: () => void) => {
    const query = window.matchMedia(SYSTEM_DARK_QUERY);
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
};
const systemDarkSubscribeNever = () => () => {};

export type ThemeScopeProps = {
    children: ReactNode;
    /**
     * Pins this subtree to light or dark (or to the system's, read here) whatever
     * the window's mode, with the class on this scope's own element: a
     * Blueprint specimen sets it to stand beside its other scheme. Unset, the
     * subtree follows the window, whose `ThemeProvider` (shadcn-theme-provider)
     * puts the class on `<html>`.
     */
    mode?: ThemeMode;
    /**
     * The scheme the window's `ThemeProvider` resolved (`useTheme().resolvedMode`),
     * which the app root passes on for what is drawn in a light and a dark
     * variant in script (avatars' brand mark, diff and code themes). Ignored
     * where `mode` pins the subtree.
     */
    scheme?: "dark" | "light";
    scrollbarVisibility?: ScrollbarVisibility;
    /** Animated avatars: placeholders move as their shaders instead of showing their stills. */
    avatarsAnimated?: boolean;
    /** The picture behind every chat in the subtree; the plain surface when absent or `none`. */
    chatWallpaper?: ChatWallpaper;
    /** The person's own picture, as an image URL, which `custom` shows. */
    chatWallpaperImage?: string;
    ref?: Ref<HTMLDivElement>;
};

/**
 * The per-window and per-specimen settings that are not the theme: the chat
 * wallpaper every conversation in the subtree paints, the scrollbar behaviour,
 * and whether avatars move.
 *
 * Light, dark and system, and the colour palette, belong to the
 * `ThemeProvider` around the app, which puts `.dark` on the document root
 * where everything, Base UI's portals in `document.body` included, inherits
 * it. A scope adds a class of its own only when `mode` pins it, so a Blueprint
 * specimen can be dark inside a light page.
 *
 * The outermost scope is also the app root shadcn asks to wrap in
 * `TooltipProvider`: its Tooltip expects one above it.
 */
export function ThemeScope({ ref, ...props }: ThemeScopeProps) {
    const wallpaper = chatWallpaperPainted(props.chatWallpaper, props.chatWallpaperImage);
    const nested = use(ThemeScopeNestedContext);
    const inherited = use(ThemeSchemeContext);
    const systemDark = useSyncExternalStore(
        props.mode === "system" ? systemDarkSubscribe : systemDarkSubscribeNever,
        systemDarkGet,
        systemDarkServerGet,
    );
    const pinnedScheme = props.mode === "system" ? (systemDark ? "dark" : "light") : props.mode;
    const scheme = pinnedScheme ?? props.scheme ?? inherited;
    const pinned = use(ThemeAppearanceContext);
    const inheritedScrollbarVisibility = use(ScrollbarVisibilityContext);
    const scrollbarVisibility =
        props.scrollbarVisibility ?? inheritedScrollbarVisibility ?? "automatic";
    return (
        <ThemeScopeNestedContext value>
            <ThemeAppearanceContext value={props.mode ?? pinned}>
                <ThemeSchemeContext value={scheme}>
                    <ScrollbarVisibilityContext value={scrollbarVisibility}>
                        <AvatarsAnimatedContext value={props.avatarsAnimated ?? false}>
                            <div
                                className={cn(
                                    "happy-theme-scope",
                                    pinnedScheme,
                                    wallpaper &&
                                        (wallpaper.wallpaper === "custom"
                                            ? "[&_.happy-conversation]:[background:linear-gradient(var(--happy-chat-wallpaper-veil),var(--happy-chat-wallpaper-veil)),var(--happy-chat-wallpaper-image)_center/cover_no-repeat,var(--background)]"
                                            : "[&_.happy-conversation]:[background:var(--happy-chat-wallpaper-image)_0_0/480px_480px_repeat,var(--background)]"),
                                    wallpaper &&
                                        "[&_.happy-conversation_.happy-conversation__dock]:bg-transparent",
                                )}
                                data-happy-desktop-ui="theme-scope"
                                data-chat-wallpaper={wallpaper?.wallpaper}
                                data-scrollbar-visibility={scrollbarVisibility}
                                ref={ref}
                                style={scopeStyle(wallpaper)}
                            >
                                {nested ? (
                                    props.children
                                ) : (
                                    <TooltipProvider>{props.children}</TooltipProvider>
                                )}
                            </div>
                        </AvatarsAnimatedContext>
                    </ScrollbarVisibilityContext>
                </ThemeSchemeContext>
            </ThemeAppearanceContext>
        </ThemeScopeNestedContext>
    );
}

/**
 * Formats a validated URL as a CSS `url("…")` token so characters like `"`,
 * `\`, or newlines can never break out into additional CSS declarations.
 */
export function chatWallpaperCssUrl(url: string): string {
    const escaped = url
        .replaceAll("\\", "\\\\")
        .replaceAll('"', '\\"')
        .replaceAll("\n", "\\a ")
        .replaceAll("\r", "\\d ")
        .replaceAll("\f", "\\c ");
    return `url("${escaped}")`;
}

/**
 * Validates a custom wallpaper URL before it reaches CSS: `data:` URLs must be
 * strict base64 JPEG/PNG/WebP (never SVG or CSS breakout); non-data URLs must
 * be local/app URLs without control characters.
 */
export function chatWallpaperSafeImageUrl(url: string | undefined): string | undefined {
    if (url === undefined || url.length === 0) return undefined;
    if (url.startsWith("data:")) return chatWallpaperDataUrlValid(url) ? url : undefined;
    for (let index = 0; index < url.length; index++) {
        const code = url.charCodeAt(index);
        if (code < 0x20 || code === 0x7f) return undefined;
    }
    if (
        url.startsWith("http://") ||
        url.startsWith("https://") ||
        url.startsWith("file://") ||
        url.startsWith("blob:") ||
        url.startsWith("/")
    )
        return url;
    return undefined;
}

/** The wallpaper actually painted and its image, or nothing for the plain surface. */
function chatWallpaperPainted(
    wallpaper: ChatWallpaper | undefined,
    image: string | undefined,
): { wallpaper: Exclude<ChatWallpaper, "none">; url: string } | undefined {
    if (wallpaper === undefined || wallpaper === "none") return undefined;
    if (wallpaper === "custom") {
        const safe = chatWallpaperSafeImageUrl(image);
        return safe === undefined ? undefined : { wallpaper, url: safe };
    }
    return { wallpaper, url: chatWallpaperUrls[wallpaper] };
}

function scopeStyle(wallpaper: { url: string } | undefined): CSSProperties | undefined {
    if (!wallpaper) return undefined;
    return { "--happy-chat-wallpaper-image": chatWallpaperCssUrl(wallpaper.url) } as CSSProperties;
}
