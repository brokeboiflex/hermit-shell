import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nodePolyfills } from "vite-plugin-node-polyfills";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { getThemeScript } from "shadcn-theme-provider/script";
import { defineConfig, type Plugin } from "vite";
import { lottieLocalWasmPlugin } from "happy-desktop-ui/vite";
import { browserLocalHappyAgentPlugin } from "./sources/main/browserDevServer";

const require = createRequire(import.meta.url);
const packageJson = require("./package.json") as { readonly version: string };
/** happy-desktop-ui's source, which its vendored shadcn files import through `@/`, as the CLI writes them. */
const happyUiSource = fileURLToPath(new URL("../happy-desktop-ui/src", import.meta.url));
const unavailableReactDevtoolsCore = fileURLToPath(
    new URL("./sources/renderer/reactDevtoolsCoreUnavailable.ts", import.meta.url),
);
const profileBuild = process.env.HAPPY_DESKTOP_PROFILE === "1";
const localWebSite = process.env.HAPPY_LOCAL_WEB_SITE === "1";
const localWebBuild = localWebSite
    ? {
          buildId: process.env.HAPPY_LOCAL_WEB_BUILD_ID ?? "development",
          version: process.env.RELEASE_VERSION ?? packageJson.version,
      }
    : undefined;

function localWebVersionPlugin(build: NonNullable<typeof localWebBuild>): Plugin {
    return {
        name: "happy-local-web-version",
        generateBundle() {
            this.emitFile({
                fileName: "local-web-version.json",
                source: `${JSON.stringify(build)}\n`,
                type: "asset",
            });
        },
    };
}

/**
 * Whether the renderer accepts a Happy Agent built from source, which reports
 * version 0.0.0 and so sits below every released minimum.
 *
 * The development server accepts one, so the app run from source works against
 * a Happy Agent run from source with nothing to set. A build accepts one only
 * when `HAPPY_ALLOW_SOURCE_AGENT=1` asks, which no release workflow does, so a
 * packaged app keeps the released minimum. `HAPPY_ALLOW_SOURCE_AGENT=0` keeps
 * it in development too.
 */
function sourceAgentPlugin(): Plugin {
    return {
        name: "happy-source-agent",
        config(_config, { command }) {
            const setting = process.env.HAPPY_ALLOW_SOURCE_AGENT;
            return {
                define: {
                    __HAPPY_ALLOW_SOURCE_AGENT__: JSON.stringify(
                        setting === "1" || (setting !== "0" && command === "serve"),
                    ),
                },
            };
        },
    };
}

/** Where the theme init script is served, beside index.html. */
const themeInitScriptFile = "theme-init.js";

/**
 * Puts the person's light or dark mode on `<html>` before the first paint, so
 * a dark window never opens on one light frame while React mounts.
 *
 * This is shadcn-theme-provider's own init script (`getThemeScript`), the one
 * its README inlines into a Vite `index.html`. The renderer's CSP allows only
 * same-origin scripts (`script-src 'self'`), so it is served as a file beside
 * index.html and loaded by a classic, blocking `<script src>` in `<head>`,
 * after the CSP and before anything paints, instead of inline: the dev server
 * answers it, a build emits it, and it ships with the renderer, never the
 * native shell.
 *
 * It reads the same storage keys as the app's `ThemeProvider` (both use the
 * provider's defaults) and falls back to the provider's default `system` mode,
 * which is what `themeOptions` in happy-desktop-ui/src/themes sets. It applies
 * the mode only: the palette stylesheets are bundler-generated URLs that the
 * provider matches by exact `href`, so it loads the chosen palette itself when
 * it mounts, as before.
 */
function themeInitScriptPlugin(): Plugin {
    const source = getThemeScript({ themes: {}, defaultMode: "system" });
    return {
        name: "happy-theme-init-script",
        configureServer(server) {
            server.middlewares.use(`/${themeInitScriptFile}`, (_request, response) => {
                response.setHeader("Content-Type", "text/javascript");
                response.end(source);
            });
        },
        generateBundle() {
            this.emitFile({ fileName: themeInitScriptFile, source, type: "asset" });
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

function profilerEntryPlugin(enabled: boolean): Plugin {
    return {
        name: "happy-profile-entry",
        transformIndexHtml: {
            order: "pre",
            handler(html) {
                if (!enabled) return html;
                const normalEntry = /\/sources\/renderer\/renderer\.tsx(?:\?[^"]*)?/u;
                if (!normalEntry.test(html))
                    throw new Error("Hermit renderer entry was not found in index.html.");
                return html.replace(normalEntry, "/sources/renderer/profileEntry.ts");
            },
        },
    };
}

export default defineConfig({
    base: localWebSite ? "/" : "./",
    // The profile entry must own the React DevTools hook before React DOM is
    // evaluated. Vite's normal Fast Refresh preamble installs a placeholder
    // hook first, so profile development deliberately disables HMR (the
    // optimized profile build has no preamble either). This keeps the hook
    // ownership boundary explicit instead of silently replacing a refresh
    // runtime or reporting attribution that never attached.
    ...(profileBuild ? { server: { hmr: false } } : {}),
    define: {
        __HAPPY_DESKTOP_PROFILE__: JSON.stringify(profileBuild),
        __HAPPY_LOCAL_WEB_BUILD_ID__: JSON.stringify(localWebBuild?.buildId ?? null),
        __HAPPY_LOCAL_WEB_VERSION__: JSON.stringify(localWebBuild?.version ?? null),
        // The version this renderer was built as, which is what analytics
        // reports: a hosted Nightly renderer can be newer than its shell.
        __HAPPY_RENDERER_VERSION__: JSON.stringify(
            localWebBuild?.version ?? process.env.RELEASE_VERSION ?? packageJson.version,
        ),
        // PostHog's public project key, supplied by the release build the way
        // the phone receives EXPO_PUBLIC_POSTHOG_API_KEY. Unset sends nothing.
        // Only the builds release workflows publish set it; a profile build,
        // which only gyms and diagnostics run, never carries it.
        __HAPPY_POSTHOG_API_KEY__: JSON.stringify(
            (!profileBuild && process.env.HAPPY_POSTHOG_API_KEY) || null,
        ),
        // A local capture endpoint in place of PostHog, for checking what is
        // sent. Set, it also lets a development window send there.
        __HAPPY_POSTHOG_HOST__: JSON.stringify(process.env.HAPPY_POSTHOG_HOST || null),
    },
    plugins: [
        // The Happy Agent terminal protocol (@slopus/ghostty-web) decodes compressed wire
        // frames with node:zlib and node Buffer; these polyfills make them real in
        // the browser instead of empty externals that would throw at runtime.
        nodePolyfills({
            include: ["buffer", "zlib", "crypto", "stream", "util"],
            globals: { Buffer: true },
        }),
        tailwindcss(),
        react(),
        babel({ presets: [reactCompilerPreset()] }),
        themeInitScriptPlugin(),
        profilerEntryPlugin(profileBuild),
        sourceAgentPlugin(),
        // Happy-ui's empty-state marks are drawn by a WASM Lottie renderer that
        // ships hardcoded CDN URLs for its binary. This cuts them out so the
        // renderer can only ever load the copy bundled here.
        lottieLocalWasmPlugin(),
        browserLocalHappyAgentPlugin(),
        ...(localWebBuild ? [localWebVersionPlugin(localWebBuild)] : []),
    ],
    resolve: {
        alias: [
            { find: "@", replacement: happyUiSource },
            ...(profileBuild
                ? [
                      // React's profiling renderer is a production-shaped build with
                      // the Performance Tracks instrumentation retained. This alias is
                      // renderer-only and never changes the ordinary app build.
                      { find: "react-dom/client", replacement: "react-dom/profiling" },
                  ]
                : []),
            ...(!profileBuild
                ? [
                      // Keep the normal renderer's startup graph free of the profiler
                      // backend. The profile flavor resolves this import to the exact
                      // pinned OSS package above instead.
                      {
                          find: "react-devtools-core",
                          replacement: unavailableReactDevtoolsCore,
                      },
                  ]
                : []),
        ],
    },
    build: {
        outDir: "dist/renderer",
        // Keep source locations available for raw profile traces. Normal
        // release bundles remain unchanged; only the explicit profile flavor
        // carries maps for correlating hot frames back to source.
        sourcemap: profileBuild,
        // Keep function/class names only in the explicit profile flavor. The
        // optimized profile remains minified, but this small bundler overhead
        // preserves React component attribution; normal builds stay untouched.
        ...(profileBuild
            ? {
                  rolldownOptions: {
                      output: {
                          keepNames: true,
                      },
                  },
              }
            : {}),
    },
});
