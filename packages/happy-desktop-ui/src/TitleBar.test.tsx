import "./styles.css";
import { expect, it } from "vitest";
import { page, server } from "vitest/browser";
import { Button } from "./Button";
import { commandShortcut } from "./keyboardShortcut";
import { createRenderer } from "./testing";
import { SearchField, TitleBar, WindowDragRegion } from "./TitleBar";

/*
 * The title bar is desktop window chrome, so this suite verifies it at the
 * reference 1360px window width. The viewport is pinned explicitly so the
 * fixtures (and the element captures optical assertions depend on) can never
 * be clipped by a viewport another test file left behind.
 */
async function pinViewport() {
    await page.viewport(1600, 1600);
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

/* The computed border colour a theme token resolves to on this page. */
function tokenBorder(token: string): string {
    const probe = document.createElement("span");
    probe.style.border = `1px solid var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).borderTopColor;
    probe.remove();
    return color;
}

function appRegion(style: (property: string) => string) {
    const unprefixed = style("app-region");
    return unprefixed === "" ? style("-webkit-app-region") : unprefixed;
}

function userSelect(style: (property: string) => string) {
    const unprefixed = style("user-select");
    return unprefixed === "" ? style("-webkit-user-select") : unprefixed;
}

it("holds TitleBar geometry: 56px contract, grid lanes, drag chrome", async () => {
    await pinViewport();
    const view = createRenderer();

    view.render(
        () => (
            <TitleBar
                leading={<span data-testid="crumb">Acme Studio</span>}
                onSearchChange={() => {}}
                searchPlaceholder="Search messages, issues, runs…"
                searchValue=""
                trailing={
                    <Button
                        aria-label="History"
                        data-testid="trail-btn"
                        icon="clock"
                        iconOnly
                        size="small"
                        variant="ghost"
                    />
                }
            />
        ),
        { width: 1360, height: 56 },
    );
    view.render(
        () => (
            <TitleBar
                onSearchChange={() => {}}
                searchValue=""
                showWindowControls
                trailing={<span data-testid="trail-mark">SK</span>}
            />
        ),
        { width: 640, height: 56 },
    );
    await view.ready();

    /* ---- Bar contract ------------------------------------------------- */

    const bar = view
        .$('[data-testid="crumb"]')
        .element.closest("[data-happy-desktop-ui='title-bar']")!;
    const root = view.$('[data-happy-desktop-ui="title-bar"]:not([data-window-controls])');
    expect(root.element).toBe(bar);
    expect(root.element.tagName).toBe("HEADER");
    expect(root.bounds()).toEqual({ x: 0, y: 0, width: 1360, height: 56 });
    expect(
        root.computedStyles([
            "background-color",
            "border-bottom-width",
            "border-top-width",
            "box-sizing",
            "column-gap",
            "display",
            "height",
            "padding-bottom",
            "padding-left",
            "padding-right",
            "padding-top",
        ]),
    ).toEqual({
        // Transparent chrome over the window backdrop; no bottom hairline —
        // the title bar reads as one frame with the rail.
        "background-color": "rgba(0, 0, 0, 0)",
        "border-bottom-width": "0px",
        "border-top-width": "0px",
        "box-sizing": "border-box",
        "column-gap": "12px",
        // Three flex lanes: 1fr | 0 1 420px | 1fr. At 1360 the sides resolve to
        // 446px each (1360 - 24 padding - 24 gaps - 420 center = 892 → 446),
        // proven by the leading/center/trailing bounds asserted below.
        display: "flex",
        height: "56px",
        "padding-bottom": "0px",
        "padding-left": "12px",
        "padding-right": "12px",
        "padding-top": "0px",
    });
    /* Bare slotted text gets one deterministic line: the stock text-sm line
       height rather than each engine's `line-height: normal` guess. */
    expect(root.computedStyle("line-height")).not.toBe("normal");

    const leading = view.$(
        '[data-happy-desktop-ui="title-bar"]:not([data-window-controls]) [data-happy-desktop-ui="title-bar-leading"]',
    );
    const trailing = view.$(
        '[data-happy-desktop-ui="title-bar"]:not([data-window-controls]) [data-happy-desktop-ui="title-bar-trailing"]',
    );
    expect(leading.bounds()).toEqual({ x: 12, y: 0, width: 446, height: 56 });
    expect(trailing.bounds()).toEqual({ x: 902, y: 0, width: 446, height: 56 });

    /* Bare slotted crumb text: the bar's fixed line makes its box
       deterministic, and the lane centres that box exactly on y 28. "Acme
       Studio" is a word label (asymmetric ink), so line-box symmetry is
       asserted exactly and the ink centroid only at the 0.75px audit
       ceiling. */
    const crumb = view.$('[data-testid="crumb"]');
    expect(crumb.offsets().top + crumb.bounds().height / 2).toBe(28); // lane center
    const crumbInk = await crumb.visibleMetrics();
    expect(crumbInk.pixelCount).toBeGreaterThan(0);
    expect(
        Math.abs(crumbInk.center.y + crumb.bounds().y - 28),
        "crumb ink optical y",
    ).toBeLessThanOrEqual(0.75);

    /* Trailing content right-aligns against the 12px edge padding. */
    const trailButton = view.$('[data-testid="trail-btn"]');
    expect(trailButton.bounds().x + trailButton.bounds().width).toBe(1348);
    expect(trailButton.bounds().y + trailButton.bounds().height / 2).toBe(28); // centred in the lane
    expect((await trailButton.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Centered SearchField ----------------------------------------- */

    const field = view.$(
        '[data-happy-desktop-ui="title-bar"]:not([data-window-controls]) [data-happy-desktop-ui="search-field"]',
    );
    expect(field.bounds()).toEqual({ x: 470, y: 12, width: 420, height: 32 });
    const input = view.$(
        '[data-happy-desktop-ui="title-bar"]:not([data-window-controls]) [data-happy-desktop-ui="search-field-input"]',
    );
    expect(input.element.getAttribute("placeholder")).toBe("Search messages, issues, runs…");
    expect(input.element.getAttribute("aria-label")).toBe("Search messages, issues, runs…");

    /* ---- Drag regions (Chromium exposes app-region) -------------------- */

    if (server.browser === "chromium") {
        expect(appRegion((p) => root.computedStyle(p))).toBe("drag");
        expect(appRegion((p) => field.computedStyle(p))).toBe("no-drag");
        expect(appRegion((p) => trailButton.computedStyle(p))).toBe("no-drag");
    }

    /* ---- Traffic-light inset variant ----------------------------------- */

    const insetRoot = view.$('[data-happy-desktop-ui="title-bar"][data-window-controls]');
    expect(insetRoot.bounds()).toEqual({ x: 0, y: 0, width: 640, height: 56 });
    expect(insetRoot.computedStyle("padding-left")).toBe("0px");
    /* 640 - 12 right padding - 24 gaps - 420 center = 184 → 92 per side. The
       flex lanes resolve to those widths (leading at x 0, trailing ending at the
       12px right pad), with the 420px center between them. */
    const insetLeading = view.$(
        '[data-happy-desktop-ui="title-bar"][data-window-controls] [data-happy-desktop-ui="title-bar-leading"]',
    );
    const insetCenter = view.$(
        '[data-happy-desktop-ui="title-bar"][data-window-controls] [data-happy-desktop-ui="title-bar-center"]',
    );
    const insetTrailing = view.$(
        '[data-happy-desktop-ui="title-bar"][data-window-controls] [data-happy-desktop-ui="title-bar-trailing"]',
    );
    expect(insetLeading.bounds()).toMatchObject({ x: 0, width: 92 });
    expect(insetCenter.bounds()).toMatchObject({ x: 104, width: 420 });
    expect(insetTrailing.bounds()).toMatchObject({ x: 536, width: 92 });

    const controls = view.$('[data-happy-desktop-ui="title-bar-controls"]');
    expect(controls.bounds()).toEqual({ x: 0, y: 0, width: 78, height: 56 });
    expect(controls.element.getAttribute("aria-hidden")).toBe("true");
    if (server.browser === "chromium") {
        /* The reserved traffic-light strip must stay draggable: nothing on it
           or around it opts out of the header's drag region. */
        for (
            let node: Element | null = controls.element;
            node && node !== insetRoot.element;
            node = node.parentElement
        )
            expect(appRegion((p) => getComputedStyle(node!).getPropertyValue(p))).not.toBe(
                "no-drag",
            );
        expect(appRegion((p) => insetRoot.computedStyle(p))).toBe("drag");
    }

    const insetField = view.$(
        '[data-happy-desktop-ui="title-bar"][data-window-controls] [data-happy-desktop-ui="search-field"]',
    );
    expect(insetField.bounds()).toEqual({ x: 104, y: 12, width: 420, height: 32 });

    /* Bare slotted text centers in the inset trailing lane the same way.
       "SK" is all-caps ink (baseline to cap height), so its centroid rides
       high of the box center by nature, inside the audit ceiling. */
    const trailMark = view.$('[data-testid="trail-mark"]');
    expect(trailMark.offsets().top + trailMark.bounds().height / 2).toBe(28);
    const trailInk = await trailMark.visibleMetrics();
    expect(trailInk.pixelCount).toBeGreaterThan(0);
    expect(
        Math.abs(trailInk.center.y + trailMark.bounds().y - 28),
        "trail mark ink optical y",
    ).toBeLessThanOrEqual(0.75);

    await view.screenshot("TitleBar.test");
});

it("holds a transparent 56px drag overlay for full-window authentication states", async () => {
    await pinViewport();
    const view = createRenderer();

    view.render(
        () => (
            <div
                data-testid="auth-surface"
                style={{
                    background: "#f5f5f5",
                    height: "120px",
                    position: "relative",
                    width: "720px",
                }}
            >
                <WindowDragRegion data-testid="auth-drag" />
            </div>
        ),
        { width: 720, height: 120 },
    );
    await view.ready();

    const surface = view.$('[data-testid="auth-surface"]');
    const drag = view.$('[data-testid="auth-drag"]');
    expect(surface.bounds()).toEqual({ x: 0, y: 0, width: 720, height: 120 });
    expect(drag.bounds()).toEqual({ x: 0, y: 0, width: 720, height: 56 });
    expect(drag.element.getAttribute("aria-hidden")).toBe("true");
    expect(
        drag.computedStyles([
            "background-color",
            "box-sizing",
            "height",
            "left",
            "position",
            "top",
            "width",
            "z-index",
        ]),
    ).toEqual({
        "background-color": "rgba(0, 0, 0, 0)",
        "box-sizing": "border-box",
        height: "56px",
        left: "0px",
        position: "absolute",
        top: "0px",
        width: "720px",
        "z-index": "1",
    });
    expect(userSelect((property) => drag.computedStyle(property))).toBe("none");
    if (server.browser === "chromium") {
        expect(appRegion((property) => drag.computedStyle(property))).toBe("drag");
    }

    await view.screenshot("WindowDragRegion.test");
});

it("holds SearchField geometry, colors, and optical centering", async () => {
    await pinViewport();
    const view = createRenderer();

    const well = (width: number): Record<string, string> => ({
        background: "#ffffff",
        boxSizing: "border-box",
        height: "100%",
        padding: "12px",
        width: `${width}px`,
    });
    view.render(
        () => (
            <div data-testid="fixed" style={well(444)}>
                <SearchField onChange={() => {}} value="ENG-482" width={420} />
            </div>
        ),
        { width: 444, height: 50 },
    );
    view.render(
        () => (
            <div data-testid="fluid" style={well(260)}>
                <SearchField
                    onChange={() => {}}
                    placeholder="Search runs…"
                    shortcutHint="⇧⌘P"
                    value=""
                />
            </div>
        ),
        { width: 260, height: 50 },
    );
    /* Parity pair: the same descender-heavy string once as the placeholder
       and once as the committed value, to prove the placeholder pipeline
       paints on the same baseline as real input text. Both fields share one
       surface row so their baselines sit at the same absolute device-pixel
       phase — otherwise per-row baseline snapping would leak into the
       comparison. */
    view.render(
        () => (
            <div style={{ ...well(884), display: "flex", gap: "20px" }}>
                <div data-testid="pair-ph">
                    <SearchField
                        onChange={() => {}}
                        placeholder="Search messages, issues, runs…"
                        value=""
                        width={420}
                    />
                </div>
                <div data-testid="pair-val">
                    <SearchField
                        onChange={() => {}}
                        value="Search messages, issues, runs…"
                        width={420}
                    />
                </div>
            </div>
        ),
        { width: 884, height: 50 },
    );
    await view.ready();

    /* ---- Fixed-width field --------------------------------------------- */

    const field = view.$('[data-testid="fixed"] [data-happy-desktop-ui="search-field"]');
    expect(field.bounds()).toEqual({ x: 12, y: 12, width: 420, height: 32 });
    const group = view.$('[data-testid="fixed"] [data-slot="input-group"]');
    expect(group.bounds()).toEqual(field.bounds());
    expect(group.computedStyle("border-top-color")).toBe(tokenBorder("--input"));

    /* Leading search icon: inside the field's leading edge, on its 16px
       middle line, in the muted colour, and painted. */
    const iconGlyph = view.$(
        '[data-testid="fixed"] [data-happy-desktop-ui="search-field-icon"] svg',
    );
    const iconBounds = iconGlyph.bounds();
    expect(iconBounds.x).toBeGreaterThan(field.bounds().x);
    expect(iconBounds.y + iconBounds.height / 2 - field.bounds().y).toBe(16);
    expect(iconGlyph.computedStyle("color")).toBe(tokenColor("--muted-foreground"));
    expect((await iconGlyph.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* A real input after the icon, in the foreground colour. */
    const input = view.$('[data-testid="fixed"] [data-happy-desktop-ui="search-field-input"]');
    expect(input.element.tagName).toBe("INPUT");
    expect((input.element as HTMLInputElement).value).toBe("ENG-482");
    expect(input.bounds().x).toBeGreaterThanOrEqual(iconBounds.x + iconBounds.width);
    expect(input.computedStyle("color")).toBe(tokenColor("--foreground"));
    /* Vertical-only centroid: input text is left-aligned by design, so the
       horizontal centroid is meaningless. Caps/digits content is vertically
       symmetric about the field's 16px middle line. */
    const inputVisible = await input.visibleMetrics();
    expect(inputVisible.pixelCount).toBeGreaterThan(0);
    expect(
        Math.abs(inputVisible.center.y + (input.bounds().y - field.bounds().y) - 16),
        "value text optical y",
    ).toBeLessThanOrEqual(0.75);

    /* Trailing shortcut: a stock Kbd at the trailing edge, on the middle line,
       after the input. */
    const cap = view.$('[data-testid="fixed"] [data-happy-desktop-ui="key-cap"]');
    expect(cap.element.getAttribute("data-slot")).toBe("kbd");
    expect(cap.element.textContent).toBe(commandShortcut("k").caps);
    expect(cap.bounds().y + cap.bounds().height / 2 - field.bounds().y).toBe(16);
    expect(
        field.bounds().x + field.bounds().width - (cap.bounds().x + cap.bounds().width),
    ).toBeLessThan(12);
    expect(cap.bounds().x).toBeGreaterThanOrEqual(input.bounds().x + input.bounds().width);
    expect((await cap.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Fluid field, custom hint, painted placeholder ------------------ */

    const fluid = view.$('[data-testid="fluid"] [data-happy-desktop-ui="search-field"]');
    expect(fluid.bounds()).toEqual({ x: 12, y: 12, width: 236, height: 32 });
    expect(
        view.$('[data-testid="fluid"] [data-happy-desktop-ui="key-cap"]').element.textContent,
    ).toBe("⇧⌘P");
    const placeholderInput = view.$(
        '[data-testid="fluid"] [data-happy-desktop-ui="search-field-input"]',
    );
    expect(placeholderInput.element.getAttribute("placeholder")).toBe("Search runs…");
    expect(placeholderInput.element.getAttribute("aria-label")).toBe("Search runs…");
    expect((await placeholderInput.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Placeholder baseline parity ------------------------------------ */

    /* The placeholder string is a word label with descenders and low
       punctuation, so its ink centroid sits naturally below the box center —
       that is typographically correct, not drift. The honest assertion is
       parity: the placeholder must paint on exactly the same baseline as the
       identical committed value. */
    const pairPh = view.$('[data-testid="pair-ph"] [data-happy-desktop-ui="search-field-input"]');
    const pairVal = view.$('[data-testid="pair-val"] [data-happy-desktop-ui="search-field-input"]');
    const pairPhInk = await pairPh.visibleMetrics();
    const pairValInk = await pairVal.visibleMetrics();
    expect(pairPhInk.pixelCount).toBeGreaterThan(0);
    expect(pairValInk.pixelCount).toBeGreaterThan(0);
    expect(
        Math.abs(
            pairPhInk.center.y + pairPh.bounds().y - (pairValInk.center.y + pairVal.bounds().y),
        ),
        "placeholder vs value baseline parity",
    ).toBeLessThanOrEqual(0.4);

    await view.screenshot("SearchField.test");
});

it("holds SearchField focus treatment and long-content truncation", async () => {
    await pinViewport();
    const view = createRenderer();

    const well = (width: number): Record<string, string> => ({
        background: "#ffffff",
        boxSizing: "border-box",
        height: "100%",
        padding: "12px",
        width: `${width}px`,
    });
    view.render(
        () => (
            <div data-testid="focus" style={well(444)}>
                <SearchField
                    onChange={() => {}}
                    placeholder="Search messages, issues, runs…"
                    value=""
                    width={420}
                />
            </div>
        ),
        { width: 444, height: 50 },
    );
    /* Long committed value in a narrow field: the input must truncate. */
    view.render(
        () => (
            <div data-testid="long-value" style={well(224)}>
                <SearchField
                    onChange={() => {}}
                    value="Umbrella incident retrospective action items for Q3"
                    width={200}
                />
            </div>
        ),
        { width: 224, height: 50 },
    );
    /* Long placeholder in the same narrow field. */
    view.render(
        () => (
            <div data-testid="long-ph" style={well(224)}>
                <SearchField
                    onChange={() => {}}
                    placeholder="Search every message, issue, agent run, and document…"
                    value=""
                    width={200}
                />
            </div>
        ),
        { width: 224, height: 50 },
    );
    await view.ready();

    /* ---- Focused state --------------------------------------------------- */

    const field = view.$('[data-testid="focus"] [data-happy-desktop-ui="search-field"]');
    const group = view.$('[data-testid="focus"] [data-slot="input-group"]');
    const input = view.$('[data-testid="focus"] [data-happy-desktop-ui="search-field-input"]');
    /* Resting border first… */
    expect(group.computedStyle("border-top-color")).toBe(tokenBorder("--input"));

    (input.element as HTMLInputElement).focus();
    /* Keep the regenerated baseline PNG caret-blink-proof. */
    (input.element as HTMLInputElement).style.caretColor = "transparent";
    /* Outlast the colour transition before reading styles. */
    await new Promise<void>((resolve) => setTimeout(resolve, 250));

    expect(document.activeElement).toBe(input.element);
    /* Focus paints the ring colour on the border… */
    expect(group.computedStyle("border-top-color")).toBe(tokenBorder("--ring"));
    /* …and is paint-only: geometry must not shift. */
    expect(field.bounds()).toEqual({ x: 12, y: 12, width: 420, height: 32 });
    expect((await input.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    await view.screenshot("SearchField.focus");
    (input.element as HTMLInputElement).blur();
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    expect(group.computedStyle("border-top-color")).toBe(tokenBorder("--input"));

    /* ---- Long value truncates inside the 200px field --------------------- */

    const longField = view.$('[data-testid="long-value"] [data-happy-desktop-ui="search-field"]');
    const longInput = view.$(
        '[data-testid="long-value"] [data-happy-desktop-ui="search-field-input"]',
    );
    const longCap = view.$('[data-testid="long-value"] [data-happy-desktop-ui="key-cap"]');
    expect(longField.bounds()).toEqual({ x: 12, y: 12, width: 200, height: 32 });
    expect(longInput.computedStyle("min-width")).toBe("0px");
    /* The overflow is real: layout clips the value instead of growing. */
    expect(longInput.element.scrollWidth).toBeGreaterThan(longInput.element.clientWidth);
    /* …and the trailing Kbd keeps its full size, after the input. */
    expect(longCap.bounds().width).toBeGreaterThan(20);
    expect(longCap.bounds().x).toBeGreaterThanOrEqual(
        longInput.bounds().x + longInput.bounds().width,
    );
    expect(longCap.bounds().x + longCap.bounds().width).toBeLessThanOrEqual(
        longField.bounds().x + longField.bounds().width,
    );
    expect((await longInput.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Long placeholder stays inside the same envelope ------------------ */

    const phField = view.$('[data-testid="long-ph"] [data-happy-desktop-ui="search-field"]');
    const phInput = view.$('[data-testid="long-ph"] [data-happy-desktop-ui="search-field-input"]');
    expect(phField.bounds()).toEqual({ x: 12, y: 12, width: 200, height: 32 });
    expect(
        phInput.bounds().x + phInput.bounds().width,
        "input stays left of the key cap",
    ).toBeLessThanOrEqual(
        view.$('[data-testid="long-ph"] [data-happy-desktop-ui="key-cap"]').bounds().x,
    );
    expect((await phInput.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    await view.screenshot("SearchField.truncation");
});

it("reports SearchField input and submit through callbacks", async () => {
    await pinViewport();
    const changes: string[] = [];
    const submits: string[] = [];
    const view = createRenderer().render(
        () => (
            <div style={{ background: "#ffffff", padding: "12px" }}>
                <SearchField
                    onChange={(value) => changes.push(value)}
                    onSubmit={(value) => submits.push(value)}
                    value=""
                    width={300}
                />
            </div>
        ),
        { width: 324, height: 50 },
    );
    await view.ready();

    const input = view.$('[data-happy-desktop-ui="search-field-input"]')
        .element as HTMLInputElement;
    /* Editable wells accept typing. */
    expect(input.readOnly).toBe(false);
    input.value = "deploy checklist";
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    expect(changes).toEqual(["deploy checklist"]);

    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }));
    expect(submits).toEqual(["deploy checklist"]);

    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "a" }));
    expect(submits).toEqual(["deploy checklist"]);
});

it("opens as a read-only well through click and Enter/Space in opener mode", async () => {
    await pinViewport();
    const opens: number[] = [];
    const changes: string[] = [];
    const view = createRenderer().render(
        () => (
            <div style={{ background: "#ffffff", padding: "12px" }}>
                <SearchField
                    onOpen={() => opens.push(1)}
                    placeholder="Search Happy Place…"
                    value="ENG-482"
                    width={300}
                />
            </div>
        ),
        { width: 324, height: 50 },
    );
    await view.ready();

    const input = view.$('[data-happy-desktop-ui="search-field-input"]')
        .element as HTMLInputElement;
    /* An opener well is read-only chrome — it displays the value but never edits. */
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe("ENG-482");

    /* Click opens; input events never leak a change (there is no onChange). */
    input.click();
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    expect(opens).toEqual([1]);
    expect(changes).toEqual([]);

    /* Enter and Space open; other keys do not. */
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }));
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: " " }));
    expect(opens).toEqual([1, 1, 1]);
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "a" }));
    expect(opens).toEqual([1, 1, 1]);
});
