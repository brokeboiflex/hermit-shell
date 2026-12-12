import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles/onboarding-sky.css";
import "./styles/window-chrome.css";
import "./styles.css";
import "./styles/lottie-scene.css";
import { WindowsSandboxSetup, type WindowsSandboxSetupState } from "./WindowsSandboxSetup";
import { createRenderer } from "./testing";

it("keeps the onboarding page and button still while Windows setup waits or needs another attempt", async () => {
    let state: WindowsSandboxSetupState = "before";
    let continued = 0;
    const listeners = new Set<() => void>();
    const publish = (next: WindowsSandboxSetupState) => {
        state = next;
        flushSync(() => {
            for (const listener of listeners) listener();
        });
    };
    function Fixture() {
        const current = useSyncExternalStore(
            (listener) => {
                listeners.add(listener);
                return () => listeners.delete(listener);
            },
            () => state,
        );
        return (
            <div
                data-testid="frame"
                style={{ width: 720, height: 640, transform: "translateZ(0)" }}
            >
                <WindowsSandboxSetup
                    appearance="light"
                    state={current}
                    onContinue={() => {
                        continued += 1;
                        publish("waiting");
                    }}
                />
            </div>
        );
    }
    const view = createRenderer();
    view.render(() => <Fixture />, { width: 720, height: 640, padding: 0 });
    await view.ready();
    const screen = view.$('[data-testid="windows-sandbox-setup"]').element;
    const action = screen.querySelector<HTMLButtonElement>(
        '[data-happy-desktop-ui="setup-page-footer"] button',
    )!;
    const scene = view.$('[data-name="spider-catching-bug"]');
    const bounds = action.getBoundingClientRect().toJSON();
    const frame = view.$('[data-testid="frame"]').element.getBoundingClientRect();
    expect(window.devicePixelRatio).toBe(2);
    // The action spans its card, centred in the window.
    expect(bounds.width).toBeGreaterThan(0);
    expect(Math.abs(bounds.x - frame.x - (frame.right - bounds.right))).toBeLessThanOrEqual(1);
    const title = screen.querySelector("h1")!.getBoundingClientRect().toJSON();
    expect(title.top).toBeGreaterThan(scene.element.getBoundingClientRect().bottom - 0.5);
    expect(scene.width()).toBeGreaterThan(0);
    expect(scene.width()).toBe(scene.height());
    expect(scene.element.getAttribute("data-play")).toBe("on-appear");
    expect(screen.querySelector('[role="dialog"]')).toBeNull();
    expect(screen.textContent).toContain("Set up a safety net for agents");
    expect(screen.textContent).toContain("Auto review helps catch unintended actions");
    const steps = screen.querySelector('[data-happy-desktop-ui="onboarding-steps"]')!.textContent!;
    expect(steps.indexOf("Subscriptions")).toBeLessThan(steps.indexOf("Sandbox"));
    expect(steps.indexOf("Sandbox")).toBeLessThan(steps.indexOf("Get Mobile App"));
    expect(continued).toBe(0);
    await userEvent.click(action);
    expect(continued).toBe(1);
    expect(action.disabled).toBe(true);
    expect(screen.querySelector('[role="status"]')?.textContent).toBe("Waiting for Windows…");
    publish("unfinished");
    expect(screen.querySelector('[role="status"]')?.textContent).toBe(
        "Sandbox setup didn’t finish.",
    );
    expect(action.textContent).toBe("Try again");
    expect(action.disabled).toBe(false);
    expect(view.$('[data-testid="windows-sandbox-setup"]').element).toBe(screen);
    expect(action.getBoundingClientRect().toJSON()).toEqual(bounds);
    expect(screen.querySelector("h1")!.getBoundingClientRect().toJSON()).toEqual(title);
    await userEvent.click(action);
    expect(continued).toBe(2);
    expect(action.disabled).toBe(true);
    expect(action.getBoundingClientRect().toJSON()).toEqual(bounds);
    expect(screen.querySelector("h1")!.getBoundingClientRect().toJSON()).toEqual(title);
});
