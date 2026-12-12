import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles.css";
import { CLOSE_SHORTCUT } from "./keyboardShortcut";
import type { MenuItem } from "./Menu";
import { createRenderer } from "./testing";
import { WorkTabControls } from "./WorkTabControls";

/*
 * The band's trailing controls with the chats menu: what the reader sees of a
 * workspace's open and closed chats, and that the menu is the keyboard's while
 * it is open — Escape and the close chord close it, never the chat behind it.
 */

const LONG = "Collapse the session list into one screen per folder, then address it by URL";
const CHATS: MenuItem[] = [
    { kind: "label", label: "Open" },
    { kind: "item", id: "chat:one", label: "Refactor the router", icon: "chat", detail: "now" },
    { kind: "item", id: "chat:two", label: LONG, icon: "chat", detail: "12m" },
    { kind: "separator" },
    { kind: "label", label: "Closed" },
    { kind: "item", id: "chat:three", label: "Fix the upload test", icon: "archive", detail: "3h" },
    {
        kind: "item",
        id: "chat:four",
        label: "Weekly plan usage",
        icon: "archive",
        detail: "10/19",
        disabled: true,
    },
];

function controls(selected: string[] = [], toggled: boolean[] = []) {
    return createRenderer().render(
        () => (
            <div style={{ display: "flex", justifyContent: "flex-end", width: "100%" }}>
                <WorkTabControls
                    chats={{ items: () => CHATS, onSelect: (id) => selected.push(id) }}
                    floatyOpen={false}
                    onFloatyOpenChange={(open) => toggled.push(open)}
                />
            </div>
        ),
        { width: 420, height: 320, padding: 16 },
    );
}

const closeChord = (target: Element) => {
    const meta = CLOSE_SHORTCUT.modifier === "Meta";
    target.dispatchEvent(
        new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            code: "KeyW",
            ctrlKey: !meta,
            key: "w",
            metaKey: meta,
        }),
    );
};

it("holds the chats menu beside the activity toggle, and lists open and closed chats with when", async () => {
    const view = controls();
    await view.ready();

    const trigger = view.$('[data-happy-desktop-ui="menu-button"] button');
    const toggle = view.$('[data-happy-desktop-ui="work-tab-controls-toggle"]');
    // Two controls on one row on the band's control gap, the menu first.
    expect(toggle.bounds().height).toBe(trigger.bounds().height);
    expect(toggle.bounds().x - (trigger.bounds().x + trigger.bounds().width)).toBe(4);
    expect(toggle.bounds().y).toBe(trigger.bounds().y);
    expect(trigger.element.getAttribute("aria-label")).toBe("Show chats");
    expect(trigger.element.getAttribute("aria-haspopup")).toBe("menu");
    // Nothing is read, or drawn, until the menu is asked for.
    expect(document.querySelector('[role="menu"]')).toBeNull();

    await userEvent.click(trigger.element);
    await view.ready();
    await expect.poll(() => document.querySelector('[role="menu"]')).not.toBeNull();

    // The stock menu is portalled to the document body.
    const menu = document.querySelector<HTMLElement>('[role="menu"]')!;
    await Promise.all(menu.getAnimations().map((animation) => animation.finished));
    const menuBox = menu.getBoundingClientRect();
    const triggerBox = trigger.element.getBoundingClientRect();
    expect(menuBox.width).toBe(300);
    // The card ends on the trigger's own far edge, four pixels under it.
    expect(Math.abs(menuBox.right - triggerBox.right)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(menuBox.top - (triggerBox.bottom + 4))).toBeLessThanOrEqual(0.5);
    expect(menu.querySelector('[data-happy-desktop-ui="menu-header"]')!.textContent).toBe("Chats");
    expect(
        [...menu.querySelectorAll('[data-happy-desktop-ui="menu-label"]')].map(
            (label) => label.textContent,
        ),
    ).toEqual(["Open", "Closed"]);

    const rows = [...menu.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    expect(rows.map((row) => row.getAttribute("data-item-id"))).toEqual([
        "chat:one",
        "chat:two",
        "chat:three",
        "chat:four",
    ]);
    const details = rows.map(
        (row) => row.querySelector<HTMLElement>('[data-happy-desktop-ui="menu-item-detail"]')!,
    );
    expect(details.map((detail) => detail.textContent)).toEqual(["now", "12m", "3h", "10/19"]);

    // When is a quiet word: muted, and smaller than the name.
    const probe = document.createElement("span");
    probe.style.color = "var(--muted-foreground)";
    document.body.append(probe);
    const muted = getComputedStyle(probe).color;
    probe.remove();
    const label = rows[0]!.querySelector<HTMLElement>('[data-happy-desktop-ui="menu-item-label"]')!;
    expect(getComputedStyle(details[0]!).color).toBe(muted);
    expect(parseFloat(getComputedStyle(details[0]!).fontSize)).toBeLessThan(
        parseFloat(getComputedStyle(label).fontSize),
    );

    // Every detail is whole and ends on one edge inside its row, on the row's
    // middle line.
    const detailRight = details[0]!.getBoundingClientRect().right;
    for (const [index, detail] of details.entries()) {
        const row = rows[index]!.getBoundingClientRect();
        const box = detail.getBoundingClientRect();
        expect(detail.scrollWidth, detail.textContent ?? "").toBeLessThanOrEqual(
            detail.clientWidth,
        );
        expect(Math.abs(box.right - detailRight), detail.textContent ?? "").toBeLessThanOrEqual(
            0.5,
        );
        expect(box.right).toBeLessThan(row.right);
        expect(Math.abs(box.top + box.height / 2 - (row.top + row.height / 2))).toBeLessThanOrEqual(
            0.5,
        );
    }

    // A long title gives way to the time: it ends short of it, and the row
    // keeps the menu's width and its single line.
    const long = rows[1]!.querySelector<HTMLElement>('[data-happy-desktop-ui="menu-item-label"]')!;
    expect(long.getBoundingClientRect().right).toBeLessThanOrEqual(
        details[1]!.getBoundingClientRect().left,
    );
    expect(rows[1]!.getBoundingClientRect().width).toBe(rows[0]!.getBoundingClientRect().width);
    expect(rows[1]!.getBoundingClientRect().height).toBe(rows[0]!.getBoundingClientRect().height);

    // A chat that cannot be reopened right now says so by being unavailable.
    expect(rows[3]!.hasAttribute("data-disabled")).toBe(true);

    await view.screenshot("WorkTabControls.test");
});

it("is worked from the keyboard, and closes on Escape or the close chord before anything behind it", async () => {
    const selected: string[] = [];
    const view = controls(selected);
    await view.ready();
    const trigger = view.$('[data-happy-desktop-ui="menu-button"] button')
        .element as HTMLButtonElement;
    const rowFocused = () => document.activeElement?.getAttribute("data-item-id") ?? null;
    // The stock menu is portalled to the document body, and leaves after its
    // closing animation.
    const menuOpen = () => document.querySelector('[role="menu"]:not([data-closed])') !== null;

    // Opening from the keyboard lands on the first chat.
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await view.ready();
    await expect.poll(menuOpen).toBe(true);
    await expect.poll(rowFocused).toBe("chat:one");

    // The arrows walk the chats, wrapping at the end. The stock menu keeps an
    // unavailable chat in the walk, announced as disabled.
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(rowFocused).toBe("chat:two");
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(rowFocused).toBe("chat:three");
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(rowFocused).toBe("chat:four");
    expect(document.activeElement?.getAttribute("aria-disabled")).toBe("true");
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(rowFocused).toBe("chat:one");
    await userEvent.keyboard("{End}");
    await expect.poll(rowFocused).toBe("chat:four");
    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(rowFocused).toBe("chat:three");

    // The close chord closes the menu. The window's own close command listens
    // behind it and must never hear the press, or it would close the chat too.
    const reached: KeyboardEvent[] = [];
    const windowListener = (event: KeyboardEvent) => {
        if (event.key === "Escape" || event.code === "KeyW") reached.push(event);
    };
    window.addEventListener("keydown", windowListener);
    closeChord(document.activeElement!);
    await view.ready();
    await expect.poll(menuOpen).toBe(false);
    expect(reached).toEqual([]);
    await expect.poll(() => document.activeElement).toBe(trigger);
    expect(selected).toEqual([]);

    // Escape does the same.
    await userEvent.keyboard("{Enter}");
    await view.ready();
    await expect.poll(menuOpen).toBe(true);
    await expect.poll(rowFocused).toBe("chat:one");
    await userEvent.keyboard("{Escape}");
    await view.ready();
    window.removeEventListener("keydown", windowListener);
    await expect.poll(menuOpen).toBe(false);
    expect(reached).toEqual([]);
    await expect.poll(() => document.activeElement).toBe(trigger);

    // With the menu closed the chord is not the menu's: it goes on to the window.
    window.addEventListener("keydown", windowListener);
    closeChord(trigger);
    window.removeEventListener("keydown", windowListener);
    expect(reached.length).toBe(1);
    expect(reached[0]!.defaultPrevented).toBe(false);

    // Choosing a chat reports it once and closes the menu. Each key waits for
    // the menu to have taken the keyboard, as a reader's next press does.
    await userEvent.keyboard("{Enter}");
    await expect.poll(rowFocused).toBe("chat:one");
    // An unavailable chat answers nothing.
    await userEvent.keyboard("{End}");
    await expect.poll(rowFocused).toBe("chat:four");
    await userEvent.keyboard("{Enter}");
    expect(selected).toEqual([]);
    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(rowFocused).toBe("chat:three");
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => selected).toEqual(["chat:three"]);
    await expect.poll(menuOpen).toBe(false);
    await expect.poll(() => document.activeElement).toBe(trigger);
});

it("offers no chats menu to a band that has none, and leaves the toggle where it was", async () => {
    const toggled: boolean[] = [];
    const view = createRenderer().render(
        () => (
            <div style={{ display: "flex", justifyContent: "flex-end", width: "100%" }}>
                <WorkTabControls
                    floatyOpen={false}
                    onFloatyOpenChange={(open) => toggled.push(open)}
                />
            </div>
        ),
        { width: 420, height: 80, padding: 16 },
    );
    await view.ready();

    expect(view.container.querySelector('[data-happy-desktop-ui="menu-button"]')).toBeNull();
    const controlsBox = view.$('[data-happy-desktop-ui="work-tab-controls"]').bounds();
    const toggle = view.$('[data-happy-desktop-ui="work-tab-controls-toggle"]');
    // The band holds the toggle alone, at its trailing edge.
    expect(controlsBox.width).toBe(toggle.bounds().width);
    expect(toggle.bounds().x).toBe(controlsBox.x);

    await userEvent.click(toggle.element);
    expect(toggled).toEqual([true]);
});
