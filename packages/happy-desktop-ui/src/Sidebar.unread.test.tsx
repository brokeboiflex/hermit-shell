import "./styles.css";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { Sidebar, type SidebarSection } from "./Sidebar";
import { createRenderer } from "./testing";

/*
 * A row's unread mark is a dot in what the row reports, at its trailing side:
 * the sidebar's primary colour, or the destructive colour when the reader was
 * named. It never carries a number, shows beside a working spinner, and stays
 * where it is, uncovered, while the row's hover control comes up.
 */
const leave = { icon: "close", label: "Leave", reveal: "hover" } as const;

const sections = (): SidebarSection[] => [
    {
        id: "recents",
        label: "Recents",
        items: [
            { action: leave, id: "working", kind: "project", label: "Working", status: "working" },
            { action: leave, id: "unread", kind: "project", label: "Unread", unread: true },
            {
                action: leave,
                id: "mentioned",
                kind: "project",
                label: "Mentioned",
                unread: true,
                unreadMentioned: true,
            },
            {
                changeStats: { added: 518, deleted: 52 },
                depth: 1,
                id: "delta",
                kind: "workspace",
                label: "Delta",
            },
            {
                changeStats: { added: 518, deleted: 52 },
                depth: 1,
                id: "delta-unread",
                kind: "workspace",
                label: "Delta",
                unread: true,
            },
            {
                id: "both",
                kind: "project",
                label: "Mentioned while working",
                status: "working",
                unread: true,
                unreadMentioned: true,
            },
            {
                id: "busy",
                kind: "project",
                label: "Unread while working",
                status: "working",
                unread: true,
            },
            {
                collapsed: true,
                id: "folded",
                kind: "project",
                label: "Folded and mentioned",
                unread: true,
                unreadMentioned: true,
            },
            { depth: 1, id: "folded-a", kind: "workspace", label: "Hidden" },
            { depth: 1, id: "folded-b", kind: "workspace", label: "Hidden" },
        ],
    },
];

const render = () => {
    const view = createRenderer();
    view.render(
        () => (
            <Sidebar
                activeItemId=""
                data-testid="unread"
                onItemAction={() => {}}
                onItemCollapseToggle={() => {}}
                onItemSelect={() => {}}
                sections={sections()}
                style={{ width: 300 }}
            />
        ),
        { width: 320, height: 420 },
    );
    return view;
};

const mark = (id: string, part: string) =>
    document.querySelector<HTMLElement>(
        `[data-testid="unread"] [data-item-id="${id}"] [data-happy-desktop-ui="${part}"]`,
    );

/* The row's box, which holds its stock menu button and the actions beside it. */
const rowBox = (id: string) =>
    document.querySelector<HTMLElement>(
        `[data-testid="unread"] [data-happy-desktop-ui="sidebar-row"][data-row-id="${id}"]`,
    )!;

it("marks unread and mentioned rows with a dot and never a number", async () => {
    const view = render();
    await view.ready();
    const dot = mark("unread", "sidebar-item-unread")!;
    const mention = mark("folded", "sidebar-item-unread")!;
    expect(dot.getAttribute("aria-label")).toBe("Unread");
    expect(mention.getAttribute("aria-label")).toBe("Unread, you were mentioned");
    expect(mention.hasAttribute("data-mentioned")).toBe(true);
    expect(dot.hasAttribute("data-mentioned")).toBe(false);
    // The two marks are one size, in two colours.
    expect(mention.getBoundingClientRect().width).toBe(dot.getBoundingClientRect().width);
    expect(getComputedStyle(mention).backgroundColor).not.toBe(
        getComputedStyle(dot).backgroundColor,
    );
    expect(mention.textContent).toBe("");
    expect(
        document.querySelector('[data-happy-desktop-ui="sidebar-item-unread-count"]'),
    ).toBeNull();
    // A read row carries no mark.
    expect(mark("delta", "sidebar-item-unread")).toBeNull();
});

it("shows the spinner and the unread mark together", async () => {
    const view = render();
    await view.ready();
    for (const id of ["both", "busy"]) {
        expect(mark(id, "sidebar-item-activity")).not.toBeNull();
        expect(mark(id, "sidebar-item-unread")).not.toBeNull();
    }
    expect(mark("both", "sidebar-item-unread")!.hasAttribute("data-mentioned")).toBe(true);
});

it("keeps the mark in place while the hover control comes up", async () => {
    const view = render();
    await view.ready();
    const badge = mark("mentioned", "sidebar-item-unread")!;
    const before = badge.getBoundingClientRect();
    await userEvent.hover(
        document.querySelector('[data-testid="unread"] [data-item-id="mentioned"]')!,
    );
    const action = rowBox("mentioned").querySelector<HTMLElement>(
        '[data-happy-desktop-ui="sidebar-item-action"]',
    )!;
    await expect.poll(() => getComputedStyle(action).opacity).toBe("1");
    expect(getComputedStyle(badge).visibility).toBe("visible");
    expect(badge.getBoundingClientRect()).toEqual(before);
    // The control comes up beside the mark, never over it.
    expect(badge.getBoundingClientRect().right).toBeLessThanOrEqual(
        action.getBoundingClientRect().left,
    );
});
