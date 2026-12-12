import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { FormRow } from "./FormRow";
import { createRenderer } from "./testing";
type Renderer = ReturnType<typeof createRenderer>;
/* A left-aligned word label paints asymmetric ink, so its centroid is not
 * chased. Instead assert the capture is non-blank and unclipped inside its own
 * box: a truncated or empty render then fails loudly. */
async function assertLegibleUnclipped(view: Renderer, selector: string) {
    const el = view.$(selector);
    const visible = await el.visibleMetrics();
    const box = el.bounds();
    expect(visible.pixelCount, `${selector} paints no pixels`).toBeGreaterThan(0);
    expect(visible.bounds.x, `${selector} ink clipped at left`).toBeGreaterThanOrEqual(0);
    expect(visible.bounds.y, `${selector} ink clipped at top`).toBeGreaterThanOrEqual(0);
    expect(
        visible.bounds.x + visible.bounds.width,
        `${selector} ink clipped at right`,
    ).toBeLessThanOrEqual(box.width);
    expect(
        visible.bounds.y + visible.bounds.height,
        `${selector} ink clipped at bottom`,
    ).toBeLessThanOrEqual(box.height);
}
it("lays out the label and description beside or above the control, aligned as asked", async () => {
    const view = createRenderer();
    // Inline, label + description, control right-aligned in a fixed 420px row.
    view.render(
        () => (
            <FormRow
                control={
                    <Button data-testid="inline-control" size="medium" variant="secondary">
                        Change
                    </Button>
                }
                data-testid="inline"
                description="Applies across every workspace"
                htmlFor="appearance"
                label="Appearance"
                style={{ width: "420px" }}
            />
        ),
        { width: 460, height: 105, padding: 20 },
    );
    // Inline, label only, icon-only control — the 28px square control case.
    view.render(
        () => (
            <FormRow
                control={
                    <Button
                        aria-label="Edit"
                        data-testid="plain-control"
                        icon="plus"
                        iconOnly
                        size="small"
                        variant="secondary"
                    />
                }
                data-testid="plain"
                label="Display name"
                style={{ width: "420px" }}
            />
        ),
        { width: 460, height: 92, padding: 20 },
    );
    // Stacked, align start — control drops below the text on its own line.
    view.render(
        () => (
            <FormRow
                align="start"
                control={
                    <Button
                        data-testid="stacked-control"
                        size="medium"
                        variant="secondary"
                        width={220}
                    >
                        Upload a new avatar
                    </Button>
                }
                data-testid="stacked"
                description="PNG or JPG, at least 256×256 pixels"
                label="Profile photo"
                layout="stacked"
                style={{ width: "420px" }}
            />
        ),
        { width: 460, height: 160, padding: 20 },
    );
    // Inline vertical-align contract: a short 18px control (Badge) against the
    // 40px label+description text block. align=center centers the control in
    // the block; align=start pins it to the first (label) line. Both cases keep
    // single-line descriptions so the block stays exactly 40px in every engine.
    view.render(
        () => (
            <div style={{ display: "grid", width: "420px", rowGap: "16px" }}>
                <FormRow
                    align="center"
                    control={<Badge label="PRO" variant="accent" />}
                    data-testid="align-center"
                    description="Billed to the workspace"
                    label="Plan"
                />
                <FormRow
                    align="start"
                    control={<Badge label="ADMIN" variant="success" />}
                    data-testid="align-start"
                    description="Full workspace access"
                    label="Role"
                />
            </div>
        ),
        // Tall enough to show both 73px rows + 16px gap fully (no surface clip).
        { width: 460, height: 222, padding: 20 },
    );
    await view.ready();
    const page = (selector: string) => view.$(selector).element.getBoundingClientRect();
    const centre = (box: DOMRect) => box.top + box.height / 2;

    // ---- Inline: a horizontal stock Field, text leading, control trailing ---
    const inline = view.$('[data-testid="inline"]');
    expect(inline.element.getAttribute("data-slot")).toBe("field");
    expect(inline.element.getAttribute("data-orientation")).toBe("horizontal");
    expect(inline.bounds().width).toBe(420);
    const inlineRow = page('[data-testid="inline"]');
    const inlineText = page('[data-testid="inline"] [data-happy-desktop-ui="form-row-text"]');
    const inlineControl = page('[data-testid="inline"] [data-happy-desktop-ui="form-row-control"]');
    expect(Math.abs(inlineText.left - inlineRow.left)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(inlineRow.right - inlineControl.right)).toBeLessThanOrEqual(0.5);
    expect(inlineControl.left).toBeGreaterThan(inlineText.left);
    // align=center (the default) centres the control on the text block.
    expect(Math.abs(centre(inlineControl) - centre(inlineText))).toBeLessThanOrEqual(0.6);
    // The label names the control it is for; the description follows it.
    const label = view.$('[data-testid="inline"] [data-happy-desktop-ui="form-row-label"]');
    expect(label.element.textContent).toBe("Appearance");
    expect(label.element.getAttribute("for")).toBe("appearance");
    const description = view.$(
        '[data-testid="inline"] [data-happy-desktop-ui="form-row-description"]',
    );
    expect(description.element.textContent).toBe("Applies across every workspace");
    expect(description.bounds().y).toBeGreaterThanOrEqual(label.bounds().y + label.bounds().height);
    expect(description.computedStyle("color")).not.toBe(label.computedStyle("color"));
    await assertLegibleUnclipped(
        view,
        '[data-testid="inline"] [data-happy-desktop-ui="form-row-label"]',
    );
    await assertLegibleUnclipped(
        view,
        '[data-testid="inline"] [data-happy-desktop-ui="form-row-description"]',
    );

    // ---- Label only: the label centres on the control ---------------------
    const plainLabel = page('[data-testid="plain"] [data-happy-desktop-ui="form-row-label"]');
    const plainControl = page('[data-testid="plain"] [data-happy-desktop-ui="form-row-control"]');
    expect(Math.abs(centre(plainLabel) - centre(plainControl))).toBeLessThanOrEqual(0.6);
    expect(
        view.container.querySelector(
            '[data-testid="plain"] [data-happy-desktop-ui="form-row-description"]',
        ),
    ).toBeNull();

    // ---- Stacked: the control drops below the text ------------------------
    const stacked = view.$('[data-testid="stacked"]');
    expect(stacked.element.getAttribute("data-orientation")).toBe("vertical");
    const stackedText = page('[data-testid="stacked"] [data-happy-desktop-ui="form-row-text"]');
    const stackedControl = page('[data-testid="stacked-control"]');
    expect(stackedControl.top).toBeGreaterThanOrEqual(stackedText.bottom);
    expect(Math.abs(stackedControl.left - stackedText.left)).toBeLessThanOrEqual(0.5);

    // ---- Alignment: center centres the control, start pins it to the top --
    const centerText = page('[data-testid="align-center"] [data-happy-desktop-ui="form-row-text"]');
    const centerControl = page(
        '[data-testid="align-center"] [data-happy-desktop-ui="form-row-control"]',
    );
    expect(Math.abs(centre(centerControl) - centre(centerText))).toBeLessThanOrEqual(0.6);
    const startText = page('[data-testid="align-start"] [data-happy-desktop-ui="form-row-text"]');
    const startControl = page(
        '[data-testid="align-start"] [data-happy-desktop-ui="form-row-control"]',
    );
    expect(Math.abs(startControl.top - startText.top)).toBeLessThanOrEqual(0.6);
    expect(centre(startControl)).toBeLessThan(centre(startText));

    await view.screenshot("FormRow.test");
});
