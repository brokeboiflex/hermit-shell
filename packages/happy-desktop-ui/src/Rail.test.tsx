import "./styles.css";
import { expect, it, vi } from "vitest";
import { Avatar } from "./Avatar";
import { Rail, type RailItem } from "./Rail";
import { createRenderer } from "./testing";

const items: RailItem[] = [
    { badge: 12, icon: "inbox", id: "inbox", label: "Inbox" },
    { icon: "chat", id: "chat", label: "Chat" },
    { icon: "spark", id: "agents", label: "Agents" },
    { icon: "tasks", id: "tasks", label: "Tasks" },
];

/* 1/2/3-digit badge counts (three digits read 99+), the fifth rail glyph
 * (files), and a long label. */
const badgeItems: RailItem[] = [
    { badge: 5, icon: "chat", id: "one-digit", label: "Chat" },
    { badge: 64, icon: "tasks", id: "two-digit", label: "Tasks" },
    { badge: 128, icon: "spark", id: "three-digit", label: "Agents" },
    { icon: "files", id: "files", label: "Files" },
    { icon: "inbox", id: "long-label", label: "Notifications" },
];

/*
 * Rail is shadcn's stock Sidebar (collapsible "none") in a 64px nav: the brand
 * in SidebarHeader, the destinations as icon SidebarMenuButtons with their
 * names as tooltips and screen-reader text, counts as SidebarMenuBadges, and
 * the appearance toggle, primary action and profile in SidebarFooter. These
 * tests prove that anatomy, the active destination, the footer at the foot,
 * the primary action's menu and the callbacks, rather than Happy's old pixels.
 */

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

it("holds Rail anatomy, states, footer, menu, and callbacks", { timeout: 240_000 }, async () => {
    const onFooterSelect = vi.fn();
    const onItemSelect = vi.fn();
    const onPrimarySelect = vi.fn();
    const onAppearanceToggle = vi.fn();
    const view = createRenderer();

    /* Each surface pairs the contract fixture with a plainer duplicate whose
     * glyphs are measured on their own. */
    view.render(
        () => (
            <div style={{ display: "flex", gap: "20px", height: "100%" }}>
                <Rail
                    activeItemId="agents"
                    data-testid="rail-main"
                    footer={<Avatar initials="SK" online size="md" tone="mint" />}
                    footerLabel="Open profile"
                    items={items}
                    onFooterSelect={onFooterSelect}
                    onItemSelect={onItemSelect}
                    primaryAction={{
                        label: "Create",
                        menuItems: [
                            { id: "agent", icon: "spark", kind: "item", label: "New agent" },
                            { id: "channel", icon: "hash", kind: "item", label: "New channel" },
                        ],
                        onMenuSelect: onPrimarySelect,
                    }}
                />
                <div style={{ paddingLeft: "0px", height: "100%" }}>
                    <Rail
                        activeItemId="agents"
                        data-testid="rail-m"
                        footer={<Avatar initials="SK" online size="md" tone="mint" />}
                        items={items}
                        onItemSelect={() => {}}
                    />
                </div>
            </div>
        ),
        { width: 240, height: 420 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", gap: "20px", height: "100%" }}>
                <Rail
                    activeItemId="inbox"
                    brand={
                        <span
                            data-testid="custom-brand"
                            style={{
                                background: "#38bdf8",
                                borderRadius: "10px",
                                display: "block",
                                height: "34px",
                                width: "34px",
                            }}
                        />
                    }
                    data-testid="rail-custom"
                    items={items.slice(0, 2)}
                    onItemSelect={() => {}}
                />
                <div style={{ paddingLeft: "0px", height: "100%" }}>
                    <Rail
                        activeItemId="inbox"
                        data-testid="rail-brand"
                        items={items.slice(0, 2)}
                        onItemSelect={() => {}}
                    />
                </div>
            </div>
        ),
        { width: 240, height: 560 },
    );
    view.render(
        () => (
            <div style={{ paddingLeft: "0px", height: "100%" }}>
                <Rail
                    activeItemId="files"
                    data-testid="rail-badges"
                    items={badgeItems}
                    onItemSelect={() => {}}
                />
            </div>
        ),
        { width: 240, height: 360 },
    );
    view.render(
        () => (
            <Rail
                activeItemId="inbox"
                appearance="dark"
                data-testid="rail-appearance"
                items={items.slice(0, 2)}
                onAppearanceToggle={onAppearanceToggle}
                onItemSelect={() => {}}
            />
        ),
        { width: 64, height: 220 },
    );
    await view.ready();

    /* ---- Root contract ------------------------------------------------- */

    const rail = view.$('[data-testid="rail-main"]');
    expect(rail.element.tagName).toBe("NAV");
    expect(rail.bounds()).toEqual({ x: 0, y: 0, width: 64, height: 420 });
    expect(rail.computedStyles(["flex-grow", "flex-shrink"])).toEqual({
        "flex-grow": "0",
        "flex-shrink": "0",
    });
    expect(rail.element.querySelector('[data-slot="sidebar"]'), "a stock Sidebar").not.toBeNull();

    /* The taller surface fills too: the rail is height-fluid. */
    expect(view.$('[data-testid="rail-custom"]').bounds()).toEqual({
        x: 0,
        y: 0,
        width: 64,
        height: 560,
    });

    /* The Happy logo is the default brand mark, centred in the rail. */
    const brandImage = view.$(
        '[data-testid="rail-main"] [data-happy-desktop-ui="rail-brand-image"]',
    );
    const brandImageElement = brandImage.element as HTMLImageElement;
    await brandImageElement.decode();
    expect(brandImage.element.tagName).toBe("IMG");
    const brandBounds = brandImage.bounds();
    expect(brandBounds.x + brandBounds.width / 2, "brand centred").toBe(32);
    expect(brandImageElement.complete).toBe(true);
    expect(brandImageElement.naturalWidth).toBe(1024);
    expect(brandImage.element.getAttribute("alt")).toBe("");
    expect(brandImage.element.getAttribute("aria-hidden")).toBe("true");
    expect((await brandImage.visibleMetrics()).pixelCount, "brand paints").toBeGreaterThan(0);

    /* Supplied brand content replaces the logo inside the same centred slot. */
    expect(
        document.querySelectorAll(
            '[data-testid="rail-custom"] [data-happy-desktop-ui="rail-brand-image"]',
        ),
    ).toHaveLength(0);
    const customBrand = view.$('[data-testid="rail-custom"] [data-testid="custom-brand"]').bounds();
    expect(customBrand.width).toBe(34);
    expect(customBrand.x + customBrand.width / 2, "custom brand centred").toBe(32);

    /* ---- Appearance -------------------------------------------------------- */

    const appearanceToggle = view.$(
        '[data-testid="rail-appearance"] [data-happy-desktop-ui="rail-appearance-toggle"]',
    );
    expect(appearanceToggle.element.getAttribute("aria-label")).toBe("Use light appearance");
    expect(appearanceToggle.element.getAttribute("aria-pressed")).toBe("true");
    expect(
        view
            .$(
                '[data-testid="rail-appearance"] [data-happy-desktop-ui="rail-appearance-toggle"] svg',
            )
            .element.classList.contains("lucide-sun"),
        "a dark rail offers the sun",
    ).toBe(true);
    (appearanceToggle.element as HTMLButtonElement).click();
    expect(onAppearanceToggle).toHaveBeenCalledTimes(1);

    /* ---- Items: named icon buttons, one above the next ---------------------- */

    const inbox = view.$('[data-testid="rail-main"] [data-item-id="inbox"]');
    const chat = view.$('[data-testid="rail-main"] [data-item-id="chat"]');
    const active = view.$('[data-testid="rail-main"] [data-item-id="agents"]');

    expect(inbox.element.tagName).toBe("BUTTON");
    expect(inbox.element.getAttribute("aria-label")).toBe("Inbox");
    expect(chat.bounds().y, "items stack in order").toBeGreaterThan(
        inbox.bounds().y + inbox.bounds().height - 0.5,
    );
    expect(inbox.bounds().y, "items under the brand").toBeGreaterThan(
        brandBounds.y + brandBounds.height,
    );
    expect(inbox.bounds().x + inbox.bounds().width / 2, "items centred").toBe(32);
    /* The name is the button's own screen-reader text. */
    expect(
        view.$(
            '[data-testid="rail-main"] [data-item-id="chat"] [data-happy-desktop-ui="rail-item-label"]',
        ).element.textContent,
    ).toBe("Chat");

    /* Active state: the stock active menu button. */
    expect(active.element.getAttribute("aria-current")).toBe("page");
    expect(active.element.hasAttribute("data-active")).toBe(true);
    expect(inbox.element.getAttribute("aria-current")).toBeNull();
    expect(inbox.element.hasAttribute("data-active")).toBe(false);
    expect(active.computedStyle("background-color")).not.toBe(
        inbox.computedStyle("background-color"),
    );

    /* Every rail glyph, active and inactive, really paints. */
    for (const [railId, itemId] of [
        ["rail-m", "inbox"],
        ["rail-m", "chat"],
        ["rail-m", "agents"],
        ["rail-m", "tasks"],
        ["rail-badges", "files"],
    ] as const) {
        const icon = view.$(
            `[data-testid="${railId}"] [data-item-id="${itemId}"] [data-happy-desktop-ui="icon"]`,
        );
        expect((await icon.visibleMetrics()).pixelCount, `${itemId} icon ink`).toBeGreaterThan(0);
    }

    /* ---- Count badges -------------------------------------------------------- */

    const badgeWidths: number[] = [];
    for (const [itemId, text] of [
        ["one-digit", "5"],
        ["two-digit", "64"],
        ["three-digit", "99+"],
    ] as const) {
        const item = view.$(`[data-testid="rail-badges"] [data-item-id="${itemId}"]`);
        const badge = view.$(
            `[data-testid="rail-badges"] [data-item-id="${itemId}"] ~ [data-happy-desktop-ui="rail-item-badge"]`,
        );
        expect(badge.element.textContent, `${itemId} count`).toBe(text);
        /* The badge rides on its own item's row. */
        expect(badge.bounds().y, `${text} badge on its row`).toBeGreaterThanOrEqual(
            item.bounds().y - 0.5,
        );
        expect(badge.bounds().y + badge.bounds().height).toBeLessThanOrEqual(
            item.bounds().y + item.bounds().height + 0.5,
        );
        expect((await badge.visibleMetrics()).pixelCount, `${text} badge ink`).toBeGreaterThan(0);
        badgeWidths.push(badge.bounds().width);
    }
    expect(badgeWidths[1]!).toBeGreaterThanOrEqual(badgeWidths[0]!);
    expect(badgeWidths[2]!).toBeGreaterThan(badgeWidths[1]!);
    expect(
        document.querySelectorAll(
            '[data-testid="rail-main"] [data-item-id="chat"] ~ [data-happy-desktop-ui="rail-item-badge"]',
        ).length,
    ).toBe(0);

    /* ---- Footer pinned to the bottom ---------------------------------------- */

    const footer = view.$('[data-testid="rail-main"] [data-happy-desktop-ui="rail-footer"]');
    const footerBounds = footer.bounds();
    expect(420 - (footerBounds.y + footerBounds.height), "footer at the foot").toBeLessThanOrEqual(
        16,
    );
    const footerAction = view.$(
        '[data-testid="rail-main"] [data-happy-desktop-ui="rail-footer-action"]',
    );
    expect(footerAction.element.tagName).toBe("BUTTON");
    expect(footerAction.element.getAttribute("aria-label")).toBe("Open profile");
    const footerAvatar = view.$('[data-testid="rail-main"] [data-happy-desktop-ui="avatar"]');
    expect(footerAction.element.contains(footerAvatar.element)).toBe(true);
    expect((await footerAvatar.visibleMetrics()).pixelCount).toBeGreaterThan(0);
    const primary = view.$('[data-testid="rail-main"] [data-happy-desktop-ui="rail-primary"]');
    expect(primary.bounds().y, "primary above the profile").toBeLessThan(footerAction.bounds().y);
    expect(primary.element.getAttribute("aria-label")).toBe("Create");
    expect(primary.element.getAttribute("aria-haspopup")).toBe("menu");
    expect(
        document.querySelectorAll(
            '[data-testid="rail-custom"] [data-happy-desktop-ui="rail-footer"]',
        ).length,
    ).toBe(0);

    (footerAction.element as HTMLButtonElement).click();
    expect(onFooterSelect).toHaveBeenCalledTimes(1);

    /* ---- The primary action's menu ------------------------------------------- */

    const menuItem = (id: string) =>
        document.querySelector<HTMLElement>(
            `[data-happy-desktop-ui="rail-primary-menu"] [data-item-id="${id}"]`,
        );
    (primary.element as HTMLButtonElement).click();
    await expect.poll(() => menuItem("agent")).not.toBeNull();
    expect(primary.element.getAttribute("aria-expanded")).toBe("true");
    menuItem("agent")!.click();
    await frame();
    expect(onPrimarySelect).toHaveBeenCalledWith("agent");
    await expect.poll(() => primary.element.getAttribute("aria-expanded")).toBe("false");
    (primary.element as HTMLButtonElement).click();
    await expect.poll(() => menuItem("agent")).not.toBeNull();
    menuItem("agent")!.focus();
    menuItem("agent")!.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }),
    );
    await expect.poll(() => primary.element.getAttribute("aria-expanded")).toBe("false");
    await expect.poll(() => document.activeElement).toBe(primary.element);

    /* ---- Selection callback -------------------------------------------------- */

    (chat.element as HTMLButtonElement).click();
    expect(onItemSelect).toHaveBeenCalledTimes(1);
    expect(onItemSelect).toHaveBeenCalledWith("chat");

    /* Pixel measurements scroll the page; reset before the capture. */
    window.scrollTo(0, 0);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await view.screenshot("Rail.test");
});
