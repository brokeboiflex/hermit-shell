import "./styles.css";
import { expect, it, vi } from "vitest";
import { Badge, type BadgeVariant, CountBadge, KeyCap, ReactionChip } from "./Badge";
import { createRenderer } from "./testing";

/* Happy's variant names on the stock Badge's own. */
const STOCK_VARIANT: Record<BadgeVariant, string> = {
    neutral: "secondary",
    accent: "default",
    success: "secondary",
    warning: "secondary",
    danger: "destructive",
    info: "secondary",
    outline: "outline",
};
const BADGE_VARIANTS = Object.keys(STOCK_VARIANT) as BadgeVariant[];

it("draws the Badge family on the stock Badge, Kbd and Toggle", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div
                style={{
                    boxSizing: "border-box",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    height: "100%",
                    padding: "14px",
                }}
            >
                <div style={{ alignItems: "center", display: "flex", gap: "8px" }}>
                    {BADGE_VARIANTS.map((variant) => (
                        <Badge
                            className={`g-${variant}`}
                            key={variant}
                            label={variant.toUpperCase()}
                            variant={variant}
                        />
                    ))}
                </div>
                <div style={{ alignItems: "center", display: "flex", gap: "8px" }}>
                    <Badge className="g-icon" icon="spark" label="AGENT" variant="accent" />
                    <Badge className="g-default" label="DEFAULT" />
                </div>
                <div style={{ alignItems: "center", display: "flex", gap: "8px" }}>
                    <CountBadge className="g-count-0" count={0} />
                    <CountBadge className="g-count-1" count={1} />
                    <CountBadge className="g-count-12" count={12} />
                    <CountBadge className="g-count-128" count={128} />
                    <CountBadge className="g-count-neutral" count={64} tone="neutral" />
                    <KeyCap className="g-cap-short" keys="⌘K" />
                    <KeyCap className="g-cap-long" keys="CTRL+SHIFT+K" />
                    <KeyCap className="g-cap-quiet" decorative keys="⌘S" />
                </div>
                <div style={{ alignItems: "center", display: "flex", gap: "8px" }}>
                    <ReactionChip className="g-chip" count={2} emoji="👍" />
                    <ReactionChip active className="g-chip-active" count={14} emoji="🎉" />
                </div>
            </div>
        ),
        { width: 560, height: 160 },
    );
    await view.ready();

    /* Badge: each Happy variant on its stock variant, with its label. */
    for (const variant of BADGE_VARIANTS) {
        const badge = view.$(`.g-${variant}`);
        expect(badge.element.getAttribute("data-slot"), variant).toBe("badge");
        expect(badge.element.getAttribute("data-variant"), variant).toBe(STOCK_VARIANT[variant]);
        expect(badge.element.textContent, variant).toBe(variant.toUpperCase());
        expect((await badge.visibleMetrics()).pixelCount, `${variant} ink`).toBeGreaterThan(0);
    }
    expect(view.$(".g-default").element.getAttribute("data-variant")).toBe("secondary");
    /* Icon form: the glyph leads the label, inside the pill. */
    const iconBadge = view.$(".g-icon");
    const icon = view.$('.g-icon [data-happy-desktop-ui="icon"]');
    expect(icon.element.getAttribute("data-icon")).toBe("inline-start");
    expect(icon.element.getAttribute("data-name")).toBe("spark");
    expect(icon.bounds().x).toBeGreaterThanOrEqual(iconBadge.bounds().x);
    expect(icon.bounds().x + icon.bounds().width).toBeLessThanOrEqual(
        iconBadge.bounds().x + iconBadge.bounds().width,
    );
    expect(view.$(".g-icon").element.textContent).toBe("AGENT");
    expect(view.$(".g-neutral").element.querySelector('[data-happy-desktop-ui="icon"]')).toBeNull();

    /* CountBadge: the count on the stock pill; neutral reads secondary. */
    for (const [id, count, variant] of [
        ["g-count-0", "0", "default"],
        ["g-count-1", "1", "default"],
        ["g-count-12", "12", "default"],
        ["g-count-128", "128", "default"],
        ["g-count-neutral", "64", "secondary"],
    ] as const) {
        const badge = view.$(`.${id}`);
        expect(badge.element.textContent, id).toBe(count);
        expect(badge.element.getAttribute("data-variant"), id).toBe(variant);
    }
    /* It grows with its digits, and a single digit is never narrower than tall. */
    expect(view.$(".g-count-12").width()).toBeGreaterThan(view.$(".g-count-1").width());
    expect(view.$(".g-count-128").width()).toBeGreaterThan(view.$(".g-count-12").width());
    expect(view.$(".g-count-1").width()).toBeGreaterThanOrEqual(view.$(".g-count-1").height());

    /* ReactionChip: a pressed-state button holding its emoji and count. */
    const chip = view.$(".g-chip");
    expect(chip.element.tagName).toBe("BUTTON");
    expect(chip.element.getAttribute("type")).toBe("button");
    expect(chip.element.getAttribute("aria-label")).toBe("👍 2");
    expect(chip.element.getAttribute("aria-pressed")).toBe("false");
    expect(
        view.$('.g-chip [data-happy-desktop-ui="reaction-chip-emoji"]').element.textContent,
    ).toBe("👍");
    expect(
        view.$('.g-chip [data-happy-desktop-ui="reaction-chip-count"]').element.textContent,
    ).toBe("2");
    expect(
        (await view.$('.g-chip [data-happy-desktop-ui="reaction-chip-emoji"]').visibleMetrics())
            .pixelCount,
    ).toBeGreaterThan(0);
    expect(view.$(".g-chip-active").element.getAttribute("aria-pressed")).toBe("true");
    /* The pressed chip is the same size as it would be unpressed: only its
     * paint changes. */
    expect(view.$(".g-chip-active").height()).toBe(chip.height());

    /* KeyCap: the whole chord in one stock Kbd, named unless decorative. */
    for (const [id, keys] of [
        ["g-cap-short", "⌘K"],
        ["g-cap-long", "CTRL+SHIFT+K"],
    ] as const) {
        const cap = view.$(`.${id}`);
        expect(cap.element.tagName, id).toBe("KBD");
        expect(cap.element.textContent, id).toBe(keys);
        expect(cap.element.getAttribute("aria-label"), id).toBe(keys);
    }
    expect(view.$(".g-cap-quiet").element.getAttribute("aria-hidden")).toBe("true");
    expect(view.$(".g-cap-quiet").element.getAttribute("aria-label")).toBeNull();

    await view.screenshot("Badge.test");
});

it("fires onSelect when a ReactionChip is clicked", async () => {
    const onSelect = vi.fn();
    const view = createRenderer();
    view.render(
        () => <ReactionChip className="click-me" count={2} emoji="👍" onSelect={onSelect} />,
        {
            width: 120,
            height: 48,
            padding: 12,
        },
    );
    await view.ready();
    (view.$(".click-me").element as HTMLButtonElement).click();
    expect(onSelect).toHaveBeenCalledTimes(1);
});
