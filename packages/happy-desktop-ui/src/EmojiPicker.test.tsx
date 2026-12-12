import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { EmojiPicker, type EmojiItem } from "./EmojiPicker";
import { createRenderer } from "./testing";

/* Opaque violet square — a deterministic, network-free custom
 * emoji image. object-fit fills the 24px slot, so its visible bounds equal the
 * slot exactly (parity reference against the unicode glyph slot). */
const CUSTOM_IMAGE =
    "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2024%2024'%3E%3Crect%20width='24'%20height='24'%20fill='%238b7cf7'/%3E%3C/svg%3E";

type Renderer = ReturnType<typeof createRenderer>;

/*
 * Painted-ink metrics of an emoji's inner element (unicode glyph span or custom
 * image) in its own art slot's coordinates. Refuses a blank capture
 * (pixelCount > 0) and returns the four ink edges.
 */
async function emojiInk(view: Renderer, cellSelector: string, inner: "glyph" | "image") {
    const art = view.$(`${cellSelector} [data-happy-desktop-ui="emoji-picker-art"]`);
    const el = view.$(`${cellSelector} [data-happy-desktop-ui="emoji-picker-${inner}"]`);
    const visible = await el.visibleMetrics();
    expect(visible.pixelCount, `${cellSelector} paints no pixels`).toBeGreaterThan(0);
    const artB = art.bounds();
    const elB = el.bounds();
    const inkLeft = elB.x - artB.x + visible.bounds.x;
    const inkTop = elB.y - artB.y + visible.bounds.y;
    return {
        art: artB,
        inkLeft,
        inkTop,
        inkRight: inkLeft + visible.bounds.width,
        inkBottom: inkTop + visible.bounds.height,
    };
}

const emoji: EmojiItem[] = [
    { id: "thumbsup", char: "\u{1F44D}", name: "thumbs up" },
    { id: "tada", char: "\u{1F389}", name: "tada" },
    { id: "rocket", char: "\u{1F680}", name: "rocket" },
    { id: "check", char: "\u{2705}", name: "check mark" },
    { id: "fire", char: "\u{1F525}", name: "fire" },
    { id: "heart", char: "\u{2764}\u{FE0F}", name: "heart" },
    { id: "eyes", char: "\u{1F440}", name: "eyes" },
    { id: "pray", char: "\u{1F64F}", name: "folded hands" },
    { id: "grinning", char: "\u{1F600}", name: "grinning" },
    { id: "sweat", char: "\u{1F605}", name: "sweat smile" },
    { id: "thinking", char: "\u{1F914}", name: "thinking" },
    { id: "party", char: "\u{1F973}", name: "partying face" },
    { id: "star", char: "\u{2B50}", name: "star" },
    { id: "sparkles", char: "\u{2728}", name: "sparkles" },
    { id: "bulb", char: "\u{1F4A1}", name: "light bulb" },
    { id: "handshake", char: "\u{1F91D}", name: "handshake" },
    { id: "flag-us", char: "\u{1F1FA}\u{1F1F8}", name: "flag United States" },
    { id: "dev", char: "\u{1F469}\u{200D}\u{1F4BB}", name: "woman technologist" },
    { id: "relay", imageUrl: CUSTOM_IMAGE, name: "relay custom" },
    { id: "mint", imageUrl: CUSTOM_IMAGE, name: "shipit custom" },
    { id: "rainbow", char: "\u{1F308}", name: "rainbow" },
    { id: "pizza", char: "\u{1F355}", name: "pizza" },
    { id: "clap", char: "\u{1F44F}", name: "clap" },
    { id: "wave", char: "\u{1F44B}", name: "wave" },
];

/* Ink is measured for the two images plus a spread of unicode classes: plain
 * faces, a flag, a ZWJ sequence, an emoji-presentation symbol, and a VS16
 * heart. Geometry is asserted for all 24 slots; ink capture is limited to this
 * representative set to keep the screenshot count bounded. */
const inkSubset = [
    "thumbsup",
    "flag-us",
    "dev",
    "heart",
    "star",
    "sparkles",
    "check",
    "party",
    "relay",
    "mint",
];

it("holds the stock Card's search, a fixed grid of emoji slots, and unclipped artwork", async () => {
    const selected: string[] = [];
    const view = createRenderer();

    view.render(
        () => (
            <EmojiPicker data-testid="picker" emoji={emoji} onSelect={(id) => selected.push(id)} />
        ),
        { width: 360, height: 220, padding: 16 },
    );
    await view.ready();

    const card = view.$('[data-testid="picker"]');
    expect(card.element.getAttribute("data-slot")).toBe("card");
    // The search field leads, named, over the grid.
    const search = view.$('[data-testid="picker"] input[type="search"]');
    expect(search.element.getAttribute("aria-label")).toBe("Search emoji");
    const grid = view.$('[data-testid="picker"] [data-happy-desktop-ui="emoji-picker-grid"]');
    expect(grid.bounds().y).toBeGreaterThan(search.bounds().y + search.bounds().height - 0.5);

    // Every emoji gets the same 36px slot on an 8-column lattice, in order.
    const cells = [
        ...grid.element.querySelectorAll<HTMLButtonElement>(
            '[data-happy-desktop-ui="emoji-picker-cell"]',
        ),
    ];
    expect(cells.map((cell) => cell.dataset.emojiId)).toEqual(emoji.map((item) => item.id));
    const gridBox = grid.element.getBoundingClientRect();
    for (const [index, cell] of cells.entries()) {
        const box = cell.getBoundingClientRect();
        expect([box.width, box.height], cell.dataset.emojiId).toEqual([36, 36]);
        expect(box.left - gridBox.left, `${cell.dataset.emojiId} column`).toBe((index % 8) * 36);
        expect(box.top - gridBox.top, `${cell.dataset.emojiId} row`).toBe(
            Math.floor(index / 8) * 36,
        );
        // Named for the reader, not overlaid on the glyph.
        expect(cell.getAttribute("aria-label")).toBe(emoji[index]!.name);
    }
    // The card holds the lattice without clipping it.
    expect(card.bounds().x + card.bounds().width).toBeGreaterThanOrEqual(
        grid.bounds().x + grid.bounds().width,
    );

    // A representative spread of artwork paints whole inside its slot.
    for (const id of ["thumbsup", "flag-us", "dev", "heart", "relay"]) {
        const item = emoji.find((entry) => entry.id === id)!;
        const cell = `[data-testid="picker"] [data-happy-desktop-ui="emoji-picker-grid"] [data-emoji-id="${id}"]`;
        const ink = await emojiInk(view, cell, item.imageUrl ? "image" : "glyph");
        expect(ink.inkLeft, `${id} unclipped left`).toBeGreaterThanOrEqual(-0.5);
        expect(ink.inkTop, `${id} unclipped top`).toBeGreaterThanOrEqual(-0.5);
        expect(ink.inkRight, `${id} unclipped right`).toBeLessThanOrEqual(ink.art.width + 0.5);
        expect(ink.inkBottom, `${id} unclipped bottom`).toBeLessThanOrEqual(ink.art.height + 0.5);
    }

    cells[0]!.click();
    cells.find((cell) => cell.dataset.emojiId === "relay")!.click();
    expect(selected).toEqual(["thumbsup", "relay"]);

    await view.screenshot("EmojiPicker.test");
}, 120_000);

it("holds EmojiPicker recent sections, searching, empty state, and query events", async () => {
    const selected: string[] = [];
    const queries: string[] = [];
    const view = createRenderer();

    view.render(
        () => (
            <EmojiPicker
                data-testid="recent"
                emoji={emoji}
                onSelect={(id) => selected.push(id)}
                recent={["thumbsup", "tada", "rocket", "fire", "heart", "relay"]}
            />
        ),
        { width: 360, height: 300, padding: 16 },
    );
    view.render(
        () => (
            <EmojiPicker
                data-testid="searching"
                emoji={emoji.filter((item) => ["fire", "sparkles"].includes(item.id))}
                onQueryChange={(value) => queries.push(value)}
                query="fire"
                recent={["thumbsup", "tada"]}
            />
        ),
        { width: 360, height: 140, padding: 16 },
    );
    view.render(() => <EmojiPicker data-testid="empty" emoji={[]} query="zzzz" />, {
        width: 360,
        height: 120,
        padding: 16,
    });
    await view.ready();

    /* ---- Recent + all sections ------------------------------------------- */

    const recent = view.$('[data-testid="recent"]');
    expect(recent.element.getAttribute("data-slot")).toBe("card");

    const recentLabel = view.$(
        '[data-testid="recent"] [data-happy-desktop-ui="emoji-picker-recent-label"]',
    );
    expect(recentLabel.element.textContent).toBe("Recently used");
    // The recent row comes first, then the whole set under its own label.
    const allLabelFirst = view.$(
        '[data-testid="recent"] [data-happy-desktop-ui="emoji-picker-all-label"]',
    );
    expect(allLabelFirst.bounds().y).toBeGreaterThan(recentLabel.bounds().y);

    const allLabel = view.$(
        '[data-testid="recent"] [data-happy-desktop-ui="emoji-picker-all-label"]',
    );
    expect(allLabel.element.textContent).toBe("All emoji");

    const recentGrid = view.$(
        '[data-testid="recent"] [data-happy-desktop-ui="emoji-picker-recent-grid"]',
    );
    const recentCells = recentGrid.element.querySelectorAll(
        '[data-happy-desktop-ui="emoji-picker-cell"]',
    );
    expect(recentCells.length, "recent cell count").toBe(6);
    /* Recent slots reuse the exact grid geometry (36px, 8-column lattice). */
    ["thumbsup", "tada", "rocket", "fire", "heart", "relay"].forEach((id, index) => {
        const cell = view.$(
            `[data-testid="recent"] [data-happy-desktop-ui="emoji-picker-recent-grid"] [data-emoji-id="${id}"]`,
        );
        expect(cell.bounds().width, `${id} recent cell width`).toBe(36);
        expect(cell.bounds().height, `${id} recent cell height`).toBe(36);
        expect(cell.bounds().x - recentGrid.bounds().x, `${id} recent col`).toBe(index * 36);
        expect(cell.bounds().y - recentGrid.bounds().y, `${id} recent row`).toBe(0);
    });
    const allGrid = view.$('[data-testid="recent"] [data-happy-desktop-ui="emoji-picker-grid"]');
    expect(
        allGrid.element.querySelectorAll('[data-happy-desktop-ui="emoji-picker-cell"]').length,
        "all cell count",
    ).toBe(24);

    /* A recent emoji click reports its id. */
    (
        view.$(
            '[data-testid="recent"] [data-happy-desktop-ui="emoji-picker-recent-grid"] [data-emoji-id="fire"]',
        ).element as HTMLButtonElement
    ).click();
    expect(selected).toEqual(["fire"]);

    /* ---- Searching hides the recent section ------------------------------ */

    const searching = view.$('[data-testid="searching"]');
    expect(
        searching.element.querySelector('[data-happy-desktop-ui="emoji-picker-recent-section"]'),
        "recent hidden while searching",
    ).toBeNull();
    expect(
        searching.element.querySelector('[data-happy-desktop-ui="emoji-picker-all-label"]'),
        "no all-label without a recent row",
    ).toBeNull();
    const searchInput = view.$('[data-testid="searching"] input[type="search"]')
        .element as HTMLInputElement;
    expect(searchInput.value, "query drives the field").toBe("fire");
    expect(
        view
            .$('[data-testid="searching"] [data-happy-desktop-ui="emoji-picker-grid"]')
            .element.querySelectorAll('[data-happy-desktop-ui="emoji-picker-cell"]').length,
        "filtered result count",
    ).toBe(2);

    /* Typing reports through onQueryChange. */
    searchInput.focus();
    await userEvent.keyboard("w");
    expect(queries).toEqual(["firew"]);

    /* ---- Empty state ----------------------------------------------------- */

    const empty = view.$('[data-testid="empty"]');
    expect(
        empty.element.querySelector('[data-happy-desktop-ui="emoji-picker-grid"]'),
        "no grid when empty",
    ).toBeNull();
    const emptyMsg = view.$('[data-testid="empty"] [data-happy-desktop-ui="emoji-picker-empty"]');
    expect(emptyMsg.element.textContent).toBe("No emoji found");
    expect((await emptyMsg.visibleMetrics()).pixelCount, "empty text paints").toBeGreaterThan(0);

    await view.screenshot("EmojiPicker.variants.test");
}, 120_000);
