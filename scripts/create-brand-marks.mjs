import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import sharp from "sharp";

/*
 * Hermit's mark inside the app, and the renderer and web icons, made from the
 * same logo as the application icon (`assets/app-icon/source.png`: the red
 * pixel-art crab on transparency, 1024 × 1024).
 *
 *   node scripts/create-brand-marks.mjs
 *
 * Inside the app the mark is drawn in the theme's ink: `logo-black.png` on
 * light surfaces and `logo-white.png` on dark ones, swapped by
 * `--happy-brand-logo-source`. Both are prepared the way DESIGN.md › "Generated
 * icon assets" says. The crab becomes solid ink on alpha; the source has two
 * colours, so there is no anti-aliasing to keep and no white to matte. Its
 * alpha-weighted optical centre is moved onto the canvas centre by whole
 * pixels, and the 1024 × 1024 RGBA master is written losslessly. The crab is
 * not resampled: its pixel edges are irregular, so any scale would only add
 * steps, and at full size it already keeps at least 24 px clear on every side
 * once centred. Smaller sizes are drawn from that master.
 *
 * The renderer favicons are the same mark in near-black (white under a dark
 * scheme where the format allows it). The web build's installable icons are
 * the application icon's design: the red crab on the near-black ground.
 */
const workspace = resolve(import.meta.dirname, "..");
const packages = join(workspace, "packages");
const source = join(packages, "happy-desktop-electron", "assets", "app-icon", "source.png");
const brand = join(packages, "happy-desktop-ui", "src", "assets", "brand");
const electronPublic = join(packages, "happy-desktop-electron", "public");
const webPublic = join(packages, "happy-desktop-web", "public");

const canvasSize = 1024;
/** The least clear space the centred crab may leave on any side of the master. */
const clearSpace = 24;
/** The ink every favicon is drawn in, and the application icon's ground. */
const ground = "#101014";
/** The crab's widest side as a share of an icon tile, as on the application icon. */
const markFill = 0.64;

const { data: sourcePixels, info } = await sharp(source)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
if (info.width !== canvasSize || info.height !== canvasSize)
    throw new Error(
        `Expected a ${canvasSize} × ${canvasSize} logo, found ${info.width} × ${info.height}.`,
    );

const placement = opticalPlacement(sourcePixels);
const blackMaster = await markDraw({ r: 0, g: 0, b: 0 }, placement);
await writeFile(join(brand, "logo-black.png"), blackMaster);
await writeFile(
    join(brand, "logo-white.png"),
    await markDraw({ r: 255, g: 255, b: 255 }, placement),
);

const groundInk = hexColor(ground);
const groundMaster = await markDraw(groundInk, placement);
const favicons = await Promise.all([16, 32, 48].map((size) => sized(groundMaster, size)));
await writeFile(join(electronPublic, "favicon.ico"), ico(favicons));
await writeFile(join(webPublic, "favicon.ico"), ico(favicons));
await writeFile(join(electronPublic, "favicon.png"), await sized(groundMaster, 96));
const svg = markSvg(sourcePixels, placement);
await writeFile(join(electronPublic, "favicon.svg"), svg);
await writeFile(join(webPublic, "favicon.svg"), svg);

const crab = await sharp(source).trim().png().toBuffer({ resolveWithObject: true });
const crabCentre = opticalCentre(
    await sharp(crab.data).ensureAlpha().raw().toBuffer(),
    crab.info.width,
    crab.info.height,
);
await writeFile(join(webPublic, "icon-512.png"), await tileDraw(crab, crabCentre, 512, true));
await writeFile(join(webPublic, "icon-192.png"), await tileDraw(crab, crabCentre, 192, true));
await writeFile(
    join(webPublic, "apple-touch-icon.png"),
    await tileDraw(crab, crabCentre, 180, false),
);
console.log("Wrote the in-app marks, the favicons and the web icons.");

/**
 * The whole-pixel shift that puts the crab's alpha-weighted centre on the
 * canvas centre, checked against the clear space it must leave.
 */
function opticalPlacement(pixels) {
    const centre = opticalCentre(pixels, canvasSize, canvasSize);
    const dx = Math.round(canvasSize / 2 - centre.x);
    const dy = Math.round(canvasSize / 2 - centre.y);
    const { left, top, right, bottom } = inkBounds(pixels, canvasSize, canvasSize);
    const margins = [
        left + dx,
        top + dy,
        canvasSize - 1 - (right + dx),
        canvasSize - 1 - (bottom + dy),
    ];
    if (Math.min(...margins) < clearSpace)
        throw new Error(`The centred crab leaves only ${Math.min(...margins)} px clear.`);
    return { dx, dy };
}

function opticalCentre(pixels, width, height) {
    let mass = 0;
    let x = 0;
    let y = 0;
    for (let row = 0; row < height; row++)
        for (let column = 0; column < width; column++) {
            const alpha = pixels[(row * width + column) * 4 + 3];
            mass += alpha;
            x += alpha * (column + 0.5);
            y += alpha * (row + 0.5);
        }
    return { x: x / mass, y: y / mass };
}

function inkBounds(pixels, width, height) {
    let left = width;
    let top = height;
    let right = -1;
    let bottom = -1;
    for (let row = 0; row < height; row++)
        for (let column = 0; column < width; column++)
            if (pixels[(row * width + column) * 4 + 3] > 0) {
                left = Math.min(left, column);
                right = Math.max(right, column);
                top = Math.min(top, row);
                bottom = Math.max(bottom, row);
            }
    return { left, top, right, bottom };
}

/** The crab in one solid ink, shifted onto the canvas centre, as a lossless RGBA PNG. */
async function markDraw(ink, { dx, dy }) {
    const out = Buffer.alloc(canvasSize * canvasSize * 4);
    for (let row = 0; row < canvasSize; row++)
        for (let column = 0; column < canvasSize; column++) {
            const target = (row * canvasSize + column) * 4;
            // Every pixel carries the ink colour, so no edge can fringe.
            out[target] = ink.r;
            out[target + 1] = ink.g;
            out[target + 2] = ink.b;
            const from = column - dx;
            const fromRow = row - dy;
            if (from < 0 || fromRow < 0 || from >= canvasSize || fromRow >= canvasSize) continue;
            out[target + 3] = sourcePixels[(fromRow * canvasSize + from) * 4 + 3];
        }
    return sharp(out, { raw: { width: canvasSize, height: canvasSize, channels: 4 } })
        .png({ compressionLevel: 9 })
        .toBuffer();
}

async function sized(master, size) {
    return sharp(master).resize(size, size, { kernel: "lanczos3" }).png().toBuffer();
}

/** The crab as rectangles, one per run of ink in each band of identical rows. */
function markSvg(pixels, { dx, dy }) {
    const rowRuns = (row) => {
        const runs = [];
        let start = -1;
        for (let column = 0; column <= canvasSize; column++) {
            const inked = column < canvasSize && pixels[(row * canvasSize + column) * 4 + 3] > 127;
            if (inked && start < 0) start = column;
            if (!inked && start >= 0) {
                runs.push([start, column]);
                start = -1;
            }
        }
        return runs;
    };
    const commands = [];
    let bandStart = 0;
    let bandRuns = rowRuns(0);
    for (let row = 1; row <= canvasSize; row++) {
        const runs = row < canvasSize ? rowRuns(row) : [];
        if (row < canvasSize && JSON.stringify(runs) === JSON.stringify(bandRuns)) continue;
        for (const [start, end] of bandRuns)
            commands.push(
                `M${start + dx} ${bandStart + dy}h${end - start}v${row - bandStart}h${start - end}z`,
            );
        bandStart = row;
        bandRuns = runs;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvasSize} ${canvasSize}">
  <style>
    :root { color-scheme: light dark; }
    path { fill: ${ground}; }
    @media (prefers-color-scheme: dark) { path { fill: #fff; } }
  </style>
  <path d="${commands.join("")}"/>
</svg>
`;
}

/** The application icon's design at `size`: the red crab, optically centred, on the near-black ground. */
async function tileDraw(mark, centre, size, rounded) {
    const radius = rounded ? Math.round(size * 0.2245) : 0;
    const longest = Math.max(mark.info.width, mark.info.height);
    const scale = (size * markFill) / longest;
    const width = Math.max(1, Math.round(mark.info.width * scale));
    const height = Math.max(1, Math.round(mark.info.height * scale));
    const resized = await sharp(mark.data)
        .resize(width, height, { fit: "fill", kernel: "nearest" })
        .png()
        .toBuffer();
    return sharp(
        Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
                <rect width="${size}" height="${size}" rx="${radius}" fill="${ground}"/>
            </svg>`,
        ),
    )
        .composite([
            {
                input: resized,
                left: Math.round(size / 2 - centre.x * (width / mark.info.width)),
                top: Math.round(size / 2 - centre.y * (height / mark.info.height)),
            },
        ])
        .png({ compressionLevel: 9 })
        .toBuffer();
}

/** An ICO file holding PNG images, one per size. */
function ico(images) {
    const header = Buffer.alloc(6 + 16 * images.length);
    header.writeUInt16LE(0, 0);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(images.length, 4);
    let offset = header.length;
    images.forEach((image, index) => {
        const size = image.readUInt32BE(16);
        const entry = 6 + 16 * index;
        header.writeUInt8(size >= 256 ? 0 : size, entry);
        header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
        header.writeUInt8(0, entry + 2);
        header.writeUInt8(0, entry + 3);
        header.writeUInt16LE(1, entry + 4);
        header.writeUInt16LE(32, entry + 6);
        header.writeUInt32LE(image.length, entry + 8);
        header.writeUInt32LE(offset, entry + 12);
        offset += image.length;
    });
    return Buffer.concat([header, ...images]);
}

function hexColor(hex) {
    const value = Number.parseInt(hex.slice(1), 16);
    return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}
