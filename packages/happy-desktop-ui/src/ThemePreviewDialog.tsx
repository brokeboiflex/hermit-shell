import {
    HERMIT_THEME_MAX_BYTES,
    hermitThemeDataUrlBlob,
    hermitThemeWallpaperOpacity,
    parseHermitThemeDocument,
    type HermitThemeDocument,
} from "happy-desktop-state";
import { MoonIcon, SunIcon } from "lucide-react";
import { use, useCallback, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Banner } from "./Banner";
import { Button } from "./components/ui/button";
import { cn } from "./lib/utils";
import { Modal } from "./Modal";
import { hermitPaletteTokens } from "./themes/hermitPalette";
import { CustomThemeContext, WallpaperArt } from "./WallpaperArt";
import {
    wallpaperShaderBlocked,
    wallpaperShaderBlockedSubscribe,
    wallpaperShaderProblem,
    wallpaperShaderUnblock,
} from "./wallpaperShader";

export type ThemePreviewActionProps = {
    size: number;
    url: string;
};

function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : "The theme could not be opened.";
}

async function pictureCanDecode(blob: Blob): Promise<void> {
    const url = URL.createObjectURL(blob);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        if (img.naturalWidth <= 0 || img.naturalHeight <= 0)
            throw new Error("The picture could not be read.");
    } catch {
        throw new Error("The picture could not be decoded.");
    } finally {
        URL.revokeObjectURL(url);
    }
}

function videoCanPlay(blob: Blob): Promise<void> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const video = document.createElement("video");
        video.muted = true;
        video.preload = "metadata";
        let settled = false;
        const finish = (err?: Error) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            video.removeAttribute("src");
            video.load();
            URL.revokeObjectURL(url);
            if (err) reject(err);
            else resolve();
        };
        const timer = setTimeout(() => finish(new Error("This video could not be played.")), 5_000);
        video.onloadedmetadata = () =>
            video.videoWidth > 0 && video.videoHeight > 0
                ? finish()
                : finish(new Error("This video uses a codec this computer cannot play."));
        video.onerror = () =>
            finish(new Error("This video uses a codec this computer cannot play."));
        video.src = url;
    });
}

function PreviewCard(props: {
    theme: HermitThemeDocument;
    mediaUrl?: string;
    paused?: boolean;
    scheme: "light" | "dark";
}) {
    const Icon = props.scheme === "light" ? SunIcon : MoonIcon;
    return (
        <div
            className={cn(
                props.scheme,
                "relative isolate flex min-w-0 flex-1 flex-col gap-4 overflow-hidden rounded-lg border border-border bg-background p-4 text-foreground",
            )}
            style={hermitPaletteTokens(props.theme.theme[props.scheme]) as CSSProperties}
            data-happy-desktop-ui="theme-preview"
            data-scheme={props.scheme}
            aria-label={`${props.scheme} preview`}
        >
            <WallpaperArt
                mediaUrl={props.mediaUrl}
                paused={props.paused}
                scheme={props.scheme}
                theme={props.theme}
            />
            <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-medium">
                    <Icon className="size-3.5" aria-hidden="true" />
                    {props.scheme === "light" ? "Light" : "Dark"}
                </span>
                <div className="flex items-center gap-1" aria-hidden="true">
                    <span className="size-2.5 rounded-full border border-border bg-background" />
                    <span className="size-2.5 rounded-full border border-border bg-card" />
                    <span className="size-2.5 rounded-full bg-primary" />
                </div>
            </div>
            <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold">{props.theme.name}</span>
                <span className="text-xs text-muted-foreground">
                    Preview before applying to this window.
                </span>
            </div>
            <div className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-card-foreground">
                Surface &amp; <span className="text-primary">accent</span> ·{" "}
                <span className="text-destructive">error</span>
            </div>
        </div>
    );
}

/** Minimal preview-and-apply modal for a `.hermit-theme.json` file. */
function ThemePreviewDialog(props: {
    url: string;
    paused?: boolean;
    onApply: (theme: HermitThemeDocument) => Promise<void>;
    onClose: () => void;
}) {
    const { url } = props;
    const [theme, setTheme] = useState<HermitThemeDocument | null>(null);
    const [mediaUrl, setMediaUrl] = useState<string | undefined>(undefined);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [applying, setApplying] = useState(false);

    const shaderBlocked = useSyncExternalStore(
        wallpaperShaderBlockedSubscribe,
        () => theme?.wallpaper.style === "shader" && wallpaperShaderBlocked(theme.wallpaper.source),
        () => false,
    );

    // Stable ref callback keyed on the primitive `url` loads and validates the theme once per
    // modal mount, aborts in-flight fetches on close, and revokes its blob URL on unmount.
    const mount = useCallback(
        (node: HTMLDivElement | null) => {
            if (!node) return;
            const abort = new AbortController();
            let ownedUrl: string | undefined;
            void (async () => {
                try {
                    const response = await fetch(url, { signal: abort.signal });
                    if (!response.ok) throw new Error("The theme file could not be read.");
                    const text = await response.text();
                    if (abort.signal.aborted) return;
                    const parsed = parseHermitThemeDocument(text);
                    if (parsed.wallpaper.style === "shader") {
                        const problem = wallpaperShaderProblem(parsed.wallpaper.source);
                        if (problem) throw new Error(`The shader does not work. ${problem}`);
                    } else if ("dataUrl" in parsed.wallpaper) {
                        const blob = hermitThemeDataUrlBlob(parsed.wallpaper.dataUrl);
                        if (parsed.wallpaper.style === "video") await videoCanPlay(blob);
                        else await pictureCanDecode(blob);
                        if (abort.signal.aborted) return;
                        ownedUrl = URL.createObjectURL(blob);
                    }
                    if (abort.signal.aborted) return;
                    setTheme(parsed);
                    setMediaUrl(ownedUrl);
                } catch (reason) {
                    if (!abort.signal.aborted) setError(errorMessage(reason));
                } finally {
                    if (!abort.signal.aborted) setLoading(false);
                }
            })();
            return () => {
                abort.abort();
                if (ownedUrl) URL.revokeObjectURL(ownedUrl);
            };
        },
        [url],
    );

    const highStrength =
        theme !== null &&
        theme.wallpaper.style !== "none" &&
        theme.wallpaper.strength !== undefined &&
        theme.wallpaper.strength >
            Math.min(
                hermitThemeWallpaperOpacity(theme.theme.light),
                hermitThemeWallpaperOpacity(theme.theme.dark),
            ) +
                0.005;

    async function apply() {
        if (!theme) return;
        setError("");
        setApplying(true);
        try {
            await props.onApply(theme);
            props.onClose();
        } catch (reason) {
            setError(errorMessage(reason));
            setApplying(false);
        }
    }

    return (
        <Modal
            size="large"
            title={theme ? `Preview: ${theme.name}` : "Preview theme"}
            onClose={applying ? () => undefined : props.onClose}
            footer={
                <>
                    <Button
                        variant="outline"
                        type="button"
                        disabled={applying}
                        onClick={props.onClose}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        disabled={!theme || loading || applying}
                        onClick={() => void apply()}
                    >
                        {applying ? "Applying…" : "Apply theme"}
                    </Button>
                </>
            }
        >
            <div
                className="flex flex-col gap-4"
                data-happy-desktop-ui="theme-preview-dialog"
                ref={mount}
            >
                {loading ? (
                    <p role="status" className="text-sm text-muted-foreground">
                        Reading theme…
                    </p>
                ) : null}
                {shaderBlocked && theme?.wallpaper.style === "shader" ? (
                    <Banner
                        tone="neutral"
                        action={{
                            label: "Run",
                            onClick: () => {
                                if (theme.wallpaper.style === "shader")
                                    wallpaperShaderUnblock(theme.wallpaper.source);
                            },
                        }}
                    >
                        This shader background was turned off after a graphics error.
                    </Banner>
                ) : null}
                {highStrength ? (
                    <p role="status" className="text-xs text-muted-foreground">
                        This theme sets a strong background opacity; text may be harder to read.
                    </p>
                ) : null}
                {theme ? (
                    <div className="flex gap-2">
                        <PreviewCard
                            mediaUrl={mediaUrl}
                            paused={props.paused}
                            scheme="light"
                            theme={theme}
                        />
                        <PreviewCard
                            mediaUrl={mediaUrl}
                            paused={props.paused}
                            scheme="dark"
                            theme={theme}
                        />
                    </div>
                ) : null}
                {error ? (
                    <p
                        role="alert"
                        className="text-sm break-words whitespace-pre-wrap text-destructive"
                    >
                        {error}
                    </p>
                ) : null}
            </div>
        </Modal>
    );
}

/** Header action for a `.hermit-theme.json` file preview; owns its own modal state. */
export function ThemePreviewAction(props: ThemePreviewActionProps) {
    const custom = use(CustomThemeContext);
    const [open, setOpen] = useState(false);
    if (!custom.apply) return null;
    const tooLarge = props.size > HERMIT_THEME_MAX_BYTES;
    return (
        <>
            <Button
                disabled={tooLarge}
                onClick={() => setOpen(true)}
                size="sm"
                title={tooLarge ? "This theme file exceeds the 24 MB limit." : undefined}
                type="button"
                variant="outline"
            >
                Preview theme
            </Button>
            {open ? (
                <ThemePreviewDialog
                    onApply={custom.apply}
                    onClose={() => setOpen(false)}
                    paused={custom.paused}
                    url={props.url}
                />
            ) : null}
        </>
    );
}
