import { useSyncExternalStore } from "react";
import { ThemeProvider } from "shadcn-theme-provider";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import {
    appearanceStoreCreate,
    experimentsStoreCreate,
    gptLiveStoreCreate,
    happyAgentSettingsStoreCreate,
} from "happy-desktop-state";
import { AppHappyAgentSettingsView } from "../../happy-desktop-app/sources/views/AppHappyAgentSettingsView";
import "./styles.css";
import { GptLiveSettings } from "./GptLiveSettings";
import { createRenderer } from "./testing";
import { themeOptions } from "./themes";

it("renders the default-off opt-in and preserves switch identity and focus when changed", async () => {
    const store = gptLiveStoreCreate();
    let subscriptions = 0;
    const subscribe = (listener: () => void) => {
        subscriptions++;
        const unsubscribe = store.subscribe(listener);
        return () => {
            subscriptions--;
            unsubscribe();
        };
    };
    function Fixture() {
        const snapshot = useSyncExternalStore(subscribe, store.get, store.get);
        return (
            <GptLiveSettings
                enabled={snapshot.gptLiveEnabled}
                onEnabledChange={store.gptLiveEnabledUpdate}
            />
        );
    }
    const view = createRenderer();
    view.render(() => <Fixture />, { width: 720, height: 340, padding: 24 });
    await view.ready();

    expect(window.devicePixelRatio).toBe(2);
    expect(subscriptions).toBe(1);
    const control = view.$('[role="switch"]').element as HTMLElement;
    expect(control.getAttribute("aria-checked")).toBe("false");
    expect(control.getAttribute("aria-label")).toBe("Enable GPT-Live voice");
    const section = view.$('[data-happy-desktop-ui="happy-agent-settings-section"]');
    expect(section.element.textContent).toContain("Adds a phone beside Settings.");
    // The switch ends its row; the label leads it.
    const row = view.$('[data-happy-desktop-ui="form-row"]');
    const switchBox = view.$('[role="switch"]').bounds();
    expect(
        Math.abs(switchBox.x + switchBox.width - (row.bounds().x + row.bounds().width)),
    ).toBeLessThanOrEqual(0.5);
    const label = view.$('[data-happy-desktop-ui="form-row-label"]');
    expect(label.bounds().x).toBeLessThan(switchBox.x);
    const ink = await label.visibleMetrics();
    expect(ink.pixelCount).toBeGreaterThan(0);
    expect(ink.bounds.x).toBeGreaterThanOrEqual(0);
    expect(ink.bounds.y).toBeGreaterThanOrEqual(0);
    expect(ink.bounds.y + ink.bounds.height).toBeLessThanOrEqual(label.bounds().height);
    await view.screenshot("GptLiveSettings.off.test");

    // Activate from the keyboard so every engine keeps the control focused
    // while the update proves that its existing DOM node survives.
    control.focus();
    expect(document.activeElement).toBe(control);
    await userEvent.keyboard(" ");
    await expect.poll(() => control.getAttribute("aria-checked")).toBe("true");
    expect(view.$('[role="switch"]').element).toBe(control);
    expect(document.activeElement).toBe(control);
    expect(subscriptions).toBe(1);
    expect(store.get().gptLiveEnabled).toBe(true);
    // The shared switch animates its thumb; measure the settled on state.
    // The stock thumb settles at the track's far end.
    await expect
        .poll(() => {
            const track = control.getBoundingClientRect();
            const thumb = control
                .querySelector('[data-slot="switch-thumb"]')!
                .getBoundingClientRect();
            return thumb.left + thumb.width / 2 > track.left + track.width / 2;
        })
        .toBe(true);
    await view.screenshot("GptLiveSettings.on.test");
    await userEvent.keyboard(" ");
    await expect.poll(() => control.getAttribute("aria-checked")).toBe("false");
    expect(store.get().gptLiveEnabled).toBe(false);
    expect(document.activeElement).toBe(control);
    view.destroy();
    expect(subscriptions).toBe(0);
});

it("keeps one Voice calls switch on the Voice page that moves the experiment with it", async () => {
    const experiments = experimentsStoreCreate();
    // A previously enabled voice preference must not expose the gated footer.
    const voice = gptLiveStoreCreate(
        { read: () => ({ gptLiveEnabled: true }), write: () => {} },
        undefined,
        experiments,
    );
    const appearance = appearanceStoreCreate();
    const settings = happyAgentSettingsStoreCreate();
    const directorySnapshot = { happyAgents: [] };
    const directory = {
        get: () => directorySnapshot,
        subscribe: () => () => {},
        happyAgentActivate: () => {},
    };
    let route = "general";
    const listeners = new Set<() => void>();
    const routeSubscribe = (listener: () => void) => {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    };
    function Fixture() {
        const section = useSyncExternalStore(
            routeSubscribe,
            () => route,
            () => route,
        );
        // The settings window reads its appearance from the ThemeProvider the
        // renderer puts around the whole app.
        return (
            <ThemeProvider {...themeOptions}>
                <AppHappyAgentSettingsView
                    appearance={appearance}
                    experiments={experiments}
                    gptLive={voice}
                    happyAgents={directory}
                    onCategorySelect={(next) => {
                        route = next;
                        for (const listener of listeners) listener();
                    }}
                    onClose={() => {}}
                    section={section}
                    settings={settings}
                />
            </ThemeProvider>
        );
    }
    const view = createRenderer();
    view.render(() => <Fixture />, { width: 1100, height: 800, padding: 0 });
    const category = (name: string) =>
        [
            ...document.querySelectorAll<HTMLButtonElement>(
                'button[data-happy-desktop-ui="sidebar-item"]',
            ),
        ].find(
            (node) =>
                node.querySelector('[data-happy-desktop-ui="sidebar-item-label"]')?.textContent ===
                name,
        );
    try {
        await view.ready();
        expect(category("Voice")).toBeDefined();
        expect(document.querySelector('[aria-label="Enable GPT-Live voice"]')).toBeNull();
        expect(document.querySelector(".happy-gpt-live__bar")).toBeNull();
        await view.screenshot("GptLiveSettings.experimental-hidden.test");
        await userEvent.click(category("Voice")!);
        await expect
            .poll(() => document.querySelector('[aria-label="Enable GPT-Live voice"]') !== null)
            .toBe(true);
        const control = view.$('[aria-label="Enable GPT-Live voice"]').element as HTMLElement;
        // Before opt-in the switch reads off, even over an old enabled preference.
        expect(control.hasAttribute("data-disabled")).toBe(false);
        expect(control.getAttribute("aria-checked")).toBe("false");
        expect(document.querySelector('[aria-label="Voice account"]')).not.toBeNull();
        await userEvent.click(category("Experimental")!);
        expect(document.querySelector('[aria-label="Voice calls"]')).toBeNull();
        await userEvent.click(category("Voice")!);
        await userEvent.click(view.$('[aria-label="Enable GPT-Live voice"]').element);
        await expect
            .poll(() =>
                view.$('[aria-label="Enable GPT-Live voice"]').element.getAttribute("aria-checked"),
            )
            .toBe("true");
        expect(experiments.get().voice).toBe(true);
        expect(voice.get().gptLiveEnabled).toBe(true);
        await expect
            .poll(() => {
                const switchControl = view.$('[aria-label="Enable GPT-Live voice"]').element;
                const thumb = switchControl
                    .querySelector('[data-slot="switch-thumb"]')!
                    .getBoundingClientRect();
                const track = switchControl.getBoundingClientRect();
                return thumb.left + thumb.width / 2 > track.left + track.width / 2;
            })
            .toBe(true);
        await view.screenshot("GptLiveSettings.experimental-voice.test");
        await userEvent.click(view.$('[aria-label="Enable GPT-Live voice"]').element);
        await expect
            .poll(() =>
                view.$('[aria-label="Enable GPT-Live voice"]').element.getAttribute("aria-checked"),
            )
            .toBe("false");
        expect(experiments.get().voice).toBe(false);
        expect(voice.get().gptLiveEnabled).toBe(false);
        expect(document.querySelector(".happy-gpt-live__bar")).toBeNull();
    } finally {
        view.destroy();
        voice[Symbol.dispose]();
        appearance[Symbol.dispose]();
    }
});
