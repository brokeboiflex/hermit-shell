import "./styles.css";
import { expect, it } from "vitest";
import { ContextMenu } from "./ContextMenu";
import { Sidebar } from "./Sidebar";
import { SearchField } from "./TitleBar";
import { Tooltip } from "./Tooltip";
import { commandShortcut } from "./keyboardShortcut";
import { createRenderer } from "./testing";

/*
 * Every shortcut the app shows is the whole chord in the stock part its place
 * has (a Kbd, or a menu row's DropdownMenuShortcut, as the menu examples write
 * it), and in every place it stands on the centre line of the text it explains.
 */

const K = commandShortcut("k");

it("draws one key cap, on the centre line of its owner's text, in every context", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div
                style={{
                    background: "#fff",
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                    padding: 12,
                    width: 300,
                }}
            >
                <Sidebar
                    activeItemId=""
                    data-testid="ctx-sidebar"
                    onItemSelect={() => {}}
                    searchRow={{ label: "Search", onOpen: () => {}, shortcut: K }}
                    style={{ width: 280, height: 120 }}
                    sections={[]}
                />
                <ContextMenu
                    data-testid="ctx-menu"
                    items={[
                        { kind: "item", id: "link", label: "Link", icon: "link", shortcut: K.caps },
                    ]}
                    onClose={() => {}}
                    onSelect={() => {}}
                    width={220}
                    x={12}
                    y={150}
                />
                <div data-testid="ctx-search" style={{ width: 240 }}>
                    <SearchField onChange={() => {}} placeholder="Search" value="" />
                </div>
                <div style={{ paddingTop: 34 }}>
                    <Tooltip data-testid="ctx-tooltip" label="Link" open shortcut={K}>
                        <button type="button">L</button>
                    </Tooltip>
                </div>
            </div>
        ),
        { width: 330, height: 400 },
    );
    await view.ready();
    const centre = (element: Element) => {
        const box = element.getBoundingClientRect();
        return box.top + box.height / 2;
    };
    // The menu and the tooltip open in the stock portals, outside the surface.
    await expect
        .poll(() =>
            document.querySelector(
                '[data-happy-desktop-ui="context-menu"] [data-happy-desktop-ui="menu-item-label"]',
            ),
        )
        .not.toBeNull();
    for (const animation of document.getAnimations())
        if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
    const menu = document.querySelector('[data-happy-desktop-ui="context-menu"]')!;
    const contexts: Array<[string, Element, Element]> = [
        [
            "sidebar",
            view.$('[data-testid="ctx-sidebar"]').element,
            view.$('[data-testid="ctx-sidebar"] [data-happy-desktop-ui="sidebar-item-label"]')
                .element,
        ],
        ["menu", menu, menu.querySelector('[data-happy-desktop-ui="menu-item-label"]')!],
        [
            "search",
            view.$('[data-testid="ctx-search"]').element,
            view.$('[data-testid="ctx-search"] input').element,
        ],
    ];
    for (const [name, root, owner] of contexts) {
        const cap = root.querySelector<HTMLElement>(
            name === "menu" ? '[data-slot="dropdown-menu-shortcut"]' : "kbd",
        )!;
        expect(cap, name).not.toBeNull();
        expect(cap.textContent, name).toBe(K.caps);
        expect(
            Math.abs(centre(cap) - centre(owner)),
            `${name}: cap on the owner's centre line (${String(centre(cap) - centre(owner))})`,
        ).toBeLessThanOrEqual(1);
    }
    // The tooltip names its shortcut after its words, in the same Kbd.
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="tooltip-bubble"] kbd'))
        .not.toBeNull();
    const bubble = document.querySelector('[data-happy-desktop-ui="tooltip-bubble"]')!;
    expect(bubble.querySelector("kbd")!.textContent).toBe(K.caps);
    expect(bubble.textContent).toContain("Link");
    await view.screenshot("KeyCap.contexts");
});
