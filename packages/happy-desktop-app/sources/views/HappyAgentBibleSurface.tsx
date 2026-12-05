import { useSyncExternalStore } from "react";
import type {
    HappyAgentBibleAddition,
    HappyAgentBibleFile,
    HappyAgentBibleFilesSnapshot,
    HappyAgentBibleFilesStore,
    HappyAgentBibleSnapshot,
    HappyAgentBibleStore,
    HappyAgentClockStore,
    HappyAgentTaskId,
} from "happy-desktop-state";
import {
    filePreviewKind,
    HappyAgentBiblePage,
    type FileTreeNode,
    type HappyAgentBibleAdditionView,
    type HappyAgentBibleFileView,
    type HappyAgentBiblePageState,
} from "happy-desktop-ui";

/**
 * What a file's name says it holds, for the element that shows it. The bytes
 * come from outside the product, so the name is all there is to go on.
 */
const MEDIA_TYPES: Readonly<Record<string, string>> = {
    avif: "image/avif",
    bmp: "image/bmp",
    gif: "image/gif",
    heic: "image/heic",
    ico: "image/x-icon",
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    png: "image/png",
    svg: "image/svg+xml",
    tiff: "image/tiff",
    webp: "image/webp",
    m4v: "video/mp4",
    mkv: "video/x-matroska",
    mov: "video/quicktime",
    mp4: "video/mp4",
    webm: "video/webm",
    aac: "audio/aac",
    flac: "audio/flac",
    m4a: "audio/mp4",
    mp3: "audio/mpeg",
    ogg: "audio/ogg",
    wav: "audio/wav",
    pdf: "application/pdf",
};

/** Kinds the page shows from an address rather than as text. */
const URL_KINDS = new Set(["image", "video", "audio", "pdf"]);

/**
 * One Happy Agent's Bible, browsed. It owns one subscription to the Bible's
 * status and one to its files, which is what reads and follows them, so both
 * last exactly as long as the page is on screen; and its own clock, for
 * "synced 5 minutes ago".
 */
export function HappyAgentBibleSurface(props: {
    readonly bible: HappyAgentBibleStore;
    readonly files: HappyAgentBibleFilesStore;
    readonly clock: HappyAgentClockStore;
    readonly unavailable?: string;
    online(): boolean;
    onSettingsOpen(): void;
    onTaskOpen(taskId: HappyAgentTaskId): void;
}) {
    const { bible, files } = props;
    const status = useSyncExternalStore(bible.subscribe, bible.get, bible.get);
    const snapshot = useSyncExternalStore(files.subscribe, files.get, files.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const root = snapshot.directories.get("");
    const rootEmpty = root === undefined || root.entries.length === 0;
    const mergeTaskId =
        status.bible.kind === "ready" && status.bible.status.state === "merging"
            ? status.bible.status.mergeTaskId
            : null;
    const file = snapshot.file === null ? undefined : fileView(snapshot.file);
    return (
        <HappyAgentBiblePage
            additions={snapshot.additions.map(additionView)}
            bible={pageState(status)}
            nodes={nodesOf(snapshot.directories, snapshot.expanded, "")}
            now={now}
            treeLoading={rootEmpty && (root === undefined || root.loading)}
            {...(rootEmpty && root?.error ? { treeError: root.error } : {})}
            {...(file === undefined ? {} : { file })}
            {...(snapshot.note === null
                ? {}
                : {
                      note: {
                          title: snapshot.note.title,
                          pending: snapshot.note.pending,
                          ...(snapshot.note.error === null ? {} : { error: snapshot.note.error }),
                      },
                  })}
            onAdditionDismiss={(id) => files.additionDismiss(id)}
            onDirectoryMoreLoad={(path) => files.directoryMoreLoad(path)}
            onDirectoryToggle={(path, expanded) => files.directoryToggle(path, expanded)}
            onFileClose={() => files.fileClose()}
            onFileOpen={(path) => files.fileOpen(path)}
            onFileRevert={() => files.fileRevert()}
            onFileSave={() => {
                if (props.online()) files.fileSave();
            }}
            onFileTextChange={(text) => files.fileTextUpdate(text)}
            onFilesAdd={(added) => {
                if (props.online()) files.filesAdd(added);
            }}
            onNoteClose={() => files.noteClose()}
            onNoteOpen={() => files.noteOpen()}
            onNoteSubmit={() => {
                if (props.online()) files.noteSubmit();
            }}
            onNoteTitleChange={(title) => files.noteTitleUpdate(title)}
            onSettingsOpen={props.onSettingsOpen}
            {...(mergeTaskId === null
                ? {}
                : { onMergeTaskOpen: () => props.onTaskOpen(mergeTaskId) })}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

function pageState(snapshot: HappyAgentBibleSnapshot): HappyAgentBiblePageState {
    const read = snapshot.bible;
    if (read.kind !== "ready") return read;
    const { status } = read;
    if (status.remote === null) return { kind: "disconnected" };
    return {
        kind: "connected",
        state: status.state,
        ...(status.syncedAt === null ? {} : { syncedAt: status.syncedAt }),
        ...(status.error === null ? {} : { error: status.error }),
        ...(status.skipped.length === 0 ? {} : { skipped: status.skipped.length }),
    };
}

/**
 * One folder's entries as tree rows, with the open folders' own rows inside
 * them. It reads only the listings and which folders are open, so typing in
 * the open file rebuilds no row.
 */
function nodesOf(
    directories: HappyAgentBibleFilesSnapshot["directories"],
    open: HappyAgentBibleFilesSnapshot["expanded"],
    path: string,
): FileTreeNode[] {
    const directory = directories.get(path);
    if (directory === undefined) return [];
    return directory.entries.map((entry): FileTreeNode => {
        if (entry.type !== "directory") return { id: entry.path, kind: "file", name: entry.name };
        const expanded = open.has(entry.path);
        const listing = directories.get(entry.path);
        return {
            id: entry.path,
            kind: "directory",
            name: entry.name,
            expanded,
            loading: listing?.loading === true && listing.entries.length === 0,
            hasMore: listing?.hasMore === true,
            ...(expanded ? { children: nodesOf(directories, open, entry.path) } : {}),
        };
    });
}

function mediaUrl(path: string, base64: string): string | undefined {
    if (!URL_KINDS.has(filePreviewKind(path))) return undefined;
    const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
    const dot = name.lastIndexOf(".");
    const type = dot > 0 ? MEDIA_TYPES[name.slice(dot + 1)] : undefined;
    return type === undefined ? undefined : `data:${type};base64,${base64}`;
}

function fileView(file: HappyAgentBibleFile): HappyAgentBibleFileView {
    const { path, content } = file;
    if (content.kind === "loading") return { kind: "loading", path };
    if (content.kind === "failed") return { kind: "failed", path, message: content.message };
    // A picture is shown as one even when its bytes read as text, as an SVG's do.
    const url = mediaUrl(path, content.base64);
    if (url !== undefined || content.text === null)
        return { kind: "bytes", path, size: content.size, ...(url === undefined ? {} : { url }) };
    const { draft } = file;
    return {
        kind: "text",
        path,
        value: draft?.text ?? content.text,
        dirty: draft !== null,
        saving: file.saving,
        ...(file.saveError === null ? {} : { saveError: file.saveError }),
        changed: draft !== null && draft.baseHash !== content.hash,
        created: file.origin === "created",
    };
}

function additionView(addition: HappyAgentBibleAddition): HappyAgentBibleAdditionView {
    const { id, name, status } = addition;
    switch (status.kind) {
        case "adding":
            return { id, name, status: "adding" };
        case "added":
            return { id, name, status: "added", detail: status.path };
        case "failed":
            return { id, name, status: "failed", detail: status.message };
    }
}
