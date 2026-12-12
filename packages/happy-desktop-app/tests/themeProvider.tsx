import type { ReactNode } from "react";
import { ThemeProvider } from "shadcn-theme-provider";
import { themeOptions } from "happy-desktop-ui";

/**
 * The ThemeProvider the desktop root wraps the app in, for rendering a view on
 * its own: pass it as `render`'s `wrapper`. Light, which jsdom resolves system
 * to anyway, since it has no `matchMedia`.
 */
export function TestThemeProvider(props: { readonly children: ReactNode }) {
    return (
        <ThemeProvider {...themeOptions} defaultMode="light">
            {props.children}
        </ThemeProvider>
    );
}
