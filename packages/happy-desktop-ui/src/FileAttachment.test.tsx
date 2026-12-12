import { type ReactNode } from "react";
import "./styles.css";
import { userEvent } from "vitest/browser";
import { expect, it } from "vitest";
import { FileAttachment } from "./FileAttachment";
import { createRenderer } from "./testing";
function stage(testid: string, children: ReactNode) {
    return (
        <div
            data-testid={testid}
            style={{
                boxSizing: "border-box",
                display: "block",
                height: "100%",
                padding: "8px",
                width: "100%",
            }}
        >
            {children}
        </div>
    );
}
it("opens from its whole card, names its file, truncates long names, and offers download", async () => {
    const opened: string[] = [];
    const view = createRenderer();
    view.render(
        () =>
            stage(
                "fa",
                <FileAttachment
                    name="Relay Flagship (standalone).html"
                    onOpen={() => opened.push("fa")}
                    size="283 KB"
                />,
            ),
        { width: 440, height: 56 },
    );
    view.render(() => stage("ro", <FileAttachment name="notes.txt" size="12 KB" />), {
        width: 440,
        height: 56,
    });
    view.render(
        () =>
            stage(
                "trunc",
                <FileAttachment
                    name="Q3-mobile-launch-readiness-review-final-FINAL-v2.pdf"
                    onOpen={() => {}}
                    size="1.7 MB"
                />,
            ),
        { width: 260, height: 56 },
    );
    view.render(
        () =>
            stage(
                "chat",
                <FileAttachment
                    name="Relay Flagship (standalone).html"
                    onOpen={() => opened.push("chat")}
                    size="283 KB"
                    variant="chat"
                />,
            ),
        { width: 680, height: 80 },
    );
    view.render(
        () =>
            stage(
                "chat-narrow",
                <FileAttachment
                    name="Q3-launch-readiness-review-final-FINAL-v2.pdf"
                    onOpen={() => {}}
                    size="1.7 MB"
                    variant="chat"
                />,
            ),
        { width: 300, height: 80 },
    );
    await view.ready();
    const part = (id: string, name: string) =>
        view.$(`[data-testid="${id}"] [data-happy-desktop-ui="file-attachment-${name}"]`);
    /* ---- A clickable card opens from a trigger laid over the whole card ---- */
    const fa = view.$('[data-testid="fa"] [data-happy-desktop-ui="file-attachment"]');
    expect(fa.element.getAttribute("data-slot")).toBe("attachment");
    const trigger = fa.element.querySelector<HTMLButtonElement>(
        '[data-slot="attachment-trigger"]',
    )!;
    expect(trigger.tagName).toBe("BUTTON");
    expect(trigger.getAttribute("type")).toBe("button");
    expect(trigger.getAttribute("aria-label")).toBe("Open Relay Flagship (standalone).html");
    // It covers the card inside its border.
    const card = fa.element.getBoundingClientRect();
    const cover = trigger.getBoundingClientRect();
    const border = Number.parseFloat(fa.computedStyle("border-top-width"));
    expect(cover.left - card.left).toBeLessThanOrEqual(border);
    expect(card.right - cover.right).toBeLessThanOrEqual(border);
    expect(cover.top - card.top).toBeLessThanOrEqual(border);
    expect(card.bottom - cover.bottom).toBeLessThanOrEqual(border);
    await userEvent.click(fa.element);
    expect(opened).toEqual(["fa"]);
    /* ---- Its kind glyph, its name, its size -------------------------------- */
    expect((await part("fa", "icon").visibleMetrics()).pixelCount, "glyph paints").toBeGreaterThan(
        0,
    );
    expect(part("fa", "name").element.textContent).toBe("Relay Flagship (standalone).html");
    expect(part("fa", "meta").element.textContent).toBe("283 KB");
    /* ---- Read-only: nothing to press --------------------------------------- */
    const ro = view.$('[data-testid="ro"] [data-happy-desktop-ui="file-attachment"]');
    expect(ro.element.querySelector("button")).toBeNull();
    /* ---- Long names truncate; the size stays whole ------------------------ */
    const tName = part("trunc", "name");
    expect(tName.computedStyle("text-overflow")).toBe("ellipsis");
    expect(tName.element.scrollWidth, "name overflows and truncates").toBeGreaterThan(
        tName.element.clientWidth,
    );
    expect(part("trunc", "meta").element.textContent, "size stays intact").toBe("1.7 MB");
    /* ---- Chat card: type and size, bounded, with a Download action -------- */
    const chat = view.$('[data-testid="chat"] [data-happy-desktop-ui="file-attachment"]');
    expect(chat.element.getAttribute("data-variant")).toBe("chat");
    expect(part("chat", "meta").element.textContent).toBe("HTML · 283 KB");
    const narrowChat = view.$(
        '[data-testid="chat-narrow"] [data-happy-desktop-ui="file-attachment"]',
    );
    expect(narrowChat.bounds().width, "card respects a constrained message").toBeLessThanOrEqual(
        284,
    );
    const narrowName = part("chat-narrow", "name").element;
    expect(narrowName.scrollWidth, "chat filename truncates").toBeGreaterThan(
        narrowName.clientWidth,
    );
    const download = chat.element.querySelector<HTMLButtonElement>('[aria-label="Download HTML"]')!;
    expect(download).not.toBeNull();
    // The download sits over the trigger, so it takes its own press.
    await userEvent.click(download);
    expect(opened).toEqual(["fa", "chat"]);
    await view.screenshot("FileAttachment.test");
});
