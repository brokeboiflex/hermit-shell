import "./styles.css";
import type { CSSProperties } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import { AppShell } from "./AppShell";
import { createRenderer, type RenderedElement } from "./testing";

function slot(id: string, style: CSSProperties) {
    return <div data-testid={id} style={{ height: "100%", width: "100%", ...style }} />;
}

/** Dispatches a pointer press → move → release gesture with real client coordinates. */
async function drag(handle: RenderedElement<Element>, deltaX: number) {
    const rect = handle.element.getBoundingClientRect();
    const startX = rect.x + rect.width / 2;
    const startY = rect.y + rect.height / 2;
    const common = { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse" as const };
    // Synthetic PointerEvents carry no active pointer id in Firefox, where
    // react-resizable-panels calls setPointerCapture on the separator.
    const element = handle.element;
    const originalSet = element.setPointerCapture;
    const originalRelease = element.releasePointerCapture;
    element.setPointerCapture = () => {};
    element.releasePointerCapture = () => {};
    try {
        element.dispatchEvent(
            new PointerEvent("pointerdown", {
                ...common,
                button: 0,
                buttons: 1,
                clientX: startX,
                clientY: startY,
            }),
        );
        // React treats pointermove as a continuous-priority event, so the width this
        // sets is committed from a scheduler task rather than during the dispatch.
        // ready() only awaits a frame, and a starved main thread can reach that frame
        // before the commit and measure the pre-drag width; flush the dispatch so the
        // caller measures the width this gesture actually asked for.
        flushSync(() =>
            element.dispatchEvent(
                new PointerEvent("pointermove", {
                    ...common,
                    buttons: 1,
                    clientX: startX + deltaX,
                    clientY: startY,
                }),
            ),
        );
        element.dispatchEvent(
            new PointerEvent("pointerup", {
                ...common,
                button: 0,
                buttons: 0,
                clientX: startX + deltaX,
                clientY: startY,
            }),
        );
    } finally {
        element.setPointerCapture = originalSet;
        element.releasePointerCapture = originalRelease;
    }
}

function press(handle: RenderedElement<Element>, key: string) {
    handle.element.dispatchEvent(
        new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key }),
    );
}

const shellSize = { height: 800, width: 1280 };

function interactiveShell() {
    return (
        <AppShell
            data-testid="shell"
            panel={slot("panel-slot", { background: "var(--surface)" })}
            panelDefaultWidth={340}
            panelMinWidth={280}
            panelMaxWidth={560}
            panelResizable
            sidebar={slot("sidebar-slot", {
                background: "var(--groupped-background)",
                width: "100%",
            })}
            sidebarCollapsible
            sidebarDefaultWidth={288}
            sidebarMinWidth={220}
            sidebarMaxWidth={480}
        >
            {slot("workspace-slot", { background: "var(--surface)" })}
        </AppShell>
    );
}

it("does not render resize or collapse chrome unless the interaction props are set", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                data-testid="plain"
                panel={slot("panel", { background: "var(--surface)" })}
                sidebar={slot("sidebar", {
                    background: "var(--groupped-background)",
                    width: "100%",
                })}
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    expect(
        view.container.querySelector('[data-happy-desktop-ui="app-shell-resize-handle"]'),
    ).toBeNull();
    expect(
        view.container.querySelector('[data-happy-desktop-ui="app-shell-sidebar-collapse"]'),
    ).toBeNull();
    // The fixed sidebar keeps its 30vw clamp contract (1280 → 360).
    expect(view.$('[data-happy-desktop-ui="app-shell-sidebar"]').bounds().width).toBe(360);
});

it("contains a Sidebar within the width owned by the resizable shell", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                data-testid="shell"
                sidebar={<div className="happy-sidebar" data-testid="sidebar-content" />}
                sidebarCollapsible
                sidebarDefaultWidth={288}
                sidebarMinWidth={220}
                sidebarMaxWidth={480}
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    const shellSidebar = view.$('[data-happy-desktop-ui="app-shell-sidebar"]').bounds();
    const sidebarContent = view.$('[data-testid="sidebar-content"]');
    const contentSidebar = sidebarContent.bounds();
    expect(contentSidebar.width).toBe(shellSidebar.width);
    // `Bounds` carries only the origin and size, so the trailing edge is derived.
    expect(contentSidebar.x + contentSidebar.width).toBe(shellSidebar.x + shellSidebar.width);
});

it("resizes the sidebar by pointer drag and clamps to its min/max bounds", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                className="happy-theme-dark"
                data-testid="shell"
                sidebar={slot("sidebar", {
                    background: "var(--groupped-background)",
                    width: "100%",
                })}
                sidebarCollapsible
                sidebarDefaultWidth={288}
                sidebarMinWidth={220}
                sidebarMaxWidth={480}
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    const sidebar = () => view.$('[data-happy-desktop-ui="app-shell-sidebar"]');
    const handle = () => view.$('[data-happy-desktop-ui="app-shell-resize-handle"]');
    expect(sidebar().bounds().width).toBeCloseTo(288, 1);
    expect(handle().computedStyle("width")).toBe("1px");
    expect(sidebar().bounds().x + sidebar().bounds().width).toBeCloseTo(handle().bounds().x, 1);

    await drag(handle(), 60);
    await view.ready();
    expect(sidebar().bounds().width).toBeCloseTo(348, 0);

    // Drag far past the minimum: width clamps to 220, not below.
    await drag(handle(), -400);
    await view.ready();
    expect(sidebar().bounds().width).toBeCloseTo(220, 1);

    // Drag far past the maximum: width clamps to 480, not above.
    await drag(handle(), 1000);
    await view.ready();
    expect(sidebar().bounds().width).toBeCloseTo(480, 1);
});

it("exposes accessible separator semantics and resizes with the keyboard", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                className="happy-theme-dark"
                data-testid="shell"
                sidebar={slot("sidebar", {
                    background: "var(--groupped-background)",
                    width: "100%",
                })}
                sidebarCollapsible
                sidebarDefaultWidth={300}
                sidebarMinWidth={220}
                sidebarMaxWidth={480}
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    const handle = () => view.$('[data-happy-desktop-ui="app-shell-resize-handle"]');
    const sidebar = () => view.$('[data-happy-desktop-ui="app-shell-sidebar"]');
    expect(handle().element.getAttribute("role")).toBe("separator");
    expect(handle().element.getAttribute("aria-orientation")).toBe("vertical");
    expect(Number(handle().element.getAttribute("aria-valuemin"))).toBeGreaterThan(0);
    expect(Number(handle().element.getAttribute("aria-valuemax"))).toBeGreaterThan(
        Number(handle().element.getAttribute("aria-valuemin")),
    );
    expect(Number(handle().element.getAttribute("aria-valuenow"))).toBeGreaterThanOrEqual(
        Number(handle().element.getAttribute("aria-valuemin")),
    );

    expect(handle().computedStyle("width")).toBe("1px");
    (handle().element as HTMLElement).focus();
    expect(document.activeElement).toBe(handle().element);
    // Focusing the separator does not move the sidebar's edge.
    const sidebarWidth = sidebar().bounds().width;
    expect(sidebar().bounds().width).toBeCloseTo(sidebarWidth, 1);

    press(handle(), "ArrowRight");
    await view.ready();
    const widened = sidebar().bounds().width;
    expect(widened).toBeGreaterThan(sidebarWidth);

    press(handle(), "ArrowLeft");
    await view.ready();
    expect(sidebar().bounds().width).toBeCloseTo(sidebarWidth, 0);

    press(handle(), "Home");
    await view.ready();
    expect(sidebar().bounds().width).toBeCloseTo(220, 1);

    press(handle(), "End");
    await view.ready();
    expect(sidebar().bounds().width).toBeCloseTo(480, 1);
});

it("hides and shows the sidebar while keeping the workspace DOM node mounted", async () => {
    const view = createRenderer().render(interactiveShell, shellSize);
    await view.ready();

    const workspaceBefore = view.$('[data-happy-desktop-ui="app-shell-workspace"]').element;
    expect(view.$('[data-happy-desktop-ui="app-shell-sidebar"]').computedStyle("display")).not.toBe(
        "none",
    );
    const collapse = view.$('[data-happy-desktop-ui="app-shell-sidebar-collapse"]');
    expect(collapse.element.getAttribute("aria-label")).toBe("Hide sidebar");
    expect(collapse.element.querySelector("svg")).not.toBeNull();

    (collapse.element as HTMLButtonElement).click();
    await view.ready();

    // Collapsed: the sidebar stays in the DOM (identity preserved) but is hidden,
    // and a reveal control appears in its place.
    expect(view.$('[data-happy-desktop-ui="app-shell-sidebar"]').computedStyle("display")).toBe(
        "none",
    );
    const reveal = view.$('[data-happy-desktop-ui="app-shell-reveal-button"]');
    expect(reveal.element.getAttribute("aria-label")).toBe("Show sidebar");
    expect(reveal.element.querySelector("svg")).not.toBeNull();
    expect(view.$('[data-happy-desktop-ui="app-shell-workspace"]').element).toBe(workspaceBefore);

    (reveal.element as HTMLButtonElement).click();
    await view.ready();

    expect(view.$('[data-happy-desktop-ui="app-shell-sidebar"]').computedStyle("display")).not.toBe(
        "none",
    );
    expect(view.$('[data-happy-desktop-ui="app-shell-workspace"]').element).toBe(workspaceBefore);
});

it("resizes the panel by pointer drag within its min/max bounds", async () => {
    const view = createRenderer().render(interactiveShell, shellSize);
    await view.ready();

    const panel = () => view.$('[data-happy-desktop-ui="app-shell-panel"]');
    const panelHandle = () =>
        view.$('[data-happy-desktop-ui="app-shell-resize-handle"][data-edge="left"]');
    expect(panel().bounds().width).toBeCloseTo(340, 1);

    // The panel handle sits on the panel's left edge: dragging left grows it.
    await drag(panelHandle(), -80);
    await view.ready();
    expect(panel().bounds().width).toBeCloseTo(420, 0);

    await drag(panelHandle(), 1000);
    await view.ready();
    expect(panel().bounds().width).toBeCloseTo(280, 1);

    await drag(panelHandle(), -1000);
    await view.ready();
    expect(panel().bounds().width).toBeCloseTo(560, 1);
});

it("keeps both resized sidebars fully reachable at the minimum desktop width", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                data-testid="tight-shell"
                panel={slot("tight-panel", { background: "var(--surface)" })}
                panelDefaultWidth={340}
                panelMinWidth={280}
                panelMaxWidth={560}
                panelResizable
                rail={slot("tight-rail", {
                    background: "var(--groupped-background)",
                    width: 64,
                })}
                sidebar={slot("tight-sidebar", {
                    background: "var(--groupped-background)",
                    width: "100%",
                })}
                sidebarCollapsible
                sidebarDefaultWidth={288}
                sidebarMinWidth={220}
                sidebarMaxWidth={480}
            >
                {slot("tight-workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        { height: 600, width: 720 },
    );
    await view.ready();

    const sidebarHandle = view.$(
        '[data-happy-desktop-ui="app-shell-resize-handle"][data-edge="right"]',
    );
    const panelHandle = view.$(
        '[data-happy-desktop-ui="app-shell-resize-handle"][data-edge="left"]',
    );
    await drag(sidebarHandle, 1000);
    await view.ready();
    await drag(panelHandle, -1000);
    await view.ready();

    const content = view.$('[data-happy-desktop-ui="app-shell-content"]').bounds();
    const sidebar = view.$('[data-happy-desktop-ui="app-shell-sidebar"]').bounds();
    const workspace = view.$('[data-happy-desktop-ui="app-shell-workspace"]').bounds();
    const panel = view.$('[data-happy-desktop-ui="app-shell-panel"]').bounds();

    /* 64px rail + 220px sidebar + 1px handle + 140px workspace + 1px handle
       leaves 294px for the panel, accounting for every pixel of the 720px
       desktop minimum. */
    expect(sidebar.width).toBeCloseTo(220, 1);
    expect(workspace.width).toBeCloseTo(140, 1);
    expect(panel.width).toBeCloseTo(294, 1);
    expect(sidebar.x).toBe(content.x);
    expect(panel.x + panel.width).toBeCloseTo(content.x + content.width, 1);
});

it("pins a panel footer below the panel body", async () => {
    const view = createRenderer().render(
        () => (
            <AppShell
                data-testid="shell"
                panel={slot("panel", { background: "var(--surface)" })}
                panelFooter={slot("footer", { background: "var(--surface-pressed)" })}
                sidebar={slot("sidebar", {
                    background: "var(--groupped-background)",
                    width: "100%",
                })}
                sidebarCollapsible
            >
                {slot("workspace", { background: "var(--surface)" })}
            </AppShell>
        ),
        shellSize,
    );
    await view.ready();

    // The footer sits directly below the panel body and spans the same column.
    // That column is the panel's content box: a docked panel draws a 1px left
    // border, which is outside it.
    const panel = view.$('[data-happy-desktop-ui="app-shell-panel"]').bounds();
    const body = view.$('[data-happy-desktop-ui="app-shell-panel-content"]').bounds();
    const footer = view.$('[data-happy-desktop-ui="app-shell-panel-footer"]').bounds();
    expect(footer.width).toBe(body.width);
    expect(footer.x).toBe(body.x);
    expect(footer.x + footer.width).toBe(panel.x + panel.width);
    expect(footer.y).toBe(body.y + body.height);
    expect(view.container.querySelector('[data-testid="footer"]')).not.toBeNull();
});
