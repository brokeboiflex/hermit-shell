import { useState } from "react";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { Composer } from "./Composer";
import {
    ComposerModelControl,
    type ComposerModelSelection,
    type ComposerModelService,
} from "./ComposerModelControl";
import { createRenderer } from "./testing";

const EFFORTS = [
    { id: "standard", label: "Standard" },
    { id: "extra-high", label: "Extra High" },
];
const MODELS = [
    { id: "sol", label: "5.6 Sol", efforts: EFFORTS },
    { id: "terra", label: "5.6 Terra", efforts: EFFORTS },
    { id: "luna", label: "5.6 Luna", efforts: EFFORTS },
];
const SERVICES: readonly ComposerModelService[] = [
    {
        id: "codex",
        label: "Codex",
        account: "personal",
        accounts: [
            { id: "personal", label: "personal", models: MODELS },
            { id: "work", label: "work", models: MODELS },
        ],
    },
];
function Fixture() {
    const [selection, setSelection] = useState<ComposerModelSelection>({
        service: "codex",
        account: "personal",
        model: "sol",
        effort: "extra-high",
    });
    return (
        <div className="dark" style={{ marginTop: "280px" }}>
            <Composer
                data-testid="composer"
                modelControl={
                    <ComposerModelControl
                        data-testid="control"
                        onSelect={setSelection}
                        selection={selection}
                        services={SERVICES}
                    />
                }
                onSend={() => undefined}
                onValueChange={() => undefined}
                value=""
            />
            <button data-testid="outside" type="button">
                Outside
            </button>
        </div>
    );
}

/* The menu and its submenus open in the stock DropdownMenu's portal, with the
   stock opening animation; geometry is read once it has played. */
const settle = () => {
    for (const animation of document.getAnimations())
        if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
};
const menuPart = (name: string) =>
    document.querySelector<HTMLElement>(`[data-happy-desktop-ui="composer-model-control-${name}"]`);
const menuParts = (name: string) => [
    ...document.querySelectorAll<HTMLElement>(
        `[data-happy-desktop-ui="composer-model-control-${name}"]`,
    ),
];

it("composes the controlled model picker into the composer and navigates its menu", async () => {
    const view = createRenderer().render(() => <Fixture />, {
        width: 800,
        height: 500,
        padding: 20,
    });
    await view.ready();
    const slot = view.$('[data-testid="composer"] [data-happy-desktop-ui="composer-model"]');
    const control = view.$('[data-testid="control"]');
    const trigger = view.$(
        '[data-testid="control"] [data-happy-desktop-ui="composer-model-control-trigger"]',
    );
    const send = view.$('[data-testid="composer"] [aria-label="Send message"]');
    expect(slot.element.contains(control.element)).toBe(true);
    // The trigger sits before send, on the toolbar's line.
    expect(trigger.bounds().x + trigger.bounds().width).toBeLessThanOrEqual(send.bounds().x);
    expect(
        Math.abs(
            trigger.bounds().y +
                trigger.bounds().height / 2 -
                (send.bounds().y + send.bounds().height / 2),
        ),
    ).toBeLessThanOrEqual(1);
    expect(trigger.element.textContent).toContain("5.6 Sol");
    expect(trigger.element.textContent).toContain("Extra High");
    // Hovering does not move it.
    const resting = trigger.bounds();
    await userEvent.hover(trigger.element);
    for (const animation of trigger.element.getAnimations()) animation.finish();
    expect(trigger.bounds()).toEqual(resting);
    await userEvent.unhover(trigger.element);
    // A press outside closes the menu.
    await userEvent.click(trigger.element);
    await expect.poll(() => menuPart("menu")).not.toBeNull();
    // The open menu's backdrop takes the press, as it would take the pointer.
    await userEvent.click(view.$('[data-testid="outside"]').element, { force: true });
    await expect.poll(() => menuPart("menu")).toBeNull();
    await userEvent.click(trigger.element);
    await expect.poll(() => menuPart("menu")).not.toBeNull();
    const menu = menuPart("menu")!;
    settle();
    // It opens above the trigger, ending at the control's right edge.
    await expect
        .poll(() =>
            Math.abs(
                Math.round(
                    menu.getBoundingClientRect().right -
                        control.element.getBoundingClientRect().right,
                ),
            ),
        )
        .toBe(0);
    expect(menu.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        trigger.element.getBoundingClientRect().top,
    );
    // The menu is two rows naming the current model and effort.
    expect(menuPart("model-setting")!.textContent).toContain("Model5.6 Sol");
    expect(menuPart("effort-setting")!.textContent).toContain("EffortExtra High");
    // Effort opens its own list beside the menu; picking applies it and closes the menu.
    await userEvent.click(menuPart("effort-setting")!);
    await expect.poll(() => menuPart("efforts")).not.toBeNull();
    const standard = menuPart("efforts")!.querySelector<HTMLElement>('[role="menuitemradio"]')!;
    expect(standard.textContent).toBe("Standard");
    await userEvent.click(standard);
    expect(trigger.element.textContent).toContain("Standard");
    await expect.poll(() => menuPart("menu")).toBeNull();
    await userEvent.click(trigger.element);
    await expect.poll(() => menuPart("model-setting")).not.toBeNull();
    await userEvent.click(menuPart("model-setting")!);
    await expect.poll(() => menuPart("models")).not.toBeNull();
    const models = menuPart("models")!;
    expect(models.textContent).toContain("5.6 Terra");
    const account = models.querySelector<HTMLElement>(
        '[data-service-header="codex"][data-happy-desktop-ui="composer-model-control-account-label"]',
    )!;
    await userEvent.click(account);
    await expect.poll(() => menuPart("accounts")).not.toBeNull();
    settle();
    const choices = menuPart("accounts")!;
    expect(choices.textContent).toContain("work");
    // The account panel opens as a column beside the model list, inside the window.
    const panel = choices.getBoundingClientRect();
    const list = models.getBoundingClientRect();
    expect(
        // The stock submenu tucks a few pixels under its parent's edge.
        panel.left >= list.right - 8 || panel.right <= list.left + 8,
        `accounts ${JSON.stringify(panel.toJSON())} beside models ${JSON.stringify(list.toJSON())}`,
    ).toBe(true);
    expect(panel.left).toBeGreaterThanOrEqual(0);
    expect(panel.right).toBeLessThanOrEqual(window.innerWidth);
    // Picking an account is not the last step: the picker stays open, on
    // that account's models, and the header names it.
    const work = menuParts("account").find((choice) => choice.textContent?.includes("work"));
    await userEvent.click(work!);
    await expect.poll(() => menuPart("accounts")).toBeNull();
    expect(menuPart("models")).not.toBeNull();
    expect(account.textContent).toContain("work");
    await expect.poll(() => document.activeElement).toBe(account);
    const terra = menuParts("row").find((choice) => choice.textContent === "5.6 Terra");
    // A model is the last step: picking one closes the picker.
    await userEvent.click(terra!);
    expect(trigger.element.textContent).toContain("5.6 Terra");
    await expect.poll(() => menuPart("menu")).toBeNull();
    expect(document.querySelector('[aria-label="Advanced reasoning budget"]')).toBeNull();
    expect(view.container.textContent).not.toContain("Speed");
    await view.screenshot("ComposerModelControl.test");
}, 120000);

it("truncates a long account name in its header without widening the model list", async () => {
    const SHORT = "work";
    const LONG = "claude_kirill_for_sms_gmail";
    const view = createRenderer();
    for (const account of [SHORT, LONG])
        view.render(
            () => (
                <div
                    data-testid={`account-${account}`}
                    style={{
                        display: "flex",
                        alignItems: "flex-end",
                        justifyContent: "flex-end",
                        width: 560,
                        height: 280,
                    }}
                >
                    <ComposerModelControl
                        selection={{ service: "codex", account, model: "sol", effort: "standard" }}
                        services={[
                            {
                                id: "codex",
                                label: "Codex",
                                account: "personal",
                                accounts: [
                                    { id: "personal", label: "personal", models: MODELS },
                                    { id: account, label: account, models: MODELS },
                                ],
                            },
                        ]}
                    />
                </div>
            ),
            { width: 600, height: 320, padding: 20 },
        );
    await view.ready();
    // Opening one picker closes the other, so each list is measured while it is open.
    const open = async (account: string) => {
        await userEvent.click(
            view.$(
                `[data-testid="account-${account}"] [data-happy-desktop-ui="composer-model-control-trigger"]`,
            ).element,
        );
        await expect.poll(() => menuPart("model-setting")).not.toBeNull();
        await userEvent.click(menuPart("model-setting")!);
        await expect.poll(() => menuPart("models")?.textContent?.includes(account)).toBe(true);
        settle();
    };
    const accountName = () =>
        menuPart("models")!.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="composer-model-control-account-label"] .truncate',
        )!;
    await open(SHORT);
    const shortWidth = menuPart("models")!.getBoundingClientRect().width;
    // A short name still reads whole.
    expect(accountName().scrollWidth).toBe(accountName().clientWidth);
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => menuPart("menu")).toBeNull();
    await open(LONG);
    // The list is as wide as its model names make it, whatever the account is called.
    expect(menuPart("models")!.getBoundingClientRect().width).toBe(shortWidth);
    // The service stays whole; only the name gives way.
    const header = menuPart("models")!.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="composer-model-control-account-label"]',
    )!;
    const name = accountName();
    expect(name.textContent).toBe(LONG);
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    expect(getComputedStyle(name).textOverflow).toBe("ellipsis");
    expect(header.getBoundingClientRect().right).toBeLessThanOrEqual(
        menuPart("models")!.getBoundingClientRect().right,
    );
    expect(header.getAttribute("aria-label")).toBe(`Codex account: ${LONG}`);
}, 60000);
