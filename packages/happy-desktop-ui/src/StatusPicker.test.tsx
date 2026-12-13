import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { type Availability, StatusPicker } from "./StatusPicker";
import { createRenderer } from "./testing";

/*
 * StatusPicker is a stock Card holding a FieldGroup: an availability Field
 * (a stock ToggleGroup of four states, each with its dot) and a status Field
 * (a stock InputGroup with the emoji, the text and a clear button, and the
 * expiry as a FieldDescription). These tests prove the selection, the wiring
 * between labels and controls, the layout order, and the theme tokens the
 * card resolves to, rather than Happy's old pixels.
 */

const AVAILABILITY: Availability[] = ["automatic", "online", "away", "dnd"];
const SEGMENT_LABELS: Record<Availability, string> = {
    automatic: "Auto",
    online: "Online",
    away: "Away",
    dnd: "Busy",
};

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

const segment = (root: string, value: Availability) =>
    `${root} [data-availability="${value}"][data-happy-desktop-ui="status-picker-segment"]`;
const dot = (root: string, value: Availability) =>
    `${root} [data-availability="${value}"][data-happy-desktop-ui="status-picker-dot"]`;
const segmentLabel = (root: string, value: Availability) =>
    `${root} [data-availability="${value}"] [data-happy-desktop-ui="status-picker-segment-label"]`;

it("holds StatusPicker card, availability dots, segmented layout, and status field", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <StatusPicker
                availability="online"
                data-testid="sp"
                expiresLabel="Clears in 1 hour"
                onClearStatus={() => {}}
                statusEmoji="🎧"
                statusText="Focusing"
            />
        ),
        { width: 430, height: 280, padding: 16 },
    );
    await view.ready();

    const sp = '[data-testid="sp"]';

    // ---- Card: the stock Card on the card tokens -------------------------
    const card = view.$(sp);
    expect(card.element.getAttribute("data-slot"), "card slot").toBe("card");
    expect(card.bounds().width, "card width").toBe(380);
    expect(card.computedStyles(["background-color", "color"]), "card tokens").toEqual({
        "background-color": tokenBackground("--card"),
        color: tokenColor("--card-foreground"),
    });

    // ---- Availability: a labelled group of four states, one chosen -------
    const group = view.$(`${sp} [data-happy-desktop-ui="status-picker-segmented"]`);
    const availLabel = view.$(`${sp} [data-happy-desktop-ui="status-picker-availability-label"]`);
    expect(group.element.getAttribute("aria-labelledby"), "group label").toBe(
        availLabel.element.id,
    );
    expect(availLabel.element.textContent).toBe("Availability");
    expect(
        card.element.querySelectorAll('[data-happy-desktop-ui="status-picker-segment"]').length,
        "segment count",
    ).toBe(4);

    const first = view.$(segment(sp, "automatic")).bounds();
    for (const value of AVAILABILITY) {
        const seg = view.$(segment(sp, value));
        const bounds = seg.bounds();
        // Equal segments on one row.
        expect(Math.abs(bounds.width - first.width), `${value} segment width`).toBeLessThanOrEqual(
            0.05,
        );
        expect(bounds.y, `${value} segment row`).toBe(first.y);
        expect(seg.element.getAttribute("aria-pressed"), `${value} pressed`).toBe(
            String(value === "online"),
        );

        // A round dot that paints.
        const mark = view.$(dot(sp, value));
        expect(mark.bounds().width, `${value} dot round`).toBe(mark.bounds().height);
        expect((await mark.visibleMetrics()).pixelCount, `${value} dot paints`).toBeGreaterThan(0);

        // The dot + label group is centred as a unit inside the segment (the
        // dot shifts the label right, so the label alone is not centred).
        const label = view.$(segmentLabel(sp, value));
        expect(label.element.textContent, `${value} label`).toBe(SEGMENT_LABELS[value]);
        const labelBounds = label.bounds();
        const left = mark.bounds().x - bounds.x;
        const right = bounds.x + bounds.width - labelBounds.x - labelBounds.width;
        expect(Math.abs(left - right), `${value} group symmetry`).toBeLessThanOrEqual(0.5);
    }
    // Each state keeps its own dot colour.
    const dotColours = AVAILABILITY.map((value) =>
        view.$(dot(sp, value)).computedStyle("background-color"),
    );
    expect(new Set(dotColours).size, "distinct dot colours").toBe(4);

    // ---- Status field: labelled input, emoji, clear, expiry ---------------
    const statusLabel = view.$(`${sp} [data-happy-desktop-ui="status-picker-status-label"]`);
    const field = view.$(`${sp} [data-happy-desktop-ui="status-picker-field"]`);
    const input = view.$(`${sp} [data-happy-desktop-ui="status-picker-input"]`);
    expect(statusLabel.element.getAttribute("for"), "status label").toBe(input.element.id);
    expect((input.element as HTMLInputElement).value).toBe("Focusing");
    expect(input.computedStyle("color"), "input colour").toBe(tokenColor("--foreground"));

    // The emoji slot leads the text and paints a colour glyph. Emoji artwork
    // varies by platform, so only that it is visible is asserted.
    const emoji = view.$(`${sp} [data-happy-desktop-ui="status-picker-emoji"]`);
    expect(emoji.bounds().x, "emoji leads").toBeLessThan(input.bounds().x);
    expect((await emoji.visibleMetrics()).pixelCount, "emoji paints").toBeGreaterThan(0);

    // The clear button sits at the trailing edge and paints its glyph.
    const clear = view.$(`${sp} [data-happy-desktop-ui="status-picker-field"] button`);
    expect(clear.element.getAttribute("aria-label")).toBe("Clear status");
    expect(clear.bounds().x, "clear trails").toBeGreaterThan(input.bounds().x);
    expect((await clear.visibleMetrics()).pixelCount, "clear glyph ink").toBeGreaterThan(0);

    const meta = view.$(`${sp} [data-happy-desktop-ui="status-picker-meta"]`);
    expect(meta.element.textContent).toContain("Clears in 1 hour");
    expect(meta.computedStyle("color"), "meta colour").toBe(tokenColor("--muted-foreground"));

    // ---- Layout order ----------------------------------------------------
    const availSection = view.$(`${sp} [data-happy-desktop-ui="status-picker-availability"]`);
    const statusSection = view.$(`${sp} [data-happy-desktop-ui="status-picker-status"]`);
    const below = (upper: { y: number; height: number }, lower: { y: number }) =>
        lower.y >= upper.y + upper.height - 0.05;
    expect(below(availLabel.bounds(), group.bounds()), "label above the states").toBe(true);
    expect(below(availSection.bounds(), statusSection.bounds()), "availability first").toBe(true);
    expect(below(statusLabel.bounds(), field.bounds()), "label above the field").toBe(true);
    expect(below(field.bounds(), meta.bounds()), "expiry under the field").toBe(true);

    await view.screenshot("StatusPicker.test");
}, 120_000);

it("holds StatusPicker availability sweep and empty-status state", async () => {
    const view = createRenderer();

    for (const value of AVAILABILITY) {
        view.render(() => <StatusPicker availability={value} data-testid={`sweep-${value}`} />, {
            width: 430,
            height: 240,
            padding: 16,
        });
    }
    view.render(() => <StatusPicker availability="automatic" data-testid="empty" />, {
        width: 430,
        height: 240,
        padding: 16,
    });
    await view.ready();

    // Only the chosen state is pressed, and every dot keeps its own colour
    // whichever state is chosen.
    const dotColours = new Map<Availability, string>();
    for (const value of AVAILABILITY) {
        const root = `[data-testid="sweep-${value}"]`;
        for (const other of AVAILABILITY) {
            expect(
                view.$(segment(root, other)).element.getAttribute("aria-pressed"),
                `${value}/${other} pressed`,
            ).toBe(String(other === value));
            const colour = view.$(dot(root, other)).computedStyle("background-color");
            if (!dotColours.has(other)) dotColours.set(other, colour);
            expect(colour, `${value}/${other} dot`).toBe(dotColours.get(other));
        }
        expect(view.$(segmentLabel(root, value)).element.textContent).toBe(SEGMENT_LABELS[value]);
    }

    // Empty status: no emoji → a placeholder glyph in the emoji slot, an empty
    // input showing its placeholder, and neither a clear button nor an expiry.
    const emptyRoot = view.$('[data-testid="empty"]');
    const placeholderGlyph = view.$(
        '[data-testid="empty"] [data-happy-desktop-ui="status-picker-emoji"] [data-happy-desktop-ui="icon"]',
    );
    expect(
        (await placeholderGlyph.visibleMetrics()).pixelCount,
        "placeholder glyph",
    ).toBeGreaterThan(0);
    expect(
        emptyRoot.element.querySelector('[data-happy-desktop-ui="status-picker-field"] button'),
        "no clear button when empty",
    ).toBe(null);
    expect(
        emptyRoot.element.querySelector('[data-happy-desktop-ui="status-picker-meta"]'),
        "no meta when no expiry",
    ).toBe(null);
    const emptyInput = view.$(
        '[data-testid="empty"] [data-happy-desktop-ui="status-picker-input"]',
    );
    expect((emptyInput.element as HTMLInputElement).value).toBe("");
    expect(emptyInput.element.getAttribute("placeholder"), "placeholder text").toBe(
        "What's your status?",
    );

    await view.screenshot("StatusPicker.variants.test");
}, 120_000);
