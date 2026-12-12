import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { Switch } from "./Switch";
import { createRenderer } from "./testing";

/*
 * Switch is shadcn's stock Switch in a horizontal Field, with a FieldLabel and
 * an optional FieldDescription. These tests prove its state and wiring — the
 * switch role and its checked state, the thumb sliding along the track only,
 * the label and description belonging to the control, the theme tokens each
 * part resolves to, and the disabled state — rather than Happy's old pixels.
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

const track = (testId: string) =>
    `[data-testid="${testId}"] [data-happy-desktop-ui="switch-track"]`;
const thumb = (testId: string) => `${track(testId)} [data-slot="switch-thumb"]`;

it("holds Switch state, track colours per state, and a thumb that only slides along the track", async () => {
    const view = createRenderer();

    const cases = [
        { id: "m-off", size: "medium", checked: false },
        { id: "m-on", size: "medium", checked: true },
        { id: "s-off", size: "small", checked: false },
        { id: "s-on", size: "small", checked: true },
    ] as const;

    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "center", gap: "40px", padding: "24px" }}>
                {cases.map((c) => (
                    <Switch
                        aria-label={c.id}
                        checked={c.checked}
                        data-testid={c.id}
                        key={c.id}
                        size={c.size}
                    />
                ))}
            </div>
        ),
        { width: 380, height: 96, padding: 16 },
    );
    await view.ready();

    for (const c of cases) {
        const control = view.$(track(c.id));
        expect(control.element.getAttribute("role"), c.id).toBe("switch");
        expect(control.element.getAttribute("aria-checked"), c.id).toBe(String(c.checked));
        expect(control.element.getAttribute("aria-label"), c.id).toBe(c.id);
        expect(control.computedStyle("background-color"), `${c.id} track fill`).toBe(
            tokenColor(c.checked ? "--primary" : "--input"),
        );

        // The thumb is a circle inside the track, on the track's middle line.
        const trackBounds = control.bounds();
        const thumbBounds = view.$(thumb(c.id)).bounds();
        expect(thumbBounds.width, `${c.id} thumb is round`).toBe(thumbBounds.height);
        expect(thumbBounds.x, `${c.id} thumb inside`).toBeGreaterThanOrEqual(trackBounds.x);
        expect(thumbBounds.x + thumbBounds.width, `${c.id} thumb inside`).toBeLessThanOrEqual(
            trackBounds.x + trackBounds.width,
        );
        expect(
            Math.abs(
                thumbBounds.y + thumbBounds.height / 2 - (trackBounds.y + trackBounds.height / 2),
            ),
            `${c.id} thumb on the track's middle`,
        ).toBeLessThanOrEqual(0.5);
        expect((await view.$(thumb(c.id)).visibleMetrics()).pixelCount).toBeGreaterThan(0);
    }

    // The small switch is smaller than the medium one.
    expect(view.$(track("s-off")).bounds().width).toBeLessThan(
        view.$(track("m-off")).bounds().width,
    );

    // On sits further along than off, on the same line: the thumb only slides.
    for (const size of ["m", "s"] as const) {
        const local = (id: string) => {
            const thumbBounds = view.$(thumb(id)).bounds();
            const trackBounds = view.$(track(id)).bounds();
            return { x: thumbBounds.x - trackBounds.x, y: thumbBounds.y - trackBounds.y };
        };
        const off = local(`${size}-off`);
        const on = local(`${size}-on`);
        expect(on.x - off.x, `${size} travel`).toBeGreaterThan(0);
        expect(on.y - off.y, `${size} vertical travel`).toBeCloseTo(0, 3);
    }

    await view.screenshot("Switch.test");
}, 120_000);

it("holds Switch label and description wiring, layout, and disabled state", async () => {
    const view = createRenderer();
    const changes: boolean[] = [];

    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "20px", padding: "24px" }}>
                <Switch
                    checked
                    data-testid="lab-m"
                    description="Push alerts to this device"
                    label="Notifications"
                    onChange={(checked) => changes.push(checked)}
                />
                <Switch
                    checked={false}
                    data-testid="lab-s"
                    description="Show a denser message layout"
                    label="Compact mode"
                    size="small"
                />
                <Switch checked data-testid="dis-on" disabled label="Read receipts" />
                <Switch
                    checked={false}
                    data-testid="dis-off"
                    description="Show when you are typing"
                    disabled
                    label="Typing indicators"
                />
            </div>
        ),
        { width: 340, height: 280, padding: 16 },
    );
    await view.ready();

    for (const id of ["lab-m", "lab-s"]) {
        const control = view.$(track(id));
        const label = view.$(`[data-testid="${id}"] [data-happy-desktop-ui="switch-label"]`);
        const description = view.$(
            `[data-testid="${id}"] [data-happy-desktop-ui="switch-description"]`,
        );
        // The label is the control's own label (the stock switch's form
        // input, beside it); the description describes it.
        expect(label.element.tagName, id).toBe("LABEL");
        const labelled = document.getElementById(label.element.getAttribute("for")!);
        expect(labelled, `${id} labelled control`).not.toBeNull();
        expect(
            labelled === control.element || labelled!.previousElementSibling === control.element,
            `${id} label names the switch`,
        ).toBe(true);
        expect(control.element.getAttribute("aria-describedby"), id).toBe(description.element.id);
        // The control leads; the label and its description follow it, one
        // under the other.
        expect(label.bounds().x, `${id} label after the control`).toBeGreaterThan(
            control.bounds().x + control.bounds().width,
        );
        expect(description.bounds().y, `${id} description below label`).toBeGreaterThan(
            label.bounds().y + label.bounds().height - 1,
        );
        expect(label.computedStyle("color"), `${id} label colour`).toBe(tokenColor("--foreground"));
        expect(description.computedStyle("color"), `${id} description colour`).toBe(
            tokenColor("--muted-foreground"),
        );
        expect((await label.visibleMetrics()).pixelCount).toBeGreaterThan(0);
    }
    expect(
        view.$('[data-testid="lab-m"] [data-happy-desktop-ui="switch-label"]').element.textContent,
    ).toBe("Notifications");

    // Pressing the words toggles the switch, as its own label does.
    (
        view.$('[data-testid="lab-m"] [data-happy-desktop-ui="switch-label"]')
            .element as HTMLElement
    ).click();
    expect(changes).toEqual([false]);

    // Disabled: refused, with its checked state kept.
    for (const [id, checked] of [
        ["dis-on", true],
        ["dis-off", false],
    ] as const) {
        const control = view.$(track(id));
        expect(control.element.hasAttribute("data-disabled"), `${id} disabled`).toBe(true);
        expect(control.element.getAttribute("aria-checked"), id).toBe(String(checked));
        expect(control.computedStyle("cursor"), `${id} cursor`).toBe("not-allowed");
    }

    await view.screenshot("Switch.labeled.test");
}, 120_000);
