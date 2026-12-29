import type { HermitThemeDocument, HermitThemePalette } from "happy-desktop-state";

export const HERMIT_PALETTE_STYLE_ID = "hermit-theme-palette";
export const HERMIT_THEME_CSS_KEY = "happy-desktop.appearance.hermitTheme.css";

/** Single map from a validated Hermit palette directly onto stock shadcn CSS tokens,
 * resetting non-color tokens that stock palettes (e.g. supabase/vercel) may have overridden. */
export function hermitPaletteTokens(palette: HermitThemePalette): Record<string, string> {
    const selected = `color-mix(in srgb, ${palette.foreground} 8%, ${palette.surface})`;
    return {
        "--font-sans": '"Geist Variable", sans-serif',
        "--font-mono": "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
        "--radius": "0.625rem",
        "--tracking-normal": "0em",
        "--letter-spacing": "0em",
        "--background": palette.background,
        "--foreground": palette.foreground,
        "--card": palette.surface,
        "--card-foreground": palette.foreground,
        "--popover": palette.surface,
        "--popover-foreground": palette.foreground,
        "--muted": palette.surface,
        "--muted-foreground": palette.mutedForeground,
        "--secondary": palette.surface,
        "--secondary-foreground": palette.foreground,
        "--primary": palette.accent,
        "--primary-foreground": palette.accentForeground,
        "--accent": selected,
        "--accent-foreground": palette.foreground,
        "--destructive": palette.destructive,
        "--destructive-foreground": palette.background,
        "--border": palette.border,
        "--input": palette.border,
        "--ring": palette.accent,
        "--sidebar": palette.surface,
        "--sidebar-foreground": palette.foreground,
        "--sidebar-primary": palette.accent,
        "--sidebar-primary-foreground": palette.accentForeground,
        "--sidebar-accent": selected,
        "--sidebar-accent-foreground": palette.foreground,
        "--sidebar-border": palette.border,
        "--sidebar-ring": palette.accent,
        "--chart-1": palette.accent,
        "--chart-2": `color-mix(in srgb, ${palette.accent} 65%, ${palette.foreground})`,
        "--chart-3": palette.foreground,
        "--chart-4": palette.mutedForeground,
        "--chart-5": `color-mix(in srgb, ${palette.destructive} 70%, ${palette.accent})`,
    };
}

function cssBlock(selector: string, palette: HermitThemePalette): string {
    const decls = Object.entries(hermitPaletteTokens(palette))
        .map(([k, v]) => `${k}:${v};`)
        .join("");
    return `${selector}{${decls}}`;
}

/** Specificity (0,3,0) in both modes (and descendant pinned scopes) beats stock palettes (0,2,0). */
function hermitPaletteCss(theme: HermitThemeDocument["theme"]): string {
    return (
        cssBlock(
            ":root[data-hermit-theme]:not(.dark),:root[data-hermit-theme] .light",
            theme.light,
        ) + cssBlock(":root[data-hermit-theme].dark,:root[data-hermit-theme] .dark", theme.dark)
    );
}

/** Applies or removes the window-level custom theme stylesheet and updates the prepaint cache. */
export function hermitPaletteApply(theme: HermitThemeDocument | null): void {
    const root = document.documentElement;
    const existing = document.getElementById(HERMIT_PALETTE_STYLE_ID);
    if (!theme) {
        delete root.dataset.hermitTheme;
        existing?.remove();
        try {
            window.localStorage.removeItem(HERMIT_THEME_CSS_KEY);
        } catch {
            // Storage may be unavailable.
        }
        return;
    }
    const css = hermitPaletteCss(theme.theme);
    const style = existing instanceof HTMLStyleElement ? existing : document.createElement("style");
    style.id = HERMIT_PALETTE_STYLE_ID;
    style.textContent = css;
    if (!style.parentNode) document.head.appendChild(style);
    root.dataset.hermitTheme = "";
    try {
        window.localStorage.setItem(HERMIT_THEME_CSS_KEY, css);
    } catch {
        // Storage may be unavailable.
    }
}
