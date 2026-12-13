import { expect, it, vi } from "vitest";
import "./theme.css";
import "./styles.css";
import { SetupOptionCard } from "./SetupOptionCard";
import { createRenderer, type RenderedElement } from "./testing";

type Renderer = ReturnType<typeof createRenderer>;

/*
 * SetupOptionCard is a stock outline Item rendered as a button: ItemMedia for
 * the icon, ItemContent with the title (and its Badges), description, meta and
 * hint, and ItemActions for the check or spinner. These tests prove its
 * anatomy, selection and disabled/pending states, the theme tokens its text
 * resolves to, and the stock Item's alignment of the icon with the title.
 */

/* The computed colour a theme token resolves to on this page. */
function tokenColor(token: string): string {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

/* Asserts a text part paints and its ink stays inside its own box (never a
 * blank or vertically clipped capture). The stock snug line lets ascenders
 * reach the box's top edge, so half a pixel of capture bleed is allowed. */
async function paints(part: RenderedElement<Element>, name: string) {
    const vis = await part.visibleMetrics();
    expect(vis.pixelCount, `${name} paints no pixels`).toBeGreaterThan(0);
    const box = part.bounds();
    expect(vis.bounds.y, `${name} ink clipped at top`).toBeGreaterThan(-0.5);
    expect(vis.bounds.y + vis.bounds.height, `${name} ink clipped at bottom`).toBeLessThan(
        box.height + 0.5,
    );
    return vis;
}

const part = (view: Renderer, testId: string, name: string) =>
    view.$(`[data-testid="${testId}"] [data-happy-desktop-ui="${name}"]`);

it("holds SetupOptionCard layout, typography, selection, and status geometry", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <SetupOptionCard
                    data-testid="selected"
                    icon="terminal"
                    meta="Docker 25.0.3"
                    recommended
                    selected
                    status={{ label: "HEALTHY", variant: "success", icon: "check-circle" }}
                    title="Docker"
                />
                <SetupOptionCard
                    data-testid="chip"
                    description="Ubuntu 24.04 with the standard agent toolchain preinstalled."
                    icon="code"
                    meta="Download and build"
                    status={{ label: "READY", variant: "info" }}
                    title="Standard base image"
                />
                <SetupOptionCard
                    data-testid="disabled"
                    description="Runs each agent in an isolated local container."
                    disabled
                    hint="Start the Docker daemon, then reopen this step."
                    hintTone="danger"
                    icon="shield"
                    status={{ label: "UNAVAILABLE", variant: "danger" }}
                    title="Docker"
                />
                <SetupOptionCard
                    data-testid="pending"
                    icon="image"
                    meta="Download and build"
                    pending
                    title="Custom base image"
                />
            </div>
        ),
        { width: 440, height: 640, padding: 16 },
    );
    await view.ready();

    /* ---- Root: a full-width stock Item rendered as a button ------------ */

    const selected = view.$('[data-testid="selected"]');
    expect(selected.element.tagName).toBe("BUTTON");
    expect((selected.element as HTMLButtonElement).type).toBe("button");
    expect(selected.element.getAttribute("data-slot")).toBe("item");
    /* Full width: fills the 440px surface minus its 16px padding on both sides. */
    expect(selected.bounds().width).toBe(408);

    /* ---- Selected: pressed, with the trailing check ------------------- */

    expect(selected.element.getAttribute("aria-pressed")).toBe("true");
    expect(view.$('[data-testid="chip"]').element.getAttribute("aria-pressed")).toBe("false");
    expect(
        view.container.querySelector(
            '[data-testid="selected"] [data-happy-desktop-ui="setup-option-spinner"]',
        ),
        "selected has no spinner",
    ).toBeNull();
    const check = part(view, "selected", "setup-option-check");
    expect((await check.visibleMetrics()).pixelCount, "check glyph ink").toBeGreaterThan(0);
    expect(check.bounds().x, "check trails the body").toBeGreaterThan(
        part(view, "selected", "setup-option-body").bounds().x,
    );

    /* ---- Leading icon: before the body, and painted -------------------- */

    const icon = part(view, "chip", "setup-option-icon");
    expect(icon.bounds().x + icon.bounds().width, "icon leads").toBeLessThanOrEqual(
        part(view, "chip", "setup-option-body").bounds().x,
    );
    expect((await icon.visibleMetrics()).pixelCount, "chip glyph ink").toBeGreaterThan(0);

    /* ---- Body text: tokens and unclipped paint ------------------------- */

    const title = part(view, "chip", "setup-option-title");
    expect(title.computedStyle("color")).toBe(tokenColor("--foreground"));
    expect(title.element.childNodes[0]?.textContent).toBe("Standard base image");
    await paints(title, "title");

    const description = part(view, "chip", "setup-option-description");
    expect(description.computedStyle("color")).toBe(tokenColor("--muted-foreground"));
    await paints(description, "description");

    const meta = part(view, "chip", "setup-option-meta");
    expect(meta.computedStyle("color")).toBe(tokenColor("--muted-foreground"));
    expect(meta.element.textContent).toBe("Download and build");
    await paints(meta, "meta");

    const hint = part(view, "disabled", "setup-option-hint");
    expect(hint.element.getAttribute("data-tone")).toBe("danger");
    expect(hint.computedStyle("color")).toBe(tokenColor("--destructive"));
    await paints(hint, "hint");

    /* ---- Badges ride on the title row, after the title ----------------- */

    const recommended = part(view, "selected", "setup-option-recommended");
    expect(recommended.element.getAttribute("data-slot")).toBe("badge");
    expect(recommended.element.textContent).toBe("Recommended");
    const status = part(view, "selected", "setup-option-status");
    const selectedTitle = part(view, "selected", "setup-option-title");
    expect(status.element.getAttribute("data-slot"), "status renders a Badge").toBe("badge");
    expect(selectedTitle.element.contains(status.element), "status on the title row").toBe(true);
    expect(status.element.textContent).toBe("HEALTHY");
    expect(
        Math.abs(
            status.bounds().y +
                status.bounds().height / 2 -
                (selectedTitle.bounds().y + selectedTitle.bounds().height / 2),
        ),
        "status on the title's line",
    ).toBeLessThanOrEqual(0.5);
    expect((await status.visibleMetrics()).pixelCount, "status paints").toBeGreaterThan(0);

    /* ---- Disabled: the native control is disabled ---------------------- */

    const disabled = view.$('[data-testid="disabled"]');
    expect((disabled.element as HTMLButtonElement).disabled).toBe(true);

    /* ---- Pending: a spinner, the native control disabled, no check ----- */

    const pending = view.$('[data-testid="pending"]');
    expect((pending.element as HTMLButtonElement).disabled).toBe(true);
    expect(
        view.container.querySelector(
            '[data-testid="pending"] [data-happy-desktop-ui="setup-option-check"]',
        ),
        "pending has no check",
    ).toBeNull();
    const spinner = part(view, "pending", "setup-option-spinner");
    expect(spinner.element.getAttribute("role")).toBe("status");
    expect((await spinner.visibleMetrics()).pixelCount, "spinner paints").toBeGreaterThan(0);

    await view.screenshot("SetupOptionCard.test");
}, 120_000);

it("invokes onSelect on click and never while disabled", async () => {
    const view = createRenderer();
    const onEnabled = vi.fn();
    const onDisabled = vi.fn();

    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <SetupOptionCard
                    data-testid="clickable"
                    icon="users"
                    onSelect={onEnabled}
                    title="Open"
                />
                <SetupOptionCard
                    data-testid="blocked"
                    disabled
                    icon="shield"
                    onSelect={onDisabled}
                    title="Closed"
                />
            </div>
        ),
        { width: 440, height: 200, padding: 16 },
    );
    await view.ready();

    const clickable = view.$('[data-testid="clickable"]');
    clickable.element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onEnabled, "enabled card fires onSelect").toHaveBeenCalledTimes(1);

    /* A disabled native button does not dispatch a click to its handler. */
    (view.$('[data-testid="blocked"]').element as HTMLButtonElement).click();
    expect(onDisabled, "disabled card never fires onSelect").not.toHaveBeenCalled();
}, 120_000);

it("centers the icon on the title for title-only cards and top-aligns detailed cards", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "440px" }}>
                {/* Title only → single line → icon + title share one centered line. */}
                <SetupOptionCard data-testid="only-title" icon="image" title="Daycare Minimal" />
                {/* Same, but with a trailing status pill on the title row (still one line). */}
                <SetupOptionCard
                    data-testid="only-title-status"
                    icon="terminal"
                    status={{ label: "HEALTHY", variant: "success", icon: "check-circle" }}
                    title="Docker"
                />
                {/* A description adds a second body line → keep the icon pinned to the top. */}
                <SetupOptionCard
                    data-testid="with-description"
                    description="A lean sandbox with the core agent toolchain."
                    icon="image"
                    title="Daycare Minimal"
                />
                {/* A meta line alone is enough to opt back into top alignment. */}
                <SetupOptionCard
                    data-testid="with-meta"
                    icon="code"
                    meta="Build"
                    title="Custom Dockerfile"
                />
            </div>
        ),
        { width: 480, height: 420 },
    );
    await view.ready();

    /* Vertical center of a card part, in the shared surface coordinate system. */
    const centerY = (host: RenderedElement<Element>) => {
        const b = host.bounds();
        return b.y + b.height / 2;
    };

    /* ---- Title-only card: the icon and the title share one line -------- */

    for (const id of ["only-title", "only-title-status"] as const) {
        const icon = part(view, id, "setup-option-icon");
        const title = part(view, id, "setup-option-title");
        expect(
            Math.abs(centerY(icon) - centerY(title)),
            `${id} icon vs title centering`,
        ).toBeLessThanOrEqual(0.5);
        await paints(title, `${id} title`);
    }

    /* ---- Detailed cards keep the icon on the title's line at the top ----- */

    for (const id of ["with-description", "with-meta"] as const) {
        const icon = part(view, id, "setup-option-icon");
        const title = part(view, id, "setup-option-title");
        const body = part(view, id, "setup-option-body");
        /* On the title's line, within a pixel... */
        expect(
            Math.abs(centerY(icon) - centerY(title)),
            `${id} icon on the title line`,
        ).toBeLessThanOrEqual(1);
        /* ...which is clearly above the middle of the two-line body: the icon is
           pinned to the top, not centred on the card. */
        expect(centerY(body) - centerY(icon), `${id} icon above body centre`).toBeGreaterThan(4);
    }

    await view.screenshot("SetupOptionCard.compact.test");
}, 120_000);
