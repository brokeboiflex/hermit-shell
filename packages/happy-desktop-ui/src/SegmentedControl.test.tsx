import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { SegmentedControl } from "./SegmentedControl";
import { createRenderer } from "./testing";

/*
 * SegmentedControl is shadcn's stock ToggleGroup (with the Tabs-list look of
 * shadcn-patches/toggle-group-selected-like-tabs.patch): a muted track with the
 * chosen segment raised on the background. These tests prove the layout and
 * selection contract — widths, one chosen segment, the tokens chosen and
 * unchosen segments resolve to, centred labels, icons, and the disabled
 * state — rather than Happy's old pixels.
 */

const RANGE = [
    { value: "day", label: "Day" },
    { value: "week", label: "Week" },
    { value: "month", label: "Month" },
];

const sizes = ["small", "medium", "large"] as const;

type Renderer = ReturnType<typeof createRenderer>;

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

async function settleSegmentColors(view: Renderer, activeSelector: string) {
    /* The browser pointer can begin over the first fixture's inactive segment.
     * Park it on an active segment, then remove color-transition timing so
     * computed token assertions cannot sample an interpolated Firefox frame. */
    await userEvent.hover(view.$(activeSelector).element);
    for (const segment of view.container.querySelectorAll<HTMLElement>(
        '[data-happy-desktop-ui="segmented-control-segment"]',
    )) {
        segment.style.setProperty("transition", "none", "important");
    }
}

const label = (id: string, value: string) =>
    `[data-testid="${id}"] [data-value="${value}"] [data-happy-desktop-ui="segmented-control-label"]`;

it("holds SegmentedControl dimensions, layout, colors, and one-layer selection", async () => {
    const view = createRenderer();

    // Each size as a fullWidth 3-segment control in a 280px well.
    for (const size of sizes) {
        view.render(
            () => (
                <div style={{ width: "280px" }}>
                    <SegmentedControl
                        data-testid={`sc-${size}`}
                        fullWidth
                        segments={RANGE}
                        size={size}
                        value="week"
                    />
                </div>
            ),
            { width: 320, height: 72, padding: 12 },
        );
    }
    // Content-sized default: it shrink-wraps its segments.
    view.render(
        () => (
            <SegmentedControl
                data-testid="sc-content"
                segments={[
                    { value: "on", label: "Enabled" },
                    { value: "off", label: "Off" },
                ]}
                value="on"
            />
        ),
        { width: 320, height: 60, padding: 12 },
    );
    await view.ready();
    await settleSegmentColors(view, '[data-testid="sc-small"] [data-value="week"]');

    const heights: number[] = [];
    for (const size of sizes) {
        const id = `sc-${size}`;
        const control = view.$(`[data-testid="${id}"]`);
        const bounds = control.bounds();
        expect(bounds.width, `${id} width`).toBe(280);
        expect(control.computedStyle("background-color"), `${id} track`).toBe(
            tokenBackground("--muted"),
        );

        // Equal segment widths on one row, inside the track.
        const values = ["day", "week", "month"];
        const segBounds = values.map((value) =>
            view.$(`[data-testid="${id}"] [data-value="${value}"]`).bounds(),
        );
        for (const [index, sb] of segBounds.entries()) {
            expect(
                Math.abs(sb.width - segBounds[0]!.width),
                `${id} seg ${values[index]} width`,
            ).toBeLessThanOrEqual(0.05);
            expect(sb.y, `${id} seg ${values[index]} row`).toBe(segBounds[0]!.y);
            expect(sb.height, `${id} seg ${values[index]} inside`).toBeLessThanOrEqual(
                bounds.height,
            );
        }
        heights.push(segBounds[0]!.height);

        // Selection is one layer: the chosen segment alone is pressed and
        // raised on the background, in the foreground colour.
        const active = view.$(`[data-testid="${id}"] [data-value="week"]`);
        const inactive = view.$(`[data-testid="${id}"] [data-value="day"]`);
        expect(active.element.getAttribute("aria-pressed"), `${id} active pressed`).toBe("true");
        expect(inactive.element.getAttribute("aria-pressed"), `${id} inactive pressed`).toBe(
            "false",
        );
        expect(active.computedStyle("background-color"), `${id} active fill`).toBe(
            tokenBackground("--background"),
        );
        expect(inactive.computedStyle("background-color"), `${id} inactive fill`).toBe(
            "rgba(0, 0, 0, 0)",
        );
        expect(view.$(label(id, "week")).computedStyle("color"), `${id} active colour`).toBe(
            tokenColor("--foreground"),
        );
        expect(view.$(label(id, "day")).computedStyle("color"), `${id} inactive colour`).not.toBe(
            tokenColor("--foreground"),
        );
        expect(view.$(label(id, "week")).element.textContent).toBe("Week");

        // Word labels are horizontally asymmetric ink, so centering is asserted
        // as line-box symmetry inside each segment rather than an ink centroid.
        for (const value of values) {
            const seg = view.$(`[data-testid="${id}"] [data-value="${value}"]`).bounds();
            const text = view.$(label(id, value)).bounds();
            const left = text.x - seg.x;
            const right = seg.x + seg.width - text.x - text.width;
            expect(Math.abs(left - right), `${id} ${value} label symmetry`).toBeLessThanOrEqual(
                0.5,
            );
        }
    }
    // Small, medium and large grow in that order.
    expect(heights[0]).toBeLessThan(heights[1]!);
    expect(heights[1]).toBeLessThan(heights[2]!);

    // The content-sized control shrink-wraps its segments.
    const content = view.$('[data-testid="sc-content"]');
    expect(content.bounds().width, "content shrink-wraps").toBeLessThan(296);
    expect(
        view.$('[data-testid="sc-content"] [data-value="on"]').element.getAttribute("aria-pressed"),
    ).toBe("true");

    await view.screenshot("SegmentedControl.test");
}, 120_000);

it("holds SegmentedControl icon segments, selection sweep, fullWidth, and disabled state", async () => {
    const view = createRenderer();

    const ICONS = [
        { value: "board", label: "Board", icon: "inbox" as const },
        { value: "list", label: "List", icon: "clock" as const },
        { value: "grid", label: "Home", icon: "home" as const },
    ];
    // Medium icon control, fullWidth in a 280px well.
    view.render(
        () => (
            <div style={{ width: "280px" }}>
                <SegmentedControl data-testid="sc-icons" fullWidth segments={ICONS} value="list" />
            </div>
        ),
        { width: 320, height: 60, padding: 12 },
    );
    // Small and large content-sized controls for the size → icon mapping.
    view.render(
        () => (
            <div style={{ display: "flex", gap: "16px" }}>
                <SegmentedControl
                    data-testid="sc-icons-sm"
                    segments={ICONS}
                    size="small"
                    value="list"
                />
                <SegmentedControl
                    data-testid="sc-icons-lg"
                    segments={ICONS}
                    size="large"
                    value="list"
                />
            </div>
        ),
        { width: 460, height: 72, padding: 12 },
    );

    const SWEEP = [
        { value: "a", label: "Auto" },
        { value: "b", label: "Online" },
        { value: "c", label: "Away" },
        { value: "d", label: "Busy" },
    ];
    // Four-segment sweep, fullWidth in a 282px well.
    for (let index = 0; index < SWEEP.length; index += 1) {
        view.render(
            () => (
                <div style={{ width: "282px" }}>
                    <SegmentedControl
                        data-testid={`sweep-${index}`}
                        fullWidth
                        segments={SWEEP}
                        value={SWEEP[index]!.value}
                    />
                </div>
            ),
            { width: 320, height: 56, padding: 12 },
        );
    }

    view.render(
        () => <SegmentedControl data-testid="sc-disabled" disabled segments={RANGE} value="day" />,
        { width: 300, height: 60, padding: 12 },
    );
    await view.ready();
    await settleSegmentColors(view, '[data-testid="sc-icons"] [data-value="list"]');

    // The icon leads its label, inside the segment.
    const icon = (id: string, value: string) =>
        view.$(`[data-testid="${id}"] [data-value="${value}"] [data-icon="inline-start"]`);
    const iconBounds = icon("sc-icons", "board").bounds();
    const iconLabel = view.$(label("sc-icons", "board")).bounds();
    expect(iconLabel.x, "icon → label order").toBeGreaterThanOrEqual(
        iconBounds.x + iconBounds.width,
    );
    expect(iconBounds.width, "icon is square").toBe(iconBounds.height);

    // The small control's icons are smaller than the large control's.
    expect(icon("sc-icons-sm", "board").bounds().width, "small icon").toBeLessThan(
        icon("sc-icons-lg", "board").bounds().width + 0.5,
    );

    // The glyphs on the two inactive segments actually paint.
    for (const value of ["board", "grid"]) {
        expect(
            (await icon("sc-icons", value).visibleMetrics()).pixelCount,
            `${value} glyph paints no pixels`,
        ).toBeGreaterThan(0);
    }

    // Selection sweep: only the selected segment is pressed and raised.
    for (let index = 0; index < SWEEP.length; index += 1) {
        const id = `sweep-${index}`;
        const selectedValue = SWEEP[index]!.value;
        const selected = view.$(`[data-testid="${id}"] [data-value="${selectedValue}"]`);
        expect(selected.element.getAttribute("aria-pressed"), `${id} pressed`).toBe("true");
        expect(selected.computedStyle("background-color"), `${id} active paint`).toBe(
            tokenBackground("--background"),
        );
        expect(view.$(label(id, selectedValue)).computedStyle("color"), `${id} active color`).toBe(
            tokenColor("--foreground"),
        );
        const widths = SWEEP.map(
            (segment) =>
                view.$(`[data-testid="${id}"] [data-value="${segment.value}"]`).bounds().width,
        );
        for (const width of widths)
            expect(Math.abs(width - widths[0]!), `${id} equal widths`).toBeLessThanOrEqual(0.05);
        for (let other = 0; other < SWEEP.length; other += 1) {
            if (other === index) continue;
            const otherSegment = view.$(
                `[data-testid="${id}"] [data-value="${SWEEP[other]!.value}"]`,
            );
            expect(otherSegment.element.getAttribute("aria-pressed"), `${id} other ${other}`).toBe(
                "false",
            );
            expect(
                otherSegment.computedStyle("background-color"),
                `${id} inactive ${other} fill`,
            ).toBe("rgba(0, 0, 0, 0)");
        }
    }

    // Disabled: every segment button refuses.
    for (const value of ["day", "week", "month"]) {
        const seg = view.$(`[data-testid="sc-disabled"] [data-value="${value}"]`);
        expect((seg.element as HTMLButtonElement).disabled, `${value} disabled`).toBe(true);
    }

    await view.screenshot("SegmentedControl.variants.test");
}, 120_000);
