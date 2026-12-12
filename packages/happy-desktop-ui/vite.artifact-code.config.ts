import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

/** One self-contained module: artifact guests never fetch grammars or themes from the web. */
export default defineConfig({
    publicDir: false,
    // The vendored shadcn files (src/components/ui, src/lib) import through `@/`, as the CLI writes them.
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    build: {
        outDir: "dist/artifact-code",
        lib: {
            entry: fileURLToPath(new URL("./src/artifactCodeRenderer.ts", import.meta.url)),
            formats: ["es"],
            fileName: () => "code.js",
        },
        rolldownOptions: {
            output: { codeSplitting: false },
        },
    },
});
