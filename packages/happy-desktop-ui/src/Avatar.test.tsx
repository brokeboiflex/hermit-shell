import { expect, it } from "vitest";
import { Avatar, type AvatarSize } from "./Avatar";
import { avatarPlaceholderHash, avatarPlaceholderIndex } from "./AvatarPlaceholder";
import { createRenderer } from "./testing";
import "./theme.css";
import "./styles.css";

const FIXTURE_IMAGE =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAT0lEQVR4nGPorvk+ufrTrOp3i6perqx8srHiwY6K2wfKrzNgFT1edokBq+j5srMMWEWvlZ5kwCp6r+QIA1bRp8X7GbCKvi3ezYBV9EvRNgD7aoNVazUeBQAAAABJRU5ErkJggg==";

/* Happy's four sizes on the stock Avatar's three (sm 24, default 32, lg 40). */
const SIZE_CASES: Array<{ size: AvatarSize; dimension: number }> = [
    { size: "xs", dimension: 24 },
    { size: "sm", dimension: 24 },
    { size: "md", dimension: 32 },
    { size: "lg", dimension: 40 },
];

const SURFACE = { width: 280, height: 68, padding: 12 };
const GAP = 8;

it("draws every size as a stock circle holding its initials", { timeout: 90_000 }, async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", gap: `${GAP}px` }}>
                {SIZE_CASES.map(({ size }) => (
                    <Avatar data-testid={`human-${size}`} initials="ST" key={size} size={size} />
                ))}
            </div>
        ),
        SURFACE,
    );
    view.render(
        () => (
            <div style={{ display: "flex", gap: `${GAP}px` }}>
                {SIZE_CASES.map(({ size }) => (
                    <Avatar
                        data-testid={`agent-${size}`}
                        initials="AI"
                        key={size}
                        size={size}
                        type="agent"
                    />
                ))}
            </div>
        ),
        SURFACE,
    );
    await view.ready();

    for (const type of ["human", "agent"] as const) {
        for (const { size, dimension } of SIZE_CASES) {
            const id = `${type}-${size}`;
            const avatar = view.$(`[data-testid="${id}"]`);
            expect(avatar.bounds().width, `${id} width`).toBe(dimension);
            expect(avatar.bounds().height, `${id} height`).toBe(dimension);
            expect(avatar.element.getAttribute("data-type"), id).toBe(type);
            const initials = view.$(
                `[data-testid="${id}"] [data-happy-desktop-ui="avatar-initials"]`,
            );
            expect(initials.element.textContent, id).toBe(type === "human" ? "ST" : "AI");
            // The initials fill the circle and paint inside it.
            expect(initials.bounds(), id).toEqual(avatar.bounds());
            const ink = await initials.visibleMetrics();
            expect(ink.pixelCount, `${id} ink`).toBeGreaterThan(0);
        }
    }
    await view.screenshot("Avatar.test");
});

it("anchors the presence badge at the circle's lower right at every size", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", gap: `${GAP}px` }}>
                {SIZE_CASES.map(({ size }) => (
                    <Avatar
                        data-testid={`online-${size}`}
                        initials="MJ"
                        key={size}
                        online
                        size={size}
                    />
                ))}
            </div>
        ),
        SURFACE,
    );
    view.render(() => <Avatar data-testid="offline" initials="ST" size="md" />, SURFACE);
    await view.ready();

    for (const { size } of SIZE_CASES) {
        const avatar = view.$(`[data-testid="online-${size}"]`).bounds();
        const presence = view.$(
            `[data-testid="online-${size}"] [data-happy-desktop-ui="avatar-presence"]`,
        );
        const dot = presence.bounds();
        expect(presence.element.getAttribute("aria-hidden"), size).toBe("true");
        // Its right and bottom edges are the circle's own.
        expect(dot.x + dot.width, `${size} right`).toBe(avatar.x + avatar.width);
        expect(dot.y + dot.height, `${size} bottom`).toBe(avatar.y + avatar.height);
        expect(dot.width, `${size} round`).toBe(dot.height);
        expect(dot.width, `${size} smaller than the circle`).toBeLessThan(avatar.width / 2);
    }
    expect(
        view.container.querySelector(
            '[data-testid="offline"] [data-happy-desktop-ui="avatar-presence"]',
        ),
    ).toBeNull();
});

it("renders the image variant, its accessible name, and keeps size in tight flex rows", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ display: "flex", gap: `${GAP}px` }}>
                <Avatar
                    data-testid="avatar-image"
                    imageUrl={FIXTURE_IMAGE}
                    initials="MJ"
                    size="md"
                    online
                />
                <Avatar
                    data-testid="avatar-image-agent"
                    imageUrl={FIXTURE_IMAGE}
                    initials="AI"
                    size="lg"
                    type="agent"
                />
            </div>
        ),
        SURFACE,
    );
    view.render(
        () => (
            <div style={{ display: "flex", gap: `${GAP}px` }}>
                <Avatar data-testid="avatar-default" initials="RD" />
                <Avatar data-testid="avatar-labelled" initials="ML" aria-label="Maya Lin" />
                <div style={{ display: "flex", width: "40px" }}>
                    <Avatar data-testid="avatar-flexed" initials="FX" size="md" />
                    <div style={{ flex: "1 1 200px" }} />
                </div>
            </div>
        ),
        SURFACE,
    );
    await view.ready();

    // The image covers the avatar box once it loads, and the initials give way.
    await expect
        .poll(() =>
            view.container.querySelector(
                '[data-testid="avatar-image"] [data-happy-desktop-ui="avatar-image"]',
            ),
        )
        .not.toBeNull();
    for (const id of ["avatar-image", "avatar-image-agent"]) {
        const avatar = view.$(`[data-testid="${id}"]`);
        const image = view.$(`[data-testid="${id}"] [data-happy-desktop-ui="avatar-image"]`);
        expect(image.bounds(), id).toEqual(avatar.bounds());
        await expect
            .poll(() => avatar.element.querySelector('[data-happy-desktop-ui="avatar-initials"]'))
            .toBeNull();
        const imageInk = await image.visibleMetrics();
        expect(imageInk.pixelCount, `${id} ink`).toBeGreaterThan(0);
    }
    // Presence still renders over the image.
    expect(
        view.container.querySelector(
            '[data-testid="avatar-image"] [data-happy-desktop-ui="avatar-presence"]',
        ),
    ).not.toBeNull();

    // Defaults: md, human, hidden from the tree.
    const fallback = view.$('[data-testid="avatar-default"]');
    expect(fallback.bounds().width).toBe(32);
    expect(fallback.element.getAttribute("data-type")).toBe("human");
    expect(fallback.element.getAttribute("aria-hidden")).toBe("true");
    expect(fallback.element.getAttribute("role")).toBeNull();

    // With an accessible name the avatar becomes an image instead.
    const labelled = view.$('[data-testid="avatar-labelled"]');
    expect(labelled.element.getAttribute("role")).toBe("img");
    expect(labelled.element.getAttribute("aria-hidden")).toBeNull();

    // The avatar never gives up its footprint in a tight row.
    expect(view.$('[data-testid="avatar-flexed"]').bounds().width).toBe(32);
    expect(view.$('[data-testid="avatar-flexed"]').bounds().height).toBe(32);

    await view.screenshot("Avatar.image.test");
});

it("picks the phone's placeholder still for a seed", async () => {
    // Pinned to happy-ios's AvatarPlaceholderTests, so a seed wears the same picture everywhere.
    expect(avatarPlaceholderHash("")).toBe(2_872_998_923);
    expect(avatarPlaceholderHash("abc")).toBe(482_950_588);
    expect(avatarPlaceholderIndex("")).toBe(123);
    expect(avatarPlaceholderIndex("abc")).toBe(188);
    expect(avatarPlaceholderIndex("account-1")).toBe(180);
    expect(avatarPlaceholderIndex("account-2")).toBe(16);
    expect(avatarPlaceholderIndex("\u{1F600}x")).toBe(38);
    expect(avatarPlaceholderIndex("person:ada@example.com")).toBe(15);

    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", gap: `${GAP}px` }}>
                <Avatar
                    data-testid="placeholder-human"
                    initials="AD"
                    placeholderSeed="person:ada@example.com"
                    size="md"
                />
                <Avatar
                    data-testid="placeholder-agent"
                    initials="AI"
                    placeholderSeed="abc"
                    size="lg"
                    type="agent"
                />
            </div>
        ),
        SURFACE,
    );
    await view.ready();

    for (const [id, file, dimension] of [
        ["placeholder-human", "avatar-placeholder-016.webp", 32],
        ["placeholder-agent", "avatar-placeholder-189.webp", 40],
    ] as const) {
        const avatar = view.$(`[data-testid="${id}"]`).element;
        expect(avatar.querySelector("canvas"), `${id} canvas`).toBeNull();
        const still = avatar.querySelector('[data-happy-desktop-ui="avatar-placeholder"]');
        expect(still, `${id} still`).toBeInstanceOf(HTMLImageElement);
        const image = still as HTMLImageElement;
        expect(image.src, `${id} src`).toContain(file);
        await image.decode();
        expect(image.naturalWidth, `${id} decoded`).toBe(128);
        expect(
            view.$(`[data-testid="${id}"] [data-happy-desktop-ui="avatar-placeholder"]`).bounds(),
        ).toMatchObject({ width: dimension, height: dimension });
    }
});
