import "./styles.css";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Sidebar, type SidebarSection } from "./Sidebar";
import { createRenderer } from "./testing";

/*
 * The sidebar is shadcn's stock Sidebar. Every measured part must paint
 * (pixelCount > 0) so a clipped or blank capture can never pass; word ink is
 * content-shaped, so text is held to shared baselines and centred line boxes
 * rather than forced centroids.
 */

/*
 * Full realistic sidebar: unlabelled views section, labelled channel / agent /
 * direct sections covering every row kind in resting and unread states, short
 * and long labels, 1- and 2-char initials, 1/2/3-digit badge counts, both
 * agent statuses, meta trailing text, and presence.
 */
const sections: SidebarSection[] = [
    {
        id: "views",
        items: [
            { badge: 12, icon: "inbox", id: "inbox", kind: "view", label: "Inbox", unread: true },
            { icon: "tasks", id: "my-issues", kind: "view", label: "My issues", meta: "7" },
            { icon: "spark", id: "agent-runs", kind: "view", label: "Agent runs", meta: "12" },
        ],
    },
    {
        action: { icon: "plus", label: "Add channel" },
        id: "channels",
        items: [
            { id: "launch-week", kind: "channel", label: "launch-week" },
            { badge: 4, id: "eng-core", kind: "channel", label: "eng-core", unread: true },
            { id: "design-crit", kind: "channel", label: "design-crit", unread: true },
        ],
        label: "Channels",
    },
    {
        id: "agents",
        items: [
            {
                id: "claude",
                initials: "CL",
                kind: "agent",
                label: "Claude",
                status: "ready",
                tone: "ember",
            },
            {
                id: "codex",
                initials: "CX",
                kind: "agent",
                label: "Codex",
                status: "working",
                tone: "mint",
            },
            {
                badge: 9,
                id: "scout",
                initials: "S",
                kind: "agent",
                label: "Scout",
                tone: "violet",
                unread: true,
            },
        ],
        label: "Agents",
    },
    {
        id: "direct",
        items: [
            {
                id: "maya",
                initials: "MJ",
                kind: "person",
                label: "Maya Johnson",
                online: true,
                tone: "rose",
            },
            { badge: 2, id: "jun", initials: "J", kind: "person", label: "Jun Park", unread: true },
            { id: "invite", kind: "action", label: "Invite teammates" },
            {
                badge: 3,
                icon: "bell",
                id: "requests",
                kind: "action",
                label: "Requests",
                unread: true,
            },
        ],
        label: "Direct",
    },
];

it("opens a row action menu on right click and reports the row with the selected action", async () => {
    const select = vi.fn();
    const view = createRenderer().render(
        () => (
            <Sidebar
                activeItemId="launch-week"
                itemMenuItems={(item) =>
                    item.kind === "channel"
                        ? [
                              {
                                  icon: "settings",
                                  id: "edit",
                                  kind: "item",
                                  label: "Edit settings",
                              },
                              { kind: "separator" },
                              {
                                  danger: true,
                                  icon: "close",
                                  id: "leave",
                                  kind: "item",
                                  label: "Leave channel",
                              },
                          ]
                        : []
                }
                onItemMenuSelect={select}
                onItemSelect={() => {}}
                sections={sections}
            />
        ),
        { width: 400, height: 500 },
    );
    await view.ready();

    const channel = view.container.querySelector<HTMLButtonElement>(
        '[data-item-id="launch-week"]',
    )!;
    const opened = channel.dispatchEvent(
        new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 120,
            clientY: 90,
        }),
    );
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(opened, "the browser context menu is suppressed").toBe(false);
    // The stock menu is portalled to the document body, hung from the point
    // the pointer was pressed at.
    const menuNode = () =>
        document.querySelector<HTMLElement>('[data-happy-desktop-ui="context-menu"]');
    await expect.poll(menuNode).not.toBeNull();
    const menu = menuNode()!;
    await Promise.all(menu.getAnimations().map((animation) => animation.finished));
    const box = menu.getBoundingClientRect();
    expect(Math.abs(box.left - 122), "beside the point").toBeLessThanOrEqual(1);
    expect(Math.abs(box.top - 90), "level with the point").toBeLessThanOrEqual(1);
    expect(
        [...menu.querySelectorAll('[data-happy-desktop-ui="menu-item-label"]')].map(
            (item) => item.textContent,
        ),
    ).toEqual(["Edit settings", "Leave channel"]);

    menu.querySelector<HTMLElement>('[data-item-id="leave"]')!.click();
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(select).toHaveBeenCalledWith(expect.objectContaining({ id: "launch-week" }), "leave");
    await expect.poll(menuNode).toBeNull();

    const person = view.container.querySelector<HTMLButtonElement>('[data-item-id="maya"]')!;
    expect(
        person.dispatchEvent(
            new MouseEvent("contextmenu", {
                bubbles: true,
                cancelable: true,
                clientX: 80,
                clientY: 80,
            }),
        ),
        "rows without actions retain the browser context menu",
    ).toBe(true);
    expect(document.querySelector('[data-happy-desktop-ui="context-menu"]')).toBeNull();
});

it("renders the Happy Engineering wordmark without a product title", async () => {
    const view = createRenderer().render(
        () => (
            <Sidebar
                activeItemId=""
                brand
                data-testid="brand"
                onItemSelect={() => {}}
                sections={[]}
            />
        ),
        { width: 400, height: 240 },
    );
    await view.ready();

    const logo = view.$('[data-happy-desktop-ui="sidebar-brand-logo"]');
    const logoImage = logo.element as HTMLImageElement;
    await logoImage.decode();
    // The stacked wordmark, at its own 5274 : 1932 proportions, inside the
    // header band, drawn whole.
    const bounds = logo.bounds();
    expect(bounds.width / bounds.height).toBeCloseTo(5274 / 1932, 1);
    const header = view.$('[data-happy-desktop-ui="sidebar-heading"]').bounds();
    expect(bounds.y).toBeGreaterThanOrEqual(header.y);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(header.y + header.height);
    expect(logo.computedStyles(["display", "object-fit", "opacity"])).toMatchObject({
        opacity: "1",
    });
    expect(logoImage.naturalWidth).toBe(211);
    expect(logoImage.getAttribute("alt")).toBe("Happy Engineering");
    expect(logoImage.getAttribute("aria-label")).toBe("Happy Engineering");
    expect((await logo.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    expect(view.container.querySelector('[data-happy-desktop-ui="sidebar-title"]')).toBeNull();

    await view.screenshot("Sidebar.brand.test");
}, 120_000);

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

it("holds Sidebar geometry, row treatments, and optical alignment", async () => {
    const selected: string[] = [];
    const sectionActions: string[] = [];
    const view = createRenderer();

    view.render(
        () => (
            <Sidebar
                activeItemId="my-issues"
                data-testid="full"
                footer={
                    <span
                        data-testid="footer-user"
                        style={{
                            color: "var(--muted-foreground)",
                            fontSize: "13px",
                            lineHeight: "16px",
                        }}
                    >
                        Sasha K.
                    </span>
                }
                onCompose={() => {}}
                onItemSelect={(id) => selected.push(id)}
                onSectionAction={(id) => sectionActions.push(id)}
                sections={sections}
                subtitle="12 members · 3 agents"
                title="Acme Studio"
            />
        ),
        { width: 400, height: 744 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", height: "100%", width: "100%" }}>
                <Sidebar
                    activeItemId="row-1"
                    data-testid="overflow"
                    onItemSelect={() => {}}
                    sections={[
                        {
                            id: "flood",
                            items: Array.from({ length: 12 }, (_, index) => ({
                                icon: "doc" as const,
                                id: `row-${index}`,
                                kind: "view" as const,
                                label: `Saved view ${index}`,
                            })),
                        },
                    ]}
                    title="Overflow"
                />
            </div>
        ),
        { width: 400, height: 240 },
    );
    await view.ready();

    /* ---- Root contract ------------------------------------------------ */

    const root = view.$('[data-testid="full"]');
    expect(root.element.tagName).toBe("NAV");
    expect(root.bounds()).toEqual({ x: 0, y: 0, width: 360, height: 744 });
    expect(
        root.element.closest('[data-slot="sidebar"], [data-slot="sidebar-wrapper"]') ??
            root.element.querySelector('[data-slot="sidebar"]'),
        "a stock Sidebar",
    ).not.toBeNull();

    /* ---- Header: the title and the line under it ------------------------- */

    const header = view.$('[data-testid="full"] [data-happy-desktop-ui="sidebar-header"]');
    const title = view.$('[data-testid="full"] [data-happy-desktop-ui="sidebar-title"]');
    const subtitle = view.$('[data-testid="full"] [data-happy-desktop-ui="sidebar-subtitle"]');
    expect(title.textMetrics().text).toBe("Acme Studio");
    expect(subtitle.element.textContent).toBe("12 members · 3 agents");
    for (const part of [title, subtitle]) {
        expect(part.bounds().y).toBeGreaterThanOrEqual(header.bounds().y);
        expect(part.bounds().y + part.bounds().height).toBeLessThanOrEqual(
            header.bounds().y + header.bounds().height,
        );
        expect((await part.visibleMetrics()).pixelCount).toBeGreaterThan(0);
    }
    expect(subtitle.bounds().y).toBeGreaterThanOrEqual(
        title.bounds().y + title.bounds().height - 1,
    );

    /* ---- The compose row: a stock row like any other ---------------------- */

    const row = (id: string) => view.$(`[data-testid="full"] [data-item-id="${id}"]`);
    const compose = row("new-chat");
    expect(compose.element.tagName).toBe("BUTTON");
    expect(compose.element.getAttribute("data-happy-desktop-ui")).toBe("sidebar-item");
    expect(compose.element.textContent).toContain("Create");
    expect(compose.bounds().y).toBeGreaterThanOrEqual(header.bounds().y + header.bounds().height);
    expect((await compose.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Rows: one height, one column, in order, sections between -------- */

    const order = [
        "inbox",
        "my-issues",
        "agent-runs",
        "launch-week",
        "eng-core",
        "design-crit",
        "claude",
        "codex",
        "scout",
        "maya",
        "jun",
        "invite",
        "requests",
    ];
    const rowHeight = row("inbox").bounds().height;
    for (const [index, id] of order.entries()) {
        const bounds = row(id).bounds();
        expect(bounds.height, `${id} row height`).toBe(rowHeight);
        expect(bounds.x, `${id} row column`).toBe(row("inbox").bounds().x);
        if (index > 0)
            expect(bounds.y, `${id} below ${order[index - 1]!}`).toBeGreaterThan(
                row(order[index - 1]!).bounds().y,
            );
    }
    /* A section's heading stands between the rows before it and its own. */
    const head = view.$(
        '[data-testid="full"] [data-section-id="channels"] [data-happy-desktop-ui="sidebar-section-head"]',
    );
    expect(head.bounds().y).toBeGreaterThan(row("agent-runs").bounds().y);
    expect(head.bounds().y + head.bounds().height).toBeLessThanOrEqual(
        row("launch-week").bounds().y,
    );
    for (const sid of ["channels", "agents", "direct"] as const) {
        const label = view.$(
            `[data-testid="full"] [data-section-id="${sid}"] [data-happy-desktop-ui="sidebar-section-label"]`,
        );
        expect(
            (await label.visibleMetrics()).pixelCount,
            `${sid} section label ink`,
        ).toBeGreaterThan(0);
    }

    /* The section's action stands at its heading's trailing edge. */
    const sectionAction = view.$(
        '[data-testid="full"] [data-section-id="channels"] [data-happy-desktop-ui="sidebar-section-action"]',
    );
    expect(sectionAction.element.getAttribute("aria-label")).toBe("Add channel");
    expect(sectionAction.bounds().x).toBeGreaterThan(head.bounds().x + head.bounds().width / 2);

    /* ---- Row states ------------------------------------------------------ */

    const active = row("my-issues");
    const inactive = row("launch-week");
    expect(active.element.getAttribute("aria-current")).toBe("page");
    expect(active.element.hasAttribute("data-active")).toBe(true);
    expect(active.computedStyles(["background-color", "color"])).toEqual({
        "background-color": tokenBackground("--sidebar-accent"),
        color: tokenColor("--sidebar-accent-foreground"),
    });
    expect(inactive.element.getAttribute("aria-current")).toBeNull();
    expect(inactive.computedStyle("background-color")).toBe("rgba(0, 0, 0, 0)");

    /* Unread: a bolder name than a read one. */
    const label = (id: string) =>
        view.$(
            `[data-testid="full"] [data-item-id="${id}"] [data-happy-desktop-ui="sidebar-item-label"]`,
        );
    expect(row("eng-core").element.hasAttribute("data-unread")).toBe(true);
    expect(Number(label("eng-core").computedStyle("font-weight"))).toBeGreaterThan(
        Number(label("launch-week").computedStyle("font-weight")),
    );
    /* An unread row without a count wears the dot, not a number. */
    expect(
        view.container.querySelector(
            '[data-item-id="design-crit"] [data-happy-desktop-ui="sidebar-item-unread"]',
        ),
    ).not.toBeNull();
    expect(
        view.container.querySelector(
            '[data-item-id="design-crit"] [data-happy-desktop-ui="count-badge"]',
        ),
    ).toBeNull();

    /* All row labels share one baseline within their rows. */
    let sharedRowBaseline: number | undefined;
    for (const id of order) {
        const metrics = label(id).textMetrics();
        const baseline = metrics.baseline.fromSurfaceTop - row(id).bounds().y;
        sharedRowBaseline ??= baseline;
        expect(
            Math.abs(baseline - sharedRowBaseline),
            `${id} shared row-label baseline`,
        ).toBeLessThanOrEqual(0.001);
        expect((await label(id).visibleMetrics()).pixelCount, `${id} label ink`).toBeGreaterThan(0);
    }

    /* The leading marks start on one edge, sit on each row's middle, and paint. */
    const leading = (id: string) =>
        view.$(
            `[data-testid="full"] [data-item-id="${id}"] [data-happy-desktop-ui="sidebar-item-leading"]`,
        );
    for (const id of ["inbox", "launch-week", "claude", "maya", "invite"] as const) {
        const lane = leading(id).bounds();
        const rowBounds = row(id).bounds();
        expect(lane.x, `${id} lane edge`).toBe(leading("inbox").bounds().x);
        expect(
            Math.abs(lane.y + lane.height / 2 - (rowBounds.y + rowBounds.height / 2)),
            `${id} lane middle`,
        ).toBeLessThanOrEqual(0.5);
        expect(
            (await leading(id).visibleMetrics()).pixelCount,
            `${id} leading ink`,
        ).toBeGreaterThan(0);
    }

    /* Agent rows report their status as a dot at the trailing side. */
    for (const id of ["claude", "codex"] as const) {
        const dot = view.$(
            `[data-testid="full"] [data-item-id="${id}"] [data-happy-desktop-ui="sidebar-item-status"]`,
        );
        expect(dot.bounds().width, `${id} status dot`).toBe(dot.bounds().height);
        expect(dot.bounds().x).toBeGreaterThan(label(id).bounds().x + label(id).bounds().width);
        expect((await dot.visibleMetrics()).pixelCount, `${id} status ink`).toBeGreaterThan(0);
    }
    expect(
        view.$(
            '[data-testid="full"] [data-item-id="codex"] [data-happy-desktop-ui="sidebar-item-working"]',
        ).element.textContent,
    ).toBe("working");

    /* What a row reports stands at its trailing side, after its name. */
    const meta = view.$(
        '[data-testid="full"] [data-item-id="my-issues"] [data-happy-desktop-ui="sidebar-item-meta"]',
    );
    expect(meta.element.textContent).toBe("7");
    expect(meta.bounds().x).toBeGreaterThan(
        label("my-issues").bounds().x + label("my-issues").bounds().width,
    );
    for (const [id, count] of [
        ["inbox", "12"],
        ["eng-core", "4"],
        ["jun", "2"],
    ] as const) {
        const badge = view.$(
            `[data-testid="full"] [data-item-id="${id}"] [data-happy-desktop-ui="count-badge"]`,
        );
        expect(badge.element.textContent, `${id} badge count`).toBe(count);
        const rowBounds = row(id).bounds();
        expect(
            Math.abs(
                badge.bounds().y + badge.bounds().height / 2 - (rowBounds.y + rowBounds.height / 2),
            ),
            `${id} badge on the row's middle`,
        ).toBeLessThanOrEqual(0.5);
        expect((await badge.visibleMetrics()).pixelCount, `${id} badge ink`).toBeGreaterThan(0);
    }

    /* ---- Footer: the free slot at the foot ------------------------------- */

    const footer = view.$('[data-testid="full"] [data-happy-desktop-ui="sidebar-footer"]');
    expect(footer.bounds().y + footer.bounds().height).toBeLessThanOrEqual(744);
    expect(footer.bounds().y).toBeGreaterThan(row("requests").bounds().y);
    const footerUser = view.$('[data-testid="footer-user"]');
    expect(footer.element.contains(footerUser.element)).toBe(true);
    expect((await footerUser.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    /* ---- Interaction ------------------------------------------------------ */

    (row("codex").element as HTMLButtonElement).click();
    expect(selected).toEqual(["codex"]);
    (sectionAction.element as HTMLButtonElement).click();
    expect(sectionActions).toEqual(["channels"]);

    /* ---- Constrained sidebar: fixed width, scrolling body, no footer. ----- */

    const overflow = view.$('[data-testid="overflow"]');
    expect(overflow.bounds().width).toBe(360);
    expect(overflow.bounds().height).toBe(240);
    const overflowViewport = view.$(
        '[data-testid="overflow"] [data-happy-desktop-ui="sidebar-body"] [data-scrollbar-viewport]',
    ).element as HTMLElement;
    expect(overflowViewport.scrollHeight).toBeGreaterThan(overflowViewport.clientHeight);
    expect(
        view.container.querySelector(
            '[data-testid="overflow"] [data-happy-desktop-ui="sidebar-footer"]',
        ),
    ).toBeNull();
    expect(
        view.container.querySelector(
            '[data-testid="overflow"] [data-happy-desktop-ui="sidebar-section-head"]',
        ),
    ).toBeNull();

    window.scrollTo(0, 0);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await view.screenshot("Sidebar.test");
}, 120_000);

it("renders actionable guidance for empty sections", async () => {
    const compose: string[] = [];
    const sectionActions: string[] = [];
    const view = createRenderer().render(
        () => (
            <Sidebar
                activeItemId=""
                data-testid="empty"
                onCompose={() => compose.push("compose")}
                onItemSelect={() => {}}
                onSectionAction={(id) => sectionActions.push(id)}
                sections={[
                    {
                        action: { icon: "plus", label: "Add channel" },
                        empty: {
                            actionLabel: "Create a channel",
                            description: "Channels keep your team's work in one place.",
                            icon: "hash",
                            title: "No channels yet",
                        },
                        id: "channels",
                        items: [],
                        label: "Channels",
                    },
                    {
                        action: { icon: "compose", label: "New message" },
                        empty: {
                            actionLabel: "Start a conversation",
                            description: "Message a teammate to start a direct chat.",
                            icon: "chat",
                            title: "No direct messages",
                        },
                        id: "dms",
                        items: [],
                        label: "Direct messages",
                    },
                ]}
                title="Empty workspace"
            />
        ),
        { width: 320, height: 360 },
    );
    await view.ready();

    expect(
        document.querySelectorAll(
            '[data-testid="empty"] [data-happy-desktop-ui="sidebar-section-empty"]',
        ),
    ).toHaveLength(2);
    const channelsEmpty = view.$(
        '[data-testid="empty"] [data-section-id="channels"] [data-happy-desktop-ui="sidebar-section-empty"]',
    );
    // The guidance sits under its own heading.
    const channelsHead = view.$(
        '[data-testid="empty"] [data-section-id="channels"] [data-happy-desktop-ui="sidebar-section-head"]',
    );
    expect(channelsEmpty.bounds().y).toBeGreaterThanOrEqual(
        channelsHead.bounds().y + channelsHead.bounds().height,
    );
    expect(channelsEmpty.element.textContent).toContain(
        "Channels keep your team's work in one place.",
    );
    expect(
        document.querySelector(
            '[data-testid="empty"] [data-section-id="channels"] [data-happy-desktop-ui="sidebar-section-empty-media"]',
        ),
        "compact empty state has no decorative medallion",
    ).toBeNull();

    const buttons = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
            '[data-testid="empty"] [data-happy-desktop-ui="sidebar-section-empty"] button',
        ),
    );
    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
        "Create a channel",
        "Start a conversation",
    ]);
    buttons.forEach((button) => button.click());
    expect(sectionActions).toEqual(["channels", "dms"]);

    const composeButton = document.querySelector<HTMLButtonElement>(
        '[data-testid="empty"] [data-item-id="new-chat"]',
    );
    expect(composeButton).not.toBeNull();
    composeButton!.click();
    expect(compose).toEqual(["compose"]);

    await view.screenshot("Sidebar.empty.test");
});

/*
 * Active-state optical coverage for the four kinds the main fixture does not
 * activate (it activates a view row). The active treatment bumps the label to
 * 600 weight, which redistributes ink; the centroid must stay on the row
 * midline in every engine.
 */
it("keeps active row labels of every kind on the row midline", async () => {
    const view = createRenderer();
    const cases = [
        {
            active: "launch-week",
            items: [
                { id: "launch-week", kind: "channel", label: "launch-week" },
                { id: "eng-core", kind: "channel", label: "eng-core" },
            ],
        },
        {
            active: "claude",
            items: [
                {
                    id: "claude",
                    initials: "CL",
                    kind: "agent",
                    label: "Claude",
                    status: "ready",
                    tone: "ember",
                },
            ],
        },
        {
            active: "maya",
            items: [
                {
                    id: "maya",
                    initials: "MJ",
                    kind: "person",
                    label: "Maya Johnson",
                    online: true,
                    tone: "rose",
                },
            ],
        },
        {
            active: "invite",
            items: [{ id: "invite", kind: "action", label: "Invite teammates" }],
        },
    ] as const satisfies ReadonlyArray<{
        active: string;
        items: SidebarSection["items"];
    }>;

    for (const [index, testCase] of cases.entries()) {
        view.render(
            () => (
                <Sidebar
                    activeItemId={testCase.active}
                    data-testid={`state-${index}`}
                    onItemSelect={() => {}}
                    sections={[{ id: "s", items: [...testCase.items] }]}
                    title="States"
                />
            ),
            { width: 320, height: 138 },
        );
    }
    await view.ready();

    for (const [index, testCase] of cases.entries()) {
        const row = view.$(`[data-testid="state-${index}"] [data-item-id="${testCase.active}"]`);
        expect(row.element.getAttribute("aria-current")).toBe("page");
        expect(row.computedStyle("background-color")).toBe(tokenBackground("--sidebar-accent"));
        const label = view.$(
            `[data-testid="state-${index}"] [data-item-id="${testCase.active}"] [data-happy-desktop-ui="sidebar-item-label"]`,
        );
        expect((await label.visibleMetrics()).pixelCount).toBeGreaterThan(0);
        /* The label's line box sits on the row's middle. Word ink is
           content-shaped (descenders, x-height), so no centroid is forced. */
        const labelBounds = label.bounds();
        const rowBounds = row.bounds();
        expect(
            Math.abs(labelBounds.y + labelBounds.height / 2 - (rowBounds.y + rowBounds.height / 2)),
            `active ${testCase.active} label line box`,
        ).toBeLessThanOrEqual(0.5);
    }

    window.scrollTo(0, 0);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await view.screenshot("Sidebar.states");
}, 120_000);

/* 8x8 patterned PNG (shared with the Avatar image test) — paints opaque ink in
   every engine so the row's forwarded photo is measurable. */
const FIXTURE_IMAGE =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAT0lEQVR4nGPorvk+ufrTrOp3i6perqx8srHiwY6K2wfKrzNgFT1edokBq+j5srMMWEWvlZ5kwCp6r+QIA1bRp8X7GbCKvi3ezYBV9EvRNgD7aoNVazUeBQAAAABJRU5ErkJggg==";

/*
 * A person or agent row with `imageUrl` paints the photo inside the xs avatar
 * box and drops the initials fallback; the leading lane and avatar geometry are
 * unchanged from the initials variant proven above.
 */
it("renders a photo avatar in the leading lane when a row supplies imageUrl", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <Sidebar
                activeItemId=""
                data-testid="photo"
                onItemSelect={() => {}}
                sections={[
                    {
                        id: "people",
                        items: [
                            {
                                id: "maya",
                                imageUrl: FIXTURE_IMAGE,
                                initials: "MJ",
                                kind: "person",
                                label: "Maya Johnson",
                                online: true,
                                tone: "rose",
                            },
                            {
                                id: "scout",
                                imageUrl: FIXTURE_IMAGE,
                                initials: "SC",
                                kind: "agent",
                                label: "Scout",
                                tone: "violet",
                            },
                        ],
                    },
                ]}
                title="People"
            />
        ),
        { width: 320, height: 138 },
    );
    await view.ready();

    for (const id of ["maya", "scout"] as const) {
        const avatar = view.$(
            `[data-testid="photo"] [data-item-id="${id}"] [data-happy-desktop-ui="avatar"]`,
        );
        // A square face inside the row's leading lane.
        expect(avatar.bounds().width, `${id} avatar square`).toBe(avatar.bounds().height);
        const lane = view.$(
            `[data-testid="photo"] [data-item-id="${id}"] [data-happy-desktop-ui="sidebar-item-leading"]`,
        );
        expect(lane.element.contains(avatar.element), `${id} in the leading lane`).toBe(true);
        // The stock avatar shows its picture once it has loaded.
        await expect
            .poll(() =>
                view.container.querySelector(
                    `[data-testid="photo"] [data-item-id="${id}"] [data-happy-desktop-ui="avatar-image"]`,
                ),
            )
            .not.toBeNull();
        const image = view.$(
            `[data-testid="photo"] [data-item-id="${id}"] [data-happy-desktop-ui="avatar-image"]`,
        );
        expect(image.computedStyle("object-fit"), `${id} image`).toBe("cover");
        expect((await image.visibleMetrics()).pixelCount, `${id} image paints`).toBeGreaterThan(0);
        expect(
            view
                .$(`[data-testid="photo"] [data-item-id="${id}"]`)
                .element.querySelector('[data-happy-desktop-ui="avatar-initials"]'),
            `${id} initials hidden`,
        ).toBeNull();
    }
}, 120_000);

/*
 * The pinned group under a divider pads below its last row. That space belongs
 * to the divider, so a pinned parent's stem still stops at its child's elbow.
 */
it("stops a pinned parent's stem at its child above the divider", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <Sidebar
                actions={[
                    { id: "happy", kind: "channel", label: "Happy" },
                    { depth: 1, id: "inbox", kind: "channel", label: "Inbox" },
                ]}
                actionsDivider
                activeItemId="happy"
                data-testid="pinned"
                onItemSelect={() => undefined}
                sections={[]}
                title="Pinned"
            />
        ),
        { width: 360, height: 240 },
    );
    await view.ready();

    const child = view.$('[data-testid="pinned"] [data-item-id="inbox"]').bounds();
    const stem = view
        .$(
            '[data-testid="pinned"] [data-happy-desktop-ui="sidebar-tree-connector"][data-parent-id="happy"]',
        )
        .bounds();
    expect(stem.y + stem.height, "stem ends at the child's elbow").toBeCloseTo(
        child.y + child.height / 2 + 1,
        0,
    );
});

/*
 * Child channels render directly under their parent, one 16px indent level
 * deeper, keeping their own stable `data-item-id`. Archived rows keep their
 * position and remain clickable but dim uniformly to 0.55 opacity so the state
 * reads distinctly from an ordinary resting (already secondary-grey) row.
 */
it("nests child channels under their parent and dims archived rows", async () => {
    const selected: string[] = [];
    const view = createRenderer();
    view.render(
        () => (
            <Sidebar
                activeItemId="ios"
                data-testid="nested"
                onItemSelect={(id) => selected.push(id)}
                sections={[
                    {
                        id: "channels",
                        items: [
                            { id: "launch", kind: "channel", label: "launch-week" },
                            { depth: 1, id: "ios", kind: "channel", label: "ios-rollout" },
                            {
                                archived: true,
                                depth: 1,
                                id: "legacy",
                                kind: "channel",
                                label: "legacy-notes",
                            },
                            {
                                archived: true,
                                id: "fires",
                                kind: "channel",
                                label: "support-fires",
                            },
                            { id: "server", kind: "channel", label: "server-updates" },
                            { depth: 1, icon: "lock", id: "root", kind: "channel", label: "root" },
                        ],
                        label: "Channels",
                    },
                ]}
                title="Nesting"
            />
        ),
        { width: 360, height: 340 },
    );
    await view.ready();

    const row = (id: string) => view.$(`[data-testid="nested"] [data-item-id="${id}"]`);
    const leading = (id: string) =>
        view.$(
            `[data-testid="nested"] [data-item-id="${id}"] [data-happy-desktop-ui="sidebar-item-leading"]`,
        );
    const leadingNode = (id: string) =>
        view.container.querySelector(
            `[data-testid="nested"] [data-item-id="${id}"] [data-happy-desktop-ui="sidebar-item-leading"]`,
        );
    /* A row's box holds its stock menu button and the branch drawn beside it. */
    const box = (id: string) =>
        view.$(`[data-testid="nested"] [data-happy-desktop-ui="sidebar-row"][data-row-id="${id}"]`);
    const branch = (id: string) =>
        view.$(
            `[data-testid="nested"] [data-happy-desktop-ui="sidebar-row"][data-row-id="${id}"] [data-happy-desktop-ui="sidebar-item-branch"]`,
        );
    const labelOf = (id: string) =>
        view.$(
            `[data-testid="nested"] [data-item-id="${id}"] [data-happy-desktop-ui="sidebar-item-label"]`,
        );
    const connector = (parentId: string) =>
        view.$(
            `[data-testid="nested"] [data-happy-desktop-ui="sidebar-tree-connector"][data-parent-id="${parentId}"]`,
        );

    /* ---- Indentation --------------------------------------------------- */
    /* A child row starts one level in from its parent; every child of a level
       starts on the same edge, archived or not. */
    expect(box("launch").element.getAttribute("data-depth"), "parent depth attr").toBeNull();
    expect(box("ios").element.getAttribute("data-depth"), "child depth attr").toBe("1");
    expect(row("ios").bounds().x, "child indent").toBeGreaterThan(row("launch").bounds().x);
    expect(row("legacy").bounds().x, "archived child indent").toBe(row("ios").bounds().x);

    /* ---- Tree connectors replace the nested hash ------------------------ */
    /* Only a top-level channel keeps the hash; children are introduced by the tree. */
    expect(leadingNode("launch"), "top-level keeps its glyph").not.toBeNull();
    expect(leadingNode("ios"), "child drops the hash").toBeNull();
    expect(leadingNode("legacy"), "archived child drops the hash").toBeNull();

    /* One parent-owned stem serves all of its direct children. Its single-pixel
       centre rides the parent's leading lane, rather than duplicating a stem in
       every child row. */
    const parentLane = leading("launch").bounds();
    const launchStem = connector("launch").bounds();
    expect(
        launchStem.x + launchStem.width / 2,
        "parent stem centred in the leading lane",
    ).toBeCloseTo(parentLane.x + parentLane.width / 2, 1);
    expect(connector("server").element.getAttribute("data-parent-id")).toBe("server");

    /* The parent's one stem runs down to its last child's elbow, and every
       child draws its elbow off that stem on its own middle line, so the
       children read as one line with no segment drawn twice. */
    const middle = (id: string) => row(id).bounds().y + row(id).bounds().height / 2;
    const launchConnector = connector("launch").bounds();
    expect(
        launchConnector.y + launchConnector.height,
        "stem reaches the last child's elbow",
    ).toBeCloseTo(middle("legacy") + 1, 0);
    for (const id of ["ios", "legacy", "root"] as const) {
        const elbow = await branch(id).visibleMetrics();
        expect(elbow.pixelCount, `${id} elbow paints`).toBeGreaterThan(0);
        const elbowBounds = branch(id).bounds();
        expect(
            Math.abs(elbowBounds.y + elbow.bounds.y + elbow.bounds.height / 2 - middle(id)),
            `${id} elbow on the row's middle`,
        ).toBeLessThanOrEqual(1);
    }
    /* A lone child still gets its elbow, while its parent's one stem rises from
       the parent glyph to that elbow. */
    expect(connector("server").bounds().height, "lone child stem reaches its elbow").toBeCloseTo(
        middle("root") - connector("server").bounds().y + 1,
        0,
    );
    /* Its own icon still identifies it; the branch only replaces the default hash. */
    expect(leadingNode("root"), "an explicit icon survives nesting").not.toBeNull();

    /* One tone across rows: an archived row's branch is drawn like any other. */
    expect(getComputedStyle(branch("legacy").element).opacity).toBe(
        getComputedStyle(branch("ios").element).opacity,
    );

    /* ---- Archived dimming ---------------------------------------------- */
    expect(labelOf("launch").computedStyle("opacity"), "resting opacity").toBe("1");
    expect(labelOf("ios").computedStyle("opacity"), "active child opacity").toBe("1");
    expect(Number(labelOf("legacy").computedStyle("opacity")), "archived child").toBeLessThan(1);
    expect(Number(labelOf("fires").computedStyle("opacity")), "archived top-level").toBeLessThan(1);
    /* Every row still paints its label; dimming never blanks the capture. */
    for (const id of ["launch", "ios", "legacy", "fires"]) {
        const label = view.$(
            `[data-testid="nested"] [data-item-id="${id}"] [data-happy-desktop-ui="sidebar-item-label"]`,
        );
        expect((await label.visibleMetrics()).pixelCount, `${id} label paints`).toBeGreaterThan(0);
    }

    /* ---- Order + stable identity + click ------------------------------- */
    const ordered = [
        ...view.container.querySelectorAll('[data-testid="nested"] [data-item-id]'),
    ].map((node) => node.getAttribute("data-item-id"));
    expect(ordered, "parent precedes its children").toEqual([
        "launch",
        "ios",
        "legacy",
        "fires",
        "server",
        "root",
    ]);
    const archivedRow = row("fires").element as HTMLButtonElement;
    archivedRow.click();
    expect(selected, "archived rows stay clickable").toEqual(["fires"]);
    (row("legacy").element as HTMLButtonElement).click();
    expect(selected).toEqual(["fires", "legacy"]);

    await view.screenshot("Sidebar.nested");
}, 120_000);

it("renders a project hierarchy heading without fabricating a row or empty state", async () => {
    const actions: string[] = [];
    const view = createRenderer();
    view.render(
        () => (
            <Sidebar
                activeItemId="planning"
                data-testid="projects"
                onItemSelect={() => {}}
                onSectionAction={(id) => actions.push(id)}
                sections={[
                    {
                        id: "projects",
                        label: "Projects",
                        headingOnly: true,
                        action: { icon: "plus", label: "New project" },
                        items: [],
                    },
                    {
                        id: "project-launch",
                        label: "Launch",
                        action: { icon: "plus", label: "Add channel to Launch" },
                        items: [
                            { id: "planning", kind: "channel", label: "planning" },
                            { id: "leads", kind: "channel", label: "leads", icon: "lock" },
                        ],
                    },
                ]}
                title="Projects"
            />
        ),
        { width: 360, height: 260 },
    );
    await view.ready();

    const heading = view.$('[data-section-id="projects"]');
    expect(heading.element.querySelectorAll('[data-happy-desktop-ui="sidebar-item"]')).toHaveLength(
        0,
    );
    expect(
        heading.element.querySelector('[data-happy-desktop-ui="sidebar-section-empty"]'),
    ).toBeNull();
    const project = view.$('[data-section-id="project-launch"]');
    expect(project.element.querySelectorAll('[data-happy-desktop-ui="sidebar-item"]')).toHaveLength(
        2,
    );
    expect(project.computedStyle("display")).toBe("flex");
    (
        heading.element.querySelector('button[aria-label="New project"]') as HTMLButtonElement
    ).click();
    (
        project.element.querySelector(
            'button[aria-label="Add channel to Launch"]',
        ) as HTMLButtonElement
    ).click();
    expect(actions).toEqual(["projects", "project-launch"]);

    await view.screenshot("Sidebar.projects");
}, 120_000);

/*
 * A channel row renders the hash glyph by default, but honours an explicit
 * `icon` for the channel kind so a private channel can paint the lock glyph
 * while staying a first-class `channel` row (same avatar-free leading lane and
 * nesting behaviour). Other kinds still ignore hash/lock.
 */
it("paints the lock glyph for a private channel row and hash for a shared one", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <Sidebar
                activeItemId=""
                data-testid="icons"
                onItemSelect={() => {}}
                sections={[
                    {
                        id: "shared",
                        items: [{ id: "design", kind: "channel", label: "design" }],
                        label: "Shared",
                    },
                    {
                        id: "private",
                        items: [
                            { icon: "lock", id: "founders", kind: "channel", label: "founders" },
                        ],
                        label: "Private",
                    },
                ]}
                title="Channel glyphs"
            />
        ),
        { width: 360, height: 220 },
    );
    await view.ready();

    const glyph = (id: string) =>
        view
            .$(`[data-testid="icons"] [data-item-id="${id}"] [data-happy-desktop-ui="icon"]`)
            .element.getAttribute("data-name");
    expect(glyph("design"), "shared channel keeps the hash glyph").toBe("hash");
    expect(glyph("founders"), "private channel paints the lock glyph").toBe("lock");
    expect(
        view.$(`[data-testid="icons"] [data-item-id="founders"]`).element.getAttribute("data-kind"),
        "private channel stays a channel row",
    ).toBe("channel");
});

/*
 * A section heading's secondary control — the Projects list's hide toggle —
 * stands just before the heading's own action in the same 18px cell, a row's
 * control gap apart. It waits at rest, shows while the pointer is anywhere over
 * the section (not only its heading) or keyboard focus is inside it, and stays
 * reachable on a section whose rows are hidden.
 */
it("offers a section's secondary heading control beside its action", async () => {
    const acts: [string, string][] = [];
    const view = createRenderer();
    view.render(
        () => (
            <Sidebar
                activeItemId=""
                data-testid="secondary"
                onItemSelect={() => {}}
                onSectionAction={(id, source) => acts.push([id, source])}
                style={{ width: 300 }}
                sections={[
                    {
                        id: "projects",
                        label: "Projects",
                        action: { icon: "plus", label: "Add project", reveal: "always" },
                        secondaryAction: {
                            icon: "eye-off",
                            label: "Hide projects",
                            reveal: "always",
                        },
                        items: [
                            { id: "happy", kind: "project", label: "Happy", initials: "H" },
                            {
                                id: "base",
                                kind: "workspace",
                                depth: 1,
                                label: "changes-comparison-base",
                                changeStats: { added: 40, deleted: 2 },
                            },
                        ],
                    },
                    {
                        id: "hidden",
                        label: "Hidden",
                        action: { icon: "plus", label: "Add hidden", reveal: "always" },
                        secondaryAction: { icon: "eye", label: "Show hidden", reveal: "always" },
                        items: [],
                    },
                ]}
            />
        ),
        { width: 324, height: 240 },
    );
    await view.ready();

    const control = (section: string, slot: "secondary-action" | "action") =>
        view.$(
            `[data-testid="secondary"] [data-section-id="${section}"] [data-happy-desktop-ui="sidebar-section-${slot}"]`,
        );
    const secondary = control("projects", "secondary-action");
    const action = control("projects", "action");
    expect(secondary.element.getAttribute("aria-label")).toBe("Hide projects");
    // The second control stands beside the first on the heading's row, nearer
    // the name, as stock group actions; it paints.
    expect(secondary.bounds().height).toBe(action.bounds().height);
    expect(secondary.bounds().y).toBe(action.bounds().y);
    expect(secondary.bounds().x + secondary.bounds().width).toBeLessThanOrEqual(action.bounds().x);
    const ink = await secondary.visibleMetrics();
    expect(ink.pixelCount, "secondary glyph ink").toBeGreaterThan(0);
    await view.screenshot("Sidebar.sectionSecondary");

    // A section whose rows are hidden still offers the way back.
    const show = control("hidden", "secondary-action");
    expect(show.element.getAttribute("aria-label")).toBe("Show hidden");
    expect((await show.visibleMetrics()).pixelCount, "show glyph ink").toBeGreaterThan(0);

    await userEvent.click(secondary.element);
    await userEvent.click(action.element);
    await userEvent.click(show.element);
    expect(acts).toEqual([
        ["projects", "secondary"],
        ["projects", "heading"],
        ["hidden", "secondary"],
    ]);
}, 120_000);
