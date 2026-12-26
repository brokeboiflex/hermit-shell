/*
 * Checks that every name the built shell imports from an installed package is one that package
 * has. The shell runs on the published agent client its own `package.json` pins, while the window
 * bundles a newer vendored one, so shell code that reaches the newer client through
 * `happy-desktop-state` typechecks and builds, and then the app does not start.
 *
 * Node links the same imports from the same folder, so it is Node that says what is missing.
 * `electron` is left out: only Electron can load it.
 *
 *   node ../../scripts/verify-shell-imports.mjs dist/main.js   (in packages/happy-desktop-electron)
 */
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const NAMED_IMPORT = /^import\s*(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*["']([^"'.][^"']*)["']/gmu;
const RELATIVE_IMPORT = /(?:from|import)\s*\(?\s*["'](\.[^"']+\.js)["']/gu;

const statements = [];
let names = 0;
const visited = new Set();
const pending = process.argv.slice(2).map((file) => resolve(file));
while (pending.length > 0) {
    const file = pending.pop();
    if (visited.has(file)) continue;
    visited.add(file);
    const source = await readFile(file, "utf8");
    for (const [, relative] of source.matchAll(RELATIVE_IMPORT))
        pending.push(resolve(dirname(file), relative));
    for (const [, imported, specifier] of source.matchAll(NAMED_IMPORT)) {
        if (specifier === "electron") continue;
        const renamed = imported
            .split(",")
            .map((entry) => entry.trim().split(/\s+as\s+/u)[0])
            .filter((name) => name !== "")
            .map((name) => `${name} as i${String(names++)}`);
        statements.push(`import { ${renamed.join(", ")} } from ${JSON.stringify(specifier)};`);
    }
}
if (names === 0) throw new Error("No imports were found; the shape of the build changed.");

const linked = spawnSync(
    process.execPath,
    ["--input-type=module", "--eval", `${statements.join("\n")}\nprocess.exit(0);`],
    { encoding: "utf8" },
);
if (linked.status !== 0) {
    console.error(`The built shell would not start:\n${linked.stderr}`);
    process.exit(1);
}
console.log(`The built shell's ${String(names)} imports all exist.`);
