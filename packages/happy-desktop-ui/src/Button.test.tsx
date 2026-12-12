import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { Button, type ButtonVariant } from "./Button";
import { createRenderer } from "./testing";

/* Realistic Relay labels: ascender-only, descender-heavy, and mixed ink. */
const variantLabels: Record<ButtonVariant, string> = {
    primary: "Approve & merge",
    secondary: "Request changes",
    ghost: "Dismiss",
    danger: "Delete run",
    success: "Review diff",
};

const sizes = ["small", "medium", "large"] as const;
const variants = ["primary", "secondary", "ghost", "danger", "success"] as const;

/* The label's own words: the button's text node, wherever its icon sits. */
function labelBox(button: Element) {
    const range = document.createRange();
    const text = [...button.childNodes].find(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    );
    if (!text) throw new Error("Button has no label text.");
    range.selectNodeContents(text);
    return range.getBoundingClientRect();
}

it("draws every size and variant as a stock Button with its label centred", async () => {
    const view = createRenderer();

    for (const size of sizes) {
        view.render(
            () => (
                <div style={{ display: "flex", gap: "12px" }}>
                    {variants.map((variant) => (
                        <Button
                            data-testid={`${size}-${variant}`}
                            key={variant}
                            size={size}
                            variant={variant}
                        >
                            {variantLabels[variant]}
                        </Button>
                    ))}
                </div>
            ),
            { width: 1000, height: 64, padding: 12 },
        );
    }
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <Button data-testid="button-fixed" width={128}>
                    Button
                </Button>
                <Button data-testid="button-full" fullWidth>
                    Full width
                </Button>
            </div>
        ),
        { width: 300, height: 120, padding: 14 },
    );
    await view.ready();

    const heights = new Map<string, number>();
    for (const size of sizes) {
        for (const variant of variants) {
            const id = `${size}-${variant}`;
            const button = view.$(`[data-testid="${id}"]`);
            expect(button.element.tagName, id).toBe("BUTTON");
            expect(button.element.getAttribute("type"), id).toBe("button");
            expect(button.element.getAttribute("data-slot"), id).toBe("button");
            expect(button.element.textContent, id).toBe(variantLabels[variant]);
            // One height per size, whatever the variant.
            const height = button.bounds().height;
            expect(heights.get(size) ?? height, `${id} height`).toBe(height);
            heights.set(size, height);
            // The label is centred in its button on both axes.
            const box = button.element.getBoundingClientRect();
            const label = labelBox(button.element);
            expect(
                Math.abs(label.left - box.x - (box.x + box.width - label.right)),
                `${id} horizontal centring`,
            ).toBeLessThanOrEqual(1);
            expect(
                Math.abs(label.top - box.y - (box.y + box.height - label.bottom)),
                `${id} vertical centring`,
            ).toBeLessThanOrEqual(1);
            expect((await button.visibleMetrics()).pixelCount, `${id} ink`).toBeGreaterThan(0);
        }
    }
    // Sizes step up.
    expect(heights.get("small")!).toBeLessThan(heights.get("medium")!);
    expect(heights.get("medium")!).toBeLessThan(heights.get("large")!);

    // Fixed width: the label centres inside the forced 128px box.
    const fixed = view.$('[data-testid="button-fixed"]');
    expect(fixed.bounds().width).toBe(128);
    const fixedBox = fixed.element.getBoundingClientRect();
    const fixedLabel = labelBox(fixed.element);
    expect(
        Math.abs(fixedLabel.left - fixedBox.x - (fixedBox.right - fixedLabel.right)),
    ).toBeLessThanOrEqual(1);

    // Full width fills the surface (300 - 2 × 14 padding).
    expect(view.$('[data-testid="button-full"]').bounds().width).toBe(272);

    await view.screenshot("Button.test");
}, 120_000);

it("holds Button icon forms and disabled state with correctly boxed glyphs", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                <Button data-testid="lead-small" icon="plus" size="small" variant="secondary">
                    New task
                </Button>
                <Button data-testid="lead-medium" icon="plus" size="medium">
                    New task
                </Button>
                <Button data-testid="lead-large" icon="check" size="large" variant="success">
                    Approve run
                </Button>
            </div>
        ),
        { width: 420, height: 68, padding: 12 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                <Button data-testid="plain-small" size="small" variant="secondary">
                    New task
                </Button>
                <Button data-testid="plain-medium" size="medium">
                    New task
                </Button>
                <Button data-testid="plain-large" size="large" variant="success">
                    Approve run
                </Button>
            </div>
        ),
        { width: 420, height: 68, padding: 12 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
                <Button
                    aria-label="Add small"
                    data-testid="io-plus-small"
                    icon="plus"
                    iconOnly
                    size="small"
                    variant="secondary"
                />
                <Button
                    aria-label="Add medium"
                    data-testid="io-plus-medium"
                    icon="plus"
                    iconOnly
                    size="medium"
                    variant="secondary"
                />
                <Button
                    aria-label="Add large"
                    data-testid="io-plus-large"
                    icon="plus"
                    iconOnly
                    size="large"
                    variant="secondary"
                />
                <Button
                    aria-label="Approve"
                    data-testid="io-check-medium"
                    icon="check"
                    iconOnly
                    size="medium"
                    variant="success"
                />
                <Button
                    aria-label="Settings"
                    data-testid="io-settings-medium"
                    icon="settings"
                    iconOnly
                    size="medium"
                    variant="ghost"
                />
            </div>
        ),
        { width: 300, height: 68, padding: 12 },
    );
    view.render(
        () => (
            <Button data-testid="button-disabled" disabled>
                Disabled
            </Button>
        ),
        { width: 240, height: 60, padding: 12 },
    );
    await view.ready();

    // Leading icon: marked inline-start, before the label, vertically centred,
    // painting; the button is the same height as its plain twin.
    for (const size of sizes) {
        const id = `lead-${size}`;
        const button = view.$(`[data-testid="${id}"]`);
        const icon = view.$(`[data-testid="${id}"] [data-happy-desktop-ui="icon"]`);
        expect(icon.element.getAttribute("data-icon"), id).toBe("inline-start");
        const box = button.element.getBoundingClientRect();
        const iconBox = icon.element.getBoundingClientRect();
        const label = labelBox(button.element);
        expect(iconBox.x + iconBox.width, `${id} icon leads`).toBeLessThanOrEqual(label.left);
        expect(
            Math.abs(iconBox.y + iconBox.height / 2 - (box.y + box.height / 2)),
            `${id} icon centring`,
        ).toBeLessThanOrEqual(0.5);
        expect((await icon.visibleMetrics()).pixelCount, `${id} glyph paints`).toBeGreaterThan(0);
        expect(box.height, `${id} height`).toBe(
            view.$(`[data-testid="plain-${size}"]`).bounds().height,
        );
    }

    // Icon-only squares: as tall as the size's labelled button, the glyph
    // centred in the square, the name on the button.
    const squares = [
        ["io-plus-small", "small"],
        ["io-plus-medium", "medium"],
        ["io-plus-large", "large"],
        ["io-check-medium", "medium"],
        ["io-settings-medium", "medium"],
    ] as const;
    for (const [id, size] of squares) {
        const button = view.$(`[data-testid="${id}"]`);
        const bounds = button.bounds();
        expect(bounds.width, id).toBe(bounds.height);
        expect(bounds.height, id).toBe(view.$(`[data-testid="plain-${size}"]`).bounds().height);
        expect(button.element.textContent, id).toBe("");
        const icon = view.$(`[data-testid="${id}"] [data-happy-desktop-ui="icon"]`);
        const iconBounds = icon.bounds();
        expect(
            Math.abs(iconBounds.x + iconBounds.width / 2 - (bounds.x + bounds.width / 2)),
            `${id} glyph box horizontal centring`,
        ).toBeLessThanOrEqual(0.5);
        expect(
            Math.abs(iconBounds.y + iconBounds.height / 2 - (bounds.y + bounds.height / 2)),
            `${id} glyph box vertical centring`,
        ).toBeLessThanOrEqual(0.5);
        expect((await icon.visibleMetrics()).pixelCount, `${id} glyph paints`).toBeGreaterThan(0);
    }
    expect(view.$('[data-testid="io-plus-small"]').element.getAttribute("aria-label")).toBe(
        "Add small",
    );

    // Disabled: the control is disabled and dimmed.
    const disabled = view.$('[data-testid="button-disabled"]');
    expect((disabled.element as HTMLButtonElement).disabled).toBe(true);
    expect(Number(disabled.computedStyle("opacity"))).toBeLessThan(1);

    await view.screenshot("Button.variants.test");
}, 120_000);
