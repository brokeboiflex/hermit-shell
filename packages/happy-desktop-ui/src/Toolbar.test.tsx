import { type ReactNode } from "react";
import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { Button } from "./Button";
import { createRenderer } from "./testing";
import { Toolbar } from "./Toolbar";
/*
 * Toolbar is a header lane composed of stock parts: the heading (title over
 * subtitle), a stock InputGroup search well with its icon, and slots for
 * leading and trailing controls. These tests prove the lane's layout — the
 * 16px content edges, the heading centred in the lane, the actions pinned to
 * the trailing edge, the leading slot before the heading, the height prop —
 * and the theme tokens the text resolves to, rather than Happy's old pixels.
 */

/* The computed colour a theme token resolves to on this page. */
function tokenColor(token: string): string {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

/* The page surface the toolbar sits on. Fills the padded render
   surface; visibleMetrics() overrides this ancestor to isolate ink, so it
   never colors a measurement. */
function stage(testid: string, children: ReactNode) {
    return (
        <div
            data-testid={testid}
            style={{
                background: "var(--background)",
                boxSizing: "border-box",
                height: "100%",
                width: "100%",
            }}
        >
            {children}
        </div>
    );
}
function trailing() {
    return (
        <>
            <Button aria-label="Filter" icon="filter" iconOnly size="small" variant="ghost" />
            <Button aria-label="More" icon="more" iconOnly size="small" variant="ghost" />
        </>
    );
}
type Renderer = ReturnType<typeof createRenderer>;
/*
 * Alpha-weighted ink centroid of a part, as a signed offset from its own
 * border-box center (positive dx = right, positive dy = low). visibleMetrics()
 * captures the stable render surface and scans the part's region, so a
 * fractional box origin never leaks half a pixel into the result.
 */
async function inkCentroid(view: Renderer, selector: string) {
    const part = view.$(selector);
    const visible = await part.visibleMetrics();
    const box = part.bounds();
    return {
        dx: visible.center.x - box.width / 2,
        dy: visible.center.y - box.height / 2,
        visible,
        box,
    };
}
it(
    "holds Toolbar lane layout, heading, search, slots, and colours",
    { timeout: 120000 },
    async () => {
        const view = createRenderer();
        view.render(
            () =>
                stage(
                    "s-full",
                    <Toolbar
                        search={{ value: "", onChange: () => {}, placeholder: "Filter members" }}
                        subtitle="24 people · 3 admins"
                        title="Members"
                        trailing={trailing()}
                    />,
                ),
            { width: 760, height: 80, padding: 16 },
        );
        view.render(() => stage("s-title", <Toolbar title="Audit log" />), {
            width: 420,
            height: 80,
            padding: 16,
        });
        view.render(
            () => stage("s-trailing", <Toolbar title="Integrations" trailing={trailing()} />),
            { width: 520, height: 80, padding: 16 },
        );
        view.render(
            () =>
                stage(
                    "s-search",
                    <Toolbar
                        search={{ value: "", onChange: () => {}, placeholder: "Search roles" }}
                        subtitle="Manage roles and access"
                        title="Members"
                    />,
                ),
            { width: 640, height: 80, padding: 16 },
        );
        view.render(
            () =>
                stage(
                    "s-leading",
                    <Toolbar
                        leading={
                            <Button
                                aria-label="Back"
                                icon="chevron-right"
                                iconOnly
                                size="small"
                                variant="ghost"
                            />
                        }
                        subtitle="Filtered view"
                        title="General"
                        trailing={trailing()}
                    />,
                ),
            { width: 520, height: 80, padding: 16 },
        );
        view.render(
            () =>
                stage(
                    "s-tall",
                    <Toolbar height={56} subtitle="Custom 56px height" title="Big header" />,
                ),
            { width: 420, height: 96, padding: 16 },
        );
        await view.ready();
        const root = (s: string) =>
            view.$(`[data-testid="${s}"] [data-happy-desktop-ui="toolbar"]`);
        const sel = (s: string, name: string) =>
            `[data-testid="${s}"] [data-happy-desktop-ui="toolbar-${name}"]`;
        const part = (s: string, name: string) => view.$(sel(s, name));
        /* Text ink: reject blank or clipped captures (half a pixel of capture
           bleed allowed), then return centroid drift. */
        async function textInk(s: string, name: string) {
            const c = await inkCentroid(view, sel(s, name));
            expect(c.visible.pixelCount, `${s} ${name} paints pixels`).toBeGreaterThan(0);
            expect(c.visible.bounds.y, `${s} ${name} ink clipped at top`).toBeGreaterThan(-0.5);
            expect(
                c.visible.bounds.y + c.visible.bounds.height,
                `${s} ${name} ink clipped at bottom`,
            ).toBeLessThan(c.box.height + 0.5);
            return c;
        }
        const centreY = (b: { y: number; height: number }) => b.y + b.height / 2;
        /* ---- Root contract (s-full, default 48px) --------------------------- */
        const rFull = root("s-full");
        expect(rFull.element.tagName).toBe("HEADER");
        expect(rFull.bounds()).toEqual({ x: 16, y: 16, width: 728, height: 48 });
        expect(
            rFull.computedStyles([
                "align-items",
                "background-color",
                "display",
                "padding-left",
                "padding-right",
            ]),
        ).toEqual({
            "align-items": "center",
            "background-color": "rgba(0, 0, 0, 0)",
            display: "flex",
            "padding-left": "16px",
            "padding-right": "16px",
        });
        /* ---- Title over subtitle, the pair centred in the lane --------------- */
        const title = part("s-full", "title");
        const subtitle = part("s-full", "subtitle");
        expect(title.element.textContent).toBe("Members");
        expect(title.bounds().x - rFull.bounds().x, "s-full title left edge").toBe(16);
        expect(title.computedStyle("color")).toBe(tokenColor("--foreground"));
        expect(subtitle.element.textContent).toBe("24 people · 3 admins");
        expect(subtitle.bounds().x - rFull.bounds().x, "s-full subtitle left edge").toBe(16);
        expect(subtitle.computedStyle("color")).toBe(tokenColor("--muted-foreground"));
        expect(subtitle.bounds().y, "subtitle under title").toBeGreaterThanOrEqual(
            title.bounds().y + title.bounds().height - 0.05,
        );
        const heading = part("s-full", "heading");
        expect(
            Math.abs(centreY(heading.bounds()) - centreY(rFull.bounds())),
            "s-full heading centred",
        ).toBeLessThanOrEqual(0.5);
        await textInk("s-full", "title");
        await textInk("s-full", "subtitle");
        /* ---- Search well: a stock InputGroup with its glyph ------------------ */
        const searchWell = part("s-full", "search");
        expect(searchWell.element.getAttribute("data-slot")).toBe("input-group");
        expect(searchWell.bounds().width, "search well width").toBe(220);
        const searchIcon = view.$(`${sel("s-full", "search-icon")} svg`);
        expect(searchIcon.computedStyle("color")).toBe(tokenColor("--muted-foreground"));
        expect(
            (await searchIcon.visibleMetrics()).pixelCount,
            "search icon paints pixels",
        ).toBeGreaterThan(0);
        const searchInput = view.$(sel("s-full", "search-input"));
        expect((searchInput.element as HTMLInputElement).placeholder).toBe("Filter members");
        expect(searchInput.element.getAttribute("aria-label")).toBe("Filter members");
        expect(searchInput.computedStyle("color")).toBe(tokenColor("--foreground"));
        /* ---- Actions pinned right; trailing flush to the 16px content edge --- */
        const actions = part("s-full", "actions");
        const trailingSlot = part("s-full", "trailing");
        expect(
            trailingSlot.bounds().x + trailingSlot.bounds().width,
            "s-full trailing right edge",
        ).toBeCloseTo(rFull.bounds().x + rFull.bounds().width - 16, 3);
        /* Search sits left of the trailing slot inside the actions cluster. */
        expect(
            trailingSlot.bounds().x - (searchWell.bounds().x + searchWell.bounds().width),
            "search -> trailing gap",
        ).toBeCloseTo(8, 3);
        const fullButtons = view.container.querySelectorAll(`${sel("s-full", "trailing")} button`);
        expect(fullButtons.length, "s-full trailing has two buttons").toBe(2);
        /* The actions cluster is vertically centred in the lane. */
        expect(
            Math.abs(centreY(actions.bounds()) - centreY(rFull.bounds())),
            "actions centred",
        ).toBeLessThanOrEqual(0.5);
        /* ---- Title only: the title rides the lane's centre ------------------- */
        const rTitle = root("s-title");
        expect(rTitle.bounds()).toEqual({ x: 16, y: 16, width: 388, height: 48 });
        const soloTitle = part("s-title", "title");
        expect(soloTitle.element.textContent).toBe("Audit log");
        expect(
            Math.abs(centreY(soloTitle.bounds()) - centreY(rTitle.bounds())),
            "s-title title centred",
        ).toBeLessThanOrEqual(0.5);
        expect(soloTitle.bounds().x - rTitle.bounds().x, "s-title title left edge").toBe(16);
        expect(
            view.container.querySelectorAll(sel("s-title", "subtitle")).length,
            "s-title has no subtitle",
        ).toBe(0);
        expect(
            view.container.querySelectorAll(sel("s-title", "actions")).length,
            "s-title has no actions cluster",
        ).toBe(0);
        await textInk("s-title", "title");
        /* ---- Trailing only: no search well, actions pin right --------------- */
        const rTrailing = root("s-trailing");
        const trailingOnly = part("s-trailing", "trailing");
        expect(
            trailingOnly.bounds().x + trailingOnly.bounds().width,
            "s-trailing right edge",
        ).toBeCloseTo(rTrailing.bounds().x + rTrailing.bounds().width - 16, 3);
        expect(
            view.container.querySelectorAll(sel("s-trailing", "search")).length,
            "s-trailing has no search well",
        ).toBe(0);
        /* ---- Search only: no trailing, well pins right --------------------- */
        const rSearch = root("s-search");
        const searchOnlyWell = part("s-search", "search");
        expect(searchOnlyWell.bounds().width).toBe(220);
        expect(
            searchOnlyWell.bounds().x + searchOnlyWell.bounds().width,
            "s-search well right edge",
        ).toBeCloseTo(rSearch.bounds().x + rSearch.bounds().width - 16, 3);
        expect(
            view.container.querySelectorAll(sel("s-search", "trailing")).length,
            "s-search has no trailing slot",
        ).toBe(0);
        expect(
            (await view.$(`${sel("s-search", "search-icon")} svg`).visibleMetrics()).pixelCount,
            "s-search icon paints pixels",
        ).toBeGreaterThan(0);
        /* ---- Leading slot: heading starts after the leading control -------- */
        const rLeading = root("s-leading");
        const leadingSlot = part("s-leading", "leading");
        expect(leadingSlot.bounds().x - rLeading.bounds().x, "s-leading left edge").toBe(16);
        const leadingTitle = part("s-leading", "title");
        /* The title clears the leading control by the 12px header gap. */
        expect(
            leadingTitle.bounds().x - (leadingSlot.bounds().x + leadingSlot.bounds().width),
            "leading -> heading gap",
        ).toBeCloseTo(12, 3);
        const leadingTrailing = part("s-leading", "trailing");
        expect(
            leadingTrailing.bounds().x + leadingTrailing.bounds().width,
            "s-leading trailing right edge",
        ).toBeCloseTo(rLeading.bounds().x + rLeading.bounds().width - 16, 3);
        /* ---- Custom height: the `height` prop drives the box + lane --------- */
        const rTall = root("s-tall");
        expect(rTall.bounds().height, "s-tall height").toBe(56);
        expect(rTall.computedStyle("height")).toBe("56px");
        expect(
            Math.abs(centreY(part("s-tall", "heading").bounds()) - centreY(rTall.bounds())),
            "s-tall heading centred",
        ).toBeLessThanOrEqual(0.5);
        await textInk("s-tall", "title");
        window.scrollTo(0, 0);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        await view.screenshot("Toolbar.test");
    },
);
