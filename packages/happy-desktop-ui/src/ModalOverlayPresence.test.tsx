import { useState } from "react";
import { flushSync } from "react-dom";
import { expect, it, onTestFinished } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles.css";
import { CommandPalette } from "./CommandPalette";
import { CommandPaletteResults } from "./CommandPaletteResults";
import { ModalOverlay, ModalOverlayPresence } from "./ModalOverlay";
import { createRenderer } from "./testing";

/*
 * The ⌘K palette arrives and leaves through shadcn's stock CommandDialog
 * rather than cutting in and out. It is mounted through its exit and gone
 * after it; its input has focus from the first frame; and a leaving palette
 * opened again turns round as the same card.
 */

const SECTIONS = [
    {
        id: "recent",
        caption: "Recent",
        rows: [
            { kind: "command" as const, id: "plan", icon: "doc" as const, title: "Launch plan" },
        ],
    },
];

let openSet: (open: boolean) => void = () => {};

function Fixture() {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    openSet = (next) => {
        if (next) setQuery("");
        setOpen(next);
    };
    return (
        <div style={{ height: "600px", position: "relative", width: "900px" }}>
            <button data-testid="opener" type="button">
                Search
            </button>
            <ModalOverlayPresence open={open}>
                <ModalOverlay
                    backdrop="soft"
                    data-testid="overlay"
                    onDismiss={() => setOpen(false)}
                    placement="top"
                    style={{ position: "absolute" }}
                >
                    <CommandPalette
                        data-testid="card"
                        onClose={() => setOpen(false)}
                        onQueryChange={setQuery}
                        query={query}
                    >
                        <CommandPaletteResults activeIndex={0} sections={SECTIONS} />
                    </CommandPalette>
                </ModalOverlay>
            </ModalOverlayPresence>
        </div>
    );
}

/* The stock dialog's backdrop and popup, portalled to the document body. */
const overlay = () => document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]');
const popup = () => document.querySelector<HTMLElement>('[data-slot="dialog-content"]');
const card = () => document.querySelector<HTMLElement>('[data-testid="card"]');
const input = () =>
    document.querySelector<HTMLInputElement>('[data-happy-desktop-ui="command-palette-input"]');
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Resolves once the overlay is gone, failing if that takes longer than `ms`. */
async function goneWithin(ms: number) {
    const started = performance.now();
    while (overlay() !== null) {
        if (performance.now() - started > ms)
            throw new Error(`overlay still mounted after ${ms}ms`);
        await frame();
    }
}

async function render() {
    const view = createRenderer();
    onTestFinished(() => view.destroy());
    view.render(Fixture, { width: 900, height: 600 });
    await view.ready();
    const opener = document.querySelector<HTMLButtonElement>('[data-testid="opener"]')!;
    opener.focus();
    return { view, opener };
}

it("arrives with focus on its first frame, stays mounted while it leaves, then goes", async () => {
    const { opener } = await render();
    expect(overlay()).toBeNull();

    flushSync(() => openSet(true));
    // Before any frame is painted the input already has focus.
    expect(document.activeElement).toBe(input());
    expect(popup()?.hasAttribute("data-open")).toBe(true);
    // Typing is never held up by the entrance.
    await userEvent.keyboard("pl");
    expect(input()!.value).toBe("pl");
    await wait(250);
    expect(getComputedStyle(popup()!).opacity).toBe("1");

    const leaving = popup()!;
    flushSync(() => openSet(false));
    // Still there and leaving; focus is already back.
    expect(popup()).toBe(leaving);
    expect(document.activeElement).toBe(opener);
    // It shows the list the reader left, not another, while it goes.
    expect(input()!.value).toBe("pl");
    await frame();
    expect(popup()).toBe(leaving);
    expect(leaving.hasAttribute("data-closed")).toBe(true);
    await goneWithin(500);
    expect(document.activeElement).toBe(opener);
});

it("turns round as the same card when opened again while it is leaving", async () => {
    await render();
    flushSync(() => openSet(true));
    await wait(250);
    const first = popup()!;
    const firstCard = card()!;

    flushSync(() => openSet(false));
    await frame();
    // Caught on its way out: still there.
    expect(popup()).toBe(first);
    expect(first.hasAttribute("data-closed")).toBe(true);
    flushSync(() => openSet(true));
    // No second mount: the same nodes come back.
    expect(popup()).toBe(first);
    expect(card()).toBe(firstCard);
    expect(document.activeElement).toBe(input());
    // The exit that was called off never takes it down.
    await wait(400);
    expect(popup()).toBe(first);
    expect(first.hasAttribute("data-open")).toBe(true);
    expect(getComputedStyle(first).opacity).toBe("1");
});

it("is never left standing by rapid opening and closing", async () => {
    await render();
    for (let round = 0; round < 9; round += 1) {
        flushSync(() => openSet(round % 2 === 0));
        await wait(round * 7);
    }
    // Nine flips end open.
    await wait(400);
    expect(popup()?.hasAttribute("data-open")).toBe(true);
    expect(document.activeElement).toBe(input());
    for (let round = 0; round < 9; round += 1) {
        flushSync(() => openSet(round % 2 === 1));
        await wait(round * 5);
    }
    // Nine more, starting with a close, end closed, and it goes.
    await goneWithin(500);
});
