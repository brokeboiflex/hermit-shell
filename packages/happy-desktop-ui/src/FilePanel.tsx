import { FilesIcon, XIcon } from "lucide-react";
import { type CSSProperties } from "react";
import { partitionComponentProps } from "./componentProps";
import { Button } from "./components/ui/button";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import { SidebarContent, SidebarHeader, SidebarSeparator } from "./components/ui/sidebar";
import { FileTreeMenu, FileTreeSidebar, type FileTreeNode, type FileTreeProps } from "./FileTree";
export type FilePanelProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    title?: string;
    /** Header subtitle — typically the branch name or workspace revision. */
    subtitle?: string;
    onClose?: () => void;
    closeLabel?: string;
    /** The workspace tree. Passed straight through to FileTree. */
    nodes: readonly FileTreeNode[];
    selectedId?: FileTreeProps["selectedId"];
    onSelect?: FileTreeProps["onSelect"];
    onOpen?: FileTreeProps["onOpen"];
    onToggle?: FileTreeProps["onToggle"];
    onLoadMore?: FileTreeProps["onLoadMore"];
    loading?: boolean;
    loadingLabel?: string;
    emptyLabel?: string;
    /** Optional message shown under the header (e.g. a git-status hint). */
    note?: string;
};
/**
 * C-053 FilePanel — the workspace file-tree side panel: a stock Sidebar whose
 * header is an Item (the Files glyph, the title over the branch or revision,
 * and a close button), then the FileTree menu. Props only — the app supplies
 * the tree nodes and the selection/expansion handlers; the panel never fetches.
 */
export function FilePanel(props: FilePanelProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "title",
        "subtitle",
        "onClose",
        "closeLabel",
        "nodes",
        "selectedId",
        "onSelect",
        "onOpen",
        "onToggle",
        "onLoadMore",
        "loading",
        "loadingLabel",
        "emptyLabel",
        "note",
    ]);
    return (
        <FileTreeSidebar
            className={local.className}
            data-happy-desktop-ui="file-panel"
            data-testid={local["data-testid"]}
            {...(local.style === undefined ? {} : { style: local.style })}
        >
            <SidebarHeader>
                <Item size="xs">
                    <ItemMedia variant="icon">
                        <FilesIcon />
                    </ItemMedia>
                    <ItemContent>
                        <ItemTitle>{local.title ?? "Files"}</ItemTitle>
                        {local.subtitle ? (
                            <ItemDescription>{local.subtitle}</ItemDescription>
                        ) : null}
                    </ItemContent>
                    {local.onClose ? (
                        <ItemActions>
                            <Button
                                aria-label={local.closeLabel ?? "Close files"}
                                onClick={() => local.onClose?.()}
                                size="icon-sm"
                                variant="ghost"
                            >
                                <XIcon />
                            </Button>
                        </ItemActions>
                    ) : null}
                </Item>
                {local.note ? (
                    <p
                        className="px-2 text-xs text-sidebar-foreground/70"
                        data-happy-desktop-ui="file-panel-note"
                    >
                        {local.note}
                    </p>
                ) : null}
            </SidebarHeader>
            <SidebarSeparator />
            <SidebarContent data-happy-desktop-ui="file-panel-body">
                <FileTreeMenu
                    emptyLabel={local.emptyLabel}
                    loading={local.loading}
                    loadingLabel={local.loadingLabel}
                    nodes={local.nodes}
                    onLoadMore={local.onLoadMore}
                    onOpen={local.onOpen}
                    onSelect={local.onSelect}
                    onToggle={local.onToggle}
                    selectedId={local.selectedId}
                />
            </SidebarContent>
        </FileTreeSidebar>
    );
}
