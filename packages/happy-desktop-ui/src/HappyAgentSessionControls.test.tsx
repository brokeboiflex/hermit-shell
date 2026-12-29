import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { HappyAgentMenusSnapshot, HappyAgentThinkingLevel } from "happy-desktop-state";
import "./theme.css";
import "./styles.css";
import { HappyAgentSessionControls } from "./HappyAgentSessionControls";
import { createRenderer } from "./testing";

const menusListed: Omit<HappyAgentMenusSnapshot, "currentOption"> = {
    modelOptions: [
        {
            providerId: "codex",
            providerType: "codex",
            modelId: "gpt-5.6-sol",
            name: "GPT Sol",
            disabled: false,
            current: true,
            efforts: [
                { level: "medium", label: "Medium" },
                { level: "high", label: "High" },
            ],
            defaultEffort: "medium",
        },
        {
            providerId: "claude",
            providerType: "claude",
            modelId: "opus-4-8",
            name: "Opus",
            disabled: false,
            current: false,
            efforts: [
                { level: "medium", label: "Medium" },
                { level: "high", label: "High" },
            ],
            defaultEffort: "medium",
        },
    ],
    effortOptions: [
        { level: "medium", label: "Medium", current: true, isDefault: true },
        { level: "high", label: "High", current: false, isDefault: false },
    ],
    permissionModeOptions: [
        { mode: "auto", label: "Auto", current: true },
        { mode: "read_only", label: "Read only", current: false },
    ],
    serviceTierOptions: [
        { tier: null, label: "Standard", current: true },
        { tier: "fast", label: "Fast", current: false },
    ],
    currentProviderId: "codex",
    currentModelId: "gpt-5.6-sol",
    currentAccount: "available",
    currentEffort: "medium",
    currentPermissionMode: "auto",
    currentServiceTier: undefined,
};

const menus: HappyAgentMenusSnapshot = {
    ...menusListed,
    currentOption: menusListed.modelOptions[0],
};

it("opens a control menu, selects an option, and closes on outside pointer-down", async () => {
    const efforts: (HappyAgentThinkingLevel | undefined)[] = [];
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ padding: "40px", width: "620px", height: "260px" }}>
                <HappyAgentSessionControls
                    data-testid="controls"
                    menus={menus}
                    onEffortChange={(effort) => efforts.push(effort)}
                />
            </div>
        ),
        { width: 700, height: 340, padding: 0 },
    );
    await view.ready();

    // Trigger shows the current value.
    expect(
        view.$(
            '[data-testid="happy-agent-control-effort"] [data-happy-desktop-ui="happy-agent-control-value"]',
        ).element.textContent,
    ).toBe("Medium");

    const trigger = view.$(
        '[data-testid="happy-agent-control-effort"] [data-happy-desktop-ui="happy-agent-control-trigger"]',
    ).element as HTMLButtonElement;
    // The menu opens in the stock DropdownMenu's portal.
    const menu = () =>
        document.querySelector<HTMLElement>('[data-happy-desktop-ui="happy-agent-control-menu"]');
    expect(menu()).toBeNull();

    trigger.click();
    await vi.waitFor(() => expect(menu()).not.toBeNull());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    // The current option carries the check in its leading slot; the others none.
    expect(
        menu()!
            .querySelector('[data-item-id="medium"] [data-happy-desktop-ui="icon"]')
            ?.getAttribute("data-name"),
    ).toBe("check");
    expect(
        menu()!.querySelector('[data-item-id="high"] [data-happy-desktop-ui="icon"]'),
    ).toBeNull();

    // Choose the non-current effort → level reported, menu closes.
    menu()!.querySelector<HTMLElement>('[data-item-id="high"]')!.click();
    await vi.waitFor(() => expect(efforts.length).toBe(1));
    expect(efforts[0]).toBe("high");
    await vi.waitFor(() => expect(menu()).toBeNull());

    // Reopen, then dismiss with a press outside it.
    trigger.click();
    await vi.waitFor(() => expect(menu()).not.toBeNull());
    await userEvent.click(view.container.firstElementChild!, {
        force: true,
        position: { x: 4, y: 4 },
    });
    await vi.waitFor(() => expect(menu()).toBeNull());
    expect(efforts).toHaveLength(1);

    await view.screenshot("HappyAgentSessionControls.test");
}, 120_000);

it("renders only the requested controls, in the requested order", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <HappyAgentSessionControls
                data-testid="split"
                fields={["permission", "tier"]}
                menus={menus}
            />
        ),
        { width: 620, height: 120, padding: 16 },
    );
    await view.ready();

    // Unrequested controls are omitted.
    expect(view.container.querySelector('[data-testid="happy-agent-control-model"]')).toBeNull();
    expect(view.container.querySelector('[data-testid="happy-agent-control-effort"]')).toBeNull();

    // The permission mode names itself, so it carries no caption at all.
    const rendered = [
        ...view.container.querySelectorAll<HTMLElement>(
            '[data-happy-desktop-ui="happy-agent-control-label"]',
        ),
    ].map((label) => label.textContent);
    expect(rendered).toEqual(["Speed"]);
    expect(
        view.$(
            '[data-testid="happy-agent-control-permission"] [data-happy-desktop-ui="happy-agent-control-value"]',
        ).element.textContent,
    ).toBe("Auto");
});

it("drops the speed control for a model that offers only the standard tier", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <HappyAgentSessionControls
                data-testid="standard-only"
                fields={["permission", "tier"]}
                menus={{
                    ...menus,
                    serviceTierOptions: [{ tier: null, label: "Standard", current: true }],
                }}
            />
        ),
        { width: 620, height: 120, padding: 16 },
    );
    await view.ready();

    expect(view.container.querySelector('[data-testid="happy-agent-control-tier"]')).toBeNull();
    expect(
        view.container.querySelector('[data-testid="happy-agent-control-permission"]'),
    ).not.toBeNull();
});

it("defaults to every control when no fields are requested", async () => {
    const view = createRenderer();
    view.render(() => <HappyAgentSessionControls data-testid="all" menus={menus} />, {
        width: 760,
        height: 120,
        padding: 16,
    });
    await view.ready();

    const rendered = [
        ...view.container.querySelectorAll<HTMLElement>(
            '[data-happy-desktop-ui="happy-agent-control-label"]',
        ),
    ].map((label) => label.textContent);
    expect(rendered).toEqual(["Effort", "Speed"]);
});
