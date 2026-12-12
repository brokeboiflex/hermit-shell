import { type ReactNode } from "react";
import "./styles.css";
import { expect, it } from "vitest";
import { Button } from "./Button";
import { ChannelHeader } from "./ChannelHeader";
import type { MenuItem } from "./Menu";
import { createRenderer } from "./testing";
/* Fixtures sit on the app surface color the header is contracted against.
   The extra half-pixel of top padding puts *.5 offsets on integer device rows
   so element captures never expand the clip and skew centroid measurements. */
function stage(testid: string, padding: number, children: ReactNode) {
    return (
        <div
            data-testid={testid}
            style={{
                boxSizing: "border-box",
                height: "100%",
                padding: `${padding + 0.5}px ${padding}px ${Math.max(0, padding - 0.5)}px`,
                width: "100%",
            }}
        >
            {children}
        </div>
    );
}
const menuItems: MenuItem[] = [
    { icon: "eye", id: "details", kind: "item", label: "View details" },
    { icon: "star", id: "star", kind: "item", label: "Star channel" },
    { kind: "separator" },
    { danger: true, icon: "close", id: "leave", kind: "item", label: "Leave channel" },
];
function actions() {
    return (
        <>
            <Button aria-label="Notifications" icon="bell" iconOnly size="small" variant="ghost" />
            <Button aria-label="Search" icon="search" iconOnly size="small" variant="ghost" />
        </>
    );
}
it(
    "lays out the title, topic, members, agents, actions and menu, and drops what is absent",
    { timeout: 90000 },
    async () => {
        const view = createRenderer();
        view.render(
            () =>
                stage(
                    "s-full",
                    12,
                    <ChannelHeader
                        actions={actions()}
                        agentCount={3}
                        memberCount={12}
                        menuItems={menuItems}
                        onMembersClick={() => {}}
                        onMenuSelect={() => {}}
                        onStarToggle={() => {}}
                        onTitleClick={() => {}}
                        starred
                        title="launch-week"
                        topic="Ship mobile v2 by Fri"
                    />,
                ),
            { width: 760, height: 76 },
        );
        view.render(
            () =>
                stage(
                    "s-narrow",
                    12,
                    <ChannelHeader
                        agentCount={12}
                        memberCount={8}
                        menuItems={menuItems}
                        onMembersClick={() => {}}
                        onMenuSelect={() => {}}
                        onStarToggle={() => {}}
                        onTitleClick={() => {}}
                        title="support-fires"
                        topic="Escalations, refunds, and the weekly pager review that never seems to end"
                    />,
                ),
            { width: 420, height: 76 },
        );
        view.render(() => stage("s-min", 12, <ChannelHeader icon="inbox" title="Inbox" />), {
            width: 480,
            height: 76,
        });
        await view.ready();
        const header = (s: string) =>
            view.$(`[data-testid="${s}"] [data-happy-desktop-ui="channel-header"]`);
        const part = (s: string, name: string) =>
            view.$(`[data-testid="${s}"] [data-happy-desktop-ui="channel-header-${name}"]`);
        const count = (s: string, selector: string) =>
            view.container.querySelectorAll(`[data-testid="${s}"] ${selector}`).length;
        const page = (s: string, name: string) => part(s, name).element.getBoundingClientRect();

        /* ---- Root contract (s-full, 760px) --------------------------------- */
        const hFull = header("s-full");
        expect(hFull.element.tagName).toBe("HEADER");
        expect(hFull.bounds().width).toBe(736);
        expect(hFull.computedStyle("display")).toBe("flex");
        /* ---- Leading star toggle -------------------------------------------- */
        const star = part("s-full", "star");
        expect(star.element.tagName).toBe("BUTTON");
        expect(star.element.getAttribute("aria-pressed")).toBe("true");
        expect(star.element.getAttribute("aria-label")).toBe("Unstar");
        expect(star.element.hasAttribute("data-starred")).toBe(true);
        expect((await star.visibleMetrics()).pixelCount, "star glyph paints").toBeGreaterThan(0);
        /* ---- Lead is a button when onTitleClick is set: icon · title -------- */
        const lead = part("s-full", "lead");
        expect(lead.element.tagName).toBe("BUTTON");
        expect(lead.element.getAttribute("aria-label")).toBe("Open launch-week details");
        expect(
            lead.element.querySelector('[data-happy-desktop-ui="icon"]')?.getAttribute("data-name"),
        ).toBe("hash");
        expect(part("s-full", "title").element.textContent).toBe("launch-week");
        expect(page("s-full", "lead").left).toBeGreaterThanOrEqual(page("s-full", "star").right);
        /* ---- Topic after a separator, on the title's row ------------------- */
        expect(part("s-full", "dot").element.getAttribute("data-orientation")).toBe("vertical");
        const topic = part("s-full", "topic");
        expect(topic.element.textContent).toBe("Ship mobile v2 by Fri");
        expect(page("s-full", "topic").left).toBeGreaterThan(page("s-full", "dot").right);
        const centre = (rect: DOMRect) => rect.top + rect.height / 2;
        expect(
            Math.abs(centre(page("s-full", "topic")) - centre(page("s-full", "title"))),
        ).toBeLessThanOrEqual(1);
        /* ---- Members: users icon + count, as a button ---------------------- */
        const members = part("s-full", "members");
        expect(members.element.tagName).toBe("BUTTON");
        expect(members.element.getAttribute("aria-label")).toBe("12 members");
        expect(part("s-full", "member-count").element.textContent).toBe("12");
        /* ---- Agent chip ----------------------------------------------------- */
        expect(part("s-full", "agents").element.textContent).toBe("3 agents");
        /* ---- Actions slot --------------------------------------------------- */
        expect(
            count(
                "s-full",
                '[data-happy-desktop-ui="channel-header-actions"] [data-happy-desktop-ui="button"]',
            ),
        ).toBe(2);
        /* ---- Overflow menu: closed → open on click → closed ----------------- */
        const menuButton = view.$(
            '[data-testid="s-full"] [data-happy-desktop-ui="menu-button"] button',
        );
        expect(menuButton.element.getAttribute("aria-label")).toBe("Channel menu");
        expect(menuButton.element.getAttribute("aria-haspopup")).toBe("menu");
        const popover = () =>
            document.querySelector('[data-happy-desktop-ui="menu-button-popover"]');
        expect(popover(), "menu closed").toBeNull();
        (menuButton.element as HTMLButtonElement).click();
        await expect.poll(popover, { timeout: 2000 }).not.toBeNull();
        expect(
            popover()!.querySelectorAll('[data-happy-desktop-ui="menu-item"]').length,
            "three actionable menu items",
        ).toBe(3);
        (menuButton.element as HTMLButtonElement).click();
        await expect.poll(popover, { timeout: 2000 }).toBeNull();
        /* The whole meta cluster sits at the header's end, after the topic. */
        expect(page("s-full", "meta").right).toBeLessThanOrEqual(
            hFull.element.getBoundingClientRect().right,
        );
        expect(page("s-full", "meta").left).toBeGreaterThan(page("s-full", "topic").right);
        /* ---- Narrow (420px): the topic truncates; the title and meta keep their room */
        const narrowTopic = part("s-narrow", "topic");
        expect(
            narrowTopic.element.scrollWidth,
            "narrow topic truncates with an ellipsis",
        ).toBeGreaterThan(narrowTopic.element.clientWidth);
        /* The topic gives way first: the title only truncates once the topic has
       nothing left to give. */
        const narrowTitle = part("s-narrow", "title").element;
        if (narrowTitle.scrollWidth > narrowTitle.clientWidth)
            expect(narrowTopic.element.getBoundingClientRect().width).toBeLessThanOrEqual(1);
        expect(page("s-narrow", "meta").right).toBeLessThanOrEqual(
            header("s-narrow").element.getBoundingClientRect().right,
        );
        expect(part("s-narrow", "member-count").element.textContent).toBe("8");
        /* ---- Minimal: title only, every optional part absent ---------------- */
        const minLead = part("s-min", "lead");
        /* No onTitleClick → the lead is a heading, not a button. */
        expect(minLead.element.tagName).toBe("H1");
        expect(
            minLead.element
                .querySelector('[data-happy-desktop-ui="icon"]')
                ?.getAttribute("data-name"),
        ).toBe("inbox");
        expect(part("s-min", "title").element.textContent).toBe("Inbox");
        for (const name of ["star", "dot", "topic", "members", "agents", "actions"]) {
            expect(
                count("s-min", `[data-happy-desktop-ui="channel-header-${name}"]`),
                `minimal has no ${name}`,
            ).toBe(0);
        }
        expect(count("s-min", '[data-happy-desktop-ui="menu-button"]'), "minimal has no menu").toBe(
            0,
        );
        /* Pixel measurements can scroll the page; reset before the capture. */
        window.scrollTo(0, 0);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
        await view.screenshot("ChannelHeader.test");
    },
);
