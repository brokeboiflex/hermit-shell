import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { SearchResults, type SearchResultGroup } from "./SearchResults";
import { createRenderer, type RenderedElement } from "./testing";

/*
 * SearchResults is shadcn's stock Command without an input: a CommandGroup per
 * kind (its label and count as the heading) of CommandItems that lead with a
 * face or a glyph over a title (the query marked) and a muted line, and
 * CommandEmpty when nothing matched. These tests prove that anatomy, the
 * shared title column and baseline, the marks, the theme tokens each part
 * resolves to, and the choice it reports, rather than Happy's old pixels.
 * Word ink is asymmetric, so text asserts painted ink, not a centroid.
 */

/* A part must paint pixels, so a blank capture can never pass silently. */
async function paints(el: RenderedElement<Element>, label: string) {
    const visible = await el.visibleMetrics();
    expect(visible.pixelCount, `${label} paints no pixels`).toBeGreaterThan(0);
    return visible;
}

/* The computed colour a theme token resolves to on this page. */
function tokenColor(token: string): string {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

/* The computed background a theme token resolves to on this page. */
function tokenBackground(token: string): string {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
}

/*
 * Realistic grouped search for "launch": two channels (hash-glyph leading, one
 * fully-marked and one partially-marked title), two people (avatar leading),
 * and two messages (author avatar + icon-fallback leading, snippet titles).
 */
const groups: SearchResultGroup[] = [
    {
        type: "channel",
        results: [
            { id: "launch-week", title: "launch-week", meta: "128 members · Product" },
            { id: "launch-planning", title: "launch-planning", meta: "12 members · Private" },
        ],
    },
    {
        type: "user",
        results: [
            {
                id: "maya",
                title: "Maya Johnson",
                meta: "@maya · Design lead",
                avatar: { initials: "MJ", tone: "rose" },
            },
            {
                id: "jun",
                title: "Jun Park",
                meta: "@jun · Launch engineering",
                avatar: { initials: "JP", tone: "ocean" },
            },
        ],
    },
    {
        type: "message",
        results: [
            {
                id: "m1",
                title: "Kicking off launch week planning",
                meta: "#launch-week · Maya · 2h",
                avatar: { initials: "MJ", tone: "rose" },
            },
            {
                id: "m2",
                title: "See the launch checklist before the sync",
                meta: "#general · Jun · 5h",
                icon: "chat",
            },
        ],
    },
];

it("holds SearchResults anatomy, group headings, row layouts, highlight, and choosing", async () => {
    const selected: [string, string][] = [];
    const view = createRenderer();

    view.render(
        () => (
            <SearchResults
                data-testid="results"
                groups={groups}
                onSelect={(type, id) => selected.push([type, id])}
                query="launch"
            />
        ),
        { width: 460, height: 440, padding: 20 },
    );
    await view.ready();

    const q = (selector: string) => view.$(`[data-testid="results"] ${selector}`);

    /* ---- The stock Command, on the popover tokens -------------------------- */

    const card = view.$('[data-testid="results"]');
    expect(card.element.getAttribute("data-slot")).toBe("command");
    expect(card.computedStyles(["background-color", "color"])).toEqual({
        "background-color": tokenBackground("--popover"),
        color: tokenColor("--popover-foreground"),
    });

    /* ---- Group headings, in order ----------------------------------------- */

    const groupHeads = [
        { type: "channel", label: "Channels · 2" },
        { type: "user", label: "People · 2" },
        { type: "message", label: "Messages · 2" },
    ] as const;
    let previousY = -Infinity;
    for (const spec of groupHeads) {
        const heading = q(`[data-type="${spec.type}"] [cmdk-group-heading]`);
        expect(heading.element.textContent, `${spec.type} heading`).toBe(spec.label);
        expect(heading.computedStyle("color"), `${spec.type} heading colour`).toBe(
            tokenColor("--muted-foreground"),
        );
        expect(heading.bounds().y, `${spec.type} order`).toBeGreaterThan(previousY);
        previousY = heading.bounds().y;
        await paints(heading, `${spec.type} heading`);
    }

    /* ---- Rows: options with one shared title column ----------------------- */

    const ids = ["launch-week", "launch-planning", "maya", "jun", "m1", "m2"];
    const bodyX = q(
        '[data-item-id="launch-week"] [data-happy-desktop-ui="search-results-row-body"]',
    ).bounds().x;
    const rowWidth = q('[data-item-id="launch-week"]').bounds().width;
    for (const id of ids) {
        const row = q(`[data-item-id="${id}"]`);
        expect(row.element.getAttribute("role"), `${id} role`).toBe("option");
        expect(row.bounds().width, `${id} row width`).toBe(rowWidth);
        const body = q(`[data-item-id="${id}"] [data-happy-desktop-ui="search-results-row-body"]`);
        expect(body.bounds().x, `${id} title column`).toBe(bodyX);
    }

    /* The stock list scrolls past its own maximum height: bring a row into
     * view before reading its ink. */
    const shown = async (id: string) => {
        q(`[data-item-id="${id}"]`).element.scrollIntoView({ block: "nearest" });
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    };

    /* ---- Leading: glyphs and faces paint ---------------------------------- */

    for (const id of ["launch-week", "m2"] as const) {
        await shown(id);
        await paints(q(`[data-item-id="${id}"] [data-happy-desktop-ui="icon"]`), `${id} icon`);
    }
    for (const id of ["maya", "jun", "m1"] as const) {
        await shown(id);
        await paints(q(`[data-item-id="${id}"] [data-happy-desktop-ui="avatar"]`), `${id} avatar`);
    }
    expect(
        q('[data-item-id="maya"] [data-happy-desktop-ui="avatar-initials"]').element.textContent,
    ).toBe("MJ");

    /* ---- Titles + metas: tokens and a shared baseline ---------------------- */

    let sharedBaseline: number | undefined;
    for (const id of ["maya", "jun", "m1", "m2"] as const) {
        const title = q(
            `[data-item-id="${id}"] [data-happy-desktop-ui="search-results-row-title"]`,
        );
        expect(title.computedStyle("color"), `${id} title color`).toBe(
            tokenColor("--popover-foreground"),
        );
        await shown(id);
        await paints(title, `${id} title`);
        /* Every row title shares one line-box baseline, regardless of the
         * leading kind or mid-title marks. */
        const baseline = title.textMetrics().baseline.fromElementTop;
        sharedBaseline ??= baseline;
        expect(
            Math.abs(baseline - sharedBaseline),
            `${id} shared title baseline`,
        ).toBeLessThanOrEqual(0.05);

        const meta = q(`[data-item-id="${id}"] [data-happy-desktop-ui="search-results-row-meta"]`);
        expect(meta.computedStyle("color"), `${id} meta color`).toBe(
            tokenColor("--muted-foreground"),
        );
        expect(meta.bounds().y, `${id} meta under title`).toBeGreaterThanOrEqual(
            title.bounds().y + title.bounds().height - 0.5,
        );
        await paints(meta, `${id} meta`);
    }

    /* ---- Query highlight -------------------------------------------------- */

    /* "launch-week": the leading "launch" is marked, the rest is plain. */
    const marks = view.container.querySelectorAll(
        '[data-testid="results"] [data-item-id="launch-week"] [data-happy-desktop-ui="search-results-mark"]',
    );
    expect(marks.length, "launch-week mark count").toBe(1);
    await shown("launch-week");
    const mark = q('[data-item-id="launch-week"] [data-happy-desktop-ui="search-results-mark"]');
    expect(mark.element.textContent, "mark text").toBe("launch");
    expect(mark.computedStyle("background-color"), "mark fill").not.toBe("rgba(0, 0, 0, 0)");
    await paints(mark, "launch-week mark");
    /* Mid-title match in a message snippet is marked too. */
    await shown("m1");
    await paints(q('[data-item-id="m1"] [data-happy-desktop-ui="search-results-mark"]'), "m1 mark");
    /* A non-matching title carries no mark. */
    expect(
        view.container.querySelectorAll(
            '[data-testid="results"] [data-item-id="maya"] [data-happy-desktop-ui="search-results-mark"]',
        ).length,
        "maya has no mark",
    ).toBe(0);

    /* ---- Interaction ----------------------------------------------------- */

    (q('[data-item-id="launch-week"]').element as HTMLElement).click();
    (q('[data-item-id="maya"]').element as HTMLElement).click();
    expect(selected).toEqual([
        ["channel", "launch-week"],
        ["user", "maya"],
    ]);

    await shown("launch-week");
    window.scrollTo(0, 0);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await view.screenshot("SearchResults.test");
}, 120_000);

it("renders the empty state and rich message snippets", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <SearchResults
                data-testid="empty"
                emptyLabel="No results for “launch”"
                groups={[]}
                query="launch"
            />
        ),
        { width: 460, height: 200, padding: 20 },
    );
    view.render(
        () => (
            <SearchResults
                data-testid="rich"
                groups={[
                    {
                        type: "message",
                        results: [
                            {
                                id: "rich-1",
                                title: [
                                    { kind: "text", text: "launch " },
                                    { kind: "mention", text: "maya" },
                                    { kind: "text", text: " " },
                                    { kind: "code", text: "deploy" },
                                    { kind: "text", text: " " },
                                    { kind: "link", text: "run" },
                                ],
                                meta: "#eng · Codex · 1h",
                                icon: "chat",
                            },
                        ],
                    },
                    {
                        type: "file",
                        results: [
                            {
                                id: "file-1",
                                title: "launch-brief.pdf",
                                meta: "PDF · 2.4 MB",
                            },
                        ],
                    },
                ]}
                query="launch"
            />
        ),
        { width: 460, height: 160, padding: 20 },
    );
    await view.ready();

    /* ---- Empty state ----------------------------------------------------- */

    const empty = view.$('[data-testid="empty"] [data-happy-desktop-ui="search-results-empty"]');
    expect(empty.element.textContent).toBe("No results for “launch”");
    await paints(empty, "empty label");
    /* No rows exist in the empty state. */
    expect(
        view.container.querySelector(
            '[data-testid="empty"] [data-happy-desktop-ui="search-results-row"]',
        ),
    ).toBeNull();

    /* ---- Rich message snippet -------------------------------------------- */

    expect(
        view.$('[data-testid="rich"] [data-type="file"] [cmdk-group-heading]').element.textContent,
    ).toBe("Files · 1");
    expect(
        view
            .$('[data-testid="rich"] [data-item-id="file-1"] [data-happy-desktop-ui="icon"]')
            .element.getAttribute("data-name"),
    ).toBe("doc");

    const mention = view.$('[data-testid="rich"] [data-happy-desktop-ui="search-results-mention"]');
    expect(mention.element.textContent).toBe("@maya");
    expect(mention.computedStyle("color")).toBe(tokenColor("--primary"));
    await paints(mention, "rich mention");

    const code = view.$('[data-testid="rich"] [data-happy-desktop-ui="search-results-code"]');
    expect(code.element.textContent).toBe("deploy");
    expect(code.computedStyle("font-family").toLowerCase()).toContain("mono");
    await paints(code, "rich code");

    const link = view.$('[data-testid="rich"] [data-happy-desktop-ui="search-results-link"]');
    expect(link.element.textContent).toBe("run");
    expect(link.computedStyle("color")).toBe(tokenColor("--primary"));
    await paints(link, "rich link");

    /* The plain-text "launch" segment (not the mention) is highlighted. */
    const richMark = view.$('[data-testid="rich"] [data-happy-desktop-ui="search-results-mark"]');
    expect(richMark.element.textContent).toBe("launch");
    await paints(richMark, "rich mark");

    window.scrollTo(0, 0);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await view.screenshot("SearchResults.variants.test");
}, 120_000);
