import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Main-process tests must use Node, without the renderer Vite process polyfill.
// Renderer tests that reach happy-desktop-ui still resolve its vendored shadcn
// files' `@/` imports, as the CLI writes them.
export default defineConfig({
    resolve: {
        alias: { "@": fileURLToPath(new URL("../happy-desktop-ui/src", import.meta.url)) },
    },
    test: { environment: "node" },
});
