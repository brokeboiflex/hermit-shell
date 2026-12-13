import { useReducer, useState } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles.css";
import { CommandPalette } from "./CommandPalette";
import { CommandPaletteResults, type CommandPaletteResultsSection } from "./CommandPaletteResults";
import { FormRow } from "./FormRow";
import { commandShortcut } from "./keyboardShortcut";
import { Switch } from "./Switch";
import { SearchResults, type SearchResultGroup } from "./SearchResults";
import { createRenderer, RenderedElement } from "./testing";

const shortGroups: SearchResultGroup[] = [
    {
        type: "channel",
        results: [
            { id: "calm-design", title: "calm-design", meta: "Relay palette review" },
            { id: "launch-room", title: "launch-room", meta: "Release coordination" },
        ],
    },
];

const overflowGroups: SearchResultGroup[] = (["channel", "user", "message", "file"] as const).map(
    (type) => ({
        type,
        results: Array.from({ length: 5 }, (_, index) => ({
            id: `${type}-${index + 1}`,
            title: `${type} result ${index + 1} for calm`,
            meta: `Workspace match ${index + 1}`,
        })),
    }),
);

/** Every rendered element a selector matches, in document order. */
function all(view: ReturnType<typeof createRenderer>, selector: string) {
    return [...view.container.querySelectorAll<HTMLElement>(selector)].map(
        (element) =>
            new RenderedElement(
                element,
                element.closest<HTMLElement>("[data-gym-surface]") ?? view.container,
            ),
    );
}

/** The words of a footer hint: its text, after its keys. */
function hintLabel(hint: Element) {
    return [...hint.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join("")
        .trim();
}

/** The parts of one palette card, by the stock slot each one is. */
function paletteParts(view: ReturnType<typeof createRenderer>, id: string) {
    const card = view.$(`[data-testid="${id}"]`);
    const slot = (name: string) =>
        card.element.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;
    return {
        card,
        field: slot("command-input-wrapper"),
        list: slot("command-list"),
        footer: card.element.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="command-palette-footer"]',
        )!,
    };
}

function frame() {
    return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

it("lays out the field, the scrolling results, and a footer of keys for a long list", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <CommandPalette
                autoFocus={false}
                data-testid="cp"
                onClose={() => {}}
                onQueryChange={() => {}}
                onSelectionCommit={() => {}}
                onSelectionMove={() => {}}
                placeholder="Search Happy Place…"
                query="calm"
            >
                <SearchResults groups={overflowGroups} query="calm" variant="flush" />
            </CommandPalette>
        ),
        { width: 640, height: 461 },
    );
    await view.ready();

    const { card, field, list, footer } = paletteParts(view, "cp");
    expect(card.element.getAttribute("data-slot")).toBe("command");
    // The card takes its host's width and never grows past its height.
    expect(card.bounds().width).toBe(640);
    expect(card.bounds().height).toBeLessThanOrEqual(461);

    const input = view.$('[data-testid="cp"] [data-happy-desktop-ui="command-palette-input"]');
    expect(input.element.tagName).toBe("INPUT");
    expect((input.element as HTMLInputElement).value).toBe("calm");
    expect(input.element.getAttribute("placeholder")).toBe("Search Happy Place…");
    expect(input.element.getAttribute("aria-label")).toBe("Search Happy Place…");
    expect((await input.visibleMetrics()).pixelCount).toBeGreaterThan(0);
    // Nothing in the field but the field: Escape and the footer close it.
    expect(field.querySelector("button")).toBeNull();
    expect(field.contains(input.element)).toBe(true);

    // Field, then the results, then the footer, top to bottom.
    expect(list.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        field.getBoundingClientRect().bottom,
    );
    expect(footer.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        list.getBoundingClientRect().bottom,
    );
    // The long list scrolls inside its own scrollport.
    expect(getComputedStyle(list).overflowY).toBe("auto");
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);

    // The footer is a picture of the keys, so it is not read out.
    expect(footer.getAttribute("aria-hidden")).toBe("true");
    const hints = [...footer.querySelectorAll('[data-happy-desktop-ui="command-palette-hint"]')];
    expect(hints.map(hintLabel)).toEqual(["Navigate", "Open", "Close"]);
    // Every key sits on the footer's centre line and paints.
    const footerBox = footer.getBoundingClientRect();
    for (const element of footer.querySelectorAll('[data-slot="kbd"]')) {
        const key = element.getBoundingClientRect();
        expect(
            Math.abs(key.top + key.height / 2 - (footerBox.top + footerBox.height / 2)),
        ).toBeLessThanOrEqual(1);
        expect(
            (await new RenderedElement(element, view.container).visibleMetrics()).pixelCount,
        ).toBeGreaterThan(0);
    }

    await view.screenshot("CommandPalette.test");
}, 120_000);

it("fits a short list and nothing found, with the field and the footer where they always are", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div>
                <CommandPalette
                    autoFocus={false}
                    data-testid="short"
                    onClose={() => {}}
                    onQueryChange={() => {}}
                    query="calm"
                >
                    <SearchResults groups={shortGroups} query="calm" variant="flush" />
                </CommandPalette>
            </div>
        ),
        { width: 640, height: 461 },
    );
    view.render(
        () => (
            <div>
                <CommandPalette
                    autoFocus={false}
                    data-testid="none"
                    onClose={() => {}}
                    onQueryChange={() => {}}
                    query="cobalt"
                >
                    <CommandPaletteResults
                        activeIndex={0}
                        emptyDescription="Try a different search."
                        emptyLabel="No results"
                        sections={[]}
                    />
                </CommandPalette>
            </div>
        ),
        { width: 640, height: 461 },
    );
    view.render(
        () => (
            <div>
                <CommandPalette
                    autoFocus={false}
                    data-testid="long"
                    onClose={() => {}}
                    onQueryChange={() => {}}
                    query="calm"
                >
                    <SearchResults groups={overflowGroups} query="calm" variant="flush" />
                </CommandPalette>
            </div>
        ),
        { width: 640, height: 461 },
    );
    await view.ready();

    /* Hosted the way the stock CommandDialog hosts it, the card follows its
       rows: the list caps a long one. */
    const long = paletteParts(view, "long");
    for (const id of ["short", "none"]) {
        const { card, field, list, footer } = paletteParts(view, id);
        // No blank band under the rows: the results are exactly their content,
        // and the card follows them, shorter than a long list's.
        expect(list.scrollHeight).toBe(list.clientHeight);
        expect(card.bounds().height).toBeLessThan(long.card.bounds().height);
        // The field and the footer are where, and as tall as, they always are.
        expect(field.getBoundingClientRect().top - card.element.getBoundingClientRect().top).toBe(
            long.field.getBoundingClientRect().top - long.card.element.getBoundingClientRect().top,
        );
        expect(field.getBoundingClientRect().height).toBe(
            long.field.getBoundingClientRect().height,
        );
        expect(footer.getBoundingClientRect().height).toBe(
            long.footer.getBoundingClientRect().height,
        );
        expect(
            card.element.getBoundingClientRect().bottom - footer.getBoundingClientRect().bottom,
        ).toBe(
            long.card.element.getBoundingClientRect().bottom -
                long.footer.getBoundingClientRect().bottom,
        );
    }
    // Nothing found says so, and what to try instead.
    const empty = view.$(
        '[data-testid="none"] [data-happy-desktop-ui="command-palette-results-empty"]',
    );
    expect(empty.element.textContent).toBe("No resultsTry a different search.");

    await view.screenshot("CommandPalette.fit.test");
}, 120_000);

it("names only the keys its owner reads: Escape alone for a palette without a list", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <CommandPalette autoFocus={false} onClose={() => {}} onQueryChange={() => {}} query="">
                <SearchResults groups={shortGroups} variant="flush" />
            </CommandPalette>
        ),
        { width: 640, height: 461 },
    );
    await view.ready();
    expect(
        [...view.container.querySelectorAll('[data-happy-desktop-ui="command-palette-hint"]')].map(
            hintLabel,
        ),
    ).toEqual(["Close"]);
});

it("shrinks in a short host and keeps the highlighted row visible at both extremes", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div
                data-testid="short-host"
                style={{ display: "flex", height: "240px", width: "640px" }}
            >
                <CommandPalette
                    autoFocus={false}
                    data-testid="constrained"
                    onClose={() => {}}
                    onQueryChange={() => {}}
                    query="calm"
                >
                    <SearchResults groups={overflowGroups} query="calm" variant="flush" />
                </CommandPalette>
            </div>
        ),
        { width: 640, height: 240 },
    );
    /* The palette's owner names the highlighted row (it reads the arrow keys
       from the field), and the results bring that row into view. */
    const longSections: CommandPaletteResultsSection[] = overflowGroups.map((group) => ({
        id: group.type,
        caption: group.type,
        rows: group.results.map((result) => ({
            kind: "command" as const,
            id: result.id,
            icon: "chat" as const,
            meta: result.meta,
            // The fixture's titles are plain strings.
            title: typeof result.title === "string" ? result.title : result.id,
        })),
    }));
    const longRows = longSections.flatMap((section) => section.rows);
    let highlight: (id: string) => void = () => {};
    function HighlightFixture() {
        const [activeId, setActiveId] = useState("channel-1");
        highlight = setActiveId;
        return (
            <div>
                <CommandPalette
                    activeId={activeId}
                    autoFocus={false}
                    data-testid="overflow"
                    onClose={() => {}}
                    onQueryChange={() => {}}
                    onSelectionMove={() => {}}
                    query="calm"
                >
                    <CommandPaletteResults
                        activeIndex={longRows.findIndex((row) => row.id === activeId)}
                        sections={longSections}
                    />
                </CommandPalette>
            </div>
        );
    }
    view.render(HighlightFixture, { width: 640, height: 461 });
    await view.ready();

    // In a short host the card keeps to the host; the field and the footer
    // keep their heights and the results give way.
    const constrained = paletteParts(view, "constrained");
    const overflow = paletteParts(view, "overflow");
    expect(constrained.card.bounds().height).toBeLessThanOrEqual(240);
    expect(constrained.field.getBoundingClientRect().height).toBe(
        overflow.field.getBoundingClientRect().height,
    );
    expect(constrained.footer.getBoundingClientRect().height).toBe(
        overflow.footer.getBoundingClientRect().height,
    );
    expect(constrained.list.clientHeight).toBeLessThan(overflow.list.clientHeight);
    expect(constrained.footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        constrained.card.element.getBoundingClientRect().bottom,
    );

    // The highlight is drawn on the row the owner names, and that row is
    // brought into the scrollport wherever it is.
    const list = overflow.list;
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    const visible = (id: string) => {
        const row = view
            .$(`[data-testid="overflow"] [data-row-id="${id}"]`)
            .element.getBoundingClientRect();
        const port = list.getBoundingClientRect();
        return row.top >= port.top - 0.5 && row.bottom <= port.bottom + 0.5;
    };
    const selected = (id: string) =>
        view
            .$(`[data-testid="overflow"] [data-row-id="${id}"]`)
            .element.getAttribute("aria-selected");
    expect(selected("channel-1")).toBe("true");
    expect(visible("channel-1")).toBe(true);
    flushSync(() => highlight("file-5"));
    await expect.poll(() => selected("file-5")).toBe("true");
    await expect.poll(() => visible("file-5")).toBe(true);
    expect(list.scrollTop).toBeGreaterThan(0);
    flushSync(() => highlight("channel-1"));
    await expect.poll(() => visible("channel-1")).toBe(true);
    expect(visible("file-5")).toBe(false);

    await view.screenshot("CommandPalette.overflow.test");
}, 120_000);

it("preserves the exact card, field, and input nodes across result-content swaps", async () => {
    const view = createRenderer();
    function SwappingFixture() {
        const [overflowing, toggle] = useReducer((value) => !value, false);
        return (
            <>
                <button data-testid="swap" onClick={toggle} type="button">
                    Swap results
                </button>
                <div>
                    <CommandPalette
                        autoFocus={false}
                        data-testid="identity"
                        onClose={() => {}}
                        onQueryChange={() => {}}
                        query="calm"
                    >
                        <SearchResults
                            groups={overflowing ? overflowGroups : shortGroups}
                            query="calm"
                            variant="flush"
                        />
                    </CommandPalette>
                </div>
            </>
        );
    }
    view.render(SwappingFixture, { width: 680, height: 540, padding: 20 });
    await view.ready();

    const before = paletteParts(view, "identity");
    const card = before.card.element;
    const field = before.field;
    const input = view.$('[data-testid="identity"] [data-happy-desktop-ui="command-palette-input"]')
        .element as HTMLInputElement;
    input.focus();
    input.setSelectionRange(1, 4);
    const fieldBefore = field.getBoundingClientRect().toJSON();
    const shortHeight = before.card.bounds().height;
    // The swap is pressed without taking focus from the field, as a result
    // arriving does.
    (view.$('[data-testid="swap"]').element as HTMLButtonElement).click();
    input.focus();
    await frame();
    // The longer list grows the card downward; the field stays put.
    const after = paletteParts(view, "identity");
    expect(after.field.getBoundingClientRect().toJSON()).toEqual(fieldBefore);
    expect(after.card.bounds().height).toBeGreaterThan(shortHeight);

    expect(after.card.element).toBe(card);
    expect(after.field).toBe(field);
    expect(
        view.$('[data-testid="identity"] [data-happy-desktop-ui="command-palette-input"]').element,
    ).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.selectionStart).toBe(1);
    expect(input.selectionEnd).toBe(4);
    expect(view.container.querySelector('[data-item-id="file-5"]')).toBeTruthy();
});

it("focuses its input on open, caret after the query, and returns focus to the opener on close", async () => {
    const view = createRenderer();
    function PaletteFixture() {
        const [open, setOpen] = useState(false);
        return (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <button data-testid="trigger" onClick={() => setOpen(true)} type="button">
                    Open palette
                </button>
                {open ? (
                    <CommandPalette
                        onClose={() => setOpen(false)}
                        onQueryChange={() => {}}
                        query="seed"
                    >
                        <SearchResults groups={shortGroups} query="seed" variant="flush" />
                    </CommandPalette>
                ) : null}
            </div>
        );
    }
    view.render(PaletteFixture, { width: 720, height: 520, padding: 24 });
    await view.ready();
    const trigger = view.$('[data-testid="trigger"]').element as HTMLButtonElement;
    trigger.focus();
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    await frame();
    const input = view.$('[data-happy-desktop-ui="command-palette-input"]')
        .element as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    // The query reads as typed: nothing selected, the caret after it.
    expect(input.selectionStart).toBe("seed".length);
    expect(input.selectionEnd).toBe("seed".length);
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
    await frame();
    expect(
        view.container.querySelector('[data-happy-desktop-ui="command-palette-input"]'),
    ).toBeNull();
    expect(document.activeElement).toBe(trigger);
});

it("keeps composition input safe and closes only on a committed Escape", async () => {
    const view = createRenderer();
    const changes: string[] = [];
    const closed: number[] = [];
    view.render(
        () => (
            <CommandPalette
                autoFocus={false}
                onClose={() => closed.push(1)}
                onQueryChange={(value) => changes.push(value)}
                query=""
            >
                <SearchResults groups={shortGroups} variant="flush" />
            </CommandPalette>
        ),
        { width: 640, height: 461 },
    );
    await view.ready();
    const input = view.$('[data-happy-desktop-ui="command-palette-input"]')
        .element as HTMLInputElement;
    input.value = "rel";
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    expect(changes).toEqual(["rel"]);
    input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    input.value = "に";
    input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
    input.value = "にほん";
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    expect(changes).toEqual(["rel"]);
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
    expect(closed).toEqual([]);
    input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    expect(changes).toEqual(["rel"]);
    input.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: false }));
    expect(changes).toEqual(["rel", "にほん"]);
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" }));
    expect(closed).toEqual([1]);
});

it("closes on ⌘K again from anywhere in the card", async () => {
    const view = createRenderer();
    const closed: number[] = [];
    view.render(
        () => (
            <CommandPalette
                autoFocus={false}
                onClose={() => closed.push(1)}
                onQueryChange={() => {}}
                query="x"
            >
                <SearchResults groups={shortGroups} query="x" variant="flush" />
            </CommandPalette>
        ),
        { width: 640, height: 461 },
    );
    await view.ready();
    const chord = commandShortcut("k").modifier === "Meta" ? { metaKey: true } : { ctrlKey: true };
    view.$('[data-happy-desktop-ui="command-palette-input"]').element.dispatchEvent(
        new KeyboardEvent("keydown", {
            bubbles: true,
            cancelable: true,
            code: "KeyK",
            key: "k",
            ...chord,
        }),
    );
    expect(closed).toEqual([1]);
});

const mixedSections: CommandPaletteResultsSection[] = [
    {
        id: "recent",
        caption: "Recent",
        rows: [
            { kind: "command", id: "task", icon: "tasks", meta: "Task", title: "Fix Cmd K search" },
        ],
    },
    {
        id: "actions",
        caption: "Actions",
        rows: [
            {
                kind: "command",
                id: "sidebar",
                icon: "sidebar-collapse",
                shortcut: commandShortcut("b"),
                title: "Hide sidebar",
            },
        ],
    },
    {
        id: "settings",
        caption: "Settings",
        rows: [
            {
                kind: "control",
                id: "shimmer",
                icon: "zap",
                label: "Shimmer active titles",
                description: "Animates running session, project, and workspace names",
                control: (
                    <FormRow
                        control={
                            <Switch
                                aria-label="Shimmer active titles"
                                checked
                                onChange={() => {}}
                                size="small"
                            />
                        }
                        density="compact"
                        description="Animates running session, project, and workspace names"
                        label="Shimmer active titles"
                    />
                ),
            },
        ],
    },
];

it("draws command rows as one compact line — title, then its muted secondary text — beside taller settings rows", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <CommandPalette autoFocus={false} onClose={() => {}} onQueryChange={() => {}} query="">
                <CommandPaletteResults
                    activeIndex={0}
                    sections={[
                        ...mixedSections,
                        {
                            id: "long",
                            caption: "Long",
                            rows: [
                                {
                                    kind: "command",
                                    id: "long",
                                    icon: "chat",
                                    meta: "~/Developer/a-very-long-folder-name/that-keeps-going/and-going",
                                    shortcut: commandShortcut("9"),
                                    title: "A very long chat title that cannot possibly fit on one line of the palette, however wide the card is drawn, because it keeps going",
                                },
                            ],
                        },
                    ]}
                />
            </CommandPalette>
        ),
        { width: 640, height: 461 },
    );
    await view.ready();

    const row = (id: string) =>
        view.$(`[data-happy-desktop-ui="command-palette-results-row"][data-row-id="${id}"]`);
    const part = (id: string, name: string) =>
        view.$(`[data-row-id="${id}"] [data-happy-desktop-ui="command-palette-results-${name}"]`);
    // Command rows are one line each, all one height; the settings row keeps
    // its label over its description and is taller.
    const heights = [row("task"), row("sidebar"), row("long")].map((r) => r.bounds().height);
    expect(new Set(heights).size).toBe(1);
    expect(row("shimmer").bounds().height).toBeGreaterThan(heights[0]!);

    // The secondary text follows the title on its line.
    const title = part("task", "title");
    const meta = part("task", "meta");
    expect(Math.abs(meta.bounds().y - title.bounds().y)).toBeLessThan(1);
    expect(meta.bounds().x).toBeGreaterThan(title.bounds().x + title.bounds().width);
    expect(meta.element.textContent).toBe("Task");
    // Muted, as the settings row's description is.
    expect(meta.computedStyle("color")).toBe(
        view
            .$('[data-row-id="shimmer"] [data-happy-desktop-ui="form-row-description"]')
            .computedStyle("color"),
    );
    expect(meta.computedStyle("color")).not.toBe(title.computedStyle("color"));
    // Captions head their sections.
    expect(
        [...view.container.querySelectorAll("[cmdk-group-heading]")].map((h) => h.textContent),
    ).toEqual(["Recent", "Actions", "Settings", "Long"]);
    // The highlighted row is the one the owner named.
    expect(row("task").element.hasAttribute("data-active")).toBe(true);
    expect(row("sidebar").element.hasAttribute("data-active")).toBe(false);

    // A long row truncates on its one line and keeps its shortcut inside the row.
    const longRow = row("long").element.getBoundingClientRect();
    const longTitle = part("long", "title");
    const cap = view
        .$('[data-row-id="long"] [data-slot="command-shortcut"]')
        .element.getBoundingClientRect();
    expect((longTitle.element as HTMLElement).scrollWidth).toBeGreaterThan(
        (longTitle.element as HTMLElement).clientWidth,
    );
    expect(longTitle.computedStyles(["text-overflow", "white-space"])).toEqual({
        "text-overflow": "ellipsis",
        "white-space": "nowrap",
    });
    expect(longTitle.element.getBoundingClientRect().right).toBeLessThanOrEqual(cap.left);
    expect(cap.right).toBeLessThanOrEqual(longRow.right);

    // The action wears the chord that does the same outside the palette.
    expect(row("sidebar").element.getAttribute("aria-keyshortcuts")).toBe(
        commandShortcut("b").aria,
    );
});

it("wears the sidebar's marks: an agent's tile, the tasks glyph in a task's", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <CommandPalette autoFocus={false} onClose={() => {}} onQueryChange={() => {}} query="">
                <CommandPaletteResults
                    activeIndex={0}
                    sections={[
                        {
                            id: "recent",
                            caption: "Recent",
                            rows: [
                                {
                                    kind: "command",
                                    id: "chat",
                                    icon: "chat",
                                    meta: "search-infra",
                                    title: "Index rebuild",
                                },
                                {
                                    kind: "command",
                                    id: "bot",
                                    avatar: { initials: "H", tone: "violet", type: "agent" },
                                    meta: "Bot",
                                    title: "Happy",
                                },
                                {
                                    kind: "command",
                                    id: "release",
                                    avatar: { icon: "tasks", initials: "", type: "agent" },
                                    meta: "Task",
                                    title: "Release desktop",
                                },
                            ],
                        },
                    ]}
                />
            </CommandPalette>
        ),
        { width: 640, height: 461 },
    );
    await view.ready();

    const titleX = (id: string) =>
        view
            .$(`[data-row-id="${id}"] [data-happy-desktop-ui="command-palette-results-title"]`)
            .bounds().x;
    const chatRow = view.$(
        '[data-happy-desktop-ui="command-palette-results-row"][data-row-id="chat"]',
    );
    for (const id of ["bot", "release"]) {
        const row = view.$(
            `[data-happy-desktop-ui="command-palette-results-row"][data-row-id="${id}"]`,
        );
        const avatar = view.$(`[data-row-id="${id}"] [data-happy-desktop-ui="avatar"]`);
        // A face keeps the row the height a glyph's row is.
        expect(row.bounds().height).toBe(chatRow.bounds().height);
        expect(avatar.element.getAttribute("data-type")).toBe("agent");
        // A mark keeps the words on the same column as a plain glyph does.
        expect(titleX(id)).toBe(titleX("chat"));
    }
    expect(
        view.$('[data-row-id="release"] [data-happy-desktop-ui="avatar-glyph"]').element,
    ).toBeTruthy();
});

it("opens a numbered result from ⌘1…⌘9 and keeps the chord from the window", async () => {
    const committed: number[] = [];
    const reachedWindow: string[] = [];
    const onWindowKeyDown = (event: KeyboardEvent) => {
        if (!event.defaultPrevented) reachedWindow.push(event.key);
    };
    window.addEventListener("keydown", onWindowKeyDown);
    try {
        const view = createRenderer();
        view.render(
            () => (
                <CommandPalette
                    onClose={() => {}}
                    onNumberCommit={(number) => committed.push(number)}
                    onQueryChange={() => {}}
                    query=""
                >
                    <CommandPaletteResults activeIndex={0} sections={mixedSections} />
                </CommandPalette>
            ),
            { width: 640, height: 461 },
        );
        await view.ready();
        const input = view.$('[data-happy-desktop-ui="command-palette-input"]')
            .element as HTMLInputElement;
        const press = (key: string, modifiers: KeyboardEventInit = {}) =>
            input.dispatchEvent(
                new KeyboardEvent("keydown", {
                    bubbles: true,
                    cancelable: true,
                    code: /^[0-9]$/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`,
                    key,
                    ...modifiers,
                }),
            );
        const chord =
            commandShortcut("1").modifier === "Meta" ? { metaKey: true } : { ctrlKey: true };
        press("1", chord);
        press("9", chord);
        // A digit typed without the chord is a search, and the chord with the
        // other modifier is not the palette's.
        press("3");
        press("3", { ...chord, shiftKey: true });
        expect(committed).toEqual([1, 9]);
        expect(reachedWindow).toEqual(["3", "3"]);
    } finally {
        window.removeEventListener("keydown", onWindowKeyDown);
    }
});
