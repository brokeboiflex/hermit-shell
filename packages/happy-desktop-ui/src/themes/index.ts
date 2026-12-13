import type { ThemeMode } from "shadcn-theme-provider";
import {
    THEME_PALETTE_IDS,
    THEME_PALETTE_LABELS,
    themeOptions,
    type ThemePalette,
} from "./options";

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

export { themeOptions, type ThemeMode, type ThemePalette };

/** The palettes in Settings' order, each with the name it is listed under. */
export const THEME_PALETTE_OPTIONS: readonly {
    readonly value: ThemePalette;
    readonly label: string;
}[] = THEME_PALETTE_IDS.map((value) => ({ value, label: THEME_PALETTE_LABELS[value] }));

/**
 * The palette `useTheme()` reports, as the registry's own type. The provider
 * only ever reports a name from `themeOptions.themes` (a stored name that is no
 * longer registered falls back to the default), so anything else is a bug.
 */
export function themePaletteOf(name: string): ThemePalette {
    const palette = THEME_PALETTE_IDS.find((id) => id === name);
    if (palette === undefined) throw new Error(`"${name}" is not a registered theme palette.`);
    return palette;
}
