import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

/*
 * Hermit's application icon, made from its logo (`source.png`: the red pixel-art
 * crab on transparency, 1024 × 1024).
 *
 * An icon cannot be transparent, so the crab sits on a flat near-black tile, the
 * same ground and padding the mobile apps use. The tile keeps macOS's icon grid:
 * an 824-pixel rounded square centred on a 1024-pixel canvas. Every size is
 * drawn from the logo directly with nearest-neighbour scaling, so the crab's
 * pixel edges stay hard at every size instead of being blurred by a downscale.
 */
const execute = promisify(execFile);
const workspace = resolve(import.meta.dirname, "..");
const assetDirectory = join(workspace, "packages", "happy-desktop-electron", "assets", "app-icon");
const source = join(assetDirectory, "source.png");
const generatedDirectory = join(assetDirectory, "generated");
const generatedPng = join(generatedDirectory, "app-icon.png");
const generatedIcns = join(generatedDirectory, "app-icon.icns");
const temporaryRoot = join(workspace, ".context");
await mkdir(temporaryRoot, { recursive: true });
const temporary = await mkdtemp(join(temporaryRoot, "hermit-icon-"));
const iconset = join(temporary, "Hermit.iconset");
const canvasSize = 1024;
const tileSize = 824;
const tileCornerRadius = 185;
/** The icon's ground: near-black, the strongest contrast the red has. */
const ground = "#101014";
/** The crab's widest side as a share of the tile, as on the mobile apps. */
const markFill = 0.64;

try {
    await mkdir(iconset, { recursive: true });
    // The crab alone: everything outside its ink is transparent padding.
    const mark = await sharp(source).trim().png().toBuffer({ resolveWithObject: true });
    for (const size of [16, 32, 128, 256, 512]) {
        await iconDraw(mark, size, join(iconset, `icon_${size}x${size}.png`));
        await iconDraw(mark, size * 2, join(iconset, `icon_${size}x${size}@2x.png`));
    }
    const macArtwork = join(temporary, "app-icon-mac.png");
    await iconDraw(mark, canvasSize, macArtwork);
    await execute("iconutil", [
        "--convert",
        "icns",
        "--output",
        join(temporary, "icon.icns"),
        iconset,
    ]);
    await mkdir(generatedDirectory, { recursive: true });
    await rm(generatedPng, { force: true });
    await rm(generatedIcns, { force: true });
    await rename(macArtwork, generatedPng);
    await rename(join(temporary, "icon.icns"), generatedIcns);
    console.log(`Generated ${generatedPng} and ${generatedIcns}.`);
} finally {
    await rm(temporary, { force: true, recursive: true });
}

/** Draws the icon at `size`: the crab centred on the rounded ground tile, on transparency. */
async function iconDraw(mark, size, output) {
    const scale = size / canvasSize;
    const tile = Math.round(tileSize * scale);
    const radius = tileCornerRadius * scale;
    const longest = Math.max(mark.info.width, mark.info.height);
    const markScale = (tile * markFill) / longest;
    const markWidth = Math.max(1, Math.round(mark.info.width * markScale));
    const markHeight = Math.max(1, Math.round(mark.info.height * markScale));
    const crab = await sharp(mark.data)
        .resize(markWidth, markHeight, { fit: "fill", kernel: "nearest" })
        .png()
        .toBuffer();
    const groundTile = await sharp(
        Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}">
                <rect width="${tile}" height="${tile}" rx="${radius}" fill="${ground}"/>
            </svg>`,
        ),
    )
        .composite([
            {
                input: crab,
                left: Math.round((tile - markWidth) / 2),
                top: Math.round((tile - markHeight) / 2),
            },
        ])
        .png()
        .toBuffer();
    await sharp({
        create: {
            width: size,
            height: size,
            channels: 4,
            background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
    })
        .composite([
            {
                input: groundTile,
                left: Math.round((size - tile) / 2),
                top: Math.round((size - tile) / 2),
            },
        ])
        .png()
        .toFile(output);
}
