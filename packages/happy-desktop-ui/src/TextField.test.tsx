import { expect, it } from "vitest";
import { page } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { TextField, type TextFieldSize } from "./TextField";
import { createRenderer } from "./testing";

/*
 * TextField is shadcn's stock InputGroup in a Field: a FieldLabel, the input
 * (or textarea) with optional addons, and a FieldDescription or FieldError.
 * These tests prove its wiring and layout contract — the label and message
 * that belong to the input, the theme tokens each part resolves to, the
 * leading icon before the text, focus that never moves it, the error and
 * disabled states, the textarea, widths, and placeholder/value parity —
 * rather than Happy's old pixels.
 */

const sizes = ["small", "medium", "large"] as const;
void (sizes satisfies readonly TextFieldSize[]);

/* The computed colour a theme token resolves to on this page. */
function tokenColor(token: string): string {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

/* The [r, g, b] channels of a computed colour, read back through a canvas. */
function channels(color: string): readonly number[] {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    return Array.from(context.getImageData(0, 0, 1, 1).data.subarray(0, 3));
}

/** WebKit does not expose placeholder pseudo styles through getComputedStyle. */
async function expectPlaceholderPaint(input: HTMLInputElement) {
    const value = input.value;
    try {
        input.value = "";
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        const capture = await page.screenshot({ element: input, save: false });
        const image = new Image();
        image.src = `data:image/png;base64,${capture}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Canvas pixel analysis is unavailable.");
        context.drawImage(image, 0, 0);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let darkest = 255;
        for (let index = 0; index < pixels.length; index += 4)
            darkest = Math.min(darkest, pixels[index]!, pixels[index + 1]!, pixels[index + 2]!);
        // The placeholder paints in the muted token: anti-aliasing only ever
        // blends its ink lighter, toward the field behind it, and never
        // darker than the token itself.
        const muted = Math.min(...channels(tokenColor("--muted-foreground")));
        expect(darkest, "placeholder ink paints").toBeLessThan(230);
        expect(darkest, "placeholder ink color").toBeGreaterThanOrEqual(muted - 8);
    } finally {
        input.value = value;
    }
}

it("holds TextField label, hint, value line, and leading-icon placement for every size", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: "20px",
                }}
            >
                <TextField
                    data-testid="tf-small"
                    hint="Shown publicly"
                    label="Name"
                    required
                    size="small"
                    value="Ada Lovelace"
                />
                <TextField
                    data-testid="tf-medium"
                    hint="We never share it"
                    label="Email"
                    placeholder="ada@example.com"
                    size="medium"
                    value="ada@example.com"
                />
                <TextField
                    data-testid="tf-large"
                    label="Employee ID"
                    size="large"
                    value="ENG-2048"
                />
            </div>
        ),
        { width: 360, height: 340, padding: 20 },
    );
    view.render(
        () => (
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: "20px",
                }}
            >
                <TextField
                    data-testid="ic-small"
                    leadingIcon="search"
                    placeholder="Search"
                    size="small"
                    type="search"
                />
                <TextField
                    data-testid="ic-medium"
                    leadingIcon="at"
                    size="medium"
                    type="email"
                    value="ada@example.com"
                />
                <TextField
                    data-testid="ic-large"
                    leadingIcon="search"
                    placeholder="Search"
                    size="large"
                />
            </div>
        ),
        { width: 360, height: 220, padding: 20 },
    );
    await view.ready();

    /* ---- Each size: label, input, and the value's line ------------------ */

    for (const size of sizes) {
        const id = `tf-${size}`;
        const control = view.$(
            `[data-testid="${id}"] [data-happy-desktop-ui="text-field-control"]`,
        );
        const input = view.$(`[data-testid="${id}"] [data-happy-desktop-ui="text-field-input"]`);
        expect(control.element.getAttribute("data-slot"), id).toBe("input-group");
        expect(input.element.tagName, id).toBe("INPUT");

        // The input sits on the control's middle line, in the foreground colour.
        const inputBounds = input.bounds();
        const controlBounds = control.bounds();
        expect(
            Math.abs(
                inputBounds.y +
                    inputBounds.height / 2 -
                    (controlBounds.y + controlBounds.height / 2),
            ),
            `${id} input centred`,
        ).toBeLessThanOrEqual(0.5);
        expect(input.computedStyle("color"), `${id} text colour`).toBe(tokenColor("--foreground"));
        expect((await input.visibleMetrics()).pixelCount, `${id} paints text`).toBeGreaterThan(0);

        // The label names the input and sits above it.
        const label = view.$(`[data-testid="${id}"] [data-happy-desktop-ui="text-field-label"]`);
        expect(label.computedStyle("color"), `${id} label colour`).toBe(tokenColor("--foreground"));
        expect((input.element as HTMLInputElement).id, `${id} input id`).toBeTruthy();
        expect(label.element.getAttribute("for"), `${id} label association`).toBe(
            (input.element as HTMLInputElement).id,
        );
        expect(label.bounds().y + label.bounds().height, `${id} label above`).toBeLessThanOrEqual(
            controlBounds.y,
        );
    }

    // Default (non-fullWidth) field is the 240px standard width.
    expect(view.$('[data-testid="tf-medium"]').bounds().width).toBe(240);

    // Placeholder paints in the muted token.
    const mediumInput = view.$(
        '[data-testid="tf-medium"] [data-happy-desktop-ui="text-field-input"]',
    );
    await expectPlaceholderPaint(mediumInput.element as HTMLInputElement);

    // Required marker: the destructive token, actually painted.
    const required = view.$(
        '[data-testid="tf-small"] [data-happy-desktop-ui="text-field-required"]',
    );
    expect(required.computedStyle("color")).toBe(tokenColor("--destructive"));
    expect((await required.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    // Hint message: the muted token, describing the input, painted.
    const hint = view.$('[data-testid="tf-small"] [data-happy-desktop-ui="text-field-hint"]');
    const smallInput = view.$(
        '[data-testid="tf-small"] [data-happy-desktop-ui="text-field-input"]',
    );
    expect(hint.computedStyle("color")).toBe(tokenColor("--muted-foreground"));
    expect(hint.element.textContent).toBe("Shown publicly");
    expect(smallInput.element.getAttribute("aria-describedby")).toBe(hint.element.id);
    expect((await hint.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    const largeInput = view.$(
        '[data-testid="tf-large"] [data-happy-desktop-ui="text-field-input"]',
    );
    expect((await largeInput.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Leading icon: before the text, on the middle line, muted ------- */

    for (const size of sizes) {
        const id = `ic-${size}`;
        const control = view.$(
            `[data-testid="${id}"] [data-happy-desktop-ui="text-field-control"]`,
        );
        const iconBox = view.$(`[data-testid="${id}"] [data-happy-desktop-ui="text-field-icon"]`);
        const glyph = view.$(
            `[data-testid="${id}"] [data-happy-desktop-ui="text-field-icon"] [data-happy-desktop-ui="icon"]`,
        );
        const input = view.$(`[data-testid="${id}"] [data-happy-desktop-ui="text-field-input"]`);

        expect(iconBox.computedStyle("color"), `${id} icon color`).toBe(
            tokenColor("--muted-foreground"),
        );
        const glyphBounds = glyph.bounds();
        const controlBounds = control.bounds();
        expect(glyphBounds.x, `${id} icon inside`).toBeGreaterThan(controlBounds.x);
        expect(input.bounds().x, `${id} input after icon`).toBeGreaterThanOrEqual(
            glyphBounds.x + glyphBounds.width,
        );
        expect(
            Math.abs(
                glyphBounds.y +
                    glyphBounds.height / 2 -
                    (controlBounds.y + controlBounds.height / 2),
            ),
            `${id} icon vertical centering`,
        ).toBeLessThanOrEqual(0.5);
        expect((await glyph.visibleMetrics()).pixelCount, `${id} glyph ink`).toBeGreaterThan(0);
    }

    // Type passthrough.
    expect(
        (
            view.$('[data-testid="ic-small"] [data-happy-desktop-ui="text-field-input"]')
                .element as HTMLInputElement
        ).type,
    ).toBe("search");

    await view.screenshot("TextField.test");
}, 120_000);

it("holds TextField focus, error, disabled, textarea, width, and placeholder parity", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "flex-start" }}>
                <TextField
                    data-testid="focus-field"
                    label="Search"
                    placeholder="Search messages…"
                    style={{ width: "260px" }}
                />
            </div>
        ),
        { width: 320, height: 120, padding: 24 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "flex-start" }}>
                <TextField
                    data-testid="error-field"
                    error="Enter a valid email address"
                    label="Email"
                    style={{ width: "280px" }}
                    value="ada@example"
                />
            </div>
        ),
        { width: 340, height: 150, padding: 24 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "flex-start" }}>
                <TextField
                    data-testid="disabled-field"
                    disabled
                    label="Workspace ID"
                    style={{ width: "260px" }}
                    value="ws_9f31c2"
                />
            </div>
        ),
        { width: 320, height: 120, padding: 24 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "flex-start" }}>
                <TextField
                    data-testid="ta-field"
                    label="Topic"
                    multiline
                    rows={3}
                    style={{ width: "320px" }}
                    value={"Ship the Relay redesign.\nOwners on point."}
                />
            </div>
        ),
        { width: 360, height: 200, padding: 20 },
    );
    view.render(
        () => (
            <div
                style={{
                    background: "#ffffff",
                    boxSizing: "border-box",
                    padding: "20px",
                    width: "360px",
                }}
            >
                <div style={{ display: "grid", gap: "16px" }}>
                    <TextField
                        data-testid="fw-field"
                        fullWidth
                        label="Subject"
                        placeholder="What changed?"
                    />
                    <TextField data-testid="def-field" label="Default" placeholder="acme-studio" />
                </div>
            </div>
        ),
        { width: 400, height: 240, padding: 20 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", gap: "24px" }}>
                <TextField
                    data-testid="par-ph"
                    placeholder="ORBIT-2048"
                    style={{ width: "260px" }}
                />
                <TextField data-testid="par-val" style={{ width: "260px" }} value="ORBIT-2048" />
            </div>
        ),
        { width: 620, height: 96, padding: 24 },
    );
    await view.ready();

    /* ---- Focus treatment: paint only, geometry unchanged ---------------- */

    const focusControl = view.$(
        '[data-testid="focus-field"] [data-happy-desktop-ui="text-field-control"]',
    );
    const focusInput = view.$(
        '[data-testid="focus-field"] [data-happy-desktop-ui="text-field-input"]',
    );
    const restBounds = focusControl.bounds();
    const restBorder = focusControl.computedStyle("border-top-color");

    (focusInput.element as HTMLInputElement).focus();
    // Keep the regenerated baseline PNG caret-blink-proof.
    (focusInput.element as HTMLInputElement).style.caretColor = "transparent";
    // Outlast the colour transition before reading styles.
    await new Promise<void>((resolve) => setTimeout(resolve, 250));

    expect(document.activeElement).toBe(focusInput.element);
    // The focused field shows its ring colour on the border.
    expect(focusControl.computedStyle("border-top-color")).toBe(tokenColor("--ring"));
    expect(focusControl.bounds()).toEqual(restBounds);
    expect((await focusInput.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    await view.screenshot("TextField.states.test");

    (focusInput.element as HTMLInputElement).blur();
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    expect(focusControl.computedStyle("border-top-color")).toBe(restBorder);
    expect(focusControl.bounds()).toEqual(restBounds);

    /* ---- Error state ---------------------------------------------------- */

    const errorControl = view.$(
        '[data-testid="error-field"] [data-happy-desktop-ui="text-field-control"]',
    );
    const errorInput = view.$(
        '[data-testid="error-field"] [data-happy-desktop-ui="text-field-input"]',
    );
    const errorMsg = view.$(
        '[data-testid="error-field"] [data-happy-desktop-ui="text-field-error"]',
    );
    expect(errorControl.computedStyle("border-top-color")).toBe(tokenColor("--destructive"));
    expect(errorMsg.computedStyle("color")).toBe(tokenColor("--destructive"));
    expect(errorMsg.element.textContent).toBe("Enter a valid email address");
    expect(errorInput.element.getAttribute("aria-invalid")).toBe("true");
    expect(errorInput.element.getAttribute("aria-describedby")).toBe(errorMsg.element.id);
    expect((await errorMsg.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Disabled state ------------------------------------------------- */

    const disabledInput = view.$(
        '[data-testid="disabled-field"] [data-happy-desktop-ui="text-field-input"]',
    );
    expect((disabledInput.element as HTMLInputElement).disabled).toBe(true);
    expect(disabledInput.computedStyle("cursor")).toBe("not-allowed");
    expect((await disabledInput.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Multiline textarea --------------------------------------------- */

    const taControl = view.$(
        '[data-testid="ta-field"] [data-happy-desktop-ui="text-field-control"]',
    );
    const taInput = view.$('[data-testid="ta-field"] [data-happy-desktop-ui="text-field-input"]');
    expect(taInput.element.tagName).toBe("TEXTAREA");
    expect(taInput.element.getAttribute("rows")).toBe("3");
    // The textarea holds both lines and its control grows around it.
    expect((taInput.element as HTMLTextAreaElement).value).toBe(
        "Ship the Relay redesign.\nOwners on point.",
    );
    expect(taControl.bounds().height).toBeGreaterThanOrEqual(taInput.bounds().height);
    expect(taControl.bounds().height).toBeGreaterThan(restBounds.height);
    expect((await taInput.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Width: fullWidth fills its container; default is 240px ---------- */

    // 360px container − 40px padding = 320px content.
    expect(view.$('[data-testid="fw-field"]').bounds().width).toBe(320);
    expect(
        view.$('[data-testid="fw-field"] [data-happy-desktop-ui="text-field-control"]').bounds()
            .width,
    ).toBe(320);
    expect(view.$('[data-testid="def-field"]').bounds().width).toBe(240);

    /* ---- Placeholder vs value baseline parity --------------------------- */

    const parPh = view.$('[data-testid="par-ph"] [data-happy-desktop-ui="text-field-input"]');
    const parVal = view.$('[data-testid="par-val"] [data-happy-desktop-ui="text-field-input"]');
    const parValControl = view.$(
        '[data-testid="par-val"] [data-happy-desktop-ui="text-field-control"]',
    );
    expect(parPh.element.getAttribute("placeholder")).toBe("ORBIT-2048");
    expect((parVal.element as HTMLInputElement).value).toBe("ORBIT-2048");
    await expectPlaceholderPaint(parPh.element as HTMLInputElement);

    const phInk = await parPh.visibleMetrics();
    const valInk = await parVal.visibleMetrics();
    expect(phInk.pixelCount).toBeGreaterThan(0);
    expect(valInk.pixelCount).toBeGreaterThan(0);
    // Both fields share one surface row, so their baselines sit at the same
    // device-pixel phase: the placeholder must paint on exactly the same
    // baseline as the identical committed value.
    expect(
        Math.abs(phInk.center.y + parPh.bounds().y - (valInk.center.y + parVal.bounds().y)),
        "placeholder vs value baseline parity",
    ).toBeLessThanOrEqual(0.4);
    // Committed "ORBIT-2048" (caps + lining digits) centers on the control's midline.
    expect(
        Math.abs(
            valInk.center.y +
                (parVal.bounds().y - parValControl.bounds().y) -
                parValControl.bounds().height / 2,
        ),
        "value vertical centroid",
    ).toBeLessThanOrEqual(0.75);
}, 120_000);
