import { useState } from "react";
import { flushSync } from "react-dom";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { type TabItem, Tabs, type TabsSize } from "./Tabs";
import { createRenderer } from "./testing";

/*
 * Tabs is shadcn's stock Tabs with the `line` list: each tab a TabsTrigger,
 * the active one marked by the stock underline (the trigger's `::after`), and
 * a count as a stock Badge. These tests prove the selection and layout
 * contract — one selected tab, its underline, a shared label baseline,
 * centred labels, icons and badges in their places, and the theme tokens the
 * labels resolve to — rather than Happy's old pixels.
 */

const sizes: TabsSize[] = ["small", "medium", "large"];

/* activeId "unread" (label + badge). Mixed content so every measurable
 * form is present: icon+label, label+badge, icon+label+badge, icon+label,
 * label-only. */
const inboxTabs: TabItem[] = [
    { id: "all", label: "All", icon: "inbox" },
    { id: "unread", label: "Unread", badge: 3 },
    { id: "mentions", label: "Mentions", icon: "at", badge: 12 },
    { id: "channels", label: "Channels", icon: "hash" },
    { id: "reactions", label: "Reactions" },
];

/* The computed colour a theme token resolves to on this page. */
function tokenColor(token: string): string {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

/* The computed background a theme token resolves to on this page. */
function tokenBackground(token: string): string {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
}

/* Whether the stock line underline shows under a trigger. */
const underlined = (element: Element) => getComputedStyle(element, "::after").opacity === "1";

it("holds Tabs selection, the active underline, label alignment and colours for every size", async () => {
    const view = createRenderer();

    for (const size of sizes) {
        view.render(
            () => <Tabs activeId="unread" onSelect={() => {}} size={size} tabs={inboxTabs} />,
            { width: 640, height: 80, padding: 16 },
        );
    }
    await view.ready();

    // Pass A — DOM geometry, computed styles and baselines. No pixel captures
    // here: visibleMetrics() repaints ancestor backgrounds and forces reflows,
    // and interleaving it between textMetrics() reads perturbs WebKit's
    // sub-pixel baseline. All ink work is deferred to pass B.
    for (const size of sizes) {
        const bar = `[data-happy-desktop-ui="tabs"][data-size="${size}"]`;
        expect(view.$(bar).element.getAttribute("role"), `${size} tablist`).toBe("tablist");

        let sharedBaseline: number | undefined;
        let sharedHeight: number | undefined;
        for (const tab of inboxTabs) {
            const active = tab.id === "unread";
            const el = view.$(`${bar} [data-tab-id="${tab.id}"]`);
            expect(el.element.getAttribute("role"), `${size}/${tab.id} role`).toBe("tab");
            expect(el.element.getAttribute("aria-selected"), `${size}/${tab.id} selected`).toBe(
                active ? "true" : "false",
            );
            // Only the active tab carries the underline.
            expect(underlined(el.element), `${size}/${tab.id} underline`).toBe(active);
            // The active label is the foreground; idle ones are quieter.
            const colour = el.computedStyle("color");
            if (active) expect(colour, `${size}/${tab.id} colour`).toBe(tokenColor("--foreground"));
            else expect(colour, `${size}/${tab.id} colour`).not.toBe(tokenColor("--foreground"));
            // Every tab in a bar is the same height.
            sharedHeight ??= el.height();
            expect(el.height(), `${size}/${tab.id} height`).toBe(sharedHeight);

            // Every label in the bar shares one browser-laid-out baseline,
            // whether or not the tab carries an icon or a count badge.
            const label = view.$(
                `${bar} [data-tab-id="${tab.id}"] [data-happy-desktop-ui="tab-label"]`,
            );
            const metrics = label.textMetrics();
            expect(metrics.text, `${size}/${tab.id} label`).toBe(tab.label);
            const baseline = metrics.baseline.fromSurfaceTop;
            sharedBaseline ??= baseline;
            expect(
                Math.abs(baseline - sharedBaseline),
                `${size}/${tab.id} shared baseline`,
            ).toBeLessThanOrEqual(0.05);

            // The label box is vertically centred in the tab.
            const labelBounds = label.bounds();
            const tabBounds = el.bounds();
            expect(
                Math.abs(
                    labelBounds.y + labelBounds.height / 2 - (tabBounds.y + tabBounds.height / 2),
                ),
                `${size}/${tab.id} label box centering`,
            ).toBeLessThanOrEqual(0.5);
        }

        // Label-only tab: word ink is horizontally asymmetric, so centering is
        // proven as line-box symmetry (equal left/right inset), not a centroid.
        const plain = view.$(
            `${bar} [data-tab-id="reactions"] [data-happy-desktop-ui="tab-label"]`,
        );
        const plainBounds = plain.bounds();
        const plainTab = view.$(`${bar} [data-tab-id="reactions"]`).bounds();
        expect(
            Math.abs(
                plainBounds.x -
                    plainTab.x -
                    (plainTab.x + plainTab.width - plainBounds.x - plainBounds.width),
            ),
            `${size} label-only line-box symmetry`,
        ).toBeLessThanOrEqual(0.5);

        // Exactly one selected tab per bar.
        expect(
            view.$(bar).element.querySelectorAll('[aria-selected="true"]').length,
            `${size} single active`,
        ).toBe(1);

        // The leading icon sits before the label, on the tab's middle line.
        for (const id of ["all", "mentions"]) {
            const icon = view.$(`${bar} [data-tab-id="${id}"] [data-happy-desktop-ui="tab-icon"]`);
            const label = view.$(
                `${bar} [data-tab-id="${id}"] [data-happy-desktop-ui="tab-label"]`,
            );
            const tab = view.$(`${bar} [data-tab-id="${id}"]`).bounds();
            const ib = icon.bounds();
            expect(ib.x + ib.width, `${size}/${id} icon before label`).toBeLessThanOrEqual(
                label.bounds().x,
            );
            expect(
                Math.abs(ib.y + ib.height / 2 - (tab.y + tab.height / 2)),
                `${size}/${id} icon vertical centering`,
            ).toBeLessThanOrEqual(0.5);
        }

        // The count badge follows the label, on the tab's middle line; the
        // active tab's badge is the primary one.
        for (const id of ["unread", "mentions"]) {
            const tab = view.$(`${bar} [data-tab-id="${id}"]`).bounds();
            const label = view.$(
                `${bar} [data-tab-id="${id}"] [data-happy-desktop-ui="tab-label"]`,
            );
            const badge = view.$(
                `${bar} [data-tab-id="${id}"] [data-happy-desktop-ui="count-badge"]`,
            );
            const lb = label.bounds();
            const bb = badge.bounds();
            expect(bb.x, `${size}/${id} label→badge order`).toBeGreaterThanOrEqual(lb.x + lb.width);
            expect(
                Math.abs(bb.y + bb.height / 2 - (tab.y + tab.height / 2)),
                `${size}/${id} badge vertical centering`,
            ).toBeLessThanOrEqual(0.6);
        }
        expect(
            view
                .$(`${bar} [data-tab-id="unread"] [data-happy-desktop-ui="count-badge"]`)
                .computedStyle("background-color"),
            `${size} active badge`,
        ).toBe(tokenBackground("--primary"));
        expect(
            view
                .$(`${bar} [data-tab-id="mentions"] [data-happy-desktop-ui="count-badge"]`)
                .computedStyle("background-color"),
            `${size} idle badge`,
        ).toBe(tokenBackground("--secondary"));
    }

    // Pass B — painted-ink measurements. Each visibleMetrics() capture guards
    // pixelCount > 0 so a blank/clipped screenshot can never pass silently.
    for (const size of sizes) {
        const bar = `[data-happy-desktop-ui="tabs"][data-size="${size}"]`;
        for (const tab of inboxTabs) {
            const label = view.$(
                `${bar} [data-tab-id="${tab.id}"] [data-happy-desktop-ui="tab-label"]`,
            );
            const ink = await label.visibleMetrics();
            const box = label.bounds();
            expect(ink.pixelCount, `${size}/${tab.id} label ink`).toBeGreaterThan(0);
            expect(ink.bounds.y, `${size}/${tab.id} label ink top`).toBeGreaterThan(-0.5);
            expect(
                ink.bounds.y + ink.bounds.height,
                `${size}/${tab.id} label ink bottom`,
            ).toBeLessThan(box.height + 0.5);
        }
        for (const id of ["all", "mentions"]) {
            const icon = view.$(`${bar} [data-tab-id="${id}"] [data-happy-desktop-ui="tab-icon"]`);
            expect(
                (await icon.visibleMetrics()).pixelCount,
                `${size}/${id} icon ink`,
            ).toBeGreaterThan(0);
        }
        for (const id of ["unread", "mentions"]) {
            const badge = view.$(
                `${bar} [data-tab-id="${id}"] [data-happy-desktop-ui="count-badge"]`,
            );
            expect(
                (await badge.visibleMetrics()).pixelCount,
                `${size}/${id} badge ink`,
            ).toBeGreaterThan(0);
        }
    }

    await view.screenshot("Tabs.test");
}, 120_000);

it("holds Tabs arity, active sweep, and count badges", async () => {
    const view = createRenderer();

    const two: TabItem[] = [
        { id: "a", label: "Overview" },
        { id: "b", label: "Activity", badge: 9 },
    ];
    const admin: TabItem[] = [
        { id: "members", label: "Members", badge: 128 },
        { id: "bans", label: "Bans", badge: 4 },
        { id: "audit", label: "Audit log" },
        { id: "backups", label: "Backups" },
    ];

    view.render(() => <Tabs activeId="a" onSelect={() => {}} tabs={two} />, {
        width: 420,
        height: 80,
        padding: 16,
    });
    view.render(() => <Tabs activeId="members" onSelect={() => {}} tabs={admin} />, {
        width: 520,
        height: 80,
        padding: 16,
    });
    // Active sweep: same tab set, active moving across three positions.
    for (const active of ["all", "mentions", "reactions"] as const) {
        view.render(() => <Tabs activeId={active} onSelect={() => {}} tabs={inboxTabs} />, {
            width: 640,
            height: 80,
            padding: 16,
        });
    }
    await view.ready();

    // Arity: each bar renders exactly its tab count and one underlined tab.
    for (const [count, activeId] of [
        [2, "a"],
        [4, "members"],
    ] as const) {
        const bar = view
            .$(`[data-tab-id="${activeId}"]`)
            .element.closest('[data-happy-desktop-ui="tabs"]')!;
        const tabs = [...bar.querySelectorAll('[data-happy-desktop-ui="tab"]')];
        expect(tabs.length, `${activeId} arity`).toBe(count);
        expect(
            tabs.filter(underlined).map((tab) => tab.getAttribute("data-tab-id")),
            `${activeId} one underline`,
        ).toEqual([activeId]);
    }

    // A count badge grows with its digits.
    const b9 = view.$('[data-tab-id="b"] [data-happy-desktop-ui="count-badge"]');
    const b128 = view.$('[data-tab-id="members"] [data-happy-desktop-ui="count-badge"]');
    expect(b9.element.textContent).toBe("9");
    expect(b128.element.textContent).toBe("128");
    expect(b128.bounds().width, "triple-digit badge").toBeGreaterThan(b9.bounds().width);

    // Sweep: the underline follows activeId, and every bar agrees on tab height.
    let sweptHeight: number | undefined;
    for (const active of ["all", "mentions", "reactions"] as const) {
        const tab = view.$(`[data-tab-id="${active}"][aria-selected="true"]`);
        sweptHeight ??= tab.height();
        expect(tab.height(), `${active} swept height`).toBe(sweptHeight);
        expect(underlined(tab.element), `${active} swept underline`).toBe(true);
    }

    await view.screenshot("Tabs.variants.test");
}, 120_000);

it("fires onSelect with the tab id when a tab is clicked", async () => {
    const onSelect = vi.fn();
    const view = createRenderer();
    view.render(
        () => (
            <Tabs
                activeId="all"
                onSelect={onSelect}
                tabs={[
                    { id: "all", label: "All" },
                    { id: "unread", label: "Unread", badge: 3 },
                ]}
            />
        ),
        { width: 320, height: 72, padding: 16 },
    );
    await view.ready();

    (view.$('[data-tab-id="unread"]').element as HTMLButtonElement).click();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith("unread");
});

it("reports the intent to select a tab the pointer rests on, and none for one it only passes", async () => {
    const onIntent = vi.fn();
    const all: TabItem[] = [
        { id: "all", label: "All" },
        { id: "unread", label: "Unread" },
        { id: "mentions", label: "Mentions" },
    ];
    let tabsUpdate: (tabs: TabItem[]) => void = () => {};
    function Strip() {
        const [tabs, setTabs] = useState(all);
        tabsUpdate = setTabs;
        return <Tabs activeId="all" onIntent={onIntent} onSelect={() => {}} tabs={tabs} />;
    }
    const view = createRenderer();
    view.render(() => <Strip />, { width: 420, height: 72, padding: 16 });
    await view.ready();

    vi.useFakeTimers();
    try {
        await userEvent.hover(view.$('[data-tab-id="unread"]').element);
        await userEvent.hover(view.$('[data-tab-id="mentions"]').element);
        vi.advanceTimersByTime(60);
        expect(onIntent.mock.calls).toEqual([["mentions"]]);

        // A tab taken away while the pointer rests on it reports nothing afterwards.
        await userEvent.hover(view.$('[data-tab-id="unread"]').element);
        flushSync(() => tabsUpdate(all.filter((tab) => tab.id !== "unread")));
        vi.advanceTimersByTime(60);
        expect(onIntent.mock.calls).toEqual([["mentions"]]);
    } finally {
        vi.useRealTimers();
    }
});
