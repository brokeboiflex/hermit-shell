import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { Checkbox } from "./Checkbox";
import { createRenderer } from "./testing";

const LABEL = "Enable notifications";

it("draws every state as a stock Checkbox in a horizontal Field with its label", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: "16px",
                    padding: "20px",
                }}
            >
                <Checkbox checked={false} data-testid="cb-unchecked" label={LABEL} />
                <Checkbox checked data-testid="cb-checked" label={LABEL} />
                <Checkbox
                    checked={false}
                    data-testid="cb-indeterminate"
                    indeterminate
                    label={LABEL}
                />
                <Checkbox checked={false} data-testid="cb-disabled" disabled label={LABEL} />
                <Checkbox checked data-testid="cb-disabled-checked" disabled label={LABEL} />
            </div>
        ),
        { width: 300, height: 220, padding: 0 },
    );
    // Box-only controls (DataTable selection column): no label.
    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "center", gap: "16px", padding: "20px" }}>
                <Checkbox aria-label="Select row" checked={false} data-testid="box-unchecked" />
                <Checkbox aria-label="Select all" checked data-testid="box-checked" />
                <Checkbox
                    aria-label="Select all"
                    checked={false}
                    data-testid="box-indeterminate"
                    indeterminate
                />
            </div>
        ),
        { width: 220, height: 78, padding: 0 },
    );
    await view.ready();

    const control = (id: string) =>
        view.$(`[data-testid="${id}"] [data-happy-desktop-ui="checkbox-control"]`);
    const label = (id: string) =>
        view.container.querySelector<HTMLElement>(
            `[data-testid="${id}"] [data-happy-desktop-ui="checkbox-label"]`,
        );

    /* ---- Root: a horizontal stock Field ------------------------------------ */
    const root = view.$('[data-testid="cb-checked"]');
    expect(root.element.getAttribute("data-slot")).toBe("field");
    expect(root.element.getAttribute("data-orientation")).toBe("horizontal");

    /* ---- The control states its checked state ------------------------------ */
    for (const [id, checked] of [
        ["cb-unchecked", "false"],
        ["cb-checked", "true"],
        ["cb-indeterminate", "mixed"],
        ["box-unchecked", "false"],
        ["box-checked", "true"],
        ["box-indeterminate", "mixed"],
    ] as const) {
        const box = control(id);
        expect(box.element.getAttribute("role"), id).toBe("checkbox");
        expect(box.element.getAttribute("aria-checked"), id).toBe(checked);
        // A mark paints only when checked or mixed.
        const mark = box.element.querySelector('[data-slot="checkbox-indicator"]');
        if (checked === "false") expect(mark, `${id} no mark`).toBeNull();
        else expect((await box.visibleMetrics()).pixelCount, `${id} mark`).toBeGreaterThan(0);
        // Every box keeps the same square, whatever its state.
        expect(box.bounds().width, id).toBe(box.bounds().height);
        expect(box.bounds().width, id).toBe(control("cb-unchecked").bounds().width);
    }

    /* ---- The label names the control and sits on its centre line ----------- */
    for (const id of ["cb-unchecked", "cb-checked", "cb-indeterminate"]) {
        const text = label(id)!;
        expect(text.textContent, id).toBe(LABEL);
        // The label is for the control's own input, inside this field.
        const target = document.getElementById(text.getAttribute("for") ?? "");
        expect(target, id).not.toBeNull();
        expect(view.$(`[data-testid="${id}"]`).element.contains(target), id).toBe(true);
        const box = control(id).element.getBoundingClientRect();
        const words = text.getBoundingClientRect();
        expect(words.left, `${id} label after the box`).toBeGreaterThan(box.right);
        expect(
            Math.abs(box.top + box.height / 2 - (words.top + words.height / 2)),
            `${id} box/label centre`,
        ).toBeLessThanOrEqual(1);
    }

    /* ---- Box-only roots carry no label and are as wide as the box ---------- */
    for (const id of ["box-unchecked", "box-checked", "box-indeterminate"]) {
        expect(label(id), `${id} label absent`).toBeNull();
        expect(view.$(`[data-testid="${id}"]`).bounds().width, id).toBe(control(id).bounds().width);
    }
    expect(control("box-unchecked").element.getAttribute("aria-label")).toBe("Select row");

    /* ---- Disabled: the control is disabled and the field says so ----------- */
    for (const id of ["cb-disabled", "cb-disabled-checked"]) {
        expect(view.$(`[data-testid="${id}"]`).element.getAttribute("data-disabled"), id).toBe(
            "true",
        );
        expect(control(id).element.hasAttribute("data-disabled"), id).toBe(true);
        expect(Number(control(id).computedStyle("opacity")), id).toBeLessThan(1);
    }
    expect((await control("cb-disabled-checked").visibleMetrics()).pixelCount).toBeGreaterThan(0);

    await view.screenshot("Checkbox.test");
}, 120_000);

it("shows a focus ring without moving and reports changes through onChange", async () => {
    const changes: boolean[] = [];
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ padding: "20px" }}>
                <button data-testid="before" type="button">
                    Before
                </button>
                <Checkbox
                    checked={false}
                    data-testid="focus-cb"
                    label="Subscribe to updates"
                    onChange={(value) => changes.push(value)}
                />
            </div>
        ),
        { width: 260, height: 90, padding: 0 },
    );
    await view.ready();

    const box = view.$('[data-testid="focus-cb"] [data-happy-desktop-ui="checkbox-control"]');
    const restingShadow = box.computedStyle("box-shadow");
    const restingBounds = box.bounds();

    // Keyboard focus lights the stock ring on the box.
    (view.$('[data-testid="before"]').element as HTMLButtonElement).focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(box.element);
    await expect.poll(() => box.computedStyle("box-shadow")).not.toBe(restingShadow);
    // The ring is paint-only: geometry must not shift.
    expect(box.bounds()).toEqual(restingBounds);

    await view.screenshot("Checkbox.focus");

    // Space toggles the focused control; a click on the box or the label does too.
    await userEvent.keyboard(" ");
    expect(changes).toEqual([true]);
    await userEvent.click(box.element);
    expect(changes).toEqual([true, true]);
    await userEvent.click(
        view.$('[data-testid="focus-cb"] [data-happy-desktop-ui="checkbox-label"]').element,
    );
    expect(changes).toEqual([true, true, true]);
}, 120_000);
