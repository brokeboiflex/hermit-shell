import type { ThemeOptions } from "shadcn-theme-provider/script";

/**
 * The colour palettes the person can pick in Settings > General > Theme, with
 * the name each is listed under, in the order Settings lists them.
 *
 * Kept React- and bundler-free so both Vite configs (which generate the
 * pre-paint init script via `shadcn-theme-provider/script`) and the React
 * `ThemeProvider` receive the exact same `themes` URL map.
 */
export const THEME_PALETTE_LABELS = {
    default: "Default",
    midnight: "Midnight",
    claude: "Claude",
    vercel: "Vercel",
    "t3-chat": "T3 Chat",
    supabase: "Supabase",
} as const satisfies Record<string, string>;

export type ThemePalette = keyof typeof THEME_PALETTE_LABELS;

export const THEME_PALETTE_IDS = Object.keys(THEME_PALETTE_LABELS) as readonly ThemePalette[];

/** Subdirectory beside `index.html` where palette stylesheets are served and emitted. */
export const THEME_PALETTE_DIR = "themes";

/**
 * What every host's `ThemeProvider` and `getThemeScript` are given, so the
 * pre-paint script and React agree on every palette `href` byte for byte.
 */
export const themeOptions = {
    themes: Object.fromEntries(
        THEME_PALETTE_IDS.map((id) => [id, `./${THEME_PALETTE_DIR}/${id}.css`]),
    ) as Record<ThemePalette, string>,
    defaultMode: "system",
} as const satisfies ThemeOptions;
