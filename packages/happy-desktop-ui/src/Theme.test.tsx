import { expect, it } from "vitest";
import "./styles.css";
import { AppShell } from "./AppShell";
import { Button } from "./Button";
import { ThemeScope } from "./ThemeScope";
import { WindowDragRegion } from "./TitleBar";
import { createRenderer } from "./testing";

function shell(theme: "light" | "dark") {
    return (
        <ThemeScope mode={theme}>
            <AppShell
                data-testid={`${theme}-shell`}
                rail={<div />}
                titleBar={<WindowDragRegion data-testid={`${theme}-drag`} />}
            >
                <Button data-testid={`${theme}-primary`} variant="primary">
                    Continue
                </Button>
            </AppShell>
        </ThemeScope>
    );
}

/* The computed colour a theme token resolves to inside `scope`. */
function tokenColor(scope: Element, token: string): string {
    const probe = document.createElement("span");
    probe.style.color = `var(${token})`;
    scope.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

it("follows the light and dark palettes through the stock shadcn tokens", async () => {
    const view = createRenderer()
        .render(() => shell("light"), { height: 800, width: 1280 })
        .render(() => shell("dark"), { height: 800, width: 1280 });

    await view.ready();

    // The dark scope carries shadcn's `dark` class; the light one does not.
    const light = view.$('[data-happy-desktop-ui="theme-scope"]:not(.dark)');
    const dark = view.$('[data-happy-desktop-ui="theme-scope"].dark');
    for (const scope of [light, dark]) expect(scope.computedStyle("display")).toBe("contents");
    expect(view.$('[data-testid="light-shell"]').element.closest(".dark")).toBeNull();
    expect(view.$('[data-testid="dark-shell"]').element.closest(".dark")).toBe(dark.element);

    for (const [theme, scope] of [
        ["light", light],
        ["dark", dark],
    ] as const) {
        // The window chrome is the sidebar region; the primary action is the
        // stock primary pair.
        expect(
            view.$(`[data-testid="${theme}-shell"]`).computedStyles(["background-color", "color"]),
            `${theme} shell`,
        ).toEqual({
            "background-color": tokenColor(scope.element, "--sidebar"),
            color: tokenColor(scope.element, "--sidebar-foreground"),
        });
        expect(
            view
                .$(`[data-testid="${theme}-primary"]`)
                .computedStyles(["background-color", "color"]),
            `${theme} primary`,
        ).toEqual({
            "background-color": tokenColor(scope.element, "--primary"),
            color: tokenColor(scope.element, "--primary-foreground"),
        });
    }
    // The two schemes really differ.
    expect(tokenColor(light.element, "--sidebar")).not.toBe(tokenColor(dark.element, "--sidebar"));
});

it("keeps the native desktop dimensions at the shared component boundary", async () => {
    const view = createRenderer().render(() => shell("light"), { height: 800, width: 1280 });
    await view.ready();

    expect(
        view.$('[data-testid="light-shell"]').computedStyles(["min-height", "min-width"]),
    ).toEqual({
        "min-height": "640px",
        "min-width": "720px",
    });
    expect(view.$('[data-testid="light-drag"]').bounds().height).toBe(56);
});
