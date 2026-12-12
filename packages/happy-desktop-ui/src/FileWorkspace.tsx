import { FilesIcon } from "lucide-react";
import { useState, type MouseEventHandler, type ReactNode } from "react";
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
 * A file stays beside its searchable workspace tree within the same tab: the
 * open file's column, then the Files sidebar on the right with its own border,
 * as shadcn's sidebar-14 and sidebar-15 put a sidebar beside the content. The
 * tree stays mounted while hidden, so its scroll, search and menu survive.
 */
export function FileWorkspace(props: FileWorkspaceProps) {
    const [filesVisible, setFilesVisible] = useState(true);
    return (
        <div className="flex min-h-0 min-w-0 flex-1" data-happy-desktop-ui="file-workspace">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                {props.children({
                    filesVisible,
                    onFilesToggle: () => setFilesVisible(!filesVisible),
                })}
            </div>
            <aside
                aria-label="Workspace files"
                className="flex min-h-0 w-[clamp(160px,30%,280px)] shrink-0 border-l"
                hidden={!filesVisible}
            >
                {props.browser}
            </aside>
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
