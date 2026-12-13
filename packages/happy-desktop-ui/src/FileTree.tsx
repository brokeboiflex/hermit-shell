import {
    ChevronRightIcon,
    FileArchiveIcon,
    FileBracesIcon,
    FileCodeIcon,
    FileCogIcon,
    FileIcon,
    FileImageIcon,
    FileKeyIcon,
    FileMusicIcon,
    FileTerminalIcon,
    FileTextIcon,
    FileTypeIcon,
    FileVideoCameraIcon,
    FolderIcon,
    FolderOpenIcon,
    MoreHorizontalIcon,
    type LucideIcon,
} from "lucide-react";
import {
    useCallback,
    useContext,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type ReactNode,
} from "react";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { partitionComponentProps } from "./componentProps";
import { Badge } from "./components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader } from "./components/ui/empty";
import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSkeleton,
    SidebarProvider,
} from "./components/ui/sidebar";
import { compactCount, changeCountLabel } from "./countText";
import { ContextMenu } from "./ContextMenu";
import { FileRevealContext } from "./LinkContextMenu";
import { cn } from "./lib/utils";
import type { MenuItem } from "./Menu";
import { fileTreeRowModel, type FileTreeRow } from "./fileTreeRows";
import { ScrollArea } from "./Scrollbar";
/** Git working-tree state of a file, mirrored from the workspace API. */
export type FileTreeGitStatus =
    | "added"
    | "deleted"
    | "ignored"
    | "modified"
    | "renamed"
    | "untracked";
/**
 * One entry in the tree. Directories carry `children` (materialized on expand)
 * and disclosure/paging flags; files are leaves. A section is a top-level
 * heading that folds a run of entries away under a name — the tiers Changes
 * splits secondary files into — and indents nothing. The caller owns the shape
 * — FileTree renders exactly what it is given and never fetches or mutates.
 */
export type FileTreeNode = {
    /** Stable identity, typically the full path. */
    readonly id: string;
    /** Row label — usually the last path segment. */
    readonly name: string;
    /**
     * Where the row's name lives, shown dimmed ahead of it. A flat listing needs
     * the containing directory to tell two `index.ts` apart, but the name is what
     * is being looked for, so the two are separate rather than one long path that
     * loses its tail to an ellipsis.
     */
    readonly directory?: string;
    readonly kind: "file" | "directory" | "section";
    /**
     * File only: what it is when its name does not say, as the family and the
     * lucide glyph it wears instead of the ones its extension would pick.
     */
    readonly type?: { readonly family: FileTreeFamily; readonly glyph: LucideIcon };
    readonly gitStatus?: FileTreeGitStatus;
    /** Lines the file gained and lost, shown beside its status. */
    readonly addedLines?: number;
    readonly deletedLines?: number;
    /** Directory or section: whether its children row-group is shown. */
    readonly expanded?: boolean;
    /** Section only: how many files it holds, stated on its heading. */
    readonly count?: number;
    /** Directory only: a page request is in flight. */
    readonly loading?: boolean;
    /** Directory only: more children exist beyond those loaded. */
    readonly hasMore?: boolean;
    readonly children?: readonly FileTreeNode[];
};
/**
 * What was held down when a row was chosen. A listing where several files can
 * be picked has to tell "open this one" apart from "add this one" and "take
 * everything from there to here", and the modifiers are the only difference
 * between the three. The tree reports them and decides nothing.
 */
export type FileTreeSelectModifiers = {
    /** Command on macOS, Control elsewhere: add or remove this one row. */
    readonly toggle: boolean;
    /** Shift: take the run of rows from the last one picked through this one. */
    readonly extend: boolean;
};
/** What the menu of rows needs, without the frame a standalone tree draws around it. */
export type FileTreeMenuProps = {
    nodes: readonly FileTreeNode[];
    /** Names the tree for assistive technology. */
    label?: string;
    /** Currently selected entry id, if any. */
    selectedId?: string;
    /**
     * Entries picked as a set, for an act on all of them at once. Independent of
     * `selectedId`, which is the one entry being looked at: a reader can be
     * reading one file while four are marked.
     */
    selectedIds?: ReadonlySet<string>;
    onSelect?: (id: string, modifiers: FileTreeSelectModifiers) => void;
    /** File activated with a double click or Enter; directories toggle instead. */
    onOpen?: (id: string) => void;
    /**
     * Directory disclosure request. `expanded` is the state being asked for, so
     * the caller can record what the reader decided rather than having to work
     * out what the row was showing at the time.
     */
    onToggle?: (id: string, expanded: boolean) => void;
    /** Directory hover/focus intent, used by lazy callers to warm its first page. */
    onDirectoryPrefetch?: (id: string) => void;
    /** File hover/focus intent, used by callers to warm its eventual viewer. */
    onFilePrefetch?: (id: string) => void;
    /** Directory paging request (the "Show more" affordance). */
    onLoadMore?: (id: string) => void;
    /**
     * Shows a file or directory in the host's file manager from the row's context menu.
     * Without it a right-click still offers the other supplied file actions.
     */
    onReveal?: (id: string) => void;
    /** Opens this file beside the conversation without replacing it. */
    onOpenBeside?: (id: string) => void;
    /** Offered only for a file the authoritative tree marks as changed. */
    onShowChanges?: (id: string) => void;
    /** Why file-row selection/opening is unavailable while directory disclosure remains local. */
    filesUnavailable?: string;
    /** Per-depth indentation step. Defaults to 24px, the width of a chevron and its gap. */
    indent?: number;
    /**
     * Draws only the rows on screen and owns its own scrolling.
     *
     * A checkout listing runs to tens of thousands of rows, and every one of
     * them costs a layout box, an icon glyph, and a paint whether or not it is
     * anywhere near the viewport. Off for a listing that is always short, where
     * the plain column keeps the surrounding surface in charge of scrolling.
     */
    virtualize?: boolean;
    /** Whole-tree initial loading state (before any node is known). */
    loading?: boolean;
    loadingLabel?: string;
    emptyLabel?: string;
    moreLabel?: string;
};
export type FileTreeProps = FileTreeMenuProps & {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};
/**
 * How a git state reads in a row: a single scannable letter and the word behind
 * it. `added` and `untracked` are one thing to a reader — the file is new — and
 * splitting them into an "A" and a "U" only asked which kind of new it was, so
 * both say New. The letter is decoration; `label` is what assistive technology
 * and the tooltip announce, and `tone` is the domain colour it is drawn in.
 */
const GIT_STATUS: Record<
    FileTreeGitStatus,
    {
        letter: string;
        label: string;
        tone: "new" | "modified" | "renamed" | "deleted" | "ignored";
    }
> = {
    added: { letter: "N", label: "New", tone: "new" },
    deleted: { letter: "D", label: "Deleted", tone: "deleted" },
    ignored: { letter: "I", label: "Ignored", tone: "ignored" },
    modified: { letter: "M", label: "Modified", tone: "modified" },
    renamed: { letter: "R", label: "Renamed", tone: "renamed" },
    untracked: { letter: "N", label: "New", tone: "new" },
};
/** The git status domain tokens in theme.css, one per tone. */
const GIT_TONE_TEXT: Record<(typeof GIT_STATUS)[FileTreeGitStatus]["tone"], string> = {
    new: "text-(--git-status-new)",
    modified: "text-(--git-status-modified)",
    renamed: "text-(--git-status-renamed)",
    deleted: "text-(--git-status-deleted)",
    ignored: "text-sidebar-foreground/70",
};
const DEFAULT_INDENT = 24;
/**
 * Every drawn row is a stock SidebarMenuButton at its default size (`h-8`),
 * which is also what the virtualizer measures.
 */
const ROW_HEIGHT = 32;
/** The stock SidebarMenu stacks its items with no gap (`gap-0`). */
const ROW_GAP = 0;
/** The space a section heading keeps above it, so each section is a block of its own. */
const SECTION_GAP = 16;
/**
 * Where the menu starts inside the scrollport: the stock SidebarGroup's `p-2`.
 * The virtualizer counts it as its scroll margin, so scrolling a row into view
 * lands the row, not the group's inset, at the edge.
 */
const GROUP_INSET = 8;
/**
 * How much of the listing a row's slot takes: its own height, plus a separated
 * heading's gap.
 */
function rowExtent(row: FileTreeRow | undefined): number {
    return row?.separated ? ROW_HEIGHT + SECTION_GAP : ROW_HEIGHT;
}
/**
 * The kind of thing a file is, which is what its row's icon and icon colour say.
 * A column of identically grey documents makes the reader parse every name to
 * find the one stylesheet among forty modules; a family carries a glyph and a
 * colour, so the shape of a directory is legible before any name is read.
 */
export type FileTreeFamily =
    | "code"
    | "data"
    | "style"
    | "image"
    | "video"
    | "audio"
    | "shell"
    | "secret"
    | "archive"
    | "prose"
    | "config"
    | "directory"
    | "other";
/**
 * The lucide glyph each family wears. Every one is distinct: a colour alone
 * cannot carry the difference between a stylesheet and a JSON file for a reader
 * who does not see the difference between violet and amber.
 */
const FAMILY_GLYPH: Record<Exclude<FileTreeFamily, "directory">, LucideIcon> = {
    archive: FileArchiveIcon,
    audio: FileMusicIcon,
    code: FileCodeIcon,
    config: FileCogIcon,
    data: FileBracesIcon,
    image: FileImageIcon,
    other: FileIcon,
    prose: FileTextIcon,
    secret: FileKeyIcon,
    shell: FileTerminalIcon,
    style: FileTypeIcon,
    video: FileVideoCameraIcon,
};
/**
 * Each family's colour: the `--file-*` domain tokens in theme.css, which have no
 * shadcn counterpart. Written out whole so Tailwind sees every class.
 */
const FAMILY_TEXT: Record<FileTreeFamily, string> = {
    archive: "text-(--file-archive)",
    audio: "text-(--file-audio)",
    code: "text-(--file-code)",
    config: "text-(--file-config)",
    data: "text-(--file-data)",
    directory: "text-(--file-directory)",
    image: "text-(--file-image)",
    other: "text-(--file-other)",
    prose: "text-(--file-prose)",
    secret: "text-(--file-secret)",
    shell: "text-(--file-shell)",
    style: "text-(--file-style)",
    video: "text-(--file-video)",
};
/** The colour class a family's glyph is drawn in, for a glyph the caller supplies. */
export function fileTreeFamilyText(family: FileTreeFamily): string {
    return FAMILY_TEXT[family];
}
/**
 * A file's icon, in its family's colour. A directory wears the folder it is —
 * open when its contents are showing, so the row still says which way it is
 * wherever the chevron is out of the reader's eye. `glyph` replaces the
 * family's own glyph for a file whose name does not say what it is.
 */
export function FileTreeFamilyIcon(props: {
    family: FileTreeFamily;
    expanded?: boolean;
    glyph?: LucideIcon;
    size?: 14 | 16 | 20 | 32;
    className?: string;
}) {
    const Glyph =
        props.glyph ??
        (props.family === "directory"
            ? props.expanded
                ? FolderOpenIcon
                : FolderIcon
            : FAMILY_GLYPH[props.family]);
    return (
        <Glyph
            aria-hidden="true"
            className={cn(FAMILY_TEXT[props.family], props.className)}
            data-family={props.family}
            size={props.size ?? 16}
        />
    );
}
/**
 * File-type vocabulary, keyed by lowercase extension. This is a visual decision
 * the tree owns (like its git-status letters), derived purely from the file name
 * — the caller never has to pick an icon or a colour.
 */
const EXTENSION_FAMILY: Record<string, FileTreeFamily> = {
    // Source code
    ts: "code",
    tsx: "code",
    js: "code",
    jsx: "code",
    mjs: "code",
    cjs: "code",
    mts: "code",
    cts: "code",
    py: "code",
    rb: "code",
    go: "code",
    rs: "code",
    java: "code",
    kt: "code",
    kts: "code",
    swift: "code",
    c: "code",
    h: "code",
    cc: "code",
    cpp: "code",
    hpp: "code",
    cxx: "code",
    cs: "code",
    php: "code",
    lua: "code",
    dart: "code",
    scala: "code",
    ex: "code",
    exs: "code",
    clj: "code",
    hs: "code",
    ml: "code",
    sql: "code",
    html: "code",
    htm: "code",
    vue: "code",
    svelte: "code",
    astro: "code",
    // Structured data
    json: "data",
    jsonc: "data",
    json5: "data",
    yaml: "data",
    yml: "data",
    toml: "data",
    xml: "data",
    csv: "data",
    tsv: "data",
    // Configuration
    ini: "config",
    env: "config",
    lock: "config",
    properties: "config",
    conf: "config",
    plist: "config",
    // Stylesheets
    css: "style",
    scss: "style",
    sass: "style",
    less: "style",
    styl: "style",
    // Images
    png: "image",
    jpg: "image",
    jpeg: "image",
    gif: "image",
    svg: "image",
    webp: "image",
    ico: "image",
    bmp: "image",
    avif: "image",
    tiff: "image",
    heic: "image",
    // Video and audio
    mp4: "video",
    mov: "video",
    webm: "video",
    mkv: "video",
    avi: "video",
    m4v: "video",
    mp3: "audio",
    wav: "audio",
    flac: "audio",
    ogg: "audio",
    m4a: "audio",
    aac: "audio",
    // Archives
    zip: "archive",
    tar: "archive",
    gz: "archive",
    tgz: "archive",
    bz2: "archive",
    xz: "archive",
    rar: "archive",
    "7z": "archive",
    // Shell scripts
    sh: "shell",
    bash: "shell",
    zsh: "shell",
    fish: "shell",
    ps1: "shell",
    bat: "shell",
    cmd: "shell",
    // Keys and certificates
    pem: "secret",
    key: "secret",
    crt: "secret",
    cert: "secret",
    cer: "secret",
    p12: "secret",
    pfx: "secret",
    // Prose
    md: "prose",
    mdx: "prose",
    markdown: "prose",
    txt: "prose",
    rst: "prose",
    adoc: "prose",
    pdf: "prose",
};
/** Bare filenames (no useful extension) that still have a conventional family. */
const FILENAME_FAMILY: Record<string, FileTreeFamily> = {
    dockerfile: "code",
    makefile: "shell",
    ".gitignore": "config",
    ".gitattributes": "config",
    ".npmrc": "config",
    ".editorconfig": "config",
    ".prettierrc": "config",
    ".dockerignore": "config",
};
/**
 * Pick a file's family from its name. Directories are their own family; files
 * resolve by a special-cased bare name first, then by extension, then fall back
 * to the neutral `other`.
 *
 * A leading-dot name is read from its first segment rather than its last, so
 * `.env.local` and `.env.production` are the settings files they obviously are
 * instead of unrecognised things ending in `local` and `production`.
 */
export function fileTreeFamily(node: Pick<FileTreeNode, "kind" | "name">): FileTreeFamily {
    if (node.kind === "directory") return "directory";
    const name = node.name.toLowerCase();
    const special = FILENAME_FAMILY[name];
    if (special) return special;
    const segments = name.split(".");
    if (name.startsWith(".")) {
        const leading = EXTENSION_FAMILY[segments[1] ?? ""];
        if (leading) return leading;
    }
    return (segments.length > 1 ? EXTENSION_FAMILY[segments.at(-1)!] : undefined) ?? "other";
}
/**
 * The dimmed directory a file lives in, printed ahead of its name so the row
 * still reads as the path it is, and truncated in its middle rather than at its
 * end.
 *
 * A path is at its most identifying where it starts and where it stops, so
 * cutting the tail off `packages/happy-desktop-ui/src/pages/files` leaves every row in
 * a monorepo reading `packages/happy…`. The last segment is held out of the
 * shrinking run as a fixed-width tail, so the elision opens in the middle and
 * both ends survive. Doing it with flex shrinking keeps a listing of thousands
 * of rows free of per-row measurement.
 */
function FileTreePath(props: { path: string }) {
    const cut = props.path.lastIndexOf("/");
    const head = cut === -1 ? props.path : props.path.slice(0, cut);
    // The separator travels with the tail so the directory always ends in one,
    // joining it to the name that follows without a gap between them.
    const tail = cut === -1 ? `${head}/` : `${props.path.slice(cut)}/`;
    return (
        <span
            className="flex min-w-0 shrink-[1000] overflow-hidden text-sidebar-foreground/70"
            data-happy-desktop-ui="file-tree-path"
            title={props.path}
        >
            {cut === -1 ? null : <span className="min-w-0 truncate">{head}</span>}
            <span className="shrink-0 whitespace-nowrap">{tail}</span>
        </span>
    );
}
/**
 * A row's own label.
 *
 * A directory chain with nothing to choose between its levels is drawn as one
 * `a/b/c` row, which makes that row's name a path — and a path cut at its end
 * loses the one segment that says which directory this actually is. The
 * leading run gives way first and the last segment is held at full length,
 * exactly as a file's directory does beside it.
 */
function FileTreeName(props: { name: string; tone?: string }) {
    const cut = props.name.lastIndexOf("/");
    const struck = props.tone === "deleted";
    const className = cn(
        "flex min-w-0 shrink overflow-hidden",
        struck && "line-through",
        props.tone === "ignored" && "text-sidebar-foreground/70",
    );
    if (cut === -1)
        return (
            <span className={className} data-happy-desktop-ui="file-tree-name">
                <span className="truncate">{props.name}</span>
            </span>
        );
    return (
        <span
            className={className}
            data-happy-desktop-ui="file-tree-name"
            data-joined=""
            title={props.name}
        >
            <span className="min-w-0 truncate">{props.name.slice(0, cut + 1)}</span>
            <span className="shrink-0 whitespace-nowrap">{props.name.slice(cut + 1)}</span>
        </span>
    );
}
/**
 * What one file did to the diff. A side that changed nothing is left out rather
 * than printed as a zero the reader has to read before learning there is nothing
 * to learn, and a file with no counts at all — a binary, or a listing with no Git
 * behind it — shows nothing instead of a false "+0 −0".
 */
function FileTreeStat(props: { added?: number; deleted?: number }) {
    const added = props.added !== undefined && props.added > 0;
    const deleted = props.deleted !== undefined && props.deleted > 0;
    if (!added && !deleted) return null;
    return (
        <Badge data-happy-desktop-ui="file-tree-stat" variant="ghost">
            {added ? (
                <span
                    aria-hidden="true"
                    className="font-mono tabular-nums text-(--git-added-text)"
                    data-happy-desktop-ui="file-tree-insertions"
                >{`+${compactCount(props.added ?? 0)}`}</span>
            ) : null}
            {deleted ? (
                <span
                    aria-hidden="true"
                    className="font-mono tabular-nums text-(--git-removed-text)"
                    data-happy-desktop-ui="file-tree-deletions"
                >{`−${compactCount(props.deleted ?? 0)}`}</span>
            ) : null}
            <span className="sr-only">
                {changeCountLabel(props.added ?? 0, props.deleted ?? 0)}
            </span>
        </Badge>
    );
}
/**
 * The rows the arrow keys stop on. A directory still loading its children has
 * nothing to do and nothing to say, so the note it draws is passed over.
 */
function rowStops(row: FileTreeRow): boolean {
    return row.kind !== "loading";
}
interface FileTreeRowViewProps {
    row: FileTreeRow;
    indent: number;
    active: boolean;
    selected: boolean;
    picked: boolean;
    /** Whether this listing offers a selection at all. */
    selectable: boolean;
    moreLabel: string;
    onElement: (element: HTMLElement | null) => void;
    onSelect?: (id: string, modifiers: FileTreeSelectModifiers) => void;
    onOpen?: (id: string) => void;
    onToggle?: (id: string, expanded: boolean) => void;
    onDirectoryPrefetch?: (id: string) => void;
    onFilePrefetch?: (id: string) => void;
    onLoadMore?: (id: string) => void;
    /** Asks for the row's context menu at the pointer. */
    onMenu?: (id: string, x: number, y: number) => void;
    filesUnavailable?: string;
    onFocusRow: (id: string) => void;
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}
/**
 * One drawn row's content, whatever the tree is currently doing with it: a
 * sidebar-02 section label, a sidebar-11 file or folder button, the
 * "Show more" button, or a skeleton for a folder whose page is on its way.
 *
 * The row itself is the treeitem and the only thing in it that takes focus. The
 * keyboard discloses with the arrow keys, which is what a reader of a tree
 * already reaches for.
 */
function FileTreeRowView(props: FileTreeRowViewProps) {
    // Pulled apart up front so the element callback is a plain local: handed
    // to `ref` straight off the props object, it makes every other property
    // read on that object look like a ref read during render.
    const {
        row,
        onDirectoryPrefetch,
        onFilePrefetch,
        onElement,
        onFocusRow,
        onKeyDown,
        onLoadMore,
        onMenu,
        onOpen,
        onSelect,
        onToggle,
    } = props;
    const node = row.node;
    const directory = node.kind === "directory";
    const status = node.gitStatus ? GIT_STATUS[node.gitStatus] : undefined;
    const family = node.type?.family ?? fileTreeFamily(node);
    const activate = (modifiers: FileTreeSelectModifiers) => {
        if (row.kind === "more") {
            onLoadMore?.(node.id);
            return;
        }
        // A directory has nothing to select: choosing one anywhere along its row
        // discloses it, which is what its chevron does and what the whole row
        // looks like it should do. Reporting it as a selection asked the caller
        // to open a folder as though it were a file.
        if (directory) onToggle?.(node.id, !node.expanded);
        else if (props.filesUnavailable === undefined) onSelect?.(node.id, modifiers);
    };
    if (row.kind === "entry" && node.kind === "section") {
        const count = node.count ?? 0;
        // A heading the reader folds, not a folder: sidebar-02's collapsible
        // group label (the stock label, as the sidebar example draws it), with
        // only its name, how much is under it, and the chevron that turns.
        return (
            <SidebarGroupLabel
                aria-expanded={node.expanded === true}
                aria-label={`${node.name}, ${String(count)} ${count === 1 ? "file" : "files"}`}
                aria-level={row.depth + 1}
                aria-posinset={row.posInSet}
                aria-setsize={row.setSize}
                data-expanded={node.expanded ? "" : undefined}
                data-happy-desktop-ui="file-tree-section"
                data-row={row.id}
                onClick={() => onToggle?.(node.id, !node.expanded)}
                onFocus={() => onFocusRow(row.id)}
                onKeyDown={onKeyDown}
                ref={onElement}
                render={<div />}
                role="treeitem"
                tabIndex={props.active ? 0 : -1}
                title={node.name}
            >
                <span className="truncate" data-happy-desktop-ui="file-tree-section-name">
                    {node.name}
                </span>
                <Badge
                    aria-hidden="true"
                    className="ml-auto"
                    data-happy-desktop-ui="file-tree-section-count"
                    variant="secondary"
                >
                    <span className="tabular-nums">{compactCount(count)}</span>
                </Badge>
                <ChevronRightIcon
                    aria-hidden="true"
                    className={cn("ml-2 transition-transform", node.expanded && "rotate-90")}
                />
            </SidebarGroupLabel>
        );
    }
    if (row.kind === "loading")
        return (
            <div data-happy-desktop-ui="file-tree-loading" data-row={row.id} ref={onElement}>
                <SidebarMenuSkeleton showIcon />
                <span className="sr-only">Loading…</span>
            </div>
        );
    if (row.kind === "more")
        return (
            <SidebarMenuButton
                aria-label={props.moreLabel}
                aria-level={row.depth + 1}
                aria-posinset={row.posInSet}
                aria-setsize={row.setSize}
                data-happy-desktop-ui="file-tree-more"
                data-row={row.id}
                onClick={() => activate({ toggle: false, extend: false })}
                onFocus={() => onFocusRow(row.id)}
                onKeyDown={onKeyDown}
                ref={onElement}
                render={<div />}
                role="treeitem"
                tabIndex={props.active ? 0 : -1}
            >
                <MoreHorizontalIcon className="text-sidebar-foreground/70" />
                <span>{props.moreLabel}</span>
            </SidebarMenuButton>
        );
    const unavailable = !directory && props.filesUnavailable !== undefined;
    return (
        <SidebarMenuButton
            aria-current={props.selected ? "true" : undefined}
            aria-disabled={unavailable ? true : undefined}
            aria-expanded={directory ? node.expanded === true : undefined}
            aria-level={row.depth + 1}
            aria-posinset={row.posInSet}
            // Being read and being picked are two different facts about a row,
            // and a reader can be reading one file while four are marked. The
            // one open in the viewer is the current row; the marked ones are the
            // selection, which only exists in a listing that offers one. In a
            // listing that does, every file says whether it is in the selection
            // — an absent `aria-selected` means "cannot be picked", which is
            // true of the directories and false of every file.
            aria-selected={props.selectable && !directory ? props.picked : undefined}
            aria-setsize={row.setSize}
            data-family={family}
            data-happy-desktop-ui="file-tree-row"
            data-kind={node.kind}
            data-path={node.id}
            data-picked={props.picked ? "" : undefined}
            data-row={row.id}
            data-selected={props.selected ? "" : undefined}
            data-status={node.gitStatus}
            data-tone={status?.tone}
            data-unavailable={unavailable ? "" : undefined}
            data-expanded={directory && node.expanded ? "" : undefined}
            isActive={props.selected || props.picked}
            onClick={(event) =>
                activate({
                    // Control-click is the same act as Command-click on the
                    // platforms that have no Command key; on macOS it is the
                    // context menu, which never reaches a plain click handler.
                    toggle: event.metaKey || event.ctrlKey,
                    extend: event.shiftKey,
                })
            }
            onContextMenu={
                onMenu === undefined
                    ? undefined
                    : (event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          onMenu(node.id, event.clientX, event.clientY);
                      }
            }
            onDoubleClick={() => {
                if (!directory && props.filesUnavailable === undefined) onOpen?.(node.id);
            }}
            onFocus={() => {
                onFocusRow(row.id);
                if (directory) onDirectoryPrefetch?.(node.id);
                else if (props.filesUnavailable === undefined) onFilePrefetch?.(node.id);
            }}
            onKeyDown={onKeyDown}
            onPointerEnter={() => {
                if (directory) onDirectoryPrefetch?.(node.id);
                else if (props.filesUnavailable === undefined) onFilePrefetch?.(node.id);
            }}
            ref={onElement}
            render={<div />}
            role="treeitem"
            tabIndex={props.active ? 0 : -1}
            title={unavailable ? props.filesUnavailable : undefined}
        >
            {directory ? (
                <ChevronRightIcon
                    aria-hidden="true"
                    className={cn("transition-transform", node.expanded && "rotate-90")}
                    data-happy-desktop-ui="file-tree-chevron"
                />
            ) : null}
            <FileTreeFamilyIcon
                expanded={node.expanded}
                family={family}
                {...(node.type ? { glyph: node.type.glyph } : {})}
            />
            <span
                className="flex min-w-0 flex-1 items-baseline"
                data-happy-desktop-ui="file-tree-label"
            >
                {node.directory ? <FileTreePath path={node.directory} /> : null}
                <FileTreeName name={node.name} tone={status?.tone} />
            </span>
            <FileTreeStat added={node.addedLines} deleted={node.deletedLines} />
            {status ? (
                <Badge
                    aria-label={status.label}
                    data-happy-desktop-ui="file-tree-status"
                    title={status.label}
                    variant={status.tone === "deleted" ? "destructive" : "ghost"}
                >
                    <span className={cn("font-mono", GIT_TONE_TEXT[status.tone])}>
                        {status.letter}
                    </span>
                </Badge>
            ) : null}
        </SidebarMenuButton>
    );
}
/**
 * The tree's rows as sidebar-11's SidebarMenu, inside the sidebar group they
 * belong to, with its own scrollport. A FileBrowser or FilePanel puts this in
 * the Sidebar it already draws; `FileTree` draws one around it.
 *
 * The keyboard is the desktop contract: one row at a time carries the tab stop,
 * the arrow keys walk the rows that are actually drawn, and Left and Right
 * close and open a directory or step to its parent and its first child. The row
 * the reader left off on is remembered as the tab stop and survives every
 * ordinary update, because a listing that sends the focus back to the top each
 * time its store notifies is a listing nobody can use without the mouse.
 */
export function FileTreeMenu(props: FileTreeMenuProps) {
    const local = props;
    const indent = local.indent ?? DEFAULT_INDENT;
    const virtualized = local.virtualize === true;
    const moreLabel = local.moreLabel ?? "Show more…";
    const model = fileTreeRowModel(local.nodes);
    const scrollElement = useRef<HTMLDivElement>(null);
    /**
     * The row the reader last stood on. Local, because where the keyboard is in
     * a list is a property of this rendering of it and of nothing else: it must
     * not be mirrored into product state, and it must not be recomputed from
     * one, or every notification would drag the focus somewhere.
     */
    const [focusedRow, focusedRowSet] = useState<string | undefined>(undefined);
    /** The row whose context menu is up, and where the pointer asked for it. */
    const [menu, menuSet] = useState<{ id: string; x: number; y: number } | undefined>();
    const fileActions = useContext(FileRevealContext);
    const onReveal = local.onReveal;
    const openWith = onReveal ? fileActions?.openWith : undefined;
    const menuNode =
        menu === undefined ? undefined : model.rows.find((row) => row.node.id === menu.id)?.node;
    const openTargets =
        openWith?.targets.filter(
            (target) => menuNode?.kind !== "directory" || target.acceptsFolders,
        ) ?? [];
    const menuItems: MenuItem[] =
        menuNode === undefined
            ? []
            : [
                  ...(menuNode.kind === "file" && local.filesUnavailable === undefined
                      ? [
                            ...(local.onOpen
                                ? [
                                      {
                                          kind: "item",
                                          id: "open",
                                          label: "Open in main tab",
                                          icon: "doc",
                                      } as const,
                                  ]
                                : []),
                            ...(local.onOpenBeside
                                ? [
                                      {
                                          kind: "item",
                                          id: "open-beside",
                                          label: "Open in side panel",
                                          icon: "panel-expand",
                                      } as const,
                                  ]
                                : []),
                            ...(local.onShowChanges && menuNode.gitStatus
                                ? [
                                      {
                                          kind: "item",
                                          id: "changes",
                                          label: "Show changes",
                                          icon: "file-diff",
                                      } as const,
                                  ]
                                : []),
                        ]
                      : []),
                  ...(openWith && openTargets.length > 0 && local.filesUnavailable === undefined
                      ? [
                            { kind: "label", label: "Open with" } as const,
                            ...openTargets.map(
                                (target): MenuItem => ({
                                    kind: "item",
                                    id: `open-with:${target.id}`,
                                    label: target.label,
                                    ...(target.iconUrl
                                        ? { iconUrl: target.iconUrl }
                                        : { icon: "open-external" }),
                                }),
                            ),
                            { kind: "separator" } as const,
                        ]
                      : []),
                  ...(onReveal
                      ? [
                            {
                                kind: "item",
                                id: "reveal",
                                label: fileActions?.label ?? "Show in folder",
                                icon: "folder-open",
                            } as const,
                        ]
                      : []),
                  { kind: "separator" },
                  { kind: "item", id: "copy-path", label: "Copy path", icon: "copy" },
                  {
                      kind: "item",
                      id: "copy-name",
                      label: menuNode.kind === "directory" ? "Copy folder name" : "Copy file name",
                      icon: "copy",
                  },
              ];
    /**
     * A row that has been asked for but is not drawn yet. Moving to a row a
     * long way down a virtualized listing has to scroll it into existence
     * first, and the row's own ref is what says it now exists.
     */
    const pendingFocus = useRef<string | undefined>(undefined);
    /**
     * Which row holds the tab stop. The reader's own position wins while it
     * still exists; otherwise the tab stop follows what is selected, and failing
     * that it is the first row, so tabbing into a listing always lands
     * somewhere useful. Derived on every render rather than stored, so a row
     * disappearing cannot leave the tree with no way in.
     */
    const selectedRow =
        local.selectedId === undefined ? undefined : model.rowIdByNodeId.get(local.selectedId);
    const activeRow =
        focusedRow !== undefined && model.indexById.has(focusedRow)
            ? focusedRow
            : (selectedRow ?? model.rows.find(rowStops)?.id);
    const activeIndex = activeRow === undefined ? undefined : model.indexById.get(activeRow);
    // TanStack Virtual deliberately owns mutable measurement functions. Keep
    // this leaf outside compiler memoization while the row components remain
    // normal compiler-eligible React children.
    // eslint-disable-next-line react-hooks/incompatible-library
    const virtualizer = useVirtualizer({
        count: virtualized ? model.rows.length : 0,
        estimateSize: (index) => rowExtent(model.rows[index]),
        gap: ROW_GAP,
        getItemKey: (index) => model.rows[index]?.id ?? index,
        getScrollElement: () => scrollElement.current,
        initialRect: { width: 0, height: 480 },
        overscan: 8,
        scrollMargin: GROUP_INSET,
        // The row holding the tab stop is drawn even when it has been scrolled
        // out of the window. It is the tree's only tab stop, and a virtualizer
        // that unmounts it takes the listing out of the tab order entirely: the
        // reader would tab from the mode switches straight past every file.
        rangeExtractor: (range) => {
            const drawn = defaultRangeExtractor(range);
            if (activeIndex === undefined || drawn.includes(activeIndex)) return drawn;
            return [...drawn, activeIndex].sort((left, right) => left - right);
        },
        useFlushSync: false,
    });
    /**
     * One ref for every row, so a row that arrives because it was scrolled to
     * takes the focus the moment it exists. It is created once: a fresh closure
     * per row would detach and reattach on every render, which is a lot of work
     * to do to twenty rows sixty times a second and an easy way to steal the
     * focus back from wherever it has since gone.
     */
    const rowAttach = useCallback((element: HTMLElement | null) => {
        if (!element || pendingFocus.current === undefined) return;
        if (element.dataset.row !== pendingFocus.current) return;
        pendingFocus.current = undefined;
        // The scroll the row was waiting on takes a frame or two, and the
        // reader may have spent them tabbing to the mode switches. Focus is
        // only taken back if it never left: a listing that yanks the focus out
        // of the control someone has just moved to is worse than one that
        // forgets where it was.
        const focused = element.ownerDocument.activeElement;
        const inside = element.closest('[role="tree"]')?.contains(focused) === true;
        if (focused !== null && focused !== element.ownerDocument.body && !inside) return;
        element.focus();
    }, []);
    const rowFocus = (id: string): void => {
        focusedRowSet(id);
        const index = model.indexById.get(id);
        if (index === undefined) return;
        // The drawn rows are read and compared rather than selected for: a row
        // id is a path, and a selector cannot ask for one. `CSS.escape` turns
        // the separator the synthetic rows are built with into a replacement
        // character, and a path may hold anything a filesystem allows, so the
        // match has to be made against the attribute's actual value.
        const drawn = [...(scrollElement.current?.querySelectorAll("[data-row]") ?? [])].find(
            (element) => element instanceof HTMLElement && element.dataset.row === id,
        );
        if (drawn instanceof HTMLElement) {
            drawn.focus();
            return;
        }
        pendingFocus.current = id;
        virtualizer.scrollToIndex(index, { align: "auto" });
    };
    /** The next row in this direction that the keyboard is allowed to stop on. */
    const rowStep = (from: number, step: number): FileTreeRow | undefined => {
        for (let index = from + step; index >= 0 && index < model.rows.length; index += step) {
            const row = model.rows[index]!;
            if (rowStops(row)) return row;
        }
        return undefined;
    };
    const keyDown = (event: KeyboardEvent<HTMLElement>): void => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (activeRow === undefined) return;
        const index = model.indexById.get(activeRow);
        if (index === undefined) return;
        const row = model.rows[index]!;
        const node = row.node;
        // A section folds and unfolds exactly as a directory does.
        const directory =
            row.kind === "entry" && (node.kind === "directory" || node.kind === "section");
        /**
         * The key is spent whether or not there is anywhere to go: at the top
         * and the bottom of the listing an unconsumed arrow key falls through
         * to the scrollport, and the tree would answer "you are already at the
         * end" by scrolling the panel behind it.
         */
        const moveTo = (target: FileTreeRow | undefined): void => {
            event.preventDefault();
            if (target) rowFocus(target.id);
        };
        switch (event.key) {
            case "ArrowDown":
                moveTo(rowStep(index, 1));
                return;
            case "ArrowUp":
                moveTo(rowStep(index, -1));
                return;
            case "Home":
                moveTo(model.rows.find(rowStops));
                return;
            case "End":
                moveTo(rowStep(model.rows.length, -1));
                return;
            case "ArrowRight":
                // Open what is closed; step into what is already open. The same
                // key does both because they are the same intent — go further in
                // — and a reader holding it down walks down the branch.
                event.preventDefault();
                if (!directory) return;
                if (node.expanded !== true) {
                    local.onToggle?.(node.id, true);
                    return;
                }
                moveTo(rowStep(index, 1));
                return;
            case "ArrowLeft":
                event.preventDefault();
                if (directory && node.expanded === true) {
                    local.onToggle?.(node.id, false);
                    return;
                }
                if (row.parentId !== undefined) {
                    const parent = model.indexById.get(row.parentId);
                    if (parent !== undefined) moveTo(model.rows[parent]);
                }
                return;
            case "Enter":
                event.preventDefault();
                if (row.kind === "more") local.onLoadMore?.(node.id);
                else if (directory) local.onToggle?.(node.id, node.expanded !== true);
                else if (local.filesUnavailable === undefined) local.onOpen?.(node.id);
                return;
            case " ":
                event.preventDefault();
                if (row.kind === "more") local.onLoadMore?.(node.id);
                else if (directory) local.onToggle?.(node.id, node.expanded !== true);
                else if (local.filesUnavailable === undefined)
                    local.onSelect?.(node.id, { toggle: false, extend: event.shiftKey });
                return;
            default:
        }
    };
    const rowView = (row: FileTreeRow) => (
        <FileTreeRowView
            active={activeRow === row.id}
            indent={indent}
            moreLabel={moreLabel}
            onFocusRow={focusedRowSet}
            filesUnavailable={local.filesUnavailable}
            onKeyDown={keyDown}
            onDirectoryPrefetch={local.onDirectoryPrefetch}
            onFilePrefetch={local.onFilePrefetch}
            onLoadMore={local.onLoadMore}
            onMenu={(id, x, y) => menuSet({ id, x, y })}
            onOpen={local.onOpen}
            onSelect={local.onSelect}
            onToggle={local.onToggle}
            picked={local.selectedIds?.has(row.node.id) === true && row.kind === "entry"}
            row={row}
            onElement={rowAttach}
            selectable={local.selectedIds !== undefined}
            selected={local.selectedId === row.node.id && row.kind === "entry"}
        />
    );
    /** A row frame's place: its depth as an inset, a separated heading's gap above it. */
    const rowPlace = (row: FileTreeRow): CSSProperties => ({
        paddingInlineStart: `${String(row.indent * indent)}px`,
        ...(row.separated ? { paddingTop: `${String(SECTION_GAP)}px` } : {}),
    });
    const label = local.label ?? "Files";
    return (
        <ScrollArea
            className="min-h-0 flex-1"
            viewportClassName="overflow-x-hidden overflow-y-auto select-none"
            viewportProps={{
                // Virtualized is exactly when this element owns the scrolling.
                ...({
                    "data-happy-desktop-ui": "file-tree",
                    "data-virtualized": virtualized ? "" : undefined,
                } as Record<string, string | undefined>),
            }}
            viewportRef={scrollElement}
        >
            <SidebarGroup>
                <SidebarGroupContent>
                    {local.loading ? (
                        <SidebarMenu aria-busy="true" data-happy-desktop-ui="file-tree-status-line">
                            {[0, 1, 2, 3, 4].map((index) => (
                                <SidebarMenuItem key={index}>
                                    <SidebarMenuSkeleton showIcon />
                                </SidebarMenuItem>
                            ))}
                            <li className="sr-only" role="status">
                                {local.loadingLabel ?? "Loading files…"}
                            </li>
                        </SidebarMenu>
                    ) : model.rows.length === 0 ? (
                        <Empty data-happy-desktop-ui="file-tree-empty">
                            <EmptyHeader>
                                <EmptyDescription>
                                    {local.emptyLabel ?? "No files to show."}
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    ) : (
                        // The tree is the frame the rows are placed in. Each row
                        // is a one-item SidebarMenu inside a frame of ours, so the
                        // virtualizer's offsets and a row's depth are set on our
                        // element rather than on the stock list item.
                        <div
                            aria-label={label}
                            aria-multiselectable={local.selectedIds ? true : undefined}
                            className="relative"
                            data-happy-desktop-ui="file-tree-rows"
                            role="tree"
                            style={
                                virtualized
                                    ? { height: `${String(virtualizer.getTotalSize())}px` }
                                    : undefined
                            }
                        >
                            {virtualized
                                ? virtualizer.getVirtualItems().map((item) => {
                                      const row = model.rows[item.index];
                                      return row ? (
                                          <div
                                              className="absolute inset-x-0 top-0"
                                              data-separated={row.separated ? "" : undefined}
                                              key={item.key}
                                              role="none"
                                              style={{
                                                  ...rowPlace(row),
                                                  transform: `translateY(${String(item.start - GROUP_INSET)}px)`,
                                              }}
                                          >
                                              <SidebarMenu role="none">
                                                  <SidebarMenuItem role="none">
                                                      {rowView(row)}
                                                  </SidebarMenuItem>
                                              </SidebarMenu>
                                          </div>
                                      ) : null;
                                  })
                                : model.rows.map((row) => (
                                      <div
                                          data-separated={row.separated ? "" : undefined}
                                          key={row.id}
                                          role="none"
                                          style={rowPlace(row)}
                                      >
                                          <SidebarMenu role="none">
                                              <SidebarMenuItem role="none">
                                                  {rowView(row)}
                                              </SidebarMenuItem>
                                          </SidebarMenu>
                                      </div>
                                  ))}
                        </div>
                    )}
                </SidebarGroupContent>
            </SidebarGroup>
            {menu !== undefined && menuNode !== undefined ? (
                <ContextMenu
                    data-testid="file-tree-menu"
                    items={menuItems[0]?.kind === "separator" ? menuItems.slice(1) : menuItems}
                    onClose={() => menuSet(undefined)}
                    onSelect={(action) => {
                        if (action === "copy-path" || action === "copy-name") {
                            void navigator.clipboard
                                .writeText(action === "copy-path" ? menu.id : menuNode.name)
                                .then(
                                    () => menuSet(undefined),
                                    () => undefined,
                                );
                            return;
                        }
                        menuSet(undefined);
                        if (action === "reveal") onReveal?.(menu.id);
                        if (local.filesUnavailable !== undefined) return;
                        const target = openWith?.targets.find(
                            (target) => action === `open-with:${target.id}`,
                        );
                        if (target) {
                            // The owning workspace reports launch failures through its file error state.
                            void openWith!.open(menu.id, target).catch(() => undefined);
                        } else if (action === "open") local.onOpen?.(menu.id);
                        else if (action === "open-beside") local.onOpenBeside?.(menu.id);
                        else if (action === "changes") local.onShowChanges?.(menu.id);
                    }}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null}
        </ScrollArea>
    );
}
/**
 * A stock Sidebar (`collapsible="none"`) filling the element it is put in, with
 * the SidebarProvider every SidebarMenuButton reads. The provider is shadcn's
 * application-root wrapper and is at least a viewport tall, so it stays out of
 * the layout: our frame is the positioned box that is sized by its parent, and
 * the Sidebar is placed over the whole of it (`absolute inset-0`), as a fixed
 * sidebar is placed over the window.
 */
export function FileTreeSidebar(props: {
    className?: string;
    style?: CSSProperties;
    "data-testid"?: string;
    "aria-label"?: string;
    role?: string;
    "data-happy-desktop-ui"?: string;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                "relative h-full min-h-0 w-full min-w-0 flex-1 overflow-hidden",
                props.className,
            )}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <SidebarProvider>
                <Sidebar
                    aria-label={props["aria-label"]}
                    className="absolute inset-0 w-full"
                    collapsible="none"
                    data-happy-desktop-ui={props["data-happy-desktop-ui"]}
                    role={props.role}
                >
                    {props.children}
                </Sidebar>
            </SidebarProvider>
        </div>
    );
}
/**
 * C-052 FileTree — a props-only, indentable file/folder tree in the shape of
 * shadcn's sidebar-11 block: a Sidebar whose SidebarMenu lists folders (a
 * rotating chevron and a folder) and files (the family glyph), with the git
 * state and line totals at the end of each row. Selection, hover, per-directory
 * loading, and a "Show more" paging affordance are all driven by props — the
 * tree never fetches and holds no product state. It fills the element it is
 * put in and scrolls itself.
 */
export function FileTree(props: FileTreeProps) {
    const [local, menu] = partitionComponentProps(props, ["className", "data-testid", "style"]);
    return (
        <FileTreeSidebar
            className={local.className}
            data-testid={local["data-testid"]}
            {...(local.style === undefined ? {} : { style: local.style })}
        >
            <SidebarContent>
                <FileTreeMenu {...menu} />
            </SidebarContent>
        </FileTreeSidebar>
    );
}
