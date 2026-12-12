import { useState } from "react";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { Composer } from "./Composer";
import { createRenderer } from "./testing";

/*
 * Stop outlives the conversation's own turn while the agents it delegated to
 * are still working. Pressing it then asks first, in a card hung just above
 * the circle; the conversation's own Stop is untouched.
 */

type Harness = {
    readonly running?: boolean;
    readonly subagentsRunning?: boolean;
    readonly value?: string;
    readonly theme?: "light" | "dark";
    /** Leaves out the test's own toggles, for a capture of the composer alone. */
    readonly bare?: boolean;
};

function StopHarness(props: Harness) {
    const [running, setRunning] = useState(props.running ?? false);
    const [subagentsRunning, setSubagentsRunning] = useState(props.subagentsRunning ?? false);
    const [value, setValue] = useState(props.value ?? "");
    const [stops, setStops] = useState<string[]>([]);
    return (
        <div
            style={{
                background: "var(--background)",
                boxSizing: "border-box",
                height: "420px",
                padding: "160px 20px 20px",
            }}
        >
            <Composer
                data-testid="composer"
                onSend={() => undefined}
                onStop={() => setStops((all) => [...all, "run"])}
                onSubagentsStop={() => setStops((all) => [...all, "subagents"])}
                onValueChange={setValue}
                running={running}
                subagentsRunning={subagentsRunning}
                value={value}
            />
            <output data-testid="stops">{stops.join(",")}</output>
            {props.bare ? null : (
                <>
                    <button
                        data-testid="toggle-run"
                        onClick={() => setRunning((on) => !on)}
                        type="button"
                    >
                        run
                    </button>
                    <button
                        data-testid="toggle-subagents"
                        onClick={() => setSubagentsRunning((on) => !on)}
                        type="button"
                    >
                        subagents
                    </button>
                </>
            )}
        </div>
    );
}

function open(harness: Harness = { subagentsRunning: true }) {
    const view = createRenderer();
    view.render(() => <StopHarness {...harness} />, { width: 560, height: 420, padding: 0 });
    const part = (selector: string) => view.container.querySelector<HTMLElement>(selector);
    // The question opens in the stock Popover's portal, outside the composer.
    const popover = () =>
        document.querySelector<HTMLElement>('[data-happy-desktop-ui="confirm-popover"]');
    return {
        view,
        stop: () => part('[data-action="stop"]'),
        send: () => part('[aria-label="Send message"]'),
        popover,
        action: (name: "cancel" | "confirm") =>
            popover()!.querySelector<HTMLElement>(`[data-action="${name}"]`)!,
        textarea: () => part('[data-happy-desktop-ui="composer-textarea"]') as HTMLTextAreaElement,
        stops: () => part('[data-testid="stops"]')!.textContent,
        toggle: (name: "run" | "subagents") => part(`[data-testid="toggle-${name}"]`)!,
    };
}

it("keeps Stop for working subagents and asks above it before stopping them", async () => {
    const harness = open();
    await harness.view.ready();

    const stop = harness.stop()!;
    expect(stop.getAttribute("aria-label")).toBe("Stop subagents");
    expect(stop.hasAttribute("disabled")).toBe(false);
    expect(stop.getAttribute("aria-expanded")).toBe("false");
    expect(harness.popover()).toBeNull();

    await userEvent.click(stop);
    await expect.poll(harness.popover).not.toBeNull();
    const popover = harness.popover()!;
    expect(popover.getAttribute("role")).toBe("dialog");
    expect(popover.textContent).toContain("Stop all subagents?");
    expect(harness.action("confirm").textContent).toBe("Stop subagents");
    expect(stop.getAttribute("aria-expanded")).toBe("true");
    // Asking is not stopping, and a stray Enter would keep things as they are.
    expect(harness.stops()).toBe("");
    expect(document.activeElement).toBe(harness.action("cancel"));

    // Hung from the circle: the same right edge, just above it, over the draft.
    const stopBox = stop.getBoundingClientRect();
    await expect
        .poll(() => Math.round(popover.getBoundingClientRect().right - stopBox.right))
        .toBe(0);
    await expect.poll(() => popover.getBoundingClientRect().bottom <= stopBox.top).toBe(true);
    const card = popover.getBoundingClientRect();
    expect(stopBox.top - card.bottom).toBeLessThanOrEqual(8);
    const draft = harness.textarea().getBoundingClientRect();
    expect(card.bottom).toBeGreaterThan(draft.top);

    await userEvent.click(harness.action("confirm"));
    expect(harness.stops()).toBe("subagents");
    await expect.poll(harness.popover).toBeNull();
    expect(document.activeElement).toBe(harness.textarea());
}, 120_000);

it("cancels with Escape, Cancel, or a press anywhere else, and stops nothing", async () => {
    const harness = open();
    await harness.view.ready();

    await userEvent.click(harness.stop()!);
    await userEvent.keyboard("{Escape}");
    await expect.poll(harness.popover).toBeNull();
    expect(document.activeElement).toBe(harness.stop());

    await userEvent.click(harness.stop()!);
    await userEvent.click(harness.action("cancel"));
    await expect.poll(harness.popover).toBeNull();
    expect(document.activeElement).toBe(harness.stop());

    // Pressing the circle again closes the question it asked.
    await userEvent.click(harness.stop()!);
    await expect.poll(harness.popover).not.toBeNull();
    await userEvent.click(harness.stop()!);
    await expect.poll(harness.popover).toBeNull();

    // The composer's own draft is "anywhere else" too; the card covers its
    // trailing end, so the press lands at its leading edge.
    await userEvent.click(harness.stop()!);
    await userEvent.click(harness.textarea(), { position: { x: 8, y: 8 } });
    await expect.poll(harness.popover).toBeNull();

    await userEvent.click(harness.stop()!);
    await userEvent.click(harness.toggle("run").parentElement!, { position: { x: 4, y: 4 } });
    await expect.poll(harness.popover).toBeNull();
    expect(harness.stops()).toBe("");
}, 120_000);

it("keeps focus inside the question while it is open", async () => {
    const harness = open();
    await harness.view.ready();

    await userEvent.click(harness.stop()!);
    await expect.poll(() => document.activeElement).toBe(harness.action("cancel"));
    // Tab past either end passes through Base UI's focus guard, which hands
    // focus back to the other end once the engine has delivered its focus event.
    await userEvent.keyboard("{Tab}");
    await expect.poll(() => document.activeElement).toBe(harness.action("confirm"));
    await userEvent.keyboard("{Tab}");
    await expect.poll(() => document.activeElement).toBe(harness.action("cancel"));
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.poll(() => document.activeElement).toBe(harness.action("confirm"));
    await userEvent.keyboard("{Enter}");
    expect(harness.stops()).toBe("subagents");
}, 120_000);

it("stops the conversation's own run at once, exactly as before", async () => {
    const harness = open({ running: true, subagentsRunning: true });
    await harness.view.ready();

    const stop = harness.stop()!;
    expect(stop.getAttribute("aria-label")).toBe("Stop the agent");
    expect(stop.hasAttribute("aria-haspopup")).toBe(false);
    await userEvent.click(stop);
    expect(harness.stops()).toBe("run");
    expect(harness.popover()).toBeNull();

    // Escape in the draft stops the run; with only subagents working it asks nothing.
    await userEvent.click(harness.textarea());
    await userEvent.keyboard("{Escape}");
    expect(harness.stops()).toBe("run,run");
    await userEvent.click(harness.toggle("run"));
    await userEvent.click(harness.textarea());
    await userEvent.keyboard("{Escape}");
    expect(harness.stops()).toBe("run,run");
    expect(harness.popover()).toBeNull();
}, 120_000);

it("drops the question when there is nothing left to answer", async () => {
    const harness = open();
    await harness.view.ready();

    // The conversation's own turn starts: Stop is the ordinary Stop again.
    await userEvent.click(harness.stop()!);
    await userEvent.click(harness.toggle("run"));
    expect(harness.popover()).toBeNull();
    expect(harness.stop()!.getAttribute("aria-label")).toBe("Stop the agent");
    await userEvent.click(harness.toggle("run"));
    expect(harness.popover()).toBeNull();

    // The subagents finish: the circle sends again, and when they start once
    // more the old question does not come back by itself.
    await userEvent.click(harness.stop()!);
    await userEvent.click(harness.toggle("subagents"));
    expect(harness.popover()).toBeNull();
    expect(harness.stop()).toBeNull();
    expect(harness.send()).not.toBeNull();
    await userEvent.click(harness.toggle("subagents"));
    expect(harness.stop()).not.toBeNull();
    expect(harness.popover()).toBeNull();
    expect(harness.stops()).toBe("");
}, 120_000);

it("gives the circle back to sending while a draft is written", async () => {
    const harness = open({ subagentsRunning: true, value: "Also check the docs" });
    await harness.view.ready();
    expect(harness.stop()).toBeNull();
    expect(harness.send()).not.toBeNull();

    const idle = open({ subagentsRunning: false });
    await idle.view.ready();
    expect(idle.stop()).toBeNull();
}, 120_000);

it.each(["light", "dark"] as const)(
    "paints the question on the raised surface in the %s theme",
    async (theme) => {
        // The question opens in a portal on the page root, where the app
        // keeps its appearance class.
        document.documentElement.classList.toggle("dark", theme === "dark");
        try {
            const harness = open({ subagentsRunning: true, theme, bare: true });
            await harness.view.ready();
            await userEvent.click(harness.stop()!);
            await expect.poll(harness.popover).not.toBeNull();
            await harness.view.ready();

            const reference = document.createElement("span");
            reference.style.background = "var(--popover)";
            reference.style.color = "var(--popover-foreground)";
            document.body.append(reference);
            const card = harness.popover()!;
            // The stock popover surface, its words in the popover's own ink.
            expect(getComputedStyle(card).backgroundColor).toBe(
                getComputedStyle(reference).backgroundColor,
            );
            expect(getComputedStyle(card).color).toBe(getComputedStyle(reference).color);
            reference.remove();
            expect(card.querySelector('[data-slot="popover-title"]')?.textContent).toBe(
                "Stop all subagents?",
            );
            // The actions sit at the card's end, Cancel before the action, one height.
            const cancel = harness.action("cancel").getBoundingClientRect();
            const confirm = harness.action("confirm").getBoundingClientRect();
            const box = card.getBoundingClientRect();
            expect(cancel.height).toBe(confirm.height);
            expect(confirm.left).toBeGreaterThan(cancel.right);
            expect(confirm.right).toBeLessThanOrEqual(box.right);
            await harness.view.screenshot(`Composer.stopSubagents.${theme}.test`);
        } finally {
            document.documentElement.classList.remove("dark");
        }
    },
    120_000,
);
