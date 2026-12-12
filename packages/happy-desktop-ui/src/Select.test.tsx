import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { Select, type SelectSize } from "./Select";
import { createRenderer } from "./testing";

/*
 * Select is shadcn's stock Select in a Field: a FieldLabel over the trigger,
 * and a FieldDescription or FieldError under it. These tests prove its wiring
 * and layout contract — the width it is given, the chosen label and the
 * placeholder, the chevron at the trailing edge, the label and message that
 * belong to it, the theme tokens they resolve to, truncation, focus that never
 * moves it, and the choice it reports — rather than Happy's old pixels.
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

const options = [
    { value: "administrator", label: "Administrator" },
    { value: "member", label: "Member" },
    { value: "guest", label: "Guest" },
];

const sizes: SelectSize[] = ["small", "medium", "large"];

const stage = {
    display: "flex",
    alignItems: "flex-start",
    gap: "24px",
    padding: "24px",
} as const;

const part = (id: string, name: string) =>
    `[data-testid="${id}"] [data-happy-desktop-ui="${name}"]`;

it("holds Select width, label, value and chevron placement per size", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={stage}>
                {sizes.map((size) => (
                    <Select
                        data-testid={`sel-${size}`}
                        key={size}
                        label="Role"
                        options={options}
                        size={size}
                        value="administrator"
                        width={240}
                    />
                ))}
            </div>
        ),
        { width: 860, height: 120 },
    );
    await view.ready();

    const heights: Record<string, number> = {};
    for (const size of sizes) {
        const id = `sel-${size}`;
        const control = view.$(part(id, "select-control"));
        const value = view.$(part(id, "select-value"));
        const label = view.$(part(id, "select-label"));
        const chevron = view.$(`${part(id, "select-control")} svg`);
        const controlBounds = control.bounds();
        heights[size] = controlBounds.height;

        // The control takes the width it is given.
        expect(controlBounds.width, `${id} control width`).toBe(240);
        expect(control.element.tagName, `${id} control tag`).toBe("BUTTON");

        // The label names the control and sits above it.
        expect(label.element.textContent, `${id} label`).toBe("Role");
        expect(label.element.getAttribute("for"), `${id} label for`).toBe(control.element.id);
        expect(label.bounds().y + label.bounds().height, `${id} label above`).toBeLessThanOrEqual(
            controlBounds.y,
        );
        expect(label.computedStyle("color"), `${id} label colour`).toBe(tokenColor("--foreground"));

        // The chosen option's label, on the control's middle line.
        expect(value.element.textContent, `${id} value text`).toBe("Administrator");
        const valueBounds = value.bounds();
        expect(
            Math.abs(
                valueBounds.y +
                    valueBounds.height / 2 -
                    (controlBounds.y + controlBounds.height / 2),
            ),
            `${id} value centred`,
        ).toBeLessThanOrEqual(1);
        expect((await value.visibleMetrics()).pixelCount, `${id} value paints`).toBeGreaterThan(0);

        // The chevron hugs the trailing edge, after the value, on the middle line.
        const chevronBounds = chevron.bounds();
        expect(chevronBounds.x, `${id} chevron after value`).toBeGreaterThanOrEqual(
            valueBounds.x + valueBounds.width,
        );
        expect(
            controlBounds.x + controlBounds.width - (chevronBounds.x + chevronBounds.width),
            `${id} chevron trailing inset`,
        ).toBeLessThan(16);
        expect(
            Math.abs(
                chevronBounds.y +
                    chevronBounds.height / 2 -
                    (controlBounds.y + controlBounds.height / 2),
            ),
            `${id} chevron centred`,
        ).toBeLessThanOrEqual(0.5);
        expect(chevron.computedStyle("color"), `${id} chevron colour`).toBe(
            tokenColor("--muted-foreground"),
        );
        expect((await chevron.visibleMetrics()).pixelCount, `${id} chevron ink`).toBeGreaterThan(0);
    }
    // The small control is the shorter one.
    expect(heights.small).toBeLessThan(heights.medium!);

    await view.screenshot("Select.test");
}, 120_000);

it("holds Select placeholder, error, disabled, focus, truncation, fullWidth and choosing", async () => {
    const chosen: string[] = [];
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ ...stage, flexWrap: "wrap" }}>
                <Select
                    data-testid="sel-placeholder"
                    label="Role"
                    options={options}
                    placeholder="Select a role…"
                    width={240}
                />
                <Select
                    data-testid="sel-error"
                    error="Pick a role to continue"
                    label="Role"
                    options={options}
                    placeholder="Select a role…"
                    width={240}
                />
                <Select
                    data-testid="sel-hint"
                    hint="Applied to every new message"
                    label="Role"
                    onValueChange={(value) => chosen.push(value)}
                    options={options}
                    value="member"
                    width={240}
                />
                <Select
                    data-testid="sel-disabled"
                    disabled
                    label="Role"
                    options={options}
                    value="administrator"
                    width={240}
                />
            </div>
        ),
        { width: 600, height: 240 },
    );
    view.render(
        () => (
            <div style={{ ...stage, alignItems: "center" }}>
                <Select
                    data-testid="sel-trunc"
                    options={[
                        {
                            value: "long",
                            label: "Delete after thirty days unless a moderator pins the message",
                        },
                        { value: "short", label: "Keep forever" },
                    ]}
                    value="long"
                    width={140}
                />
            </div>
        ),
        { width: 220, height: 90 },
    );
    view.render(
        () => (
            <div data-testid="fw-wrap" style={{ ...stage, width: "320px" }}>
                <Select
                    data-testid="sel-full"
                    fullWidth
                    label="Role"
                    options={options}
                    value="member"
                />
            </div>
        ),
        { width: 320, height: 96 },
    );
    await view.ready();

    /* ---- Placeholder: shown in the muted colour, and paints --------- */
    const placeholderRoot = view.$('[data-testid="sel-placeholder"]');
    const placeholderControl = view.$(part("sel-placeholder", "select-control"));
    const placeholderValue = view.$(part("sel-placeholder", "select-value"));
    expect(placeholderRoot.element.getAttribute("data-placeholder")).toBe("");
    expect(placeholderValue.element.textContent).toBe("Select a role…");
    expect(placeholderControl.computedStyle("color"), "placeholder colour").toBe(
        tokenColor("--muted-foreground"),
    );
    expect((await placeholderValue.visibleMetrics()).pixelCount, "placeholder ink").toBeGreaterThan(
        0,
    );

    /* ---- Error: the control is invalid and described by the message - */
    const errorControl = view.$(part("sel-error", "select-control"));
    const errorMessage = view.$(part("sel-error", "select-error"));
    expect(errorControl.element.getAttribute("aria-invalid")).toBe("true");
    expect(errorControl.element.getAttribute("aria-describedby")).toBe(errorMessage.element.id);
    expect(errorMessage.element.textContent).toBe("Pick a role to continue");
    expect(errorMessage.computedStyle("color"), "error colour").toBe(tokenColor("--destructive"));
    expect(errorMessage.bounds().y, "error below control").toBeGreaterThanOrEqual(
        errorControl.bounds().y + errorControl.bounds().height,
    );
    expect((await errorMessage.visibleMetrics()).pixelCount, "error ink").toBeGreaterThan(0);

    /* ---- Hint: described, in the muted colour ----------------------- */
    const hintControl = view.$(part("sel-hint", "select-control"));
    const hint = view.$(part("sel-hint", "select-hint"));
    expect(hintControl.element.getAttribute("aria-describedby")).toBe(hint.element.id);
    expect(hint.element.textContent).toBe("Applied to every new message");
    expect(hint.computedStyle("color"), "hint colour").toBe(tokenColor("--muted-foreground"));

    /* ---- Disabled: the control refuses ------------------------------ */
    const disabledControl = view.$(part("sel-disabled", "select-control"));
    expect(disabledControl.element.hasAttribute("data-disabled")).toBe(true);
    expect(disabledControl.computedStyle("cursor")).toBe("not-allowed");

    /* ---- Focus: paint only, geometry unchanged ---------------------- */
    const restingBounds = hintControl.bounds();
    (hintControl.element as HTMLElement).focus();
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    expect(document.activeElement, "focused control").toBe(hintControl.element);
    expect(hintControl.bounds(), "focus geometry stable").toEqual(restingBounds);
    (hintControl.element as HTMLElement).blur();

    /* ---- Choosing: the option's own value is reported ---------------- */
    await userEvent.click(hintControl.element);
    const guestOption = () =>
        [...document.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="select-option"]')].find(
            (option) => option.textContent === "Guest",
        );
    await expect.poll(guestOption).toBeDefined();
    await userEvent.click(guestOption()!);
    expect(chosen).toEqual(["guest"]);
    expect(hintControl.bounds(), "choosing never moves the control").toEqual(restingBounds);

    /* ---- Truncation: the box stays fixed, the value clips ----------- */
    const truncControl = view.$(part("sel-trunc", "select-control"));
    const truncValue = view.$(`${part("sel-trunc", "select-value")} span`);
    const truncChevron = view.$(`${part("sel-trunc", "select-control")} svg`);
    /* The field keeps its 140px envelope instead of growing to the width the
     * long option would need. */
    expect(truncControl.bounds().width, "truncated control keeps its width").toBe(140);
    expect(
        truncValue.computedStyles(["overflow-x", "text-overflow", "white-space"]),
        "truncation contract",
    ).toEqual({
        "overflow-x": "hidden",
        "text-overflow": "ellipsis",
        "white-space": "nowrap",
    });
    expect(truncValue.element.scrollWidth, "long value overflows its clipped box").toBeGreaterThan(
        truncValue.element.clientWidth,
    );
    /* The chevron stays inside the control — the text did not push it out. */
    const truncControlBounds = truncControl.bounds();
    const truncChevronBounds = truncChevron.bounds();
    expect(truncChevronBounds.x + truncChevronBounds.width).toBeLessThanOrEqual(
        truncControlBounds.x + truncControlBounds.width,
    );
    expect(
        (await truncChevron.visibleMetrics()).pixelCount,
        "chevron still paints",
    ).toBeGreaterThan(0);

    /* ---- Full width fills its 320px container ------------------------ */
    const fullRoot = view.$('[data-testid="sel-full"]');
    const fullControl = view.$(part("sel-full", "select-control"));
    /* 320 container - 2×24 stage padding = 272. */
    expect(fullRoot.bounds().width, "fullWidth root").toBe(272);
    expect(fullControl.bounds().width, "fullWidth control").toBe(272);

    await view.screenshot("Select.states.test");
}, 120_000);
