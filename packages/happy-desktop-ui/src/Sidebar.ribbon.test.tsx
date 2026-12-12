import "./styles.css";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { Sidebar, type SidebarItem } from "./Sidebar";
import { createRenderer } from "./testing";

/*
 * The fold is foundational: a row that folds always shows it as its last
 * column, on one edge for every row. A heading's hover control is laid over
 * its end, so showing it moves nothing.
 */

const ITEMS: SidebarItem[] = [
    { collapsed: false, icon: "doc", id: "plain", kind: "view", label: "Plain parent" },
    { depth: 1, icon: "doc", id: "plain-child", kind: "view", label: "Child" },
    {
        collapsed: false,
        icon: "doc",
        id: "marked",
        kind: "view",
        label: "Marked parent",
    },
    { depth: 1, icon: "doc", id: "marked-child", kind: "view", label: "Child" },
    {
        collapsed: true,
        icon: "doc",
        id: "arrived",
        kind: "view",
        label: "Arrived parent",
    },
    { depth: 1, icon: "doc", id: "arrived-child", kind: "view", label: "Child" },
    {
        action: { icon: "plus", label: "New in a section with a long name", reveal: "hover" },
        collapsed: false,
        id: "heading",
        kind: "section",
        label: "A section whose name is long enough to run under its controls",
    },
    { icon: "doc", id: "under", kind: "view", label: "Under" },
];

const render = async () => {
    const view = createRenderer().render(
        () => (
            <Sidebar
                activeItemId=""
                foldControlPlacement="trailing"
                foldControlReveal="hover"
                onItemAction={() => {}}
                onItemCollapseToggle={() => {}}
                onItemSelect={() => {}}
                sections={[{ id: "work", items: ITEMS }]}
                style={{ width: 280 }}
            />
        ),
        { width: 300, height: 420 },
    );
    await view.ready();
    return view.container;
};

const row = (root: HTMLElement, id: string) =>
    root.querySelector<HTMLElement>(`[data-item-id="${id}"]`)!;
/* The fold is the stock SidebarMenuAction beside the row's menu button, in
   the row's box that holds both. */
const rowBox = (root: HTMLElement, id: string) =>
    root.querySelector<HTMLElement>(`[data-happy-desktop-ui="sidebar-row"][data-row-id="${id}"]`)!;
const fold = (root: HTMLElement, id: string) =>
    rowBox(root, id).querySelector<HTMLElement>('[data-happy-desktop-ui="sidebar-item-fold"]')!;
const box = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, right: rect.right, top: rect.top };
};

it("keeps every fold on one column, shown, folded or unfolded", async () => {
    const root = await render();
    const ids = ["plain", "marked", "arrived"];
    const rest = ids.map((id) => box(fold(root, id)));
    expect(new Set(rest.map((edge) => Math.round(edge.left))).size).toBe(1);
    for (const id of ids) expect(getComputedStyle(fold(root, id)).opacity).toBe("1");
});

it("shows a heading's + over its end only on hover, without moving its title or fold", async () => {
    const root = await render();
    const heading = rowBox(root, "heading");
    const label = heading.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="sidebar-section-item-label"]',
    )!;
    const headingFold = heading.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="sidebar-section-item-fold"]',
    )!;
    const action = heading.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="sidebar-item-action"]',
    )!;
    const before = { fold: box(headingFold), label: box(label), width: label.clientWidth };
    expect(getComputedStyle(action).opacity).toBe("0");
    await userEvent.hover(row(root, "heading"));
    await expect.poll(() => getComputedStyle(action).opacity).toBe("1");
    // The + is laid over the heading's end: nothing under it moves.
    expect({ fold: box(headingFold), label: box(label), width: label.clientWidth }).toEqual(before);
});
