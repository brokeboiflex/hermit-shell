/*
 * Vendors the agent's own packages from a checkout of the agent repository: the
 * API client, so the desktop types exactly the API that checkout serves, and the
 * hooks package, so app hooks are the same hooks the agent runs.
 *
 *   pnpm agent-client:vendor /path/to/agent-checkout
 *   pnpm agent-client:vendor /path/to/agent-checkout --no-build
 *
 * The checkout is always named by the caller; there is no default, and nothing
 * is built or packed anywhere else. It needs its dependencies installed. Each
 * package is built there (`--no-build` packs the `dist` already present), packed,
 * and copied to `vendor/<package>/` under a name carrying its version and commit.
 * `source.json` beside it records where it came from, the one `package.json` that
 * uses it is pointed at it, and `pnpm install` rewrites the lockfile's integrity.
 *
 * Only `happy-desktop-state` resolves this client. The Electron main process and
 * the gym keep the published client their own `package.json` pins.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

/** Each vendored package, by its directory in the agent repository, and the package that uses it. */
const VENDORED = [
    { directory: "happy-agent-client", usedBy: "happy-desktop-state" },
    { directory: "happy-agent-hooks", usedBy: "happy-desktop-electron" },
];

const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
        "allow-dirty": { type: "boolean", default: false },
        "no-build": { type: "boolean", default: false },
    },
});
if (positionals.length !== 1) {
    console.error(
        "Usage: pnpm agent-client:vendor <agent-checkout> [--no-build] [--allow-dirty]\n" +
            "The checkout path is required: the packages are built and packed only there.",
    );
    process.exit(2);
}

try {
    const checkout = resolve(positionals[0]);
    const workspace = resolve(import.meta.dirname, "..");
    const vendored = [];
    // Every package is checked before any is replaced, so a refusal changes nothing.
    const sources = [];
    for (const entry of VENDORED) sources.push(await sourceCheck(checkout, entry));
    for (const source of sources) vendored.push(await vendor(workspace, source));
    run("pnpm", ["install"], { cwd: workspace, inherit: true });
    console.log(
        `\n${vendored.join("\n")}\n` +
            "Run `pnpm typecheck` next: a newer build can change types the desktop uses.",
    );
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}

async function sourceCheck(checkout, { directory, usedBy }) {
    const packageName = `@slopus/${directory}`;
    const packageDirectory = join(checkout, "packages", directory);
    const manifestPath = join(packageDirectory, "package.json");
    if (!existsSync(manifestPath)) throw new Error(`No ${packageName} at ${packageDirectory}.`);
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    if (manifest.name !== packageName)
        throw new Error(`${manifestPath} is ${String(manifest.name)}, not ${packageName}.`);

    const commit = run("git", ["-C", checkout, "rev-parse", "HEAD"]).trim();
    const dirty =
        run("git", [
            "-C",
            checkout,
            "status",
            "--porcelain",
            "--",
            `packages/${directory}`,
        ]).trim() !== "";
    if (dirty && !values["allow-dirty"])
        throw new Error(
            `${packageDirectory} has uncommitted changes, so no commit names what would be packed.\n` +
                "Commit them, or pass --allow-dirty to vendor it marked as dirty.",
        );

    return { directory, usedBy, packageName, packageDirectory, manifest, commit, dirty };
}

async function vendor(workspace, source) {
    const { directory, usedBy, packageName, packageDirectory, manifest, commit, dirty } = source;
    if (!values["no-build"]) run("pnpm", ["--dir", packageDirectory, "build"], { inherit: true });
    if (!existsSync(join(packageDirectory, "dist", "index.d.ts")))
        throw new Error(`${packageDirectory} has no built dist; run without --no-build.`);

    const file = `slopus-${directory}-${manifest.version}-hermit-${commit.slice(0, 9)}${dirty ? "-dirty" : ""}.tgz`;
    const vendorDirectory = join(workspace, "vendor", directory);
    const packDirectory = await mkdtemp(join(tmpdir(), `${directory}-pack-`));
    try {
        run("pnpm", ["--dir", packageDirectory, "pack", "--pack-destination", packDirectory], {
            inherit: true,
        });
        const packed = (await readdir(packDirectory)).filter((name) => name.endsWith(".tgz"));
        if (packed.length !== 1)
            throw new Error(
                `Expected one packed tarball in ${packDirectory}, found ${packed.length}.`,
            );
        await mkdir(vendorDirectory, { recursive: true });
        await copyFile(join(packDirectory, packed[0]), join(vendorDirectory, file));
    } finally {
        await rm(packDirectory, { force: true, recursive: true });
    }
    // One build is vendored at a time: the one the dependency names.
    for (const name of await readdir(vendorDirectory))
        if (name.endsWith(".tgz") && name !== file) await rm(join(vendorDirectory, name));

    const sha256 = createHash("sha256")
        .update(await readFile(join(vendorDirectory, file)))
        .digest("hex");
    await writeFile(
        join(vendorDirectory, "source.json"),
        `${JSON.stringify(
            {
                package: packageName,
                version: manifest.version,
                commit,
                ...(dirty ? { dirty: true } : {}),
                sha256,
                file,
            },
            null,
            4,
        )}\n`,
    );

    const userPath = join(workspace, "packages", usedBy, "package.json");
    const user = await readFile(userPath, "utf8");
    const pin = new RegExp(`("${packageName}": ")[^"]+(")`, "u");
    if (!pin.test(user)) throw new Error(`${userPath} does not depend on ${packageName}.`);
    await writeFile(userPath, user.replace(pin, `$1file:../../vendor/${directory}/${file}$2`));
    return `Vendored ${packageName} ${manifest.version} from ${commit.slice(0, 9)}${dirty ? " (dirty)" : ""}.`;
}

function run(command, commandArguments, options = {}) {
    const result = spawnSync(command, commandArguments, {
        cwd: options.cwd,
        encoding: "utf8",
        stdio: options.inherit ? "inherit" : ["ignore", "pipe", "inherit"],
    });
    if (result.error) throw new Error(`${command} could not start: ${result.error.message}`);
    if (result.status !== 0)
        throw new Error(
            `${command} ${commandArguments.join(" ")} exited with ${String(result.status)}.`,
        );
    return result.stdout ?? "";
}
