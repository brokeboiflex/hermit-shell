import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { MediaGallery, type MediaItem } from "./MediaGallery";
import { createRenderer, RenderedElement } from "./testing";

/*
 * MediaGallery is a measured grid: equal integer tracks and gutters, 4:3
 * thumbnails with stock Badges laid over them, and a name over a size beneath.
 * It is asserted as exact geometry, the theme tokens its text and fill resolve
 * to, and non-blank visible ink.
 */

const noop = () => {};

/* Deterministic data-URI thumbnail — a solid violet 4:3 rect, no network. */
const THUMB = `data:image/svg+xml,${encodeURIComponent(
    "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='120'>" +
        "<rect width='160' height='120' fill='#007aff'/></svg>",
)}`;

/* The computed colour a theme token resolves to on this page. */
function tokenColor(token: string): string {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

/* Absolute difference between a part's left and right gap inside `root`. */
function symmetry(part: RenderedElement<Element>, root: RenderedElement<Element>) {
    const p = part.bounds();
    const r = root.bounds();
    return Math.abs(p.x - r.x - (r.x + r.width - p.x - p.width));
}

const gridItems: MediaItem[] = [
    {
        id: "v1",
        kind: "video",
        name: "Standup recording.mp4",
        size: "48 MB",
        duration: "1:24",
        thumbnailUrl: THUMB,
    },
    { id: "p1", kind: "photo", name: "Launch cover.png", size: "1.2 MB", thumbnailUrl: THUMB },
    {
        id: "g1",
        kind: "gif",
        name: "Reaction.gif",
        size: "820 KB",
        duration: "0:03",
        thumbnailUrl: THUMB,
    },
    { id: "f1", kind: "file", name: "Q3 report.pdf", size: "2.4 MB" },
    { id: "f2", kind: "file", name: "budget.xlsx", size: "88 KB" },
    { id: "p2", kind: "photo", name: "Diagram.png", size: "540 KB", thumbnailUrl: THUMB },
];

/* A 160px tile's thumb: the tile less the stock outline Item's 1px border and
   12px (px-3) padding on each side, at 4:3. */
const THUMB_WIDTH = 134;
const THUMB_HEIGHT = 100.5;

it("holds MediaGallery grid geometry, tile anatomy, overlays, and footer typography", async () => {
    const view = createRenderer();

    // 3 columns, 12px gutters, 160px tiles → 504px root (480 tracks + 24 gap).
    view.render(
        () => <MediaGallery columns={3} data-testid="gallery" items={gridItems} onOpen={noop} />,
        {
            width: 536,
            height: 380,
            padding: 16,
        },
    );
    await view.ready();

    /* ---- Root grid: equal integer tracks, 12px gutters ------------------- */

    const root = view.$('[data-testid="gallery"]');
    expect(root.element.tagName).toBe("DIV");
    expect(root.bounds()).toMatchObject({ x: 16, y: 16, width: 504 });
    expect(
        root.computedStyles(["display", "grid-template-columns", "column-gap", "row-gap"]),
    ).toEqual({
        display: "grid",
        "grid-template-columns": "160px 160px 160px",
        "column-gap": "12px",
        "row-gap": "12px",
    });
    const rootBounds = root.bounds();

    /* ---- Six tiles: equal 160px tracks; every row on one pitch ----------- */

    const ids = ["v1", "p1", "g1", "f1", "f2", "p2"];
    const rowPitch =
        view.$('[data-media-id="f1"]').bounds().y - view.$('[data-media-id="v1"]').bounds().y;
    for (let i = 0; i < ids.length; i += 1) {
        const id = ids[i]!;
        const col = i % 3;
        const rowIndex = Math.floor(i / 3);
        const tile = view.$(`[data-media-id="${id}"]`);
        const b = tile.bounds();
        expect(tile.element.tagName, id).toBe("BUTTON");
        expect(b.width, `${id} width`).toBe(160);
        expect(b.x - rootBounds.x, `${id} column x`).toBe(col * 172);
        expect(b.y - rootBounds.y, `${id} row y`).toBe(rowIndex * rowPitch);
    }

    /* ---- Thumbnail: a 4:3 box on the muted fill, inside the stock outline
       Item's 1px border and 12px (px-3) padding: 160 − 26 = 134 wide ------ */

    for (const id of ids) {
        const thumb = view.$(`[data-media-id="${id}"] [data-happy-desktop-ui="media-thumb"]`);
        const tb = thumb.bounds();
        expect(tb.width, `${id} thumb width`).toBe(THUMB_WIDTH);
        expect(tb.height, `${id} thumb height`).toBe(THUMB_HEIGHT);
        expect(thumb.computedStyle("position"), `${id} thumb position`).toBe("relative");
        expect(thumb.computedStyle("background-color"), `${id} thumb fill`).toBe(
            tokenColor("--muted"),
        );
    }

    /* ---- Footer: below the thumb, name over size ------------------------ */

    const thumbV = view.$('[data-media-id="v1"] [data-happy-desktop-ui="media-thumb"]');
    const footer = view.$('[data-media-id="v1"] [data-happy-desktop-ui="media-footer"]');
    expect(footer.bounds().y, "footer sits below the thumb").toBeGreaterThan(
        thumbV.bounds().y + THUMB_HEIGHT,
    );

    const name = view.$('[data-media-id="v1"] [data-happy-desktop-ui="media-name"]');
    expect(name.bounds().x - thumbV.bounds().x, "name left-aligns with thumb").toBe(0);
    expect(name.element.textContent).toBe("Standup recording.mp4");
    // The ItemTitle clips; its text run is the one that truncates.
    const nameText = view.$('[data-media-id="v1"] [data-happy-desktop-ui="media-name"] > span');
    expect(nameText.computedStyles(["color", "white-space", "text-overflow", "overflow"])).toEqual({
        color: tokenColor("--foreground"),
        "white-space": "nowrap",
        "text-overflow": "ellipsis",
        overflow: "hidden",
    });
    expect((await name.visibleMetrics()).pixelCount, "name paints").toBeGreaterThan(0);

    const size = view.$('[data-media-id="v1"] [data-happy-desktop-ui="media-size"]');
    expect(size.bounds().y, "size below name").toBeGreaterThanOrEqual(
        name.bounds().y + name.bounds().height,
    );
    expect(size.element.textContent).toBe("48 MB");
    expect(size.computedStyle("color"), "size muted").toBe(tokenColor("--muted-foreground"));

    /* ---- File glyph (tile f1): centred in the thumb, muted -------------- */

    const thumbF = view.$('[data-media-id="f1"] [data-happy-desktop-ui="media-thumb"]');
    const glyph = view.$('[data-media-id="f1"] [data-happy-desktop-ui="media-glyph"] svg');
    expect(symmetry(glyph, thumbF), "glyph horizontal centering").toBeLessThanOrEqual(0.5);
    const glyphBounds = glyph.bounds();
    const thumbFBounds = thumbF.bounds();
    expect(
        Math.abs(
            glyphBounds.y -
                thumbFBounds.y -
                (thumbFBounds.y + thumbFBounds.height - glyphBounds.y - glyphBounds.height),
        ),
        "glyph vertical centering",
    ).toBeLessThanOrEqual(0.5);
    expect(glyph.computedStyle("color"), "glyph colour").toBe(tokenColor("--muted-foreground"));
    expect((await glyph.visibleMetrics()).pixelCount, "file glyph ink").toBeGreaterThan(0);

    /* ---- Kind badge overlay (tile v1): top-left inset 8, a stock Badge -- */

    const kind = view.$('[data-media-id="v1"] [data-happy-desktop-ui="media-kind"]');
    expect(kind.element.getAttribute("data-slot")).toBe("badge");
    expect(kind.computedStyle("position"), "kind position").toBe("absolute");
    expect(kind.bounds().x - thumbV.bounds().x, "kind left inset").toBe(8);
    expect(kind.bounds().y - thumbV.bounds().y, "kind top inset").toBe(8);
    expect(kind.element.textContent, "kind label").toBe("Video");
    expect((await kind.visibleMetrics()).pixelCount, "kind label paints").toBeGreaterThan(0);

    /* ---- Duration badge overlay (tile v1): bottom-right inset 8 --------- */

    const duration = view.$('[data-media-id="v1"] [data-happy-desktop-ui="media-duration"]');
    const db = duration.bounds();
    expect(duration.element.getAttribute("data-slot")).toBe("badge");
    expect(thumbV.bounds().x + THUMB_WIDTH - (db.x + db.width), "duration right inset").toBe(8);
    expect(thumbV.bounds().y + THUMB_HEIGHT - (db.y + db.height), "duration bottom inset").toBe(8);
    expect(duration.element.textContent, "duration text").toBe("1:24");
    expect(
        view
            .$('[data-media-id="v1"] [data-happy-desktop-ui="media-duration"] span')
            .computedStyle("font-variant-numeric"),
        "duration tabular",
    ).toContain("tabular-nums");
    expect((await duration.visibleMetrics()).pixelCount, "duration paints").toBeGreaterThan(0);

    /* ---- Image tile (photo p1): fills the content box, object-fit cover -- */

    const thumbP = view.$('[data-media-id="p1"] [data-happy-desktop-ui="media-thumb"]');
    const image = view.$('[data-media-id="p1"] [data-happy-desktop-ui="media-image"]');
    // The image fills the 4:3 thumb box.
    expect(image.bounds().width, "image width").toBe(THUMB_WIDTH);
    expect(image.bounds().height, "image height").toBe(THUMB_HEIGHT);
    expect(image.bounds().x - thumbP.bounds().x, "image left").toBe(0);
    expect(image.bounds().y - thumbP.bounds().y, "image top").toBe(0);
    expect(image.computedStyles(["display", "object-fit"])).toEqual({
        display: "block",
        "object-fit": "cover",
    });
    expect((await image.visibleMetrics()).pixelCount, "image paints").toBeGreaterThan(0);

    // Non-badge kinds carry no kind overlay; files carry no thumbnail image.
    expect(
        view.container.querySelector('[data-media-id="p1"] [data-happy-desktop-ui="media-kind"]'),
        "photo has no kind badge",
    ).toBeNull();
    expect(
        view.container.querySelector('[data-media-id="f1"] [data-happy-desktop-ui="media-image"]'),
        "file has no image",
    ).toBeNull();

    await view.screenshot("MediaGallery.test");
}, 120_000);

it("holds MediaGallery column density, truncation, and the empty slot", async () => {
    const view = createRenderer();

    // 4 columns, 12px gutters, 120px tiles → 516px root (480 tracks + 36 gap).
    view.render(
        () => (
            <MediaGallery
                columns={4}
                data-testid="gallery-4"
                items={[
                    {
                        id: "long",
                        kind: "file",
                        name: "Very-long-quarterly-financial-report-final-v7.pdf",
                        size: "9.1 MB",
                    },
                    { id: "b", kind: "file", name: "notes.txt", size: "4 KB" },
                    { id: "c", kind: "file", name: "deck.key", size: "12 MB" },
                    { id: "d", kind: "file", name: "logo.svg", size: "6 KB" },
                ]}
                onOpen={noop}
            />
        ),
        { width: 548, height: 190, padding: 16 },
    );
    view.render(
        () => (
            <MediaGallery
                columns={2}
                data-testid="gallery-empty"
                empty={
                    <div
                        data-testid="empty-body"
                        style={{ height: "120px", background: "#f0f0f2" }}
                    >
                        No files shared yet
                    </div>
                }
                items={[]}
            />
        ),
        { width: 280, height: 160, padding: 16 },
    );
    await view.ready();

    /* ---- Four equal tracks -------------------------------------------------- */

    const root4 = view.$('[data-testid="gallery-4"]');
    expect(root4.bounds().width).toBe(516);
    expect(root4.computedStyle("grid-template-columns")).toBe("120px 120px 120px 120px");
    const root4Bounds = root4.bounds();
    for (let i = 0; i < 4; i += 1) {
        const tile = view.$(`[data-media-id="${["long", "b", "c", "d"][i]}"]`);
        const b = tile.bounds();
        expect(b.width, `col ${i} width`).toBe(120);
        expect(b.x - root4Bounds.x, `col ${i} x`).toBe(i * 132);
    }
    const thumb4 = view.$('[data-media-id="b"] [data-happy-desktop-ui="media-thumb"]');
    // 120 − 26 for the outline Item's border and padding, at 4:3.
    expect(thumb4.bounds().width, "4-col thumb width").toBe(94);
    expect(thumb4.bounds().height, "4-col thumb height").toBe(70.5);

    /* ---- Long name truncates inside the tile ------------------------------- */

    const longName = view.$('[data-media-id="long"] [data-happy-desktop-ui="media-name"]');
    expect(longName.bounds().width, "truncated name width").toBeLessThanOrEqual(120);
    const longNameText = view.$(
        '[data-media-id="long"] [data-happy-desktop-ui="media-name"] > span',
    );
    expect(longNameText.computedStyles(["white-space", "text-overflow", "overflow"])).toEqual({
        "white-space": "nowrap",
        "text-overflow": "ellipsis",
        overflow: "hidden",
    });
    expect(
        (longNameText.element as HTMLElement).scrollWidth,
        "name content overflows its box",
    ).toBeGreaterThan(Math.ceil(longNameText.bounds().width));
    expect((await longName.visibleMetrics()).pixelCount, "truncated name paints").toBeGreaterThan(
        0,
    );

    /* ---- Empty slot spans the full grid width, no tiles rendered ----------- */

    const rootEmpty = view.$('[data-testid="gallery-empty"]');
    const empty = view.$('[data-testid="gallery-empty"] [data-happy-desktop-ui="media-empty"]');
    expect(empty.bounds().width, "empty spans full width").toBe(rootEmpty.bounds().width);
    expect(
        view.container.querySelector(
            '[data-testid="gallery-empty"] [data-happy-desktop-ui="media-tile"]',
        ),
        "empty gallery renders no tiles",
    ).toBeNull();
    expect(
        (await view.$('[data-testid="empty-body"]').visibleMetrics()).pixelCount,
        "empty body paints",
    ).toBeGreaterThan(0);

    await view.screenshot("MediaGallery.variants.test");
}, 120_000);
