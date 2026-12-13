import { FilesIcon } from "lucide-react";
import { useState, type MouseEventHandler, type ReactNode } from "react";
import type { PanelImperativeHandle } from "react-resizable-panels";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./components/ui/resizable";
import { Toggle } from "./components/ui/toggle";
import { EmptyState } from "./EmptyState";

export interface FileWorkspaceControls {
    readonly filesVisible: boolean;
    readonly onFilesToggle: () => void;
}

export interface FileWorkspaceProps {
    readonly browser: ReactNode;
    readonly children: (controls: FileWorkspaceControls) => ReactNode;
}

/**
 * A file stays beside its searchable workspace tree within the same tab,
 * composed as a stock ResizablePanelGroup: the open file's panel, a
 * ResizableHandle, and the collapsible Files sidebar panel on the right. The
 * tree stays mounted while collapsed, so its scroll, search and menu survive.
 */
export function FileWorkspace(props: FileWorkspaceProps) {
    const [filesVisible, setFilesVisible] = useState(true);
    // The Files panel's handle is kept in state, not a ref: the toggle is handed
    // to `children` during render, where reading a ref is not allowed.
    const [browserPanel, setBrowserPanel] = useState<PanelImperativeHandle | null>(null);
    const toggleFiles = () => {
        if (!browserPanel) {
            setFilesVisible((visible) => !visible);
            return;
        }
        if (browserPanel.isCollapsed()) browserPanel.expand();
        else browserPanel.collapse();
    };
    return (
        <div className="flex min-h-0 min-w-0 flex-1">
            <ResizablePanelGroup
                className="min-w-0 flex-1"
                data-happy-desktop-ui="file-workspace"
                orientation="horizontal"
            >
                <ResizablePanel id="file-workspace-content" minSize="40%">
                    <div className="flex h-full min-h-0 min-w-0 flex-col">
                        {props.children({
                            filesVisible,
                            onFilesToggle: toggleFiles,
                        })}
                    </div>
                </ResizablePanel>
                <ResizableHandle
                    aria-label="Resize workspace files"
                    className={filesVisible ? undefined : "hidden"}
                    disabled={!filesVisible}
                />
                <ResizablePanel
                    collapsedSize={0}
                    collapsible
                    defaultSize={240}
                    groupResizeBehavior="preserve-pixel-size"
                    id="file-workspace-browser"
                    maxSize={420}
                    minSize={160}
                    onResize={(size) => {
                        const nextVisible = size.inPixels > 0;
                        if (nextVisible !== filesVisible) setFilesVisible(nextVisible);
                    }}
                    panelRef={setBrowserPanel}
                >
                    <aside
                        aria-label="Workspace files"
                        className="flex h-full min-h-0 w-full min-w-0 flex-col"
                        hidden={!filesVisible}
                    >
                        {props.browser}
                    </aside>
                </ResizablePanel>
            </ResizablePanelGroup>
        </div>
    );
}

/**
 * A file surface's header row: the file's name and facts on the left, its
 * controls on the right, over a bottom border, the way sidebar-11's page header
 * sits over the content. Wraps rather than clipping in a narrow pane.
 */
export function FileWorkspaceHeader(props: {
    children: ReactNode;
    onContextMenu?: MouseEventHandler<HTMLElement>;
    "data-happy-desktop-ui"?: string;
}) {
    return (
        <header
            className="flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b px-3 py-1.5"
            data-happy-desktop-ui={props["data-happy-desktop-ui"]}
            onContextMenu={props.onContextMenu}
        >
            {props.children}
        </header>
    );
}

/** The header's trailing controls, pushed to the end of the row. */
export function FileWorkspaceHeaderActions(props: {
    children: ReactNode;
    "data-happy-desktop-ui"?: string;
}) {
    return (
        <div
            className="ms-auto flex shrink-0 flex-wrap items-center gap-1"
            data-happy-desktop-ui={props["data-happy-desktop-ui"]}
        >
            {props.children}
        </div>
    );
}

/** Shows or hides the Files sidebar beside the open file: a stock Toggle. */
export function FileWorkspaceFilesToggle(props: { files: FileWorkspaceControls }) {
    return (
        <Toggle
            aria-label={props.files.filesVisible ? "Hide file tree" : "Show file tree"}
            onPressedChange={() => props.files.onFilesToggle()}
            pressed={props.files.filesVisible}
            size="sm"
        >
            <FilesIcon />
        </Toggle>
    );
}

/** The document under the header, filling what is left of the column. */
export function FileWorkspaceBody(props: { children: ReactNode }) {
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col">{props.children}</div>;
}

/** Alerts about the open file (disk changes, revalidation), above it. */
export function FileWorkspaceNotices(props: { children: ReactNode }) {
    return <div className="flex shrink-0 flex-col">{props.children}</div>;
}

export function FileWorkspaceEmpty(props: { files: FileWorkspaceControls }) {
    return (
        <>
            <FileWorkspaceHeader>
                <span className="text-sm font-medium">Workspace files</span>
                <FileWorkspaceHeaderActions>
                    <FileWorkspaceFilesToggle files={props.files} />
                </FileWorkspaceHeaderActions>
            </FileWorkspaceHeader>
            <FileWorkspaceBody>
                <EmptyState
                    description="Select a file from the workspace tree."
                    icon="files"
                    size="panel"
                    title="Open file"
                />
            </FileWorkspaceBody>
        </>
    );
}
