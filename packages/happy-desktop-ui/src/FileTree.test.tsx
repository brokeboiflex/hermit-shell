import { expect, it } from "vitest";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles.css";
import { FileTree, type FileTreeNode } from "./FileTree";
import { createRenderer } from "./testing";

/*
 * FileTree is sidebar-11's stock SidebarMenu holding a tree: one treeitem row
 * per node in tree order, depth as an inset, a chevron on directories, the
 * file's family glyph, and the small git-status letter and diff stat. Git state
 * marks the status letter, not the name, except that a deleted file's name is
 * struck through because the row names something no longer there.
 */

const nodes: FileTreeNode[] = [
    {
        id: "src/",
        name: "src",
        kind: "directory",
        expanded: true,
        hasMore: true,
        children: [
            { id: "src/index.ts", name: "index.ts", kind: "file", gitStatus: "modified" },
            { id: "src/theme.css", name: "theme.css", kind: "file" },
            { id: "src/logo.png", name: "logo.png", kind: "file" },
            { id: "src/new.ts", name: "new.ts", kind: "file", gitStatus: "added" },
            { id: "src/old.ts", name: "old.ts", kind: "file", gitStatus: "deleted" },
        ],
    },
    { id: "docs/", name: "docs", kind: "directory", gitStatus: "ignored" },
    { id: "notes.md", name: "notes.md", kind: "file", gitStatus: "renamed" },
    { id: ".env", name: ".env", kind: "file", gitStatus: "untracked" },
    { id: "README.md", name: "README.md", kind: "file" },
];

/* `added` and `untracked` are one thing to a reader — the file is new — so both
   say N rather than asking which kind of new it was. */
const statusLetter: Record<string, string> = {
    "src/index.ts": "M",
    "src/new.ts": "N",
    "src/old.ts": "D",
    "notes.md": "R",
    ".env": "N",
    "docs/": "I",
};

it("lays out the rows in tree order with depth, disclosure, family, git state, and selection", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ width: "100%" }}>
                <FileTree
                    data-testid="tree"
                    nodes={nodes}
                    onLoadMore={() => {}}
                    onSelect={() => {}}
                    onToggle={() => {}}
                    selectedId="README.md"
                />
            </div>
        ),
        { width: 300, height: 360, padding: 16 },
    );
    await view.ready();

    const sel = (rest: string) => `[data-testid="tree"] ${rest}`;
    const row = (path: string) => view.$(sel(`[data-path="${CSS.escape(path)}"]`));
    const part = (path: string, name: string) =>
        view.container.querySelector<HTMLElement>(
            sel(`[data-path="${CSS.escape(path)}"] [data-happy-desktop-ui="file-tree-${name}"]`),
        );

    /* ---- The tree: rows in tree order, every one a treeitem of one height -- */
    expect(view.$(sel('[role="tree"]')).element.getAttribute("aria-label")).toBe("Files");
    const order = [
        "src/",
        "src/index.ts",
        "src/theme.css",
        "src/logo.png",
        "src/new.ts",
        "src/old.ts",
        "docs/",
        "notes.md",
        ".env",
        "README.md",
    ];
    const rows = [
        ...view.container.querySelectorAll<HTMLElement>(
            sel('[data-happy-desktop-ui="file-tree-row"]'),
        ),
    ];
    expect(rows.map((element) => element.dataset.path)).toEqual(order);
    const height = rows[0]!.getBoundingClientRect().height;
    for (const element of rows) {
        expect(element.getAttribute("role"), element.dataset.path).toBe("treeitem");
        expect(element.getBoundingClientRect().height, element.dataset.path).toBe(height);
    }
    // Depth is an inset on the row's frame: a child sits further in than its parent.
    const inset = (element: Element) =>
        Number.parseFloat(
            (element.closest('[data-happy-desktop-ui="file-tree-rows"] > *') as HTMLElement).style
                .paddingInlineStart || "0",
        );
    expect(inset(row("src/index.ts").element)).toBeGreaterThan(inset(row("src/").element));
    expect(inset(row("README.md").element)).toBe(inset(row("src/").element));
    expect(row("src/index.ts").element.getAttribute("aria-level")).toBe("2");
    expect(row("README.md").element.getAttribute("aria-level")).toBe("1");

    /* ---- Disclosure: directories say whether they are open; files have no chevron */
    expect(row("src/").element.getAttribute("aria-expanded")).toBe("true");
    expect(row("src/").element.getAttribute("data-expanded")).toBe("");
    expect(row("docs/").element.getAttribute("aria-expanded")).toBe("false");
    expect(part("src/", "chevron")?.getAttribute("aria-hidden")).toBe("true");
    expect(part("README.md", "chevron"), "files have no chevron").toBeNull();
    expect(row("README.md").element.getAttribute("aria-expanded")).toBeNull();

    /* ---- Family: each file's kind, from its name ---------------------------- */
    expect(row("src/theme.css").element.getAttribute("data-family")).toBe("style");
    expect(row("src/logo.png").element.getAttribute("data-family")).toBe("image");
    expect(row("src/index.ts").element.getAttribute("data-family")).toBe("code");
    const glyph = (path: string) =>
        row(path).element.querySelector("svg") ?? row(path).element.querySelector("img");
    for (const path of order) expect(glyph(path), `${path} glyph`).not.toBeNull();

    /* ---- Selection: the open file is the current row ----------------------- */
    expect(row("README.md").element.getAttribute("data-selected")).toBe("");
    expect(row("README.md").element.getAttribute("aria-current")).toBe("true");
    expect(row("src/theme.css").element.getAttribute("data-selected")).toBeNull();

    /* ---- Git state: the letter carries it; the name stays plain ------------ */
    for (const [path, letter] of Object.entries(statusLetter)) {
        const status = part(path, "status");
        expect(status?.textContent, `${path} letter`).toBe(letter);
        expect(status?.getAttribute("aria-label"), `${path} label`).toBeTruthy();
    }
    expect(part("README.md", "status")).toBeNull();
    // Changed names read like any other name.
    const plainColor = getComputedStyle(part("src/theme.css", "name")!).color;
    for (const path of ["src/index.ts", "src/new.ts", "notes.md", ".env"])
        expect(getComputedStyle(part(path, "name")!).color, `${path} name`).toBe(plainColor);
    // A deleted file's name is struck through; an ignored directory reads dimmer.
    expect(getComputedStyle(part("src/old.ts", "name")!).textDecorationLine).toBe("line-through");
    expect(row("docs/").element.getAttribute("data-status")).toBe("ignored");
    expect(getComputedStyle(part("docs/", "name")!).color).not.toBe(plainColor);

    /* ---- "Show more" is a row of the tree, under its directory ------------- */
    const more = view.$(sel('[data-happy-desktop-ui="file-tree-more"]'));
    expect(more.element.getAttribute("role")).toBe("treeitem");
    expect(more.element.textContent).toBe("Show more…");
    expect(more.element.getAttribute("aria-level")).toBe("2");
    expect((await more.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    window.scrollTo(0, 0);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await view.screenshot("FileTree.test");
}, 120_000);

it("prints a flat row's directory ahead of its name, eliding only the path", async () => {
    const view = createRenderer();
    const deep = "packages/happy-desktop-ui/src/pages/files/components/detail";
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ width: "440px" }}>
                    <FileTree
                        data-testid="flat"
                        nodes={[
                            {
                                id: `${deep}/FilePreviewHeader.tsx`,
                                name: "FilePreviewHeader.tsx",
                                directory: deep,
                                kind: "file",
                                gitStatus: "modified",
                                addedLines: 42,
                                deletedLines: 7,
                            },
                            { id: "README.md", name: "README.md", kind: "file" },
                        ]}
                    />
                </div>
                <div style={{ width: "200px" }}>
                    <FileTree
                        data-testid="narrow"
                        nodes={[
                            {
                                id: `${deep}/FilePreviewHeader.tsx`,
                                name: "FilePreviewHeader.tsx",
                                directory: deep,
                                kind: "file",
                                gitStatus: "modified",
                                addedLines: 42,
                                deletedLines: 7,
                            },
                        ]}
                    />
                </div>
            </div>
        ),
        { width: 480, height: 180, padding: 16 },
    );
    await view.ready();

    const part = (id: string, name: string) =>
        view.$(`[data-testid="${id}"] [data-happy-desktop-ui="file-tree-${name}"]`);

    const label = part("flat", "label");
    expect(label.element.textContent).toBe(`${deep}/FilePreviewHeader.tsx`);
    const path = part("flat", "path");
    const name = part("flat", "name");
    expect(path.bounds().x).toBeLessThan(name.bounds().x);
    // The path reads dimmer than the name.
    expect(path.computedStyle("color")).not.toBe(name.computedStyle("color"));
    expect(path.element.getAttribute("title")).toBe(deep);

    /* The path elides in its middle: its leading run gives way, its last
       segment survives whole, and the file name never loses a character. */
    const [head, tail] = [...path.element.children] as HTMLElement[];
    expect(head!.scrollWidth).toBeGreaterThan(head!.clientWidth);
    expect(tail!.scrollWidth).toBe(tail!.clientWidth);
    expect(tail!.textContent).toBe("/detail/");
    const nameText = name.element.firstElementChild as HTMLElement;
    expect(nameText.scrollWidth).toBe(nameText.clientWidth);

    /* Narrower still: the path never prints on top of the name. */
    const narrowPath = part("narrow", "path");
    const narrowName = part("narrow", "name");
    expect(narrowPath.bounds().x + narrowPath.bounds().width).toBeLessThanOrEqual(
        narrowName.bounds().x + 0.5,
    );

    /* Both sides of the per-file stat, told apart. */
    const added = part("flat", "insertions");
    const deleted = part("flat", "deletions");
    expect(added.element.textContent).toBe("+42");
    expect(deleted.element.textContent).toBe("−7");
    expect(added.computedStyle("color")).not.toBe(deleted.computedStyle("color"));

    /* A row with no directory prints only its name — no empty path box. */
    expect(
        document.querySelectorAll('[data-testid="flat"] [data-happy-desktop-ui="file-tree-path"]')
            .length,
    ).toBe(1);

    window.scrollTo(0, 0);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await view.screenshot("FileTree.path");
}, 120_000);

it("routes selection, disclosure, and paging callbacks, and renders loading/empty states", async () => {
    const selected: string[] = [];
    const toggled: string[] = [];
    const paged: string[] = [];
    const view = createRenderer();

    view.render(
        () => (
            <div style={{ width: "100%" }}>
                <FileTree
                    data-testid="live"
                    nodes={nodes}
                    onLoadMore={(id) => paged.push(id)}
                    onSelect={(id) => selected.push(id)}
                    onToggle={(id) => toggled.push(id)}
                />
                <FileTree data-testid="busy" loading nodes={[]} />
                <FileTree data-testid="empty" nodes={[]} />
                <FileTree
                    data-testid="collapsed"
                    nodes={[
                        {
                            id: "pkg/",
                            name: "pkg",
                            kind: "directory",
                            expanded: true,
                            loading: true,
                        },
                    ]}
                />
            </div>
        ),
        { width: 300, height: 560, padding: 16 },
    );
    await view.ready();

    const at = (testid: string, rest = "") => `[data-testid="${testid}"] ${rest}`;

    /* Clicking a file row selects it; clicking a directory row toggles it; the
       "Show more" row pages — each reports the node id, nothing else. */
    (view.$(at("live", '[data-path="README.md"]')).element as HTMLElement).click();
    (view.$(at("live", '[data-path="docs/"]')).element as HTMLElement).click();
    (view.$(at("live", '[data-happy-desktop-ui="file-tree-more"]')).element as HTMLElement).click();
    expect(selected).toEqual(["README.md"]);
    expect(toggled).toEqual(["docs/"]);
    expect(paged).toEqual(["src/"]);

    /* A directory is not something a caller can open: its click discloses it
       and is never reported as a selection. */
    (view.$(at("live", '[data-path="src/"]')).element as HTMLElement).click();
    expect(selected).toEqual(["README.md"]);
    expect(toggled).toEqual(["docs/", "src/"]);

    /* Whole-tree loading says so to a reader; empty says there is nothing. */
    const busy = view.$(at("busy", '[data-happy-desktop-ui="file-tree-status-line"]'));
    expect(busy.element.getAttribute("aria-busy")).toBe("true");
    expect(busy.element.querySelector('[role="status"]')?.textContent).toBe("Loading files…");
    expect(
        view.$(at("empty", '[data-happy-desktop-ui="file-tree-empty"]')).element.textContent,
    ).toBe("No files to show.");

    /* A directory mid-fetch shows its own loading placeholder in place of children. */
    const nested = view.$(at("collapsed", '[data-happy-desktop-ui="file-tree-loading"]'));
    expect(nested.element.textContent).toBe("Loading…");
    // It sits one level in, as the children it stands for would.
    const frameInset = (element: Element) =>
        Number.parseFloat(
            (element.closest('[data-happy-desktop-ui="file-tree-rows"] > *') as HTMLElement | null)
                ?.style.paddingInlineStart || "0",
        );
    expect(frameInset(nested.element)).toBeGreaterThan(
        frameInset(view.$(at("collapsed", '[data-path="pkg/"]')).element),
    );

    window.scrollTo(0, 0);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await view.screenshot("FileTree.states");
}, 120_000);
