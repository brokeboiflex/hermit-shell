import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { ChangedFileDiff } from "./ChangedFileDiff";
import { createRenderer } from "./testing";

it("renders HEAD and working-tree text through Pierre Diffs in the active appearance", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div className="dark" style={{ height: "360px", width: "640px" }}>
                <ChangedFileDiff
                    appearance="dark"
                    data-testid="diff"
                    loading
                    newContent={"export const answer = 43;\nexport const ready = true;\n"}
                    oldContent={"export const answer = 42;\n"}
                    path="src/answer.ts"
                />
            </div>
        ),
        { width: 680, height: 400, padding: 20 },
    );
    await view.ready();

    const root = view.$('[data-testid="diff"]');
    expect(root.element.tagName).toBe("SECTION");
    expect(root.element.getAttribute("aria-label")).toBe("Changes in src/answer.ts");
    expect(root.bounds().height).toBe(360);
    expect(
        root.element.querySelector('[data-happy-desktop-ui="changed-file-diff-updating"]')
            ?.textContent,
    ).toBe("Updating…");

    const renderer = root.element.querySelector("diffs-container") as HTMLElement | null;
    expect(renderer).not.toBeNull();
    await expect
        .poll(
            () =>
                renderer?.shadowRoot?.querySelectorAll('[data-line-type="change-deletion"]').length,
        )
        .toBeGreaterThan(0);
    await expect
        .poll(
            () =>
                renderer?.shadowRoot?.querySelectorAll('[data-line-type="change-addition"]').length,
        )
        .toBeGreaterThan(0);

    const header = renderer?.shadowRoot?.querySelector("[data-diffs-header]");
    expect(header?.textContent).toContain("src/answer.ts");
    expect(getComputedStyle(renderer!).colorScheme).toBe("dark");
});

it("keeps the vertical diff bar in a lane at the pane edge", async () => {
    const view = createRenderer();
    const content = Array.from(
        { length: 140 },
        (_, index) => `export const answer${String(index)} = ${String(index)};`,
    ).join("\n");
    view.render(
        () => (
            <div
                className="dark"
                data-scrollbar-visibility="always"
                style={{ height: "300px", width: "480px" }}
            >
                <ChangedFileDiff
                    appearance="dark"
                    data-testid="long-diff"
                    newContent={content}
                    oldContent=""
                    path="src/long.ts"
                />
            </div>
        ),
        { width: 520, height: 340, padding: 20 },
    );
    await view.ready();
    const root = view.$('[data-testid="long-diff"]');
    const renderer = root.element.querySelector("diffs-container") as HTMLElement;
    await expect
        .poll(() => renderer.shadowRoot?.querySelectorAll("[data-line]").length ?? 0)
        .toBeGreaterThan(100);

    const viewport = root.element.querySelector("[data-scrollbar-viewport]") as HTMLElement;
    const bounds = viewport.getBoundingClientRect();
    expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
    // Native scrollbars are suppressed; the shadcn overlay bar runs down the pane's trailing edge.
    expect(viewport.offsetWidth - viewport.clientWidth).toBe(0);
    await expect
        .poll(() =>
            root.element.querySelector<HTMLElement>(
                '[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]',
            ),
        )
        .not.toBeNull();
    const scrollbar = root.element.querySelector<HTMLElement>(
        '[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]',
    )!;
    const thumb = scrollbar.querySelector<HTMLElement>('[data-slot="scroll-area-thumb"]')!;
    expect(thumb).not.toBeNull();
    expect(getComputedStyle(scrollbar).opacity).toBe("1");
    expect(scrollbar.getBoundingClientRect().right).toBe(bounds.right);
    expect(bounds.right).toBe(root.element.getBoundingClientRect().right);
    expect(renderer.getBoundingClientRect().right).toBe(bounds.left + viewport.clientWidth);
});
