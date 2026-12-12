import type { ThemeMode, ThemeOptions } from "shadcn-theme-provider";

/*
 * The fonts the tweakcn palettes name, bundled so they work offline: Vercel
 * sets "Geist" and "Geist Mono", Supabase sets "Outfit" (Claude and T3 Chat use
 * the system font). Only the weights the UI uses; a face downloads only when a
 * palette that names it is on screen.
 */
import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist/700.css";
import "@fontsource/geist-mono/400.css";
import "@fontsource/geist-mono/500.css";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";

/**
 * The colour palettes the person can pick in Settings > General > Theme, with
 * the name each is listed under, in the order Settings lists them.
 *
 * A palette is `src/themes/<id>.css`, a shadcn theme file
 * (https://ui.shadcn.com/docs/theming): `:root` holds its light tokens and
 * `.dark` its dark ones, which is what tweakcn and ui.shadcn.com/themes export.
 * shadcn-theme-provider's `ThemeProvider` loads the chosen one at runtime, after
 * the stock tokens in shadcn.css, so whatever it names wins and whatever it
 * leaves out stays stock. Adding a palette is its CSS file in this directory and
 * one line here.
 */
const THEME_PALETTE_LABELS = {
    default: "Default",
    midnight: "Midnight",
    claude: "Claude",
    vercel: "Vercel",
    "t3-chat": "T3 Chat",
    supabase: "Supabase",
} as const satisfies Record<string, string>;

export type ThemePalette = keyof typeof THEME_PALETTE_LABELS;
export type { ThemeMode };

/*
 * Every palette file here, as the URL the bundler serves it at in development
 * and emits it at in a build: a `<link>` href, never a module, so the file
 * reaches the page exactly as written.
 */
const paletteUrls = import.meta.glob<string>("./*.css", {
    eager: true,
    import: "default",
    query: "?url",
});

function paletteUrl(palette: ThemePalette): string {
    const url = paletteUrls[`./${palette}.css`];
    if (url === undefined)
        throw new Error(`The ${palette} palette has no ${palette}.css in src/themes.`);
    return url;
}

const paletteIds = Object.keys(THEME_PALETTE_LABELS) as ThemePalette[];

/** The palettes in Settings' order, each with the name it is listed under. */
export const THEME_PALETTE_OPTIONS: readonly {
    readonly value: ThemePalette;
    readonly label: string;
}[] = paletteIds.map((value) => ({ value, label: THEME_PALETTE_LABELS[value] }));

/**
 * What every host's `ThemeProvider` is given, so the app and the Blueprint
 * agree: the palettes by name, Default first and so the default, and the mode
 * following the system until the person picks one.
 */
export const themeOptions = {
    themes: Object.fromEntries(paletteIds.map((id) => [id, paletteUrl(id)])) as Record<
        ThemePalette,
        string
    >,
    defaultMode: "system",
} as const satisfies ThemeOptions;

/**
 * The palette `useTheme()` reports, as the registry's own type. The provider
 * only ever reports a name from `themeOptions.themes` (a stored name that is no
 * longer registered falls back to the default), so anything else is a bug.
 */
export function themePaletteOf(name: string): ThemePalette {
    const palette = paletteIds.find((id) => id === name);
    if (palette === undefined) throw new Error(`"${name}" is not a registered theme palette.`);
    return palette;
}
