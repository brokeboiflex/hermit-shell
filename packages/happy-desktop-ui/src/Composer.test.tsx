import { useState } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import { server, userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
/* The house scrollbar, exactly as the product loads it: it replaces the
   platform's invisible overlay bar with a classic 10px one, which is what makes
   a scrolling control's own bar cost its text real width. */
import "./styles/scrollbar.css";
import {
    Composer,
    ContextChips,
    MentionPicker,
    type ContextItem,
    type Mentionable,
} from "./Composer";
import type { EmojiItem } from "./EmojiPicker";
import { createRenderer } from "./testing";
/*
 * `field-sizing: content` is what grows the draft, and it is asserted where it
 * exists rather than skipped: Chromium — the engine Happy actually ships in —
 * and WebKit grow the control to its text, and Gecko, which has not shipped the
 * property, holds the one-line box its `rows` gives it. Happy is a desktop app
 * before it is a web page, so the composer is not held back to the engine we do
 * not ship on; that engine's degradation is stated here as its own contract.
 */
const growsDraft = () => CSS.supports("field-sizing", "content");
/* Height of a draft `lines` tall, in the engine under test. */
const draftHeight = (lines: number) => (growsDraft() ? 22 * lines : 22);
const uiFont = () =>
    server.browser === "webkit" && server.platform !== "darwin"
        ? "happy Figtree, system-ui, sans-serif"
        : '"happy Figtree", system-ui, sans-serif';
/* The Gecko textarea correction (translateY(-0.5px)) moves the painted box. */
const textareaY = () => (server.browser === "firefox" ? 40.5 : 41);
const mentions: Mentionable[] = [
    {
        description: "Ships code end to end",
        id: "codex",
        initials: "CX",
        name: "Codex",
        status: "ready",
        tone: "mint",
    },
    {
        description: "Deep research, reviews, and long-running analysis work",
        id: "claude",
        initials: "CL",
        name: "Claude",
        status: "working",
        tone: "violet",
    },
    {
        description: "Support triage and intake",
        id: "triage",
        initials: "TR",
        name: "Triage",
        status: "ready",
        tone: "amber",
    },
];
const contextItems: ContextItem[] = [
    { detail: "src/auth", id: "file-1", kind: "file", label: "refresh.ts" },
    { id: "run-1", kind: "run", label: "fix/auth-flake" },
];
const emoji: EmojiItem[] = [
    { char: "👍", id: "thumbsup", name: "thumbs up" },
    { char: "🎉", id: "tada", name: "tada" },
    { char: "🚀", id: "rocket", name: "rocket" },
    { char: "✅", id: "check", name: "check mark" },
    { char: "🔥", id: "fire", name: "fire" },
    { char: "❤️", id: "heart", name: "heart" },
    { char: "👀", id: "eyes", name: "eyes" },
    { char: "🙏", id: "pray", name: "folded hands" },
];
type View = ReturnType<typeof createRenderer>;
/*
 * Alpha-weighted ink centroid of `part`, as a drift from the geometric center
 * of `box` (CSS px; +x right, +y low). Guards pixelCount so a clipped or
 * blank capture can never pass.
 */
async function centroidDrift(view: View, boxSelector: string, partSelector: string) {
    const box = view.$(boxSelector);
    const part = view.$(partSelector);
    const visible = await part.visibleMetrics();
    expect(visible.pixelCount, `${partSelector} paints no pixels`).toBeGreaterThan(0);
    const partBounds = part.bounds();
    const boxBounds = box.bounds();
    return {
        dx: visible.center.x + partBounds.x - boxBounds.x - boxBounds.width / 2,
        dy: visible.center.y + partBounds.y - boxBounds.y - boxBounds.height / 2,
    };
}
/*
 * True painted vertical centroid of one lane, in `staticBox` coordinates:
 * hides the sibling lanes and captures the static ancestor box, so the
 * measurement reflects exactly what is painted. Nudged child boxes cannot be
 * captured directly — element captures do not reliably track a nudged box,
 * and an own-box centroid moves together with its ink, hiding corrections.
 */
async function isolatedLaneY(view: View, staticBox: string, hide: string[]) {
    const hidden = hide.map((selector) => {
        const element = view.$(selector).element as HTMLElement;
        return { element, previous: element.style.cssText };
    });
    for (const entry of hidden) entry.element.style.visibility = "hidden";
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const metrics = await view.$(staticBox).visibleMetrics();
    for (const entry of hidden) entry.element.style.cssText = entry.previous;
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(metrics.pixelCount, `${staticBox} lane paints no pixels`).toBeGreaterThan(0);
    return metrics.center.y;
}
/* Ink bounding box of `part` in `box` coordinates (CSS px). */
async function inkSpan(view: View, boxSelector: string, partSelector: string) {
    const box = view.$(boxSelector);
    const part = view.$(partSelector);
    const visible = await part.visibleMetrics();
    expect(visible.pixelCount, `${partSelector} paints no pixels`).toBeGreaterThan(0);
    const partBounds = part.bounds();
    const boxBounds = box.bounds();
    return {
        top: visible.bounds.y + partBounds.y - boxBounds.y,
        bottom: visible.bounds.y + visible.bounds.height + partBounds.y - boxBounds.y,
        left: visible.bounds.x + partBounds.x - boxBounds.x,
        right: visible.bounds.x + visible.bounds.width + partBounds.x - boxBounds.x,
    };
}
/*
 * Horizontal glyph drift measured differentially against the box itself
 * painted solid: element captures round their origin to device pixels, so a
 * box at a fractional x reads with up to ±0.25px of origin bias — capturing
 * the same box solid measures that bias exactly, and subtracting it leaves
 * pure glyph drift. Needed wherever fractional-width text precedes the box.
 */
async function differentialDrift(view: View, boxSelector: string) {
    const glyph = await view.$(boxSelector).visibleMetrics();
    const element = view.$(boxSelector).element as HTMLElement;
    const previous = element.style.cssText;
    element.style.background = "#ffffff";
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const solid = await view.$(boxSelector).visibleMetrics();
    element.style.cssText = previous;
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(glyph.pixelCount, `${boxSelector} glyph paints no pixels`).toBeGreaterThan(0);
    expect(solid.pixelCount, `${boxSelector} solid box paints no pixels`).toBeGreaterThan(0);
    return {
        dx: glyph.center.x - solid.center.x,
        dy: glyph.center.y - solid.center.y,
    };
}
function Harness(props: {
    mentions?: Mentionable[];
    disabled?: boolean;
    emoji?: EmojiItem[];
    initial?: string;
    onMention?: (mention: Mentionable) => void;
    onEmoji?: (emoji: EmojiItem) => void;
    onSend?: (value: string) => void;
    spacerTop?: number;
    testid: string;
}) {
    const [value, setValue] = useState(props.initial ?? "");
    return (
        <div style={{ marginTop: `${props.spacerTop ?? 0}px` }}>
            <Composer
                data-testid={props.testid}
                disabled={props.disabled}
                emoji={props.emoji}
                onEmojiSelect={props.onEmoji}
                onMentionSelect={props.onMention}
                mentions={props.mentions}
                onSend={() => props.onSend?.(value)}
                onValueChange={setValue}
                value={value}
            />
        </div>
    );
}
it("lays out the draft, its toolbar and audience, and holds every state", async () => {
    const noop = () => {};
    const view = createRenderer()
        .render(
            () => (
                <Composer
                    audience="people"
                    mentions={mentions}
                    data-testid="composer-default"
                    emoji={emoji}
                    hint="Enter to send · @ agents"
                    onAttachFile={noop}
                    onAudienceChange={noop}
                    onSend={noop}
                    onValueChange={noop}
                    placeholder="Message #launch-week"
                    value=""
                />
            ),
            { width: 600, height: 260, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    data-testid="composer-filled"
                    onSend={noop}
                    onValueChange={noop}
                    value="Ready to ship"
                />
            ),
            { width: 600, height: 260, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    data-testid="composer-ghost"
                    onSend={noop}
                    onValueChange={noop}
                    placeholder="Ready to ship"
                    value=""
                />
            ),
            { width: 600, height: 260, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    data-testid="composer-multiline"
                    onSend={noop}
                    onValueChange={noop}
                    value={"alpha\nbravo\ncharlie"}
                />
            ),
            { width: 600, height: 260, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    data-testid="composer-overflow"
                    onSend={noop}
                    onValueChange={noop}
                    value={Array.from({ length: 12 }, (_, index) => `line ${index + 1}`).join("\n")}
                />
            ),
            { width: 600, height: 280, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    contextItems={contextItems}
                    data-testid="composer-chips"
                    onContextRemove={noop}
                    onSend={noop}
                    onValueChange={noop}
                    value=""
                />
            ),
            { width: 600, height: 280, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    data-testid="composer-disabled"
                    disabled
                    onSend={noop}
                    onValueChange={noop}
                    value="Draft on hold"
                />
            ),
            { width: 600, height: 260, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    mentions={mentions}
                    data-testid="composer-pending"
                    emoji={emoji}
                    onAttachFile={noop}
                    onSend={noop}
                    onValueChange={noop}
                    pending
                    value="Draft is sending"
                />
            ),
            { width: 600, height: 260, padding: 20 },
        );
    await view.ready();
    const part = (testid: string, name: string) =>
        view.$(`[data-testid="${testid}"] [data-happy-desktop-ui="${name}"]`);
    const send = (testid: string) =>
        view.$(`[data-testid="${testid}"] [data-action="send"]`).element as HTMLButtonElement;
    const page = (element: Element) => element.getBoundingClientRect();
    // The draft surface is a stock InputGroup; the audience row sits below it,
    // outside the surface, rather than competing with the toolbar's controls.
    const root = view.$('[data-testid="composer-default"]');
    const surface = part("composer-default", "composer-surface");
    expect(surface.element.getAttribute("data-slot")).toBe("input-group");
    expect(root.bounds().width).toBe(560);
    expect(surface.bounds().width).toBe(560);
    const audience = part("composer-default", "composer-audience");
    expect(page(audience.element).top).toBeGreaterThanOrEqual(page(surface.element).bottom);
    expect(audience.element.textContent).toBe("Talk to people");
    // The draft is one line when empty and says what it is for.
    const textarea = part("composer-default", "composer-textarea");
    expect(textarea.element.tagName).toBe("TEXTAREA");
    expect((textarea.element as HTMLTextAreaElement).placeholder).toBe("Message #launch-week");
    const oneLine = textarea.bounds().height;
    // Draft and placeholder paint the same string on the same first line.
    const filledInk = await part("composer-filled", "composer-textarea").visibleMetrics();
    const ghostInk = await part("composer-ghost", "composer-textarea").visibleMetrics();
    expect(filledInk.pixelCount).toBeGreaterThan(0);
    expect(ghostInk.pixelCount).toBeGreaterThan(0);
    expect(Math.abs(filledInk.center.y - ghostInk.center.y)).toBeLessThanOrEqual(0.5);
    // Toolbar: the attachment leads it and send ends it, below the draft.
    const toolbar = part("composer-default", "composer-toolbar");
    expect(page(toolbar.element).top).toBeGreaterThanOrEqual(page(textarea.element).bottom - 0.5);
    const attachment = view.$('[data-testid="composer-default"] [aria-label="Attach file"]');
    expect(toolbar.element.firstElementChild).toBe(attachment.element);
    const sendEmpty = send("composer-default");
    expect(page(sendEmpty).right).toBeLessThanOrEqual(page(toolbar.element).right);
    expect(page(sendEmpty).left).toBeGreaterThan(page(attachment.element).right);
    // Send is off while there is nothing to send and on once there is.
    expect(sendEmpty.getAttribute("aria-label")).toBe("Send message");
    expect(sendEmpty.getAttribute("aria-disabled") ?? String(sendEmpty.disabled)).toBe("true");
    const sendFilled = send("composer-filled");
    expect(sendFilled.disabled).toBe(false);
    expect(sendFilled.getAttribute("aria-disabled")).not.toBe("true");
    expect(
        (await view.$('[data-testid="composer-filled"] [data-action="send"]').visibleMetrics())
            .pixelCount,
    ).toBeGreaterThan(0);
    // Auto-grow: the resting draft is one line and long drafts cap at eight
    // lines, the rest scrolling inside the input.
    const multiline = part("composer-multiline", "composer-textarea");
    if (growsDraft()) expect(multiline.bounds().height).toBeGreaterThan(oneLine);
    expect((await multiline.visibleMetrics()).pixelCount).toBeGreaterThan(0);
    const overflowTextarea = part("composer-overflow", "composer-textarea").element as HTMLElement;
    /* A content-sized draft grows until the input caps it and scrolls; an
       engine without field-sizing keeps the textarea's own height and the
       textarea scrolls. */
    const overflowInput = growsDraft()
        ? (part("composer-overflow", "composer-input").element as HTMLElement)
        : overflowTextarea;
    const lineHeight = Number.parseFloat(getComputedStyle(overflowTextarea).lineHeight);
    expect(overflowInput.clientHeight).toBeLessThanOrEqual(lineHeight * 8 + 24);
    expect(overflowInput.scrollHeight).toBeGreaterThan(overflowInput.clientHeight);
    // Context chips ride above the draft, inside the surface.
    const chipsSurface = part("composer-chips", "composer-surface");
    const contextRow = part("composer-chips", "context-chips");
    expect(chipsSurface.element.contains(contextRow.element)).toBe(true);
    expect(page(contextRow.element).bottom).toBeLessThanOrEqual(
        page(part("composer-chips", "composer-textarea").element).top + 0.5,
    );
    expect(
        contextRow.element.querySelectorAll('[data-happy-desktop-ui="context-chips-chip"]').length,
    ).toBe(contextItems.length);
    // The input's focus state does not alter the card geometry.
    const resting = surface.bounds();
    (textarea.element as HTMLTextAreaElement).focus();
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(surface.bounds()).toEqual(resting);
    (document.activeElement as HTMLElement | null)?.blur();
    // Disabled: the draft and its controls are disabled, the draft still paints.
    const disabledArea = part("composer-disabled", "composer-textarea");
    expect((disabledArea.element as HTMLTextAreaElement).disabled).toBe(true);
    expect((await disabledArea.visibleMetrics()).pixelCount).toBeGreaterThan(0);
    expect(send("composer-disabled").disabled).toBe(true);
    // Pending keeps the layout and the visible draft, marks the composer busy,
    // and makes every mutation affordance inert; readOnly keeps focus possible.
    const pendingRoot = view.$('[data-testid="composer-pending"]');
    const pendingArea = part("composer-pending", "composer-textarea");
    expect(pendingRoot.element.getAttribute("aria-busy")).toBe("true");
    expect((pendingArea.element as HTMLTextAreaElement).readOnly).toBe(true);
    expect((await pendingArea.visibleMetrics()).pixelCount).toBeGreaterThan(0);
    expect(
        Array.from(
            view.container.querySelectorAll<HTMLButtonElement>(
                '[data-testid="composer-pending"] button',
            ),
        ).every((button) => button.disabled || button.getAttribute("aria-disabled") === "true"),
    ).toBe(true);
    await view.screenshot("Composer.test");
});

/*
 * The draft's box has to hold every line the draft has, at every column width,
 * on the keystroke that added the line — and that is one property with two ways
 * to fail, both of which shipped and both of which look the same on screen: a
 * draft well short of eight lines parked scrolled with its first line sliced
 * off, snapping straight a line or two later.
 *
 *  - The control reserves width the sizing never saw. A classic 10px scrollbar
 *    lane is the one that bit: the same text then needs a line more than the box
 *    was sized for, and the resulting overflow is itself what draws the lane, so
 *    the state holds itself.
 *  - The height goes stale when the column changes. The measuring twin this
 *    replaced was a grid item, and WebKit kept its row at the height it was
 *    first laid out at, so narrowing the window left the draft in a box still
 *    sized for the old width until some later edit dirtied it.
 *
 * Sizing the control from its own content closes both at the root — there is no
 * separate measurement to disagree with the wrap, and none to go stale — so this
 * asserts the property those bugs violated rather than either mechanism: a width
 * sweep resizing the column through every width, then a keystroke pass crossing
 * a wrap seam one character at a time.
 *
 * There is nothing to grow in an engine without `field-sizing` (see growsDraft),
 * where the draft is a fixed one-line box; that engine's geometry is asserted
 * with the rest of the card instead.
 */
it.skipIf(!growsDraft())(
    "keeps a growing draft unscrolled until it reaches the eight-line cap",
    async () => {
        const draft =
            "show me how the state is kept and mutated when a workspace is archived — why do we land on the screen we land on, and what is the clean fix?\nwhen something is closed or archived, why is it not simply gone from the stack? explain it simply, and animate it.";
        const view = createRenderer().render(
            () => <Harness initial={draft} testid="composer-growth" />,
            { width: 760, height: 320, padding: 0 },
        );
        await view.ready();
        const rendered = view.$(
            '[data-testid="composer-growth"] [data-happy-desktop-ui="composer-textarea"]',
        );
        const textarea = rendered.element as HTMLTextAreaElement;
        const surface = textarea.closest<HTMLElement>("[data-gym-surface]")!;
        /* The draft grows to its whole content inside one native scroller,
           capped at eight lines; the scroller is what must not scroll early. */
        const scroller = view.$(
            '[data-testid="composer-growth"] [data-happy-desktop-ui="composer-input"]',
        ).element as HTMLElement;
        const lineHeight = Number.parseFloat(getComputedStyle(textarea).lineHeight);
        const cap = Number.parseFloat(getComputedStyle(scroller).maxHeight);
        const measure = () => ({
            box: scroller.clientHeight,
            content: scroller.scrollHeight,
            lane: scroller.offsetWidth - scroller.clientWidth,
            top: scroller.scrollTop,
        });
        const scrolledEarly: { width: number; box: number; content: number; lane: number }[] = [];
        const lanes = new Set<number>();
        const boxes = new Map<number, number>();
        // Narrowing and widening are swept separately: a stale twin keeps the height
        // of the column it was last laid out at, so it only shows up going one way.
        for (const width of [
            ...Array.from({ length: 201 }, (_, step) => 760 - step * 2),
            ...Array.from({ length: 201 }, (_, step) => 360 + step * 2),
        ]) {
            surface.style.width = `${width}px`;
            const { box, content, lane } = measure();
            boxes.set(width, box);
            lanes.add(lane);
            if (box < cap && content > box + 0.5) scrolledEarly.push({ width, box, content, lane });
        }
        expect(scrolledEarly).toEqual([]);
        // The available measure remains one constant width, so crossing the
        // cap cannot change wrapping underneath the caret. Overlay engines
        // report a zero-width lane because their bar takes no measure at all.
        expect(lanes.size).toBe(1);
        // Type at the narrowest width that still leaves three lines of headroom
        // below the cap: the draft sits as close to the seam as it can while every
        // line the pass adds is one the box is still allowed to grow into.
        const seam = Math.min(
            ...[...boxes].filter(([, box]) => box <= cap - 3 * lineHeight).map(([width]) => width),
        );
        surface.style.width = `${seam}px`;
        await userEvent.click(textarea);
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
        const growth = [measure()];
        for (let stroke = 0; stroke < 10; stroke++) {
            await userEvent.keyboard("word ");
            growth.push(measure());
        }
        for (const [index, step] of growth.entries()) {
            const previous = growth[index - 1] ?? step;
            expect({ index, ...step }).toEqual({
                index,
                box: step.box,
                // A draft below the cap shows every line it has, from the top, and
                // never gives a line back to a keystroke that added text.
                content: step.box,
                lane: growth[0]!.lane,
                top: 0,
            });
            // It grows in whole lines, and never shrinks while text is added.
            expect({ index, grew: step.box - growth[0]!.box }).toEqual({
                index,
                grew: Math.max(
                    Math.round((step.box - growth[0]!.box) / lineHeight) * lineHeight,
                    previous.box - growth[0]!.box,
                ),
            });
        }
        // The pass has to cross a wrap boundary, or it proved nothing about growth.
        expect(growth.at(-1)!.box).toBeGreaterThan(growth[0]!.box);
        // The cap is the one place the draft is meant to scroll and paint a
        // thumb; the stable lane above was already part of its measure.
        // Typing past the cap and deleting back must return the same box the
        // same draft had before, or the composer stays large after the text
        // that grew it is gone.
        const beforeCap = { value: textarea.value, ...measure() };
        while (measure().content <= cap) await userEvent.keyboard("word ");
        const capped = measure();
        expect({ box: capped.box, overflows: capped.content > cap }).toEqual({
            box: cap,
            overflows: true,
        });
        expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight);
        while (textarea.value.length > beforeCap.value.length) {
            await userEvent.keyboard("{Backspace}");
        }
        expect({ value: textarea.value, ...measure() }).toEqual(beforeCap);
    },
);

it("focuses the draft from every unoccupied composer surface", async () => {
    let attached = false;
    const view = createRenderer().render(
        () => (
            <Composer
                contextItems={contextItems}
                data-testid="composer-surface-focus"
                onAttachFile={() => {
                    attached = true;
                }}
                onSend={() => {}}
                onValueChange={() => {}}
                value=""
            />
        ),
        { width: 600, height: 220, padding: 20 },
    );
    await view.ready();
    const textarea = view.$(
        '[data-testid="composer-surface-focus"] [data-happy-desktop-ui="composer-textarea"]',
    ).element as HTMLTextAreaElement;
    const card = view.$('[data-testid="composer-surface-focus"]');
    const input = view.$(
        '[data-testid="composer-surface-focus"] [data-happy-desktop-ui="composer-input"]',
    );
    const context = view.$(
        '[data-testid="composer-surface-focus"] [data-happy-desktop-ui="context-chips"]',
    );
    const toolbar = view.$(
        '[data-testid="composer-surface-focus"] [data-happy-desktop-ui="composer-toolbar"]',
    );

    for (const surface of [card, context, input, toolbar]) {
        textarea.blur();
        surface.element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        expect(document.activeElement).toBe(textarea);
    }

    const attach = view.container.querySelector(
        '[data-testid="composer-surface-focus"] [aria-label="Attach file"]',
    ) as HTMLButtonElement;
    await userEvent.click(attach);
    expect(attached).toBe(true);
});

it("keeps the ready send control light in an explicit dark theme", async () => {
    const view = createRenderer().render(
        () => (
            <div className="dark">
                <Composer
                    data-testid="composer-dark-ready"
                    onSend={() => {}}
                    onValueChange={() => {}}
                    value="Ready"
                />
                <span
                    data-testid="primary-ref"
                    style={{ background: "var(--primary)", color: "var(--primary-foreground)" }}
                />
            </div>
        ),
        { width: 240, height: 160, padding: 20 },
    );
    await view.ready();
    // A ready send is the stock primary button, which the dark theme draws
    // light, at full strength.
    const reference = view.$('[data-testid="primary-ref"]');
    expect(
        view
            .$('[data-testid="composer-dark-ready"] [data-action="send"]')
            .computedStyles(["background-color", "color", "opacity"]),
    ).toEqual({
        "background-color": reference.computedStyle("background-color"),
        color: reference.computedStyle("color"),
        opacity: "1",
    });
});
it("exposes only backed actions and handles host-owned and native attachments", async () => {
    let attachments = 0;
    let sends = 0;
    const selected: File[][] = [];
    const view = createRenderer()
        .render(
            () => (
                <Composer
                    data-testid="composer-attachment"
                    onAttachFile={() => (attachments += 1)}
                    onSend={() => (sends += 1)}
                    onValueChange={() => {}}
                    sendEnabled
                    value=""
                />
            ),
            { width: 600, height: 140, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    attachmentAccept="image/*"
                    attachmentMultiple
                    data-testid="composer-native-attachment"
                    onAttachmentsSelect={(files) => selected.push(files)}
                    onSend={() => {}}
                    onValueChange={() => {}}
                    value=""
                />
            ),
            { width: 600, height: 140, padding: 20 },
        )
        .render(
            () => (
                <Composer
                    data-testid="composer-actionless"
                    onSend={() => {}}
                    onValueChange={() => {}}
                    value=""
                />
            ),
            { width: 600, height: 140, padding: 20 },
        );
    await view.ready();
    const attach = view.container.querySelector<HTMLButtonElement>(
        '[data-testid="composer-attachment"] [aria-label="Attach file"]',
    )!;
    const send = view.container.querySelector<HTMLButtonElement>(
        '[data-testid="composer-attachment"] [aria-label="Send message"]',
    )!;
    expect(send.disabled).toBe(false);
    await userEvent.click(attach);
    await userEvent.click(send);
    expect(attachments).toBe(1);
    expect(sends).toBe(1);
    const input = view.container.querySelector<HTMLInputElement>(
        '[data-testid="composer-native-attachment"] input[type="file"]',
    )!;
    expect(input.accept).toBe("image/*");
    expect(input.multiple).toBe(true);
    const transfer = new DataTransfer();
    transfer.items.add(new File(["one"], "one.png", { type: "image/png" }));
    transfer.items.add(new File(["two"], "two.png", { type: "image/png" }));
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(selected.map((files) => files.map((file) => file.name))).toEqual([
        ["one.png", "two.png"],
    ]);
    expect(input.value).toBe("");
    expect(
        view.container.querySelectorAll(
            '[data-testid="composer-actionless"] [data-happy-desktop-ui="composer-actions"] button',
        ).length,
    ).toBe(0);
});
it("searches and inserts emoji at the saved caret without dropping composer focus", async () => {
    const selected: string[] = [];
    const view = createRenderer().render(
        () => (
            <Harness
                emoji={emoji}
                initial="Ship now"
                onEmoji={(item) => selected.push(item.id)}
                spacerTop={160}
                testid="composer-emoji"
            />
        ),
        { width: 620, height: 300, padding: 20 },
    );
    await view.ready();
    const textarea = view.container.querySelector<HTMLTextAreaElement>(
        '[data-testid="composer-emoji"] [data-happy-desktop-ui="composer-textarea"]',
    )!;
    await userEvent.click(textarea);
    textarea.setSelectionRange(5, 5);
    textarea.dispatchEvent(new Event("select", { bubbles: true }));
    const trigger = view.container.querySelector<HTMLButtonElement>(
        '[data-testid="composer-emoji"] [aria-label="Add emoji"]',
    )!;
    await userEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    // The picker opens in the stock Popover's portal.
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="composer-emoji-popover"]'))
        .not.toBeNull();
    const dialog = document.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="composer-emoji-popover"]',
    )!;
    expect(dialog.getAttribute("role")).toBe("dialog");
    const search = dialog.querySelector<HTMLInputElement>('input[type="search"]')!;
    expect(document.activeElement).toBe(search);
    await userEvent.keyboard("rock");
    const cells = dialog.querySelectorAll<HTMLElement>(
        '[data-happy-desktop-ui="emoji-picker-cell"]',
    );
    expect(cells.length).toBe(1);
    expect(cells[0]?.getAttribute("data-emoji-id")).toBe("rocket");
    await userEvent.click(cells[0]!);
    expect(textarea.value).toBe("Ship 🚀now");
    expect(selected).toEqual(["rocket"]);
    await expect.poll(() => document.activeElement).toBe(textarea);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(trigger);
    await expect
        .poll(
            () =>
                document.querySelectorAll(
                    '[data-happy-desktop-ui="composer-emoji-popover"] [data-happy-desktop-ui="emoji-picker-cell"]',
                ).length,
        )
        .toBe(8);
    const reopenedSearch = document.querySelector<HTMLInputElement>(
        '[data-happy-desktop-ui="composer-emoji-popover"] [data-happy-desktop-ui="emoji-picker"] input',
    )!;
    await userEvent.click(reopenedSearch);
    await userEvent.keyboard("{Escape}");
    await expect
        .poll(() => document.querySelector('[data-happy-desktop-ui="composer-emoji-popover"]'))
        .toBeNull();
    await expect.poll(() => document.activeElement).toBe(textarea);
    await userEvent.click(trigger);
    await view.screenshot("Composer.emoji.test");
});
it("lists context chips and mention candidates, and reports removal and picks", async () => {
    const removed: string[] = [];
    const picked: string[] = [];
    const view = createRenderer()
        .render(
            () => (
                <ContextChips
                    data-testid="chips"
                    items={contextItems}
                    label="Context"
                    onRemove={(id) => removed.push(id)}
                />
            ),
            { width: 560, height: 72, padding: 20 },
        )
        .render(
            () => (
                <ContextChips
                    data-testid="chips-readonly"
                    items={contextItems}
                    onRemove={(id) => removed.push(id)}
                    readOnly
                />
            ),
            { width: 560, height: 72, padding: 20 },
        )
        .render(
            () => (
                <MentionPicker
                    mentions={mentions}
                    data-testid="picker"
                    onSelect={(agent) => picked.push(agent.id)}
                    query=""
                />
            ),
            { width: 400, height: 240, padding: 30 },
        )
        .render(
            () => (
                <MentionPicker
                    mentions={[{ id: "solo", initials: "SO", name: "Solo" }]}
                    data-testid="picker-single"
                    onSelect={(agent) => picked.push(agent.id)}
                    query=""
                />
            ),
            { width: 400, height: 120, padding: 30 },
        )
        .render(
            () => (
                <MentionPicker
                    mentions={[]}
                    data-testid="picker-empty"
                    onSelect={(agent) => picked.push(agent.id)}
                    query="zq"
                />
            ),
            { width: 400, height: 160, padding: 30 },
        );
    await view.ready();
    const within = (testid: string, name: string) => [
        ...view.container.querySelectorAll<HTMLElement>(
            `[data-testid="${testid}"] [data-happy-desktop-ui="${name}"]`,
        ),
    ];
    const centre = (element: Element) => {
        const box = element.getBoundingClientRect();
        return box.top + box.height / 2;
    };
    // Chips: one per item, in order, each its kind glyph, then its words.
    const chips = within("chips", "context-chips-chip");
    expect(chips.map((chip) => chip.getAttribute("data-kind"))).toEqual(["file", "run"]);
    for (const [index, chip] of chips.entries()) {
        const icon = chip.querySelector('[data-happy-desktop-ui="icon"]')!;
        expect(icon.getAttribute("data-name")).toBe(index === 0 ? "doc" : "play");
        const text = chip.querySelector('[data-happy-desktop-ui="context-chips-text"]')!;
        expect(icon.getBoundingClientRect().right).toBeLessThanOrEqual(
            text.getBoundingClientRect().left,
        );
        expect(Math.abs(centre(icon) - centre(text))).toBeLessThanOrEqual(1);
    }
    expect(within("chips", "context-chips-text").map((text) => text.textContent)).toEqual([
        "refresh.ts",
        "fix/auth-flake",
    ]);
    // The detail follows its label on the same line, muted.
    const [text] = within("chips", "context-chips-text");
    const [detail] = within("chips", "context-chips-detail");
    expect(detail!.textContent).toBe("src/auth");
    expect(detail!.getBoundingClientRect().left).toBeGreaterThanOrEqual(
        text!.getBoundingClientRect().right,
    );
    expect(Math.abs(centre(detail!) - centre(text!))).toBeLessThanOrEqual(1);
    expect(getComputedStyle(detail!).color).not.toBe(getComputedStyle(text!).color);
    expect(within("chips", "context-chips-label").map((label) => label.textContent)).toEqual([
        "Context",
    ]);
    // Removal: one named control per chip, reporting the item id; none when readOnly.
    const removeButtons = within("chips", "context-chips-remove");
    expect(removeButtons.map((button) => button.getAttribute("aria-label"))).toEqual([
        "Remove refresh.ts",
        "Remove fix/auth-flake",
    ]);
    await userEvent.click(removeButtons[1]!);
    expect(removed).toEqual(["run-1"]);
    expect(within("chips-readonly", "context-chips-remove").length).toBe(0);
    expect(within("chips-readonly", "context-chips-chip").length).toBe(2);
    // Picker: the candidates under their label.
    const picker = view.$('[data-testid="picker"]');
    expect(picker.element.getAttribute("aria-label")).toBe("Mentions");
    expect(picker.element.textContent).toContain("Mentions");
    const rows = within("picker", "mention-picker-row");
    expect(rows.map((row) => row.getAttribute("data-mention-id"))).toEqual([
        "codex",
        "claude",
        "triage",
    ]);
    for (const row of rows) {
        // Each row: its face, its name, its description on the same line, then its status.
        const avatar = row.querySelector('[data-happy-desktop-ui="avatar"]')!;
        const name = row.querySelector('[data-happy-desktop-ui="mention-picker-name"]')!;
        const description = row.querySelector(
            '[data-happy-desktop-ui="mention-picker-description"]',
        )!;
        const badge = row.querySelector('[data-happy-desktop-ui="badge"], [data-slot="badge"]')!;
        expect(avatar.getBoundingClientRect().right).toBeLessThanOrEqual(
            name.getBoundingClientRect().left,
        );
        expect(Math.abs(centre(name) - centre(description))).toBeLessThanOrEqual(1);
        expect(description.getBoundingClientRect().right).toBeLessThanOrEqual(
            badge.getBoundingClientRect().left,
        );
        expect(badge.getBoundingClientRect().right).toBeLessThanOrEqual(
            row.getBoundingClientRect().right,
        );
    }
    expect(rows.map((row) => row.querySelector('[data-slot="badge"]')?.textContent)).toEqual([
        "ready",
        "working",
        "ready",
    ]);
    // A long description truncates inside its row.
    const long = rows[1]!.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="mention-picker-description"]',
    )!;
    expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);
    // A minimal candidate: only its face and name.
    const [solo] = within("picker-single", "mention-picker-row");
    expect(solo!.querySelector('[data-happy-desktop-ui="mention-picker-description"]')).toBeNull();
    expect(solo!.querySelector('[data-slot="badge"]')).toBeNull();
    expect(solo!.querySelector('[data-happy-desktop-ui="mention-picker-name"]')?.textContent).toBe(
        "Solo",
    );
    // A click picks; an empty list says nothing matched.
    await userEvent.click(rows[2]!);
    expect(picked).toEqual(["triage"]);
    const [empty] = within("picker-empty", "mention-picker-empty");
    expect(empty!.textContent).toContain("No mentions match");
    expect(within("picker-empty", "mention-picker-row").length).toBe(0);
    await view.screenshot("Composer.parts.test");
});

it("handles typing, sending, and mention picking", async () => {
    const sends: string[] = [];
    const selectedMentionIds: string[] = [];
    let releaseBusy = () => {};
    const BusyHarness = () => {
        const [busy, setBusy] = useState(false);
        const [value, setValue] = useState("Wait for it");
        releaseBusy = () => setBusy(false);
        return (
            <Composer
                data-testid="composer-busy"
                disabled={busy}
                onSend={() => setBusy(true)}
                onValueChange={setValue}
                value={value}
            />
        );
    };
    const view = createRenderer()
        .render(() => <Harness onSend={(value) => sends.push(value)} testid="composer-typing" />, {
            width: 600,
            height: 180,
            padding: 20,
        })
        .render(
            () => (
                <Harness
                    mentions={mentions}
                    onMention={(mention) => selectedMentionIds.push(mention.id)}
                    onSend={(value) => sends.push(value)}
                    spacerTop={200}
                    testid="composer-mention"
                />
            ),
            { width: 620, height: 360, padding: 20 },
        )
        .render(
            () => (
                <Harness
                    mentions={mentions}
                    onMention={(mention) => selectedMentionIds.push(mention.id)}
                    spacerTop={200}
                    testid="composer-nav"
                />
            ),
            { width: 620, height: 360, padding: 20 },
        )
        .render(() => <Harness mentions={mentions} initial="email" testid="composer-boundary" />, {
            width: 600,
            height: 140,
            padding: 20,
        })
        .render(
            () => (
                <Harness
                    mentions={mentions}
                    onMention={(mention) => selectedMentionIds.push(mention.id)}
                    spacerTop={200}
                    testid="composer-at"
                />
            ),
            { width: 620, height: 360, padding: 20 },
        )
        .render(() => <BusyHarness />, { width: 600, height: 140, padding: 20 });
    await view.ready();
    const textareaOf = (testid: string) =>
        view.$(`[data-testid="${testid}"] [data-happy-desktop-ui="composer-textarea"]`)
            .element as HTMLTextAreaElement;
    /* The picker hangs from the draft in the stock Combobox's portal; the
       draft says whether it is open, and only one is open at a time. */
    const popoverOf = (testid: string) => {
        const draft = textareaOf(testid);
        if (draft.getAttribute("aria-expanded") !== "true") return null;
        const list = document.getElementById(draft.getAttribute("aria-controls") ?? "");
        return list?.closest<HTMLElement>('[data-happy-desktop-ui="composer-popover"]') ?? null;
    };
    const rowsOf = (testid: string) =>
        Array.from(
            popoverOf(testid)?.querySelectorAll('[data-happy-desktop-ui="mention-picker-row"]') ??
                [],
        );
    const activeIdOf = (testid: string) =>
        popoverOf(testid)
            ?.querySelector('[data-happy-desktop-ui="mention-picker-row"][data-highlighted]')
            ?.getAttribute("data-mention-id");
    // Typing updates the value and enables send; Enter sends without newline.
    const typing = textareaOf("composer-typing");
    const typingSend = view.$('[data-testid="composer-typing"] [data-action="send"]')
        .element as HTMLButtonElement;
    await userEvent.click(typing);
    await userEvent.keyboard("Ship it");
    expect(typing.value).toBe("Ship it");
    expect(typingSend.disabled).toBe(false);
    await userEvent.keyboard("{Enter}");
    expect(sends).toEqual(["Ship it"]);
    expect(typing.value).toBe("Ship it");
    expect(document.activeElement).toBe(typing);
    // Shift+Enter inserts a newline the draft shows without scrolling; nothing is sent.
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await userEvent.keyboard("done");
    expect(typing.value).toBe("Ship it\ndone");
    expect(sends.length).toBe(1);
    const typingInput = view.$(
        '[data-testid="composer-typing"] [data-happy-desktop-ui="composer-input"]',
    ).element as HTMLElement;
    expect(typingInput.scrollHeight).toBe(typingInput.clientHeight);
    // Clicking send reports the current draft.
    await userEvent.click(typingSend);
    expect(sends).toEqual(["Ship it", "Ship it\ndone"]);
    expect(document.activeElement).toBe(typing);
    // If the host temporarily disables the composer during a send, focus is
    // restored as soon as the busy state clears rather than being lost.
    const busyArea = textareaOf("composer-busy");
    await userEvent.click(busyArea);
    await userEvent.keyboard("{Enter}");
    expect(busyArea.disabled).toBe(true);
    flushSync(releaseBusy);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    expect(busyArea.disabled).toBe(false);
    expect(document.activeElement).toBe(busyArea);
    // "@" at a word boundary opens the picker anchored above the composer.
    const mention = textareaOf("composer-mention");
    await userEvent.click(mention);
    await userEvent.keyboard("Ping @");
    expect(popoverOf("composer-mention")).not.toBeNull();
    expect(rowsOf("composer-mention").length).toBe(3);
    const composerRect = view
        .$('[data-testid="composer-mention"] [data-happy-desktop-ui="composer-surface"]')
        .element.getBoundingClientRect();
    // Once its opening animation settles, it hangs 8px above the draft.
    await expect
        .poll(() => {
            const rect = popoverOf("composer-mention")!.getBoundingClientRect();
            return Math.round((composerRect.y - (rect.y + rect.height)) * 10) / 10;
        })
        .toBe(8);
    const popoverRect = popoverOf("composer-mention")!.getBoundingClientRect();
    // Flush with the composer: both cards share one vertical line down each
    // side, so the popover reads as the same card continued upward.
    expect(popoverRect.x - composerRect.x).toBeCloseTo(0, 1);
    expect(popoverRect.width).toBeCloseTo(composerRect.width, 1);
    // Filtering narrows the list; Enter inserts "@Name " and reports it.
    await userEvent.keyboard("cod");
    expect(rowsOf("composer-mention").length).toBe(1);
    expect(activeIdOf("composer-mention")).toBe("codex");
    await userEvent.keyboard("{Enter}");
    expect(mention.value).toBe("Ping @Codex ");
    expect(selectedMentionIds).toEqual(["codex"]);
    expect(popoverOf("composer-mention")).toBeNull();
    expect(sends.length).toBe(2);
    // Escape closes; an unmatched query shows the empty state.
    await userEvent.keyboard("@");
    expect(popoverOf("composer-mention")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(popoverOf("composer-mention")).toBeNull();
    await userEvent.keyboard("zq");
    expect(popoverOf("composer-mention")).not.toBeNull();
    expect(
        popoverOf("composer-mention")!.querySelector(
            '[data-happy-desktop-ui="mention-picker-empty"]',
        ),
    ).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    // Arrow keys walk and wrap the list; Enter picks the active agent.
    const nav = textareaOf("composer-nav");
    await userEvent.click(nav);
    await userEvent.keyboard("@");
    await expect.poll(() => activeIdOf("composer-nav")).toBe("codex");
    await userEvent.keyboard("{ArrowDown}");
    expect(activeIdOf("composer-nav")).toBe("claude");
    await userEvent.keyboard("{ArrowDown}");
    expect(activeIdOf("composer-nav")).toBe("triage");
    await userEvent.keyboard("{ArrowDown}");
    expect(activeIdOf("composer-nav")).toBe("codex");
    await userEvent.keyboard("{ArrowUp}");
    expect(activeIdOf("composer-nav")).toBe("triage");
    await userEvent.keyboard("{Enter}");
    expect(nav.value).toBe("@Triage ");
    expect(selectedMentionIds).toEqual(["codex", "triage"]);
    expect(popoverOf("composer-nav")).toBeNull();
    // No word boundary — "email@" must not open the picker.
    const boundary = textareaOf("composer-boundary");
    await userEvent.click(boundary);
    await userEvent.keyboard("@");
    expect(boundary.value).toBe("email@");
    expect(popoverOf("composer-boundary")).toBeNull();
    await userEvent.keyboard(" @");
    expect(popoverOf("composer-boundary")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    // The @ toolbar action inserts "@" and opens the picker; a row click picks.
    const atButton = view.container.querySelector(
        '[data-testid="composer-at"] [aria-label="Mention someone"]',
    ) as HTMLButtonElement;
    await userEvent.click(atButton);
    expect(textareaOf("composer-at").value).toBe("@");
    expect(popoverOf("composer-at")).not.toBeNull();
    await userEvent.click(rowsOf("composer-at")[1]!);
    expect(textareaOf("composer-at").value).toBe("@Claude ");
    expect(selectedMentionIds).toEqual(["codex", "triage", "claude"]);
    expect(popoverOf("composer-at")).toBeNull();
    // Leave one picker open for the capture.
    await userEvent.click(nav);
    await userEvent.keyboard("{ArrowRight}");
    nav.setSelectionRange(nav.value.length, nav.value.length);
    await userEvent.keyboard(" @");
    expect(popoverOf("composer-nav")).not.toBeNull();
    await view.screenshot("Composer.mention.test");
});
