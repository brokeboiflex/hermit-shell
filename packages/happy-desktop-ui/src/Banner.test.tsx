import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { Banner, type BannerTone } from "./Banner";
import type { IconName } from "./Icon";
import { createRenderer } from "./testing";

/*
 * Banner is shadcn's stock Alert: a leading icon, AlertTitle over
 * AlertDescription, and its controls in AlertAction. Danger is the destructive
 * Alert and interrupts; every softer tone is the default Alert and announces
 * politely.
 */

const toneSpecs: Record<BannerTone, { iconName: IconName; title: string; message: string }> = {
    info: { iconName: "spark", title: "Heads up", message: "Retention policy updated." },
    success: { iconName: "check-circle", title: "Backup complete", message: "Snapshot verified." },
    warning: { iconName: "shield", title: "Guarded change", message: "Approval required." },
    danger: { iconName: "bell", title: "Delivery failed", message: "Two webhooks retried." },
    neutral: { iconName: "eye", title: "Read receipts", message: "Receipts are on." },
};

const tones = ["info", "success", "warning", "danger", "neutral"] as const;

it("draws every tone as a stock Alert with its icon, title, message and dismiss", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {tones.map((tone) => (
                    <Banner
                        data-testid={`tone-${tone}`}
                        key={tone}
                        icon={toneSpecs[tone].iconName}
                        onDismiss={() => {}}
                        title={toneSpecs[tone].title}
                        tone={tone}
                    >
                        {toneSpecs[tone].message}
                    </Banner>
                ))}
            </div>
        ),
        { width: 460, height: 480, padding: 16 },
    );
    await view.ready();

    for (const tone of tones) {
        const spec = toneSpecs[tone];
        const banner = view.$(`[data-testid="tone-${tone}"]`);
        expect(banner.element.getAttribute("data-slot"), tone).toBe("alert");
        expect(banner.element.getAttribute("data-tone"), tone).toBe(tone);
        expect(banner.bounds().width, `${tone} width`).toBe(428);
        expect(
            view.$(`[data-testid="tone-${tone}"] [data-happy-desktop-ui="banner-title"]`).element
                .textContent,
        ).toBe(spec.title);
        expect(
            view.$(`[data-testid="tone-${tone}"] [data-happy-desktop-ui="banner-message"]`).element
                .textContent,
        ).toBe(spec.message);
        const icon = view.$(`[data-testid="tone-${tone}"] [data-happy-desktop-ui="icon"]`);
        expect(icon.element.getAttribute("data-name"), tone).toBe(spec.iconName);
        expect((await icon.visibleMetrics()).pixelCount, `${tone} icon ink`).toBeGreaterThan(0);
        // The dismiss sits at the Alert's right, inside it, beside the title.
        const dismiss = view.$(
            `[data-testid="tone-${tone}"] [data-happy-desktop-ui="banner-dismiss"]`,
        );
        expect(dismiss.element.getAttribute("aria-label")).toBe("Dismiss");
        expect(dismiss.bounds().x + dismiss.bounds().width).toBeLessThanOrEqual(
            banner.bounds().x + banner.bounds().width,
        );
        const title = view.$(`[data-testid="tone-${tone}"] [data-happy-desktop-ui="banner-title"]`);
        expect(dismiss.bounds().x).toBeGreaterThanOrEqual(title.bounds().x);
    }

    // Semantic role: danger interrupts (alert), softer tones announce politely.
    expect(view.$('[data-testid="tone-danger"]').element.getAttribute("role")).toBe("alert");
    for (const tone of ["info", "success", "warning", "neutral"] as const) {
        expect(view.$(`[data-testid="tone-${tone}"]`).element.getAttribute("role"), tone).toBe(
            "status",
        );
    }

    await view.screenshot("Banner.test");
}, 120_000);

it("holds Banner layout modes: message-only, no-icon, action, dismiss, and wrapping", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <Banner data-testid="single" icon="spark" tone="info">
                Your workspace switched to the new retention policy.
            </Banner>
        ),
        { width: 460, height: 90, padding: 16 },
    );
    view.render(
        () => (
            <Banner data-testid="no-icon" tone="neutral">
                No leading icon on this one.
            </Banner>
        ),
        { width: 460, height: 90, padding: 16 },
    );
    let reviews = 0;
    let dismissed = 0;
    view.render(
        () => (
            <Banner
                action={{ label: "Review", onClick: () => (reviews += 1) }}
                data-testid="full"
                icon="shield"
                onDismiss={() => (dismissed += 1)}
                title="Guarded change pending"
                tone="warning"
            >
                An agent requested production credentials.
            </Banner>
        ),
        { width: 520, height: 110, padding: 16 },
    );
    view.render(
        () => (
            <Banner
                action={{ label: "Retry", onClick: () => {} }}
                data-testid="action-only"
                icon="bell"
                tone="danger"
            >
                The nightly digest failed to deliver.
            </Banner>
        ),
        { width: 460, height: 110, padding: 16 },
    );
    view.render(
        () => (
            <Banner data-testid="wrap" icon="spark" title="Heads up" tone="info">
                This channel is archived, so new messages are disabled until an admin restores it.
            </Banner>
        ),
        { width: 300, height: 160, padding: 16 },
    );
    await view.ready();

    // ---- Message only: no title, the message beside its icon ---------------
    const single = view.$('[data-testid="single"]');
    expect(single.bounds().width).toBe(428);
    expect(
        view.container.querySelector(
            '[data-testid="single"] [data-happy-desktop-ui="banner-title"]',
        ),
    ).toBeNull();
    const singleMsg = view.$('[data-testid="single"] [data-happy-desktop-ui="banner-message"]');
    const singleIcon = view.$('[data-testid="single"] [data-happy-desktop-ui="icon"]');
    expect(singleMsg.bounds().x).toBeGreaterThan(singleIcon.bounds().x + singleIcon.bounds().width);
    expect((await singleMsg.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    // ---- No icon: the message leads further left than beside an icon -------
    expect(
        view.container.querySelector('[data-testid="no-icon"] [data-happy-desktop-ui="icon"]'),
    ).toBeNull();
    const noIcon = view.$('[data-testid="no-icon"]');
    const noIconMsg = view.$('[data-testid="no-icon"] [data-happy-desktop-ui="banner-message"]');
    expect(noIconMsg.bounds().x - noIcon.bounds().x).toBeLessThan(
        singleMsg.bounds().x - single.bounds().x,
    );

    // ---- Full row: action Button, then dismiss, inside the Alert -----------
    const full = view.$('[data-testid="full"]');
    const action = view.$('[data-testid="full"] [data-happy-desktop-ui="banner-action"]');
    expect(action.element.tagName).toBe("BUTTON");
    expect(action.element.textContent).toBe("Review");
    const fullDismiss = view.$('[data-testid="full"] [data-happy-desktop-ui="banner-dismiss"]');
    expect(fullDismiss.bounds().x).toBeGreaterThanOrEqual(
        action.bounds().x + action.bounds().width,
    );
    expect(fullDismiss.bounds().x + fullDismiss.bounds().width).toBeLessThanOrEqual(
        full.bounds().x + full.bounds().width,
    );
    // The controls never overlap the words of the title or message.
    for (const name of ["banner-title", "banner-message"]) {
        const text = view.$(`[data-testid="full"] [data-happy-desktop-ui="${name}"]`);
        const words = document.createRange();
        words.selectNodeContents(text.element);
        expect(words.getBoundingClientRect().right, name).toBeLessThanOrEqual(
            action.element.getBoundingClientRect().left,
        );
    }
    // Callbacks fire independently.
    (action.element as HTMLButtonElement).click();
    (fullDismiss.element as HTMLButtonElement).click();
    expect(reviews).toBe(1);
    expect(dismissed).toBe(1);

    // ---- Action, no dismiss ---------------------------------------------------
    const actionOnly = view.$('[data-testid="action-only"]');
    const retry = view.$('[data-testid="action-only"] [data-happy-desktop-ui="banner-action"]');
    expect(retry.element.textContent).toBe("Retry");
    expect(retry.bounds().x + retry.bounds().width).toBeLessThanOrEqual(
        actionOnly.bounds().x + actionOnly.bounds().width,
    );
    expect(
        view.container.querySelector(
            '[data-testid="action-only"] [data-happy-desktop-ui="banner-dismiss"]',
        ),
    ).toBeNull();

    // ---- Wrapping: taller row, message spans more lines, icon still painted ---
    const wrap = view.$('[data-testid="wrap"]');
    expect(wrap.bounds().width).toBe(268); // 300 - 2x16
    const wrapMsg = view.$('[data-testid="wrap"] [data-happy-desktop-ui="banner-message"]');
    expect(wrapMsg.bounds().height).toBeGreaterThan(
        Number.parseFloat(wrapMsg.computedStyle("line-height")) * 1.5,
    );
    expect(wrapMsg.bounds().x + wrapMsg.bounds().width).toBeLessThanOrEqual(
        wrap.bounds().x + wrap.bounds().width,
    );
    const wrapGlyph = view.$('[data-testid="wrap"] [data-happy-desktop-ui="icon"]');
    expect((await wrapGlyph.visibleMetrics()).pixelCount, "wrap icon ink").toBeGreaterThan(0);

    await view.screenshot("Banner.variants.test");
}, 120_000);
