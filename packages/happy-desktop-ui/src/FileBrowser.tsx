import { FileDiffIcon, ListIcon, ListTreeIcon, SearchIcon } from "lucide-react";
import { type CSSProperties } from "react";
import { partitionComponentProps } from "./componentProps";
import { Button } from "./components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./components/ui/input-group";
import { SidebarContent, SidebarHeader } from "./components/ui/sidebar";
import { Spinner } from "./components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "./components/ui/toggle-group";
import { compactCount, changeCountLabel } from "./countText";
import { FileTreeMenu, FileTreeSidebar, type FileTreeNode, type FileTreeProps } from "./FileTree";
import { SegmentedControl } from "./SegmentedControl";
/** Which files the listing is about: only what changed, or the whole checkout. */
export type FileBrowserScope = "changed" | "all";
/** Whether the listing nests into directories or reads as one flat run of files. */
export type FileBrowserLayout = "flat" | "tree";
export type FileBrowserProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    scope: FileBrowserScope;
    onScopeChange?: (scope: FileBrowserScope) => void;
    /** Per-scope refusal; a cached scope remains available while an uncached one can be disabled. */
    scopeUnavailable?: Partial<Readonly<Record<FileBrowserScope, string>>>;
    layout: FileBrowserLayout;
    onLayoutChange?: (layout: FileBrowserLayout) => void;
    /**
     * Opens every change as one stream. Without it the listing offers no such
     * control, because there would be nobody to open it.
     */
    onReviewOpen?: () => void;
    /** Rows to list. Passed straight through to FileTree. */
    nodes: readonly FileTreeNode[];
    selectedId?: FileTreeProps["selectedId"];
    onSelect?: FileTreeProps["onSelect"];
    onOpen?: FileTreeProps["onOpen"];
    onToggle?: FileTreeProps["onToggle"];
    onDirectoryPrefetch?: FileTreeProps["onDirectoryPrefetch"];
    onFilePrefetch?: FileTreeProps["onFilePrefetch"];
    onLoadMore?: FileTreeProps["onLoadMore"];
    onReveal?: FileTreeProps["onReveal"];
    onOpenBeside?: FileTreeProps["onOpenBeside"];
    onShowChanges?: FileTreeProps["onShowChanges"];
    loading?: boolean;
    loadingLabel?: string;
    emptyLabel?: string;
    /** Rows the listing holds, stated beside the controls rather than over them. */
    count: number | undefined;
    /** Total lines the listed files gained and lost, when the scope has a diff. */
    addedLines?: number;
    deletedLines?: number;
    /** Optional truthfulness note under the controls (e.g. a truncated listing). */
    note?: string;
    /** What the reader is looking for. */
    searchQuery?: string;
    /**
     * Receives what they type. Without it there is nobody to hand the query to,
     * so the field is not offered at all rather than offered and silently inert.
     */
    onSearchQueryChange?: (query: string) => void;
    searchPlaceholder?: string;
    /** True while an answer for the current query is still outstanding. */
    searching?: boolean;
    /** Why file rows cannot open or select remote content; directory disclosure stays local. */
    fileActionsUnavailable?: string;
};
const SCOPES: { value: FileBrowserScope; label: string }[] = [
    { value: "all", label: "All Files" },
    { value: "changed", label: "Changes" },
];
/**
 * C-168 FileBrowser — the file listing of a workspace panel, as shadcn's
 * sidebar-11 block lists a checkout: a Sidebar whose header carries the
 * All Files / Changes choice (with the count and line totals, the List / Tree
 * choice and "read every change" for Changes) and sidebar-16's search field,
 * and whose content is the FileTree menu, which does its own scrolling.
 *
 * Props only — the caller supplies the nodes and every handler; the browser
 * never fetches.
 */
export function FileBrowser(props: FileBrowserProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "scope",
        "onScopeChange",
        "scopeUnavailable",
        "layout",
        "onLayoutChange",
        "onReviewOpen",
        "nodes",
        "selectedId",
        "onSelect",
        "onOpen",
        "onToggle",
        "onDirectoryPrefetch",
        "onFilePrefetch",
        "onLoadMore",
        "onReveal",
        "onOpenBeside",
        "onShowChanges",
        "loading",
        "loadingLabel",
        "emptyLabel",
        "count",
        "addedLines",
        "deletedLines",
        "note",
        "fileActionsUnavailable",
        "searchQuery",
        "onSearchQueryChange",
        "searchPlaceholder",
        "searching",
    ]);
    const added = local.addedLines !== undefined && local.addedLines > 0;
    const deleted = local.deletedLines !== undefined && local.deletedLines > 0;
    const label = local.scope === "all" ? "All files" : "Changed files";
    const searchLabel =
        local.searchPlaceholder ?? (local.scope === "all" ? "Search all files" : "Search changes");
    // A row that cannot open says why in the header, where it can be read,
    // rather than only in a tooltip on a row that takes no pointer.
    const note = local.note ?? local.fileActionsUnavailable;
    return (
        <FileTreeSidebar
            aria-label={label}
            className={local.className}
            data-happy-desktop-ui="file-browser"
            data-testid={local["data-testid"]}
            role="region"
            {...(local.style === undefined ? {} : { style: local.style })}
        >
            <SidebarHeader data-happy-desktop-ui="file-browser-controls">
                <div className="flex flex-wrap items-center gap-2">
                    <SegmentedControl
                        aria-label="Files shown"
                        onChange={(scope) => local.onScopeChange?.(scope as FileBrowserScope)}
                        segments={SCOPES.map((scope) => ({
                            ...scope,
                            ...(local.scopeUnavailable?.[scope.value] === undefined
                                ? {}
                                : {
                                      disabled: true,
                                      title: local.scopeUnavailable[scope.value],
                                  }),
                        }))}
                        size="compact"
                        value={local.scope}
                    />
                    {local.scope === "changed" ? (
                        <>
                            <span
                                className="flex min-w-0 items-center gap-1.5 text-xs tabular-nums text-sidebar-foreground/70"
                                data-happy-desktop-ui="file-browser-summary"
                            >
                                <span className="truncate">
                                    {local.count === undefined
                                        ? undefined
                                        : `${compactCount(local.count)} ${local.count === 1 ? "file" : "files"}`}
                                </span>
                                {added || deleted ? (
                                    <span className="flex shrink-0 items-center gap-1.5 font-mono">
                                        {added ? (
                                            <span
                                                aria-hidden="true"
                                                className="text-(--git-added-text)"
                                            >{`+${compactCount(local.addedLines ?? 0)}`}</span>
                                        ) : null}
                                        {deleted ? (
                                            <span
                                                aria-hidden="true"
                                                className="text-(--git-removed-text)"
                                            >{`−${compactCount(local.deletedLines ?? 0)}`}</span>
                                        ) : null}
                                        <span className="sr-only">
                                            {changeCountLabel(
                                                local.addedLines ?? 0,
                                                local.deletedLines ?? 0,
                                            )}
                                        </span>
                                    </span>
                                ) : null}
                            </span>
                            <span className="ms-auto flex shrink-0 items-center gap-1">
                                <ToggleGroup
                                    aria-label="How changed files are listed"
                                    onValueChange={(next) => {
                                        const value = next[0] as FileBrowserLayout | undefined;
                                        if (value !== undefined && value !== local.layout)
                                            local.onLayoutChange?.(value);
                                    }}
                                    size="sm"
                                    value={[local.layout]}
                                >
                                    <ToggleGroupItem
                                        aria-label="List files"
                                        data-happy-desktop-ui="file-browser-layout"
                                        value="flat"
                                    >
                                        <ListIcon />
                                    </ToggleGroupItem>
                                    <ToggleGroupItem
                                        aria-label="Nest files into directories"
                                        data-happy-desktop-ui="file-browser-layout"
                                        value="tree"
                                    >
                                        <ListTreeIcon />
                                    </ToggleGroupItem>
                                </ToggleGroup>
                                {/* Reading the change as a whole, rather than a
                                        file at a time. Where nothing has changed
                                        there is nothing to read, so the control is
                                        not offered. */}
                                {local.onReviewOpen && (local.count ?? 0) > 0 ? (
                                    <Button
                                        aria-label="Read every change in one scroll"
                                        data-happy-desktop-ui="file-browser-review"
                                        data-testid="file-browser-review"
                                        onClick={() => local.onReviewOpen?.()}
                                        size="icon-sm"
                                        variant="ghost"
                                    >
                                        <FileDiffIcon />
                                    </Button>
                                ) : null}
                            </span>
                        </>
                    ) : null}
                </div>
                {/* Directly above the rows it narrows, so the thing being
                        typed into and the thing changing under it read as one. */}
                {local.onSearchQueryChange ? (
                    <InputGroup
                        data-busy={local.searching ? "" : undefined}
                        data-happy-desktop-ui="file-browser-search"
                    >
                        <InputGroupInput
                            aria-label={searchLabel}
                            onChange={(event) =>
                                local.onSearchQueryChange?.(event.currentTarget.value)
                            }
                            placeholder={searchLabel}
                            value={local.searchQuery ?? ""}
                        />
                        <InputGroupAddon>
                            {local.searching ? <Spinner /> : <SearchIcon />}
                        </InputGroupAddon>
                    </InputGroup>
                ) : null}
                {note ? (
                    <p
                        className="px-2 text-xs text-sidebar-foreground/70"
                        data-happy-desktop-ui="file-browser-note"
                    >
                        {note}
                    </p>
                ) : null}
            </SidebarHeader>
            {/* The tree does its own scrolling here, because a checkout
                    listing draws only the rows on screen and nothing outside it
                    can know how tall the rest would have been. */}
            <SidebarContent data-happy-desktop-ui="file-browser-body">
                <FileTreeMenu
                    emptyLabel={local.emptyLabel}
                    label={label}
                    loading={local.loading}
                    loadingLabel={local.loadingLabel}
                    nodes={local.nodes}
                    filesUnavailable={local.fileActionsUnavailable}
                    onDirectoryPrefetch={local.onDirectoryPrefetch}
                    onFilePrefetch={local.onFilePrefetch}
                    onLoadMore={local.onLoadMore}
                    onOpen={local.onOpen}
                    onReveal={local.onReveal}
                    onOpenBeside={local.onOpenBeside}
                    onShowChanges={local.onShowChanges}
                    onSelect={local.onSelect}
                    onToggle={local.onToggle}
                    selectedId={local.selectedId}
                    virtualize
                />
            </SidebarContent>
        </FileTreeSidebar>
    );
}
