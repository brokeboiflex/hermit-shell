import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getThemeScript } from "shadcn-theme-provider/script";
import type { Plugin } from "vite";
import {
    THEME_PALETTE_DIR,
    THEME_PALETTE_IDS,
    themeOptions,
} from "happy-desktop-ui/themes/options";
import {
    HERMIT_PALETTE_STYLE_ID,
    HERMIT_THEME_CSS_KEY,
} from "happy-desktop-ui/themes/hermit-palette";

const themesSourceDir = resolve(import.meta.dirname, "../src/themes");
const themeInitScriptFile = "theme-init.js";

/** Tiny blocking prepaint snippet: injects the cached custom palette CSS before first paint. */
const hermitPrepaintScript = `(()=>{try{var css=localStorage.getItem(${JSON.stringify(HERMIT_THEME_CSS_KEY)});if(!css)return;var s=document.createElement("style");s.id=${JSON.stringify(HERMIT_PALETTE_STYLE_ID)};s.textContent=css;document.head.appendChild(s);document.documentElement.dataset.hermitTheme=""}catch{}})();`;

/**
 * Keeps the public Vite integration boundary stable for consumers that compile
 * the desktop UI package.
 */
export function lottieLocalWasmPlugin(): Plugin {
    return { name: "happy-desktop-lottie-local-wasm" };
}

/**
 * Applies the saved mode (light/dark/system) AND colour palette before first
 * paint using `shadcn-theme-provider/script`'s own `getThemeScript`.
 *
 * The renderer's CSP allows only same-origin scripts (`script-src 'self'`), so
 * the script is served as `./theme-init.js` beside `index.html` and loaded via
 * a classic blocking `<script src>` in `<head>` after the CSP. Each palette
 * stylesheet is served and emitted at `./themes/<id>.css` — the exact `href`
 * strings in `themeOptions.themes` — so when `<ThemeProvider>` mounts it
 * matches the already-injected `<link data-shadcn-palette>` without flashing
 * or re-injecting.
 */
export function happyThemePlugin(options?: { customThemePrepaint?: boolean }): Plugin {
    const initScript = options?.customThemePrepaint
        ? `${getThemeScript(themeOptions)};\n${hermitPrepaintScript}`
        : getThemeScript(themeOptions);
    let isLibraryBuild = false;

    return {
        name: "happy-theme-init",
        configResolved(config) {
            isLibraryBuild = Boolean(config.build.lib);
        },
        configureServer(server) {
            server.middlewares.use((request, response, next) => {
                const pathname = request.url?.split("?")[0];
                if (!pathname) return next();
                if (pathname === `/${themeInitScriptFile}`) {
                    response.setHeader("Content-Type", "text/javascript");
                    response.end(initScript);
                    return;
                }
                const palettePrefix = `/${THEME_PALETTE_DIR}/`;
                const paletteIndex = pathname.lastIndexOf(palettePrefix);
                if (paletteIndex !== -1 && pathname.endsWith(".css")) {
                    const id = pathname.slice(paletteIndex + palettePrefix.length, -4);
                    if ((THEME_PALETTE_IDS as readonly string[]).includes(id)) {
                        response.setHeader("Content-Type", "text/css");
                        response.end(readFileSync(resolve(themesSourceDir, `${id}.css`), "utf8"));
                        return;
                    }
                }
                next();
            });
        },
        generateBundle() {
            if (isLibraryBuild) return;
            this.emitFile({ fileName: themeInitScriptFile, source: initScript, type: "asset" });
            for (const id of THEME_PALETTE_IDS) {
                this.emitFile({
                    fileName: `${THEME_PALETTE_DIR}/${id}.css`,
                    source: readFileSync(resolve(themesSourceDir, `${id}.css`), "utf8"),
                    type: "asset",
                });
            }
        },
        transformIndexHtml: () => [
            {
                attrs: { src: `./${themeInitScriptFile}` },
                injectTo: "head",
                tag: "script",
            },
        ],
    };
}
