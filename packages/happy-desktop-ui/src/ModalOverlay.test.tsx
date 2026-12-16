import { useState, type ReactNode } from "react";
import { expect, it, onTestFinished } from "vitest";
import { page, server, userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { Modal } from "./Modal";
import { CLOSE_SHORTCUT } from "./keyboardShortcut";
import { ModalOverlay } from "./ModalOverlay";
import { createRenderer } from "./testing";

/*
 * ModalOverlay draws nothing of its own: the Modal it hosts is shadcn's stock
 * Dialog, portalled to the document body with the stock backdrop, and `top`
 * hosts a type-ahead in the stock CommandDialog. These tests prove what the
 * overlay still decides — what a press outside, Escape and the close chord do,
 * and where focus goes — against those stock parts.
 */

/* The stock dialog's backdrop and popup. */
const backdrop = () => document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]');
const popup = () => document.querySelector<HTMLElement>('[data-slot="dialog-content"]');
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function rendered() {
    const view = createRenderer();
    onTestFinished(() => view.destroy());
    return view;
}

/* Saves a capture of a portalled popup beside the test, as view.screenshot does for a surface. */
async function popupScreenshot(name: string) {
    await frame();
    await page.screenshot({
        element: popup()!,
        ...(import.meta.env.VITE_HAPPY_DESKTOP_WRITE_SCREENSHOTS === "1"
            ? { path: `./${name}.${server.browser}.${server.platform}.png` }
            : {}),
    });
}

/* A press on the backdrop at a point of the window, well clear of the popup. */
async function backdropPress(x: number, y: number) {
    const target = backdrop()!;
    expect(document.elementFromPoint(x, y)).toBe(target);
    await userEvent.click(target, { position: { x, y } });
}

function TopCard(): ReactNode {
    return <div data-testid="top-card" style={{ height: "240px" }} />;
}

it("centres the hosted dialog in the window and dismisses only on a press outside it", async () => {
    const dismissed: string[] = [];
    const view = rendered();
    view.render(
        () => (
            <ModalOverlay onDismiss={() => dismissed.push("ov")}>
                <Modal
                    data-testid="md"
                    icon="hash"
                    onClose={() => {}}
                    size="medium"
                    title="Create a channel"
                >
                    Channels organize conversation around a topic.
                </Modal>
            </ModalOverlay>
        ),
        { width: 800, height: 540, padding: 40 },
    );
    await view.ready();
    await wait(200);

    /* ---- One backdrop over the whole window ---------------------------- */
    const overlay = backdrop()!;
    expect(overlay.getBoundingClientRect()).toMatchObject({
        x: 0,
        y: 0,
        width: window.innerWidth,
        height: window.innerHeight,
    });

    /* ---- The dialog is centred in the window --------------------------- */
    const dialog = popup()!;
    expect(dialog.dataset.testid).toBe("md");
    expect(dialog.getAttribute("role")).toBe("dialog");
    const bounds = dialog.getBoundingClientRect();
    const leftGap = bounds.left;
    const rightGap = window.innerWidth - bounds.right;
    const topGap = bounds.top;
    const bottomGap = window.innerHeight - bounds.bottom;
    expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(1);
    expect(Math.abs(topGap - bottomGap)).toBeLessThanOrEqual(1);

    /* ---- Dismiss is backdrop-only -------------------------------------- */
    /* A press inside the dialog never dismisses. */
    await userEvent.click(dialog, { position: { x: 20, y: bounds.height - 20 } });
    expect(dismissed).toEqual([]);
    /* A press on the backdrop outside the dialog dismisses. */
    await backdropPress(10, 10);
    expect(dismissed).toEqual(["ov"]);
    await popupScreenshot("ModalOverlay.test");
}, 120000);

it("caps a taller-than-window dialog so its body scrolls, not the window", async () => {
    const view = rendered();
    /* Content far taller than the window: without a cap the dialog would grow
     * past the window and clip its header at the window edge. */
    const tall = Array.from({ length: 160 }, (_, i) => (
        <p data-line={i} key={i}>
            Preference row {i + 1}
        </p>
    ));
    view.render(
        () => (
            <ModalOverlay>
                <Modal icon="settings" onClose={() => {}} size="large" title="Profile and settings">
                    {tall}
                </Modal>
            </ModalOverlay>
        ),
        { width: 800, height: 540, padding: 40 },
    );
    await view.ready();
    await wait(200);

    /* ---- The dialog keeps a clear margin inside the window ------------- */
    const dialog = popup()!;
    const bounds = dialog.getBoundingClientRect();
    expect(bounds.top).toBeGreaterThan(0);
    expect(window.innerHeight - bounds.bottom).toBeGreaterThan(0);
    expect(Math.abs(bounds.top - (window.innerHeight - bounds.bottom))).toBeLessThanOrEqual(1);

    /* ---- The body scrolls; the header stays whole inside the dialog ---- */
    const body = dialog
        .querySelector<HTMLElement>('[data-line="0"]')!
        .closest<HTMLElement>("[data-scrollbar-viewport]")!;
    expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
    const header = dialog.querySelector<HTMLElement>('[data-slot="dialog-header"]')!;
    const headerBounds = header.getBoundingClientRect();
    expect(headerBounds.height).toBeGreaterThan(0);
    expect(headerBounds.top).toBeGreaterThanOrEqual(bounds.top);
    expect(headerBounds.bottom).toBeLessThanOrEqual(bounds.bottom);
    await popupScreenshot("ModalOverlay.tall.test");
}, 120000);

it("does not dismiss when no onDismiss is wired (a click-away-safe surface)", async () => {
    const view = rendered();
    view.render(
        () => (
            <ModalOverlay>
                <Modal icon="doc" size="large" title="Editing file.ts">
                    Unsaved work must not be lost to a stray backdrop click.
                </Modal>
            </ModalOverlay>
        ),
        { width: 800, height: 540, padding: 40 },
    );
    await view.ready();
    await wait(200);
    const dialog = popup()!;
    /* No handler: a press on the backdrop is inert, and the dialog stays. */
    await backdropPress(10, 10);
    await wait(200);
    expect(popup()).toBe(dialog);
    expect(dialog.hasAttribute("data-open")).toBe(true);
}, 120000);

it("hangs top placement from the top third and dismisses from real backdrop coordinates", async () => {
    const dismissed: string[] = [];
    const view = rendered();
    view.render(
        () => (
            <ModalOverlay onDismiss={() => dismissed.push("dismissed")} placement="top">
                <TopCard />
            </ModalOverlay>
        ),
        { width: 720, height: 480 },
    );
    await view.ready();
    await wait(200);

    /* The stock CommandDialog: horizontally centred, its top a third of the
     * way down the window. */
    const dialog = popup()!;
    expect(dialog.contains(document.querySelector('[data-testid="top-card"]'))).toBe(true);
    const bounds = dialog.getBoundingClientRect();
    expect(Math.abs(bounds.left - (window.innerWidth - bounds.right))).toBeLessThanOrEqual(1);
    expect(Math.abs(bounds.top - window.innerHeight / 3)).toBeLessThanOrEqual(1);

    /* Presses above, beside and below the dialog land on the backdrop. */
    await backdropPress(window.innerWidth / 2, bounds.top / 2); // above
    await backdropPress(bounds.left / 2, bounds.top + bounds.height / 2); // beside
    await backdropPress(window.innerWidth / 2, (bounds.bottom + window.innerHeight) / 2); // below
    expect(dismissed).toEqual(["dismissed", "dismissed", "dismissed"]);
    /* A press on the dialog itself never dismisses. */
    await userEvent.click(dialog);
    expect(dismissed).toHaveLength(3);
    await popupScreenshot("ModalOverlay.top.minimum.test");
}, 120000);

function FocusHarness(props: { onDismiss(): void; selfFocusing?: boolean }): ReactNode {
    const [open, setOpen] = useState(false);
    return (
        <div>
            <button data-testid="opener" onClick={() => setOpen(true)} type="button">
                Open
            </button>
            {open ? (
                <ModalOverlay
                    onDismiss={() => {
                        props.onDismiss();
                        setOpen(false);
                    }}
                >
                    <Modal onClose={() => setOpen(false)} title="Focus contract">
                        <input
                            autoFocus={props.selfFocusing ? true : undefined}
                            data-testid="field"
                            type="text"
                        />
                    </Modal>
                </ModalOverlay>
            ) : null}
        </div>
    );
}

/* Resolves once the popup is gone, failing if that takes longer than `ms`. */
async function goneWithin(ms: number) {
    const started = performance.now();
    while (popup() !== null) {
        if (performance.now() - started > ms) throw new Error(`popup still mounted after ${ms}ms`);
        await frame();
    }
}

it("moves focus into the dialog on open, closes on Escape without a click, and restores the opener", async () => {
    let dismissed = 0;
    const view = rendered().render(() => <FocusHarness onDismiss={() => (dismissed += 1)} />, {
        width: 760,
        height: 500,
        padding: 20,
    });
    await view.ready();
    const opener = view.$('[data-testid="opener"]').element as HTMLButtonElement;
    // Open via keyboard: WebKit blurs buttons on pointer click, so keyboard
    // activation is the path where an invoker exists to restore in all three
    // engines (pointer users put focus back with their next click anyway).
    opener.focus();
    await userEvent.keyboard("{Enter}");
    // The browser synthesises the opener's click from the key press, so the
    // dialog is not in the DOM the instant the key press resolves; wait for
    // the open to land before reading it.
    await view.ready();
    await frame();
    // Focus is inside the dialog at open, so keyboard dismissal works
    // immediately — no preparatory click inside the card.
    expect(popup()!.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Escape}");
    expect(dismissed).toBe(1);
    await goneWithin(500);
    // Closing hands focus back to the control that opened the dialog.
    await wait(50);
    expect(document.activeElement).toBe(opener);
});

it("closes on the close chord as on Escape, and keeps that press from the window behind it", async () => {
    let dismissed = 0;
    const view = rendered().render(() => <FocusHarness onDismiss={() => (dismissed += 1)} />, {
        width: 760,
        height: 500,
        padding: 20,
    });
    await view.ready();
    const opener = view.$('[data-testid="opener"]').element as HTMLButtonElement;
    opener.focus();
    await userEvent.keyboard("{Enter}");
    await view.ready();
    await frame();
    expect(popup()!.contains(document.activeElement)).toBe(true);

    // The window's own close command listens where this one does; it must
    // find the press already claimed, or one press would close two things.
    const reached: boolean[] = [];
    const windowListener = (event: KeyboardEvent) => reached.push(event.defaultPrevented);
    window.addEventListener("keydown", windowListener);
    const meta = CLOSE_SHORTCUT.modifier === "Meta";
    document.activeElement!.dispatchEvent(
        new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            code: "KeyW",
            ctrlKey: !meta,
            key: "w",
            metaKey: meta,
        }),
    );
    window.removeEventListener("keydown", windowListener);
    await view.ready();

    expect(dismissed).toBe(1);
    expect(reached).toEqual([true]);
    await goneWithin(500);
    await wait(50);
    expect(document.activeElement).toBe(opener);
});

it("does not steal focus from a card that already focused itself", async () => {
    const view = rendered().render(
        () => <FocusHarness onDismiss={() => undefined} selfFocusing />,
        { width: 760, height: 500, padding: 20 },
    );
    await view.ready();
    await userEvent.click(view.$('[data-testid="opener"]').element);
    await frame();
    expect(document.activeElement).toBe(document.querySelector('[data-testid="field"]'));
});
