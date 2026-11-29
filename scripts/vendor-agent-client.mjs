/*
 * Vendors the agent client from a checkout of the agent repository, so the
 * desktop types exactly the API that checkout serves.
 *
 *   pnpm agent-client:vendor /path/to/agent-checkout
 *   pnpm agent-client:vendor /path/to/agent-checkout --no-build
 *
 * The checkout is always named by the caller; there is no default, and nothing
 * is built or packed anywhere else. It needs its dependencies installed. The
 * client is built there (`--no-build` packs the `dist` already present), packed,
 * and copied to `vendor/happy-agent-client/` under a name carrying its version
 * and commit. `source.json` beside it records where it came from, the
 * dependency in `packages/happy-desktop-state/package.json` is pointed at it,
 * and `pnpm install` rewrites the lockfile's integrity.
 *
 * Only `happy-desktop-state` resolves this build. The Electron main process and
 * the gym keep the published client their own `package.json` pins.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const PACKAGE_NAME = "@slopus/happy-agent-client";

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
            "The checkout path is required: the client is built and packed only there.",
    );
    process.exit(2);
}

try {
    await vendor(resolve(positionals[0]));
} catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
}

async function vendor(checkout) {
    const workspace = resolve(import.meta.dirname, "..");
    const clientDirectory = join(checkout, "packages", "happy-agent-client");
    const manifestPath = join(clientDirectory, "package.json");
    if (!existsSync(manifestPath)) throw new Error(`No agent client at ${clientDirectory}.`);
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    if (manifest.name !== PACKAGE_NAME)
        throw new Error(`${manifestPath} is ${String(manifest.name)}, not ${PACKAGE_NAME}.`);

    const commit = run("git", ["-C", checkout, "rev-parse", "HEAD"]).trim();
    const dirty =
        run("git", [
            "-C",
            checkout,
            "status",
            "--porcelain",
            "--",
            "packages/happy-agent-client",
        ]).trim() !== "";
    if (dirty && !values["allow-dirty"])
        throw new Error(
            `${clientDirectory} has uncommitted changes, so no commit names what would be packed.\n` +
                "Commit them, or pass --allow-dirty to vendor it marked as dirty.",
        );

    if (!values["no-build"]) run("pnpm", ["--dir", clientDirectory, "build"], { inherit: true });
    if (!existsSync(join(clientDirectory, "dist", "index.d.ts")))
        throw new Error(`${clientDirectory} has no built dist; run without --no-build.`);

    const file = `slopus-happy-agent-client-${manifest.version}-hermit-${commit.slice(0, 9)}${dirty ? "-dirty" : ""}.tgz`;
    const vendorDirectory = join(workspace, "vendor", "happy-agent-client");
    const packDirectory = await mkdtemp(join(tmpdir(), "agent-client-pack-"));
    try {
        run("pnpm", ["--dir", clientDirectory, "pack", "--pack-destination", packDirectory], {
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
                package: PACKAGE_NAME,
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

    const statePackagePath = join(workspace, "packages", "happy-desktop-state", "package.json");
    const statePackage = await readFile(statePackagePath, "utf8");
    const pin = /("@slopus\/happy-agent-client": ")[^"]+(")/u;
    if (!pin.test(statePackage))
        throw new Error(`${statePackagePath} does not depend on ${PACKAGE_NAME}.`);
    await writeFile(
        statePackagePath,
        statePackage.replace(pin, `$1file:../../vendor/happy-agent-client/${file}$2`),
    );

    run("pnpm", ["install"], { cwd: workspace, inherit: true });
    console.log(
        `\nVendored ${PACKAGE_NAME} ${manifest.version} from ${commit.slice(0, 9)}${dirty ? " (dirty)" : ""}.\n` +
            "Run `pnpm typecheck` next: a newer client can change types happy-desktop-state uses.",
    );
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
