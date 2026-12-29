import { hermitThemeWallpaperOpacity, type HermitThemeDocument } from "happy-desktop-state";
import { createContext, use, useCallback, useSyncExternalStore } from "react";
import { reducedMotionGet, reducedMotionSubscribe } from "./lottie/dotLottieRuntime";
import { useThemeScheme } from "./ThemeScope";
import {
    wallpaperShaderBlocked,
    wallpaperShaderBlockedSubscribe,
    wallpaperShaderRun,
} from "./wallpaperShader";

export interface CustomThemeScopeValue {
    readonly theme: HermitThemeDocument | null;
    readonly mediaUrl?: string;
    readonly paused: boolean;
    readonly apply?: (theme: HermitThemeDocument) => Promise<void>;
    readonly remove?: () => void;
}

const noCustomTheme: CustomThemeScopeValue = { theme: null, paused: false };
export const CustomThemeContext = createContext<CustomThemeScopeValue>(noCustomTheme);

const layer = "pointer-events-none absolute inset-0 -z-1 overflow-hidden";

/** Renders a custom theme's picture, video, or shader behind any `relative isolate` surface. */
export function WallpaperArt(props: {
    theme: HermitThemeDocument;
    mediaUrl?: string;
    scheme: "dark" | "light";
    paused?: boolean;
}) {
    const reduced = useSyncExternalStore(
        reducedMotionSubscribe,
        reducedMotionGet,
        reducedMotionGet,
    );
    const { wallpaper } = props.theme;
    if (wallpaper.style === "none") return null;
    const palette = props.theme.theme[props.scheme];
    const opacity = wallpaper.strength ?? hermitThemeWallpaperOpacity(palette);
    const still = props.paused === true || reduced;

    if (wallpaper.style === "picture") {
        if (!props.mediaUrl) return null;
        return (
            <div aria-hidden="true" className={layer} data-wallpaper-art="picture">
                <img
                    alt=""
                    className="size-full object-cover"
                    draggable={false}
                    src={props.mediaUrl}
                    style={{ opacity }}
                />
            </div>
        );
    }
    if (wallpaper.style === "video") {
        if (!props.mediaUrl) return null;
        return (
            <VideoArt key={props.mediaUrl} opacity={opacity} still={still} url={props.mediaUrl} />
        );
    }
    return (
        <ShaderArt
            key={`${props.scheme}:${wallpaper.source}`}
            colors={palette}
            dark={props.scheme === "dark"}
            opacity={opacity}
            source={wallpaper.source}
            still={still}
        />
    );
}

/** Paints the active window custom theme's wallpaper on a surface (when one is active). */
export function CustomThemeWallpaper() {
    const custom = use(CustomThemeContext);
    const scheme = useThemeScheme();
    if (!custom.theme || custom.theme.wallpaper.style === "none") return null;
    return (
        <WallpaperArt
            mediaUrl={custom.mediaUrl}
            paused={custom.paused}
            scheme={scheme}
            theme={custom.theme}
        />
    );
}

function VideoArt(props: { url: string; opacity: number; still: boolean }) {
    const { still } = props;
    // Stable ref callback identity keeps the video element's observer attached across opacity updates.
    const attach = useCallback(
        (video: HTMLVideoElement | null) => {
            if (!video) return;
            video.muted = true;
            let visible = false;
            const sync = () => {
                if (!still && visible && document.visibilityState === "visible")
                    void video.play().catch(() => undefined);
                else video.pause();
            };
            const observer = new IntersectionObserver((entries) => {
                visible = entries.at(-1)?.isIntersecting === true;
                sync();
            });
            observer.observe(video);
            document.addEventListener("visibilitychange", sync);
            return () => {
                observer.disconnect();
                document.removeEventListener("visibilitychange", sync);
                video.pause();
            };
        },
        [still],
    );
    return (
        <div aria-hidden="true" className={layer} data-wallpaper-art="video">
            <video
                ref={attach}
                className="size-full object-cover"
                disablePictureInPicture
                loop
                muted
                playsInline
                preload="auto"
                src={props.url}
                style={{ opacity: props.opacity }}
                tabIndex={-1}
            />
        </div>
    );
}

function ShaderArt(props: {
    source: string;
    colors: {
        readonly background: string;
        readonly foreground: string;
        readonly surface: string;
        readonly accent: string;
    };
    dark: boolean;
    opacity: number;
    still: boolean;
}) {
    const { source, dark, still } = props;
    const { background, foreground, surface, accent } = props.colors;
    const blocked = useSyncExternalStore(
        wallpaperShaderBlockedSubscribe,
        () => wallpaperShaderBlocked(source),
        () => false,
    );
    // Stable ref callback identity prevents rebuilding the WebGL context on unrelated re-renders.
    const attach = useCallback(
        (host: HTMLDivElement | null) =>
            host && !blocked
                ? wallpaperShaderRun(host, {
                      source,
                      colors: { background, foreground, surface, accent },
                      dark,
                      still,
                  })
                : undefined,
        [source, background, foreground, surface, accent, dark, still, blocked],
    );
    return (
        <div
            ref={attach}
            aria-hidden="true"
            className={layer}
            data-state={blocked ? "blocked" : undefined}
            data-wallpaper-art="shader"
            style={{ opacity: props.opacity }}
        />
    );
}
