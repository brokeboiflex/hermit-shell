import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import "./styles/scrollbar.css";
import { DiffSnippet, type DiffLine } from "./DiffSnippet";
import { createRenderer, type RenderedElement } from "./testing";

const numberedLines: DiffLine[] = [
    { kind: "meta", text: "@@ -41,3 +41,4 @@" },
    { kind: "context", number: 41, text: "async refresh(token: Token) {" },
    { kind: "del", number: 42, text: "  const lock = await mutex.tryLock()" },
    { kind: "add", number: 42, text: "  const lock = await mutex.lock()" },
    { kind: "add", number: 43, text: "  if (!lock) queue.enqueue(token)" },
    { kind: "context", number: 44, text: "  try {" },
];

const plainLines: DiffLine[] = [
    { kind: "add", text: "retries: 3" },
    { kind: "del", text: "retries: 1" },
    { kind: "context", text: "jitter: true" },
];

const longLines: DiffLine[] = [
    {
        kind: "context",
        text: "const refreshed = await client.tokens.refresh({ token, scopes, audience, tenant })",
    },
    {
        kind: "add",
        text: "const refreshed = await client.tokens.refresh({ token, scopes, audience, tenant, jitter: true })",
    },
];

async function inked(element: RenderedElement<Element>) {
    const metrics = await element.visibleMetrics();
    /* A clipped/blank capture must never pass. */
    expect(metrics.pixelCount).toBeGreaterThan(0);
    return metrics;
}

it("draws the header, every line by its kind and number, and scrolls long lines", async () => {
    const view = createRenderer()
        .render(
            () => (
                <DiffSnippet
                    data-testid="diff-full"
                    file="src/auth/refresh.ts"
                    lines={numberedLines}
                    stats={{ added: 41, removed: 12 }}
                />
            ),
            { width: 376, height: 240, padding: 12 },
        )
        .render(() => <DiffSnippet data-testid="diff-plain" lines={plainLines} />, {
            width: 360,
            height: 140,
            padding: 12,
        })
        .render(
            () => (
                <DiffSnippet
                    data-testid="diff-scroll"
                    file="src/auth/client.ts"
                    lines={longLines}
                />
            ),
            { width: 240, height: 140, padding: 12 },
        );
    await view.ready();

    /* — full variant: a stock CodeBlock with its header, stats, and numbered lines — */
    const full = view.$('[data-testid="diff-full"]');
    expect(full.element.getAttribute("data-slot")).toBe("code-block");
    expect(full.bounds().width).toBe(352);
    const file = view.$('[data-testid="diff-full"] [data-happy-desktop-ui="diff-snippet-file"]');
    expect(file.element.textContent).toBe("src/auth/refresh.ts");
    await inked(file);
    const added = view.$('[data-testid="diff-full"] [data-happy-desktop-ui="diff-snippet-added"]');
    const removed = view.$(
        '[data-testid="diff-full"] [data-happy-desktop-ui="diff-snippet-removed"]',
    );
    expect(added.element.textContent).toBe("+41");
    expect(removed.element.textContent).toBe("−12");
    // Added and removed counts never share a colour.
    expect(added.computedStyle("color")).not.toBe(removed.computedStyle("color"));
    // The stats end the header line, after the file.
    const stats = view.$('[data-testid="diff-full"] [data-happy-desktop-ui="diff-snippet-stats"]');
    expect(stats.bounds().x).toBeGreaterThan(file.bounds().x);
    expect(stats.bounds().x + stats.bounds().width).toBeLessThanOrEqual(
        full.bounds().x + full.bounds().width,
    );

    /* — line rows: in order, one per line, each drawn by its kind — */
    const lines = [
        ...full.element.querySelectorAll<HTMLElement>(
            '[data-happy-desktop-ui="diff-snippet-line"]',
        ),
    ];
    expect(lines.map((line) => line.dataset.kind)).toEqual(numberedLines.map((line) => line.kind));
    expect(lines.map((line) => line.getAttribute("data-variant"))).toEqual([
        "highlighted",
        "default",
        "removed",
        "added",
        "added",
        "default",
    ]);
    expect(lines.map((line) => line.textContent)).toEqual(numberedLines.map((line) => line.text));
    // One rhythm: every line the same height, top to bottom.
    const heights = new Set(lines.map((line) => line.getBoundingClientRect().height));
    expect(heights.size).toBe(1);
    for (const [index, line] of lines.slice(1).entries())
        expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(
            lines[index]!.getBoundingClientRect().bottom - 0.5,
        );
    // Numbered lines start their gutter at their own number.
    expect(lines[1]!.style.counterSet).toBe("line 41");
    expect(lines[3]!.style.counterSet).toBe("line 42");
    // Removed and added lines are told apart from context.
    const background = (line: Element) => getComputedStyle(line).backgroundColor;
    expect(background(lines[2]!)).not.toBe(background(lines[1]!));
    expect(background(lines[3]!)).not.toBe(background(lines[1]!));
    expect(background(lines[3]!)).not.toBe(background(lines[2]!));

    /* — headerless, unnumbered fluid variant — */
    const plain = view.$('[data-testid="diff-plain"]');
    expect(plain.bounds().width).toBe(336);
    await inked(plain);
    expect(plain.element.querySelector('[data-happy-desktop-ui="diff-snippet-header"]')).toBeNull();
    expect(
        [
            ...plain.element.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="diff-snippet-line"]',
            ),
        ].map((line) => line.dataset.kind),
    ).toEqual(["add", "del", "context"]);

    /* — long lines scroll horizontally and never wrap — */
    const scrollSnippet = view.$('[data-testid="diff-scroll"]');
    await inked(scrollSnippet);
    const scroll = scrollSnippet.element.querySelector<HTMLElement>(
        '[data-slot="code-block-content"]',
    )!;
    expect(getComputedStyle(scroll).overflowX).toBe("auto");
    expect(scroll.scrollWidth).toBeGreaterThan(scroll.clientWidth);
    const longAdd = view.$('[data-testid="diff-scroll"] [data-kind="add"]');
    expect(longAdd.bounds().height).toBe(
        view.$('[data-testid="diff-scroll"] [data-kind="context"]').bounds().height,
    );
    expect(scrollSnippet.bounds().width).toBe(216);

    await view.screenshot("DiffSnippet.test");
});
