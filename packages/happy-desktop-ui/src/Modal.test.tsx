import { expect, it, onTestFinished } from "vitest";
import { page, server } from "vitest/browser";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles.css";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { createRenderer } from "./testing";

/*
 * Modal is shadcn's stock Dialog (and AlertDialog for `danger`), portalled to
 * the document body. These tests prove its anatomy — title, body, footer
 * actions and close control — the widths its sizes ask for, and that closing
 * reaches `onClose`.
 */

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function part(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`No element matches “${selector}”.`);
    return element;
}

/* Saves a capture of a portalled dialog beside the test, as view.screenshot does for a surface. */
async function dialogScreenshot(element: Element, name: string) {
    await page.screenshot({
        element,
        ...(import.meta.env.VITE_HAPPY_DESKTOP_WRITE_SCREENSHOTS === "1"
            ? { path: `./${name}.${server.browser}.${server.platform}.png` }
            : {}),
    });
}

it("holds Modal anatomy: title, scrolling body, footer actions, close, and widths per size", async () => {
    const closed: string[] = [];
    const view = createRenderer();
    onTestFinished(() => view.destroy());

    view.render(
        () => (
            <Modal
                data-testid="md"
                footer={
                    <>
                        <Button data-testid="md-cancel" size="medium" variant="ghost">
                            Cancel
                        </Button>
                        <Button data-testid="md-confirm" size="medium" variant="primary">
                            Create channel
                        </Button>
                    </>
                }
                icon="hash"
                onClose={() => closed.push("md")}
                size="medium"
                title="Create a channel"
            >
                Channels organize conversation around a topic. People can join or leave them at any
                time.
            </Modal>
        ),
        { width: 600, height: 340, padding: 40 },
    );
    view.render(
        () => (
            <Modal
                data-testid="sm"
                icon="link"
                onClose={() => {}}
                size="small"
                title="Copy invite link"
            >
                Anyone with this link can join as a guest until it is revoked.
            </Modal>
        ),
        { width: 480, height: 260, padding: 40 },
    );
    view.render(
        () => (
            <Modal
                data-testid="lg"
                footer={
                    <>
                        <Button size="medium" variant="ghost">
                            Back
                        </Button>
                        <Button data-testid="lg-save" size="medium" variant="primary">
                            Save changes
                        </Button>
                    </>
                }
                icon="settings"
                onClose={() => {}}
                size="large"
                title="Channel settings"
            >
                Update the channel name, topic, retention policy, and membership.
            </Modal>
        ),
        { width: 760, height: 300, padding: 40 },
    );
    await view.ready();
    await wait(200);

    /* ---- Dialog ---------------------------------------------------------- */

    const dialog = part('[data-testid="md"]');
    expect(dialog.dataset.slot).toBe("dialog-content");
    expect(dialog.dataset.happyDesktopUi).toBe("modal");
    expect(dialog.getAttribute("role")).toBe("dialog");

    /* ---- Header: the title names the dialog ------------------------------ */

    const title = part('[data-testid="md"] [data-slot="dialog-title"]');
    expect(title.textContent).toBe("Create a channel");
    expect(dialog.getAttribute("aria-labelledby")).toBe(title.id);

    /* ---- Body ------------------------------------------------------------ */

    expect(dialog.textContent).toContain("Channels organize conversation around a topic.");

    /* ---- Footer: the actions, primary last -------------------------------- */

    const footer = part('[data-testid="md"] [data-slot="dialog-footer"]');
    const cancel = part('[data-testid="md-cancel"]');
    const confirm = part('[data-testid="md-confirm"]');
    expect(footer.contains(cancel)).toBe(true);
    expect(footer.contains(confirm)).toBe(true);
    expect(cancel.getBoundingClientRect().right).toBeLessThanOrEqual(
        confirm.getBoundingClientRect().left,
    );
    await dialogScreenshot(dialog, "Modal.test");

    /* ---- Close interaction ----------------------------------------------- */

    const close = part('[data-testid="md"] [data-slot="dialog-close"]');
    expect(close.tagName).toBe("BUTTON");
    expect(close.textContent).toBe("Close");
    close.click();
    expect(closed).toEqual(["md"]);

    /* ---- Widths: small < medium < large ---------------------------------- */

    const small = part('[data-testid="sm"]').getBoundingClientRect().width;
    const medium = dialog.getBoundingClientRect().width;
    const large = part('[data-testid="lg"]').getBoundingClientRect().width;
    expect(small).toBeLessThan(medium);
    expect(medium).toBeLessThan(large);
    expect(part('[data-testid="lg"]').contains(part('[data-testid="lg-save"]'))).toBe(true);
}, 120_000);

it("holds Modal tone treatments and the minimal (no icon / footer / close) form", async () => {
    const view = createRenderer();
    onTestFinished(() => view.destroy());

    view.render(
        () => (
            <Modal
                data-testid="danger"
                footer={
                    <>
                        <Button size="medium" variant="ghost">
                            Cancel
                        </Button>
                        <Button size="medium" variant="danger">
                            Delete run
                        </Button>
                    </>
                }
                icon="shield"
                onClose={() => {}}
                size="small"
                title="Delete agent run"
                tone="danger"
            >
                This permanently deletes the run and its transcript. This action cannot be undone.
            </Modal>
        ),
        { width: 480, height: 280, padding: 40 },
    );
    view.render(
        () => (
            <Modal data-testid="minimal" size="small" title="Saving changes">
                Your changes are being applied. This dialog closes automatically.
            </Modal>
        ),
        { width: 480, height: 220, padding: 40 },
    );
    await view.ready();
    await wait(200);

    /* ---- Danger tone: a stock AlertDialog with the icon in its media slot,
     * and no close control ---------------------------------------------------- */

    const danger = part('[data-testid="danger"]');
    expect(danger.dataset.slot).toBe("alert-dialog-content");
    expect(danger.getAttribute("role")).toBe("alertdialog");
    const media = part('[data-testid="danger"] [data-slot="alert-dialog-media"]');
    expect(media.querySelector("svg, [data-happy-desktop-ui='icon']")).not.toBeNull();
    expect(part('[data-testid="danger"] [data-slot="alert-dialog-title"]').textContent).toBe(
        "Delete agent run",
    );
    expect(danger.querySelector('[data-slot="dialog-close"]')).toBeNull();
    expect(danger.querySelector('[data-slot="alert-dialog-footer"]')).not.toBeNull();
    await dialogScreenshot(danger, "Modal.variants.test");

    /* ---- Minimal: title + body only ------------------------------------- */

    const minimal = part('[data-testid="minimal"]');
    expect(minimal.dataset.slot).toBe("dialog-content");
    expect(part('[data-testid="minimal"] [data-slot="dialog-title"]').textContent).toBe(
        "Saving changes",
    );
    expect(minimal.querySelector('[data-slot="dialog-close"]')).toBeNull();
    expect(minimal.querySelector('[data-slot="dialog-footer"]')).toBeNull();
    expect(minimal.textContent).toContain("Your changes are being applied.");
}, 120_000);
