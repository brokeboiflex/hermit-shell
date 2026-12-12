import { expect, it } from "vitest";
import { Icon, iconNames } from "./Icon";
import { createRenderer } from "./testing";
import "./styles.css";
const SIZES = [12, 14, 16, 18, 20] as const;
/*
 * Icon draws each curated name as its lucide-react glyph: an SVG whose box is
 * the size it is given (16 by default), which takes its colour from its
 * owner's text unless told otherwise, and which is hidden from assistive
 * technology unless it is named. Every name must paint real ink.
 */
it("holds Icon box geometry, naming, and colour across sizes", async () => {
    const view = createRenderer();
    for (const size of SIZES) {
        view.render(
            () => (
                <div data-testid={`icon-size-${size}`} style={{ display: "flex" }}>
                    <Icon name="inbox" size={size} />
                </div>
            ),
            { width: 44, height: 44, padding: 12 },
        );
    }
    view.render(
        () => (
            <div data-testid="icon-default" style={{ display: "flex" }}>
                <Icon name="check" />
            </div>
        ),
        { width: 44, height: 44, padding: 12 },
    );
    view.render(
        () => (
            <div data-testid="icon-squeezed" style={{ display: "flex", width: 4 }}>
                <Icon name="branch" size={20} />
            </div>
        ),
        { width: 44, height: 44, padding: 12 },
    );
    view.render(
        () => (
            <div data-testid="icon-inherit" style={{ display: "flex", color: "#8e8e93" }}>
                <Icon name="bell" size={20} />
            </div>
        ),
        { width: 44, height: 44, padding: 12 },
    );
    view.render(
        () => (
            <div data-testid="icon-colored" style={{ display: "flex", color: "#8e8e93" }}>
                <Icon name="bell" size={20} color="#007aff" aria-label="Notifications" />
            </div>
        ),
        { width: 44, height: 44, padding: 12 },
    );
    await view.ready();
    for (const size of SIZES) {
        const icon = view.$(`[data-testid="icon-size-${size}"] [data-happy-desktop-ui="icon"]`);
        expect(icon.element.tagName.toLowerCase(), `icon ${size} element`).toBe("svg");
        expect(icon.bounds(), `icon ${size} box`).toEqual({
            x: 12,
            y: 12,
            width: size,
            height: size,
        });
    }
    const fallback = view.$('[data-testid="icon-default"] [data-happy-desktop-ui="icon"]');
    expect(fallback.bounds()).toEqual({ x: 12, y: 12, width: 16, height: 16 });
    expect(fallback.element.getAttribute("aria-hidden")).toBe("true");
    expect(fallback.element.getAttribute("role")).toBeNull();
    expect(fallback.element.getAttribute("data-name")).toBe("check");
    // A glyph keeps its whole box in a row too narrow for it.
    expect(
        view.$('[data-testid="icon-squeezed"] [data-happy-desktop-ui="icon"]').bounds().width,
    ).toBe(20);
    // It draws in its owner's colour unless given its own.
    const inherit = view.$('[data-testid="icon-inherit"] [data-happy-desktop-ui="icon"]');
    expect(inherit.computedStyle("color")).toBe("rgb(142, 142, 147)");
    expect(inherit.element.getAttribute("stroke")).toBe("currentColor");
    const colored = view.$('[data-testid="icon-colored"] [data-happy-desktop-ui="icon"]');
    expect(colored.element.getAttribute("stroke")).toBe("#007aff");
    expect(colored.element.getAttribute("aria-label")).toBe("Notifications");
    expect(colored.element.getAttribute("role")).toBe("img");
    expect(colored.element.getAttribute("aria-hidden")).toBeNull();
});
it("paints real ink for every curated glyph in its box", async () => {
    const size = 20;
    const columns = 8;
    const gap = 12;
    const rows = Math.ceil(iconNames.length / columns);
    const view = createRenderer().render(
        () => (
            <div
                data-testid="icon-sheet"
                style={{
                    alignItems: "flex-start",
                    color: "#111111",
                    background: "#ffffff",
                    display: "flex",
                    flexWrap: "wrap",
                    gap: `${gap}px`,
                    width: `${columns * size + (columns - 1) * gap}px`,
                }}
            >
                {iconNames.map((name) => (
                    <Icon key={name} name={name} size={size} />
                ))}
            </div>
        ),
        {
            height: rows * size + (rows - 1) * gap + 24,
            padding: 12,
            width: columns * size + (columns - 1) * gap + 24,
        },
    );
    await view.ready();
    const parts = iconNames.map((name) => view.$(`[data-name="${name}"]`));
    const metrics = await view.visibleMetrics(parts);
    for (const [index, name] of iconNames.entries()) {
        const part = parts[index]!;
        const visible = metrics.get(part)!;
        /* A blank capture means the font never loaded or the codepoint is wrong. */
        expect(visible.pixelCount, `${name} ink`).toBeGreaterThan(0);
        expect(part.bounds().width, `${name} box`).toBe(size);
        expect(part.bounds().height, `${name} box`).toBe(size);
        expect(part.element.getAttribute("data-happy-desktop-ui")).toBe("icon");
    }
    await view.screenshot("Icon.test");
});
