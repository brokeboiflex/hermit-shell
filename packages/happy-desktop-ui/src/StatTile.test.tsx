import "./theme.css";
import "./styles.css";
import { expect, it } from "vitest";
import { StatTile } from "./StatTile";
import { createRenderer, type RenderedElement } from "./testing";

/*
 * StatTile is a stock Card composed as shadcn's section-cards block: the label
 * as CardDescription, the value as CardTitle, the trend as an outline Badge
 * (or the tile's icon) in CardAction, and the hint in CardFooter. These tests
 * prove that anatomy, the theme tokens each part resolves to, the value's
 * alignment and truncation, and the tone of the icon, rather than Happy's old
 * pixels. Word and number ink is asymmetric by content, so text parts assert
 * painted, unclipped ink rather than a centroid.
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

/* The computed background a theme token resolves to on this page. */
function tokenBackground(token: string): string {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
}

/* Asserts a text part paints and its ink stays within its own box (half a
 * pixel of capture bleed allowed). */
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

const part = (id: string, name: string) =>
    `[data-testid="${id}"] [data-happy-desktop-ui="${name}"]`;

it("holds StatTile card anatomy, value alignment, and trend deltas", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ width: "240px" }}>
                <StatTile
                    data-testid="st-full"
                    delta={{ value: "+12%", trend: "up" }}
                    hint="vs last week"
                    icon="spark"
                    label="Active users"
                    tone="accent"
                    value="1,284"
                />
            </div>
        ),
        { width: 272, height: 220, padding: 16 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", gap: "16px" }}>
                <div style={{ width: "180px" }}>
                    <StatTile
                        data-testid="st-up"
                        delta={{ value: "+18%", trend: "up" }}
                        label="Messages"
                        value="8,420"
                    />
                </div>
                <div style={{ width: "180px" }}>
                    <StatTile
                        data-testid="st-down"
                        delta={{ value: "-12%", trend: "down" }}
                        label="Errors"
                        value="37"
                    />
                </div>
                <div style={{ width: "180px" }}>
                    <StatTile
                        data-testid="st-flat"
                        delta={{ value: "0%", trend: "flat" }}
                        label="Latency"
                        value="212ms"
                    />
                </div>
            </div>
        ),
        { width: 604, height: 200, padding: 16 },
    );
    await view.ready();

    /* ---- Root: the stock Card on the card tokens -------------------------- */

    const root = view.$('[data-testid="st-full"]');
    expect(root.element.getAttribute("data-slot")).toBe("card");
    expect(root.bounds().width, "card width").toBe(240);
    expect(root.computedStyles(["background-color", "color"])).toEqual({
        "background-color": tokenBackground("--card"),
        color: tokenColor("--card-foreground"),
    });

    /* ---- Label over value, then the footer -------------------------------- */

    const label = view.$(part("st-full", "stat-tile-label"));
    const value = view.$(part("st-full", "stat-tile-value"));
    const footer = view.$(part("st-full", "stat-tile-footer"));
    expect(label.element.getAttribute("data-slot")).toBe("card-description");
    expect(label.element.textContent).toBe("Active users");
    expect(label.computedStyle("color")).toBe(tokenColor("--muted-foreground"));
    await paints(label, "label");
    expect(value.bounds().y, "value under label").toBeGreaterThanOrEqual(
        label.bounds().y + label.bounds().height - 0.5,
    );
    expect(footer.bounds().y, "footer under value").toBeGreaterThanOrEqual(
        value.bounds().y + value.bounds().height,
    );
    expect(value.bounds().x, "value flush with label").toBe(label.bounds().x);

    /* ---- Value: tabular, the card's text colour, left-flush ---------------- */

    expect(value.element.textContent).toBe("1,284");
    expect(value.computedStyle("color")).toBe(tokenColor("--card-foreground"));
    expect(value.computedStyle("font-variant-numeric"), "value tabular-nums").toContain(
        "tabular-nums",
    );
    const valueVis = await paints(value, "value");
    /* Left-aligned: ink hugs the box origin (side-bearing only). A centred
     * "1,284" would start far in, so this proves alignment. */
    expect(valueVis.bounds.x, "value ink left-flush").toBeLessThanOrEqual(8);

    /* Same-layout tiles share one value baseline. */
    const baselines = ["st-up", "st-down", "st-flat"].map(
        (id) => view.$(part(id, "stat-tile-value")).textMetrics().baseline.fromSurfaceTop,
    );
    for (const baseline of baselines)
        expect(Math.abs(baseline - baselines[0]!), "value baseline sharing").toBeLessThanOrEqual(
            0.1,
        );

    /* ---- Delta: an outline Badge in the card's action slot ----------------- */

    const delta = view.$(part("st-full", "stat-tile-delta"));
    expect(delta.element.getAttribute("data-slot")).toBe("badge");
    expect(delta.element.closest('[data-slot="card-action"]')).not.toBeNull();
    expect(delta.element.textContent).toBe("+12%");
    expect(delta.bounds().x, "delta trails the label").toBeGreaterThan(label.bounds().x);
    await paints(delta, "delta");

    /* The tile's icon moves to the footer, in its tone, beside the hint. */
    const footerIcon = view.$(
        `${part("st-full", "stat-tile-footer")} [data-happy-desktop-ui="icon"]`,
    );
    expect(footerIcon.computedStyle("color"), "accent icon").toBe(tokenColor("--primary"));
    expect((await footerIcon.visibleMetrics()).pixelCount, "footer glyph ink").toBeGreaterThan(0);

    const hint = view.$(part("st-full", "stat-tile-hint"));
    expect(hint.element.textContent).toBe("vs last week");
    expect(hint.computedStyle("color")).toBe(tokenColor("--muted-foreground"));
    expect(hint.bounds().x, "hint after icon").toBeGreaterThanOrEqual(
        footerIcon.bounds().x + footerIcon.bounds().width,
    );
    await paints(hint, "hint");

    /* Each trend wears its own arrow, which paints. */
    const arrows = new Set<string>();
    for (const [id, trend] of [
        ["st-up", "up"],
        ["st-down", "down"],
        ["st-flat", "flat"],
    ] as const) {
        const deltaEl = view.$(part(id, "stat-tile-delta"));
        expect(deltaEl.element.getAttribute("data-trend")).toBe(trend);
        const arrow = view.$(`${part(id, "stat-tile-delta")} svg`);
        arrows.add(arrow.element.getAttribute("class") ?? "");
        expect((await arrow.visibleMetrics()).pixelCount, `${trend} arrow ink`).toBeGreaterThan(0);
    }
    expect(arrows.size, "a distinct arrow per trend").toBe(3);

    await view.screenshot("StatTile.test");
}, 120_000);

it("holds StatTile tones and content states", async () => {
    const view = createRenderer();

    const tones = [
        ["st-neutral", "neutral", "bell", "Total", "1,024", "--muted-foreground"],
        ["st-accent", "accent", "spark", "Active", "312", "--primary"],
        ["st-success", "success", "check-circle", "Resolved", "88%", "--success"],
        ["st-warning", "warning", "eye", "Pending", "14", "--status-warning"],
        ["st-danger", "danger", "shield", "Blocked", "3", "--destructive"],
    ] as const;
    view.render(
        () => (
            <div style={{ display: "flex", gap: "16px" }}>
                {tones.map(([id, tone, icon, label, value]) => (
                    <div key={id} style={{ width: "180px" }}>
                        <StatTile
                            data-testid={id}
                            icon={icon}
                            label={label}
                            tone={tone}
                            value={value}
                        />
                    </div>
                ))}
            </div>
        ),
        { width: 1012, height: 168, padding: 16 },
    );
    view.render(
        () => (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "16px" }}>
                <div style={{ width: "180px" }}>
                    <StatTile data-testid="st-plain" label="Uptime" value="99.98%" />
                </div>
                <div style={{ width: "180px" }}>
                    <StatTile
                        data-testid="st-hint"
                        hint="of 2 TB used"
                        label="Storage"
                        value="68%"
                    />
                </div>
                <div style={{ width: "160px" }}>
                    <StatTile
                        data-testid="st-long"
                        icon="star"
                        label="Revenue"
                        tone="success"
                        value="$1,284,590.50"
                    />
                </div>
            </div>
        ),
        { width: 588, height: 200, padding: 16 },
    );
    await view.ready();

    /* ---- Tones: the action-slot icon wears its tone's token --------------- */

    for (const [id, tone, , , , token] of tones) {
        const icon = view.$(
            `[data-testid="${id}"] [data-slot="card-action"] [data-happy-desktop-ui="icon"]`,
        );
        expect(icon.computedStyle("color"), `${tone} icon colour`).toBe(tokenColor(token));
        expect((await icon.visibleMetrics()).pixelCount, `${tone} glyph ink`).toBeGreaterThan(0);
    }

    /* ---- Plain: value only, no icon, no footer ----------------------------- */

    expect(
        view.container.querySelector('[data-testid="st-plain"] [data-slot="card-action"]'),
        "plain has no action",
    ).toBeNull();
    expect(
        view.container.querySelector(part("st-plain", "stat-tile-footer")),
        "plain has no footer",
    ).toBeNull();
    await paints(view.$(part("st-plain", "stat-tile-value")), "plain value");

    /* ---- Hint only: a footer without a delta ------------------------------- */

    expect(
        view.container.querySelector(part("st-hint", "stat-tile-delta")),
        "hint tile has no delta",
    ).toBeNull();
    const hint = view.$(part("st-hint", "stat-tile-hint"));
    const hintFooter = view.$(part("st-hint", "stat-tile-footer"));
    expect(hint.bounds().x, "lone hint leads the footer").toBe(hintFooter.bounds().x);
    expect(hint.element.textContent).toBe("of 2 TB used");
    await paints(hint, "hint-only");

    /* ---- Long value: truncates within its card ----------------------------- */

    const longCard = view.$('[data-testid="st-long"]');
    const longValue = view.$(part("st-long", "stat-tile-value"));
    expect(longValue.bounds().x + longValue.bounds().width, "value inside its card").toBeLessThan(
        longCard.bounds().x + longCard.bounds().width,
    );
    expect(longValue.computedStyles(["overflow-x", "text-overflow", "white-space"])).toEqual({
        "overflow-x": "hidden",
        "text-overflow": "ellipsis",
        "white-space": "nowrap",
    });
    expect((longValue.element as HTMLElement).scrollWidth, "long value overflows").toBeGreaterThan(
        (longValue.element as HTMLElement).clientWidth,
    );
    await paints(longValue, "long value");

    await view.screenshot("StatTile.variants.test");
}, 120_000);
