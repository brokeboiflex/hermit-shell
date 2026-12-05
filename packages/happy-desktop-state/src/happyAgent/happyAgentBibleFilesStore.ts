import {
    BIBLE_FILES_WORKSPACE_ID,
    HappyAgentApiError,
    type FileTreeEntry,
    type HappyAgentClient,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentBibleStore } from "./happyAgentBibleStore.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";

/** The largest file the Bible syncs: a larger one stays out of the repository. */
export const HAPPY_AGENT_BIBLE_FILE_MAX_BYTES = 50 * 1024 * 1024;

/** Where new notes and added files go. The Bible's own `RULES.md` decides where they end up. */
export const HAPPY_AGENT_BIBLE_INBOX = "inbox";

/** How many entries one folder read asks for. */
const PAGE_SIZE = 500;

/** One entry of a Bible folder, as the Happy Agent lists it. */
export type HappyAgentBibleEntry = FileTreeEntry;

/** One folder's listing, read when the folder is opened. */
export interface HappyAgentBibleDirectory {
    /** Sorted by name, as the Happy Agent lists them; `.git` is never among them. */
    readonly entries: readonly HappyAgentBibleEntry[];
    /** More entries are there to be read with `directoryMoreLoad`. */
    readonly hasMore: boolean;
    /** A read of this folder is on its way. */
    readonly loading: boolean;
    /** Why the last read failed. What was read before stays. */
    readonly error: string | null;
}

/** What one open file holds. */
export type HappyAgentBibleFileContent =
    | { readonly kind: "loading" }
    | { readonly kind: "failed"; readonly message: string }
    | {
          readonly kind: "ready";
          /** The sha256 the next write is compared against. */
          readonly hash: string;
          /** The bytes, base64, as the Happy Agent sent them. */
          readonly base64: string;
          /** The bytes as text, or `null` when they are not UTF-8 text. */
          readonly text: string | null;
          readonly size: number;
      };

/** The file being looked at, and the edits to it that are not saved yet. */
export interface HappyAgentBibleFile {
    readonly path: string;
    /** `created`: it was made here as a new note, so it opens to be written. */
    readonly origin: "opened" | "created";
    readonly content: HappyAgentBibleFileContent;
    /**
     * Edits not yet saved, and the version of the file they were made to,
     * which the save is compared against. `null` while nothing is edited.
     */
    readonly draft: { readonly text: string; readonly baseHash: string | null } | null;
    readonly saving: boolean;
    /** Why the last save did not happen. */
    readonly saveError: string | null;
}

/** The open New note surface. */
export interface HappyAgentBibleNote {
    readonly title: string;
    readonly pending: boolean;
    readonly error: string | null;
}

/** One file being added, or how adding it ended. */
export interface HappyAgentBibleAddition {
    readonly id: number;
    readonly name: string;
    readonly status:
        | { readonly kind: "adding" }
        | { readonly kind: "added"; readonly path: string }
        | { readonly kind: "failed"; readonly message: string };
}

export interface HappyAgentBibleFilesSnapshot {
    /** Folder listings read so far, by path; `""` is the Bible folder itself. */
    readonly directories: ReadonlyMap<string, HappyAgentBibleDirectory>;
    /** Folders the reader opened. The Bible folder itself is always open. */
    readonly expanded: ReadonlySet<string>;
    readonly file: HappyAgentBibleFile | null;
    readonly note: HappyAgentBibleNote | null;
    /** Files added from this window, most recent last. */
    readonly additions: readonly HappyAgentBibleAddition[];
}

/**
 * The files of one Happy Agent's Bible: its folders as the reader opens them,
 * one file to read or edit, new notes, and files added to it.
 */
export interface HappyAgentBibleFilesStore {
    get(): HappyAgentBibleFilesSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens or closes a folder. Opening one reads it if it has not been read. */
    directoryToggle(path: string, expanded: boolean): void;
    directoryMoreLoad(path: string): void;
    /** Reads one file to show it. Edits to the file shown before are kept only if saved. */
    fileOpen(path: string): void;
    fileClose(): void;
    /** The open file's text as it is edited. */
    fileTextUpdate(text: string): void;
    /** Writes the edits over the version they were made to. */
    fileSave(): void;
    /** Lets the edits go. */
    fileRevert(): void;
    noteOpen(): void;
    noteClose(): void;
    noteTitleUpdate(title: string): void;
    /** Makes the note in the inbox and opens it. */
    noteSubmit(): void;
    /** Copies files into the inbox, each under its own name. */
    filesAdd(files: readonly File[]): void;
    /** Lets a finished addition go, with the finished ones before it that it replaced. */
    additionDismiss(id: number): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentBibleFilesStoreDeps {
    readonly sync: HappyAgentSync;
    readonly client: Pick<
        HappyAgentClient,
        "getBibleFileTree" | "readBibleFile" | "writeBibleFile"
    >;
    /** Whether a Bible is connected, and when its folder may have just been made. */
    readonly bible: HappyAgentBibleStore;
}

const ROOT = "";
const NO_DIRECTORIES: ReadonlyMap<string, HappyAgentBibleDirectory> = new Map();
const ROOT_EXPANDED: ReadonlySet<string> = new Set([ROOT]);

const INITIAL: HappyAgentBibleFilesSnapshot = {
    directories: NO_DIRECTORIES,
    expanded: ROOT_EXPANDED,
    file: null,
    note: null,
    additions: [],
};

/** The most additions kept to show; older finished ones are let go. */
const ADDITIONS_KEPT = 20;

function base64OfBytes(bytes: Uint8Array): string {
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return btoa(binary);
}

function bytesOfBase64(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
}

/** The bytes as text, or `null` when they are not UTF-8 text. */
function textOf(bytes: Uint8Array): string | null {
    if (bytes.includes(0)) return null;
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
        return null;
    }
}

function readyContent(base64: string, hash: string): HappyAgentBibleFileContent {
    const bytes = bytesOfBase64(base64);
    return { kind: "ready", hash, base64, text: textOf(bytes), size: bytes.length };
}

function textContent(text: string, hash: string): HappyAgentBibleFileContent {
    const bytes = new TextEncoder().encode(text);
    return { kind: "ready", hash, base64: base64OfBytes(bytes), text, size: bytes.length };
}

/** The folder a path sits in; `""` for one at the top of the Bible. */
function parentOf(path: string): string {
    const cut = path.lastIndexOf("/");
    return cut < 0 ? ROOT : path.slice(0, cut);
}

/**
 * A note's file name from its title: lower case, words joined by hyphens,
 * letters of any script kept and their accents dropped.
 */
export function happyAgentBibleNoteSlug(title: string): string {
    return title
        .normalize("NFKD")
        .replace(/\p{M}+/gu, "")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-+|-+$/gu, "")
        .slice(0, 80)
        .replace(/-+$/u, "");
}

/** The write was refused because a file is already at the path, or changed under it. */
function hashMismatch(error: unknown): error is HappyAgentApiError {
    return (
        error instanceof HappyAgentApiError &&
        error.status === 409 &&
        error.code === "hash_mismatch"
    );
}

/** The current hash a refused compare-and-swap names, `null` when the file is gone. */
function currentHashOf(error: HappyAgentApiError): string | null {
    const hash = error.body?.["hash"];
    return typeof hash === "string" ? hash : null;
}

/** `name`, then `name-2`, `name-3`… before the extension, for a file whose name is taken. */
function nameNumbered(name: string, attempt: number): string {
    if (attempt === 1) return name;
    const dot = name.lastIndexOf(".");
    const stem = dot > 0 ? name.slice(0, dot) : name;
    const extension = dot > 0 ? name.slice(dot) : "";
    return `${stem}-${String(attempt)}${extension}`;
}

/**
 * Creates the files store for one Happy Agent's Bible.
 *
 * The constructor opens nothing. While it has subscribers it watches the
 * Bible store, reads the Bible folder once a repository is connected, and
 * follows `files.updated` for the Bible: an open folder or file the change
 * names, or every one when it names none, is read again. After a gap in the
 * feed everything open is read again. Nothing here polls.
 */
export function happyAgentBibleFilesStoreCreate(
    deps: HappyAgentBibleFilesStoreDeps,
): HappyAgentBibleFilesStore {
    const store = createStore<HappyAgentBibleFilesSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    let controller: AbortController | undefined;
    let statusRelease: (() => void) | undefined;
    let disposed = false;
    /** The repository the listings were read from; a different one starts afresh. */
    let remote: string | null = null;
    /**
     * The commit the Bible was at when what is on show was last read. A new
     * one, from a sync or a commit here, may have changed any of it.
     */
    let head: string | null = null;
    /** The next cursor of each folder that has more, kept out of the snapshot. */
    const cursors = new Map<string, string>();
    /** Counts each folder's reads, so a late answer knows it was overtaken. */
    const directoryReads = new Map<string, number>();
    /** Counts file reads, so a late answer for another file is dropped. */
    let fileReads = 0;
    let additionIds = 0;
    /** Unsaved edits to files that are not open, kept until the file is opened again. */
    const drafts = new Map<string, NonNullable<HappyAgentBibleFile["draft"]>>();

    /** Keeps the open file's unsaved edits aside before another file takes its place. */
    const draftStash = (): void => {
        const file = store.getState().file;
        if (file?.draft) drafts.set(file.path, file.draft);
    };

    const directorySet = (path: string, directory: HappyAgentBibleDirectory | undefined): void => {
        const directories = new Map(store.getState().directories);
        if (directory === undefined) directories.delete(path);
        else directories.set(path, directory);
        store.setState({ directories });
    };

    const fileSet = (path: string, change: Partial<HappyAgentBibleFile>): void => {
        const file = store.getState().file;
        if (file === null || file.path !== path) return;
        store.setState({ file: { ...file, ...change } });
    };

    const additionSet = (id: number, status: HappyAgentBibleAddition["status"]): void => {
        store.setState({
            additions: store
                .getState()
                .additions.map((addition) =>
                    addition.id === id ? { ...addition, status } : addition,
                ),
        });
    };

    /**
     * Lets every listing, the open file, and what was added go, as for a
     * Bible no longer there: they belonged to the repository that was.
     */
    const reset = (): void => {
        cursors.clear();
        directoryReads.clear();
        drafts.clear();
        fileReads += 1;
        store.setState({
            directories: NO_DIRECTORIES,
            expanded: ROOT_EXPANDED,
            file: null,
            additions: [],
        });
    };

    /** Reads one folder's first page, or its next one, and keeps whatever answers last. */
    const directoryRead = (path: string, more: boolean): void => {
        if (disposed || remote === null) return;
        const cursor = more ? cursors.get(path) : undefined;
        if (more && cursor === undefined) return;
        const asked = (directoryReads.get(path) ?? 0) + 1;
        directoryReads.set(path, asked);
        const current = store.getState().directories.get(path);
        directorySet(path, {
            entries: current?.entries ?? [],
            hasMore: current?.hasMore ?? false,
            loading: true,
            error: null,
        });
        void deps.client
            .getBibleFileTree({
                ...(path === ROOT ? {} : { path }),
                ...(cursor === undefined ? {} : { cursor }),
                limit: PAGE_SIZE,
            })
            .then(
                (page) => {
                    if (disposed || directoryReads.get(path) !== asked) return;
                    const held = store.getState().directories.get(path)?.entries ?? [];
                    const read = more ? [...held, ...page.entries] : page.entries;
                    if (page.nextCursor === null) cursors.delete(path);
                    else cursors.set(path, page.nextCursor);
                    directorySet(path, {
                        entries: referencesPreserve(held, read),
                        hasMore: page.nextCursor !== null,
                        loading: false,
                        error: null,
                    });
                },
                (error: unknown) => {
                    if (disposed || directoryReads.get(path) !== asked) return;
                    // A folder that is gone closes; what was read of any other stays.
                    if (
                        path !== ROOT &&
                        error instanceof HappyAgentApiError &&
                        error.status === 404
                    ) {
                        const expanded = new Set(store.getState().expanded);
                        expanded.delete(path);
                        cursors.delete(path);
                        directorySet(path, undefined);
                        store.setState({ expanded });
                        return;
                    }
                    const held = store.getState().directories.get(path);
                    directorySet(path, {
                        entries: held?.entries ?? [],
                        hasMore: held?.hasMore ?? false,
                        loading: false,
                        error: happyAgentUserError(error).message,
                    });
                },
            );
    };

    /** Reads the open file again, keeping any edits to it. */
    const fileRead = (path: string): void => {
        if (disposed) return;
        fileReads += 1;
        const asked = fileReads;
        void deps.client.readBibleFile(path).then(
            (response) => {
                if (disposed || asked !== fileReads) return;
                const file = store.getState().file;
                if (file === null || file.path !== path) return;
                // The same bytes say nothing new.
                if (file.content.kind === "ready" && file.content.hash === response.hash) return;
                fileSet(path, { content: readyContent(response.content, response.hash) });
            },
            (error: unknown) => {
                if (disposed || asked !== fileReads) return;
                const gone = error instanceof HappyAgentApiError && error.status === 404;
                fileSet(path, {
                    content: {
                        kind: "failed",
                        message: gone
                            ? "This file is no longer in the Bible."
                            : happyAgentUserError(error).message,
                    },
                });
            },
        );
    };

    /** Everything on show is read again: after a gap in the feed, or a change naming nothing. */
    const everythingRead = (): void => {
        for (const path of store.getState().directories.keys()) directoryRead(path, false);
        const file = store.getState().file;
        if (file !== null) fileRead(file.path);
    };

    /**
     * The Bible store said something: a repository came, went, its folder was
     * made, or it moved to another commit.
     */
    const statusChanged = (): void => {
        if (disposed) return;
        const bible = deps.bible.get().bible;
        if (bible.kind !== "ready") return;
        const next = bible.status.remote;
        if (next !== remote) {
            remote = next;
            reset();
        }
        if (remote === null) return;
        const root = store.getState().directories.get(ROOT);
        const moved = bible.status.head !== head;
        head = bible.status.head;
        // A first read, or one refused before the first clone made the folder.
        if (root === undefined || (root.error !== null && !root.loading))
            directoryRead(ROOT, false);
        // `files.updated` names what changed in a folder that is watched; a new
        // commit is the Happy Agent's own word that the files changed, so
        // whatever is on show is read again even where no event arrived.
        else if (moved) everythingRead();
    };

    /** The private writer for one `files.updated` hint about the Bible. */
    const filesChanged = (paths: readonly string[] | null): void => {
        if (remote === null) return;
        if (paths === null) {
            everythingRead();
            return;
        }
        const directories = store.getState().directories;
        const stale = new Set<string>();
        for (const path of paths) {
            if (directories.has(path)) stale.add(path);
            // A folder that is not listed may be new, so the nearest listed one gains an entry.
            let parent = parentOf(path);
            while (!directories.has(parent) && parent !== ROOT) parent = parentOf(parent);
            if (directories.has(parent)) stale.add(parent);
        }
        for (const path of stale) directoryRead(path, false);
        const file = store.getState().file;
        if (file !== null && paths.includes(file.path)) fileRead(file.path);
    };

    const follow = async (active: AbortController): Promise<void> => {
        for await (const input of deps.sync.follow({
            signal: active.signal,
            events: ["files.updated"],
        })) {
            if (active.signal.aborted) return;
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                everythingRead();
            } else if (input.kind === "update" && input.update.kind === "connected") {
                everythingRead();
            } else if (
                input.kind === "update" &&
                input.update.kind === "event" &&
                input.update.event.type === "files.updated" &&
                input.update.event.payload.workspaceId === BIBLE_FILES_WORKSPACE_ID
            ) {
                filesChanged(input.update.event.payload.paths);
            }
        }
    };

    const followEnsure = (): void => {
        if (disposed || listeners.size === 0 || controller !== undefined) return;
        const active = new AbortController();
        controller = active;
        void follow(active)
            .catch(() => undefined)
            .finally(() => {
                if (controller === active) controller = undefined;
            });
    };

    /**
     * Writes a new file into the inbox under `name`, or the first numbered
     * name that is free, and answers with the path it landed on.
     */
    const inboxWrite = async (name: string, content: string): Promise<string> => {
        for (let attempt = 1; ; attempt += 1) {
            const path = `${HAPPY_AGENT_BIBLE_INBOX}/${nameNumbered(name, attempt)}`;
            try {
                await deps.client.writeBibleFile({ path, content, expectedHash: null });
                return path;
            } catch (error) {
                if (!hashMismatch(error) || attempt >= 50) throw error;
            }
        }
    };

    const fileAdd = (file: File): void => {
        additionIds += 1;
        const id = additionIds;
        const current = store.getState().additions;
        const finished = current.filter((addition) => addition.status.kind !== "adding");
        const dropped = new Set(
            finished.slice(0, Math.max(0, finished.length - ADDITIONS_KEPT + 1)),
        );
        const kept = current.filter((addition) => !dropped.has(addition));
        store.setState({
            additions: [...kept, { id, name: file.name, status: { kind: "adding" } }],
        });
        if (file.size > HAPPY_AGENT_BIBLE_FILE_MAX_BYTES) {
            additionSet(id, {
                kind: "failed",
                message: `${file.name} is over 50 MB, so the Bible won’t sync it. Keep it where it is and save a note that says where it is.`,
            });
            return;
        }
        void file
            .arrayBuffer()
            .then(
                (buffer) => inboxWrite(file.name, base64OfBytes(new Uint8Array(buffer))),
                () => {
                    throw new Error(
                        `${file.name} could not be read. A folder can’t be added: add the files in it instead.`,
                    );
                },
            )
            .then(
                (path) => {
                    if (!disposed) additionSet(id, { kind: "added", path });
                },
                (error: unknown) => {
                    if (!disposed)
                        additionSet(id, {
                            kind: "failed",
                            message: happyAgentUserError(error).message,
                        });
                },
            );
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (statusRelease === undefined) {
                statusRelease = deps.bible.subscribe(statusChanged);
                statusChanged();
            }
            followEnsure();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size !== 0) return;
                controller?.abort();
                controller = undefined;
                statusRelease?.();
                statusRelease = undefined;
            };
        },
        directoryToggle(path, expanded) {
            if (disposed || path === ROOT) return;
            const current = store.getState().expanded;
            if (current.has(path) === expanded) return;
            const next = new Set(current);
            if (expanded) next.add(path);
            else next.delete(path);
            store.setState({ expanded: next });
            // Read on every opening: a folder out of sight may no longer be watched.
            if (expanded) directoryRead(path, false);
        },
        directoryMoreLoad(path) {
            const directory = store.getState().directories.get(path);
            if (disposed || directory === undefined || directory.loading || !directory.hasMore)
                return;
            directoryRead(path, true);
        },
        fileOpen(path) {
            if (disposed || remote === null) return;
            const file = store.getState().file;
            if (file?.path === path && file.content.kind !== "failed") return;
            if (file?.path !== path) draftStash();
            const draft = drafts.get(path) ?? (file?.path === path ? file.draft : null);
            drafts.delete(path);
            store.setState({
                file: {
                    path,
                    origin: "opened",
                    content: { kind: "loading" },
                    draft,
                    saving: false,
                    saveError: null,
                },
            });
            fileRead(path);
        },
        fileClose() {
            if (disposed || store.getState().file === null) return;
            draftStash();
            fileReads += 1;
            store.setState({ file: null });
        },
        fileTextUpdate(text) {
            const file = store.getState().file;
            if (disposed || file === null || file.content.kind !== "ready") return;
            const baseHash = file.draft?.baseHash ?? file.content.hash;
            // Typing back to the version the edits began from leaves nothing to save.
            const unchanged = text === file.content.text && baseHash === file.content.hash;
            fileSet(file.path, { draft: unchanged ? null : { text, baseHash } });
        },
        fileSave() {
            const file = store.getState().file;
            if (disposed || file === null || file.draft === null || file.saving) return;
            const { path } = file;
            const { text, baseHash } = file.draft;
            fileSet(path, { saving: true, saveError: null });
            const content = base64OfBytes(new TextEncoder().encode(text));
            void deps.client.writeBibleFile({ path, content, expectedHash: baseHash }).then(
                ({ hash }) => {
                    const current = store.getState().file;
                    if (disposed || current === null || current.path !== path) return;
                    // A read asked for before the write would answer with the version it replaced.
                    fileReads += 1;
                    // Typing that went on while it saved is still to be saved, over this version.
                    const draft =
                        current.draft === null || current.draft.text === text
                            ? null
                            : { text: current.draft.text, baseHash: hash };
                    fileSet(path, {
                        content: textContent(text, hash),
                        draft,
                        saving: false,
                        saveError: null,
                    });
                },
                (error: unknown) => {
                    const current = store.getState().file;
                    if (disposed || current === null || current.path !== path) return;
                    if (hashMismatch(error)) {
                        // Saving again writes over the version that is there now.
                        fileSet(path, {
                            saving: false,
                            draft:
                                current.draft === null
                                    ? null
                                    : { ...current.draft, baseHash: currentHashOf(error) },
                            saveError:
                                "This note changed while you were editing it. Save again to keep your version, or revert to see the new one.",
                        });
                        fileRead(path);
                        return;
                    }
                    fileSet(path, {
                        saving: false,
                        saveError: happyAgentUserError(error).message,
                    });
                },
            );
        },
        fileRevert() {
            const file = store.getState().file;
            if (disposed || file === null || file.saving) return;
            if (file.draft === null && file.saveError === null) return;
            fileSet(file.path, { draft: null, saveError: null });
        },
        noteOpen() {
            if (disposed || remote === null || store.getState().note !== null) return;
            store.setState({ note: { title: "", pending: false, error: null } });
        },
        noteClose() {
            const note = store.getState().note;
            if (disposed || note === null || note.pending) return;
            store.setState({ note: null });
        },
        noteTitleUpdate(title) {
            const note = store.getState().note;
            if (disposed || note === null || note.pending) return;
            store.setState({ note: { title, pending: false, error: null } });
        },
        noteSubmit() {
            const note = store.getState().note;
            if (disposed || note === null || note.pending) return;
            const title = note.title.trim();
            const slug = happyAgentBibleNoteSlug(title);
            if (slug === "") return;
            const path = `${HAPPY_AGENT_BIBLE_INBOX}/${slug}.md`;
            const text = `# ${title}\n\n`;
            store.setState({ note: { ...note, pending: true, error: null } });
            const content = base64OfBytes(new TextEncoder().encode(text));
            void deps.client.writeBibleFile({ path, content, expectedHash: null }).then(
                ({ hash }) => {
                    if (disposed) return;
                    draftStash();
                    fileReads += 1;
                    // The new note is shown where it is: its folder opens, and
                    // is read at once rather than when the change is reported.
                    const folder = parentOf(path);
                    const expanded = new Set(store.getState().expanded);
                    expanded.add(folder);
                    const listed =
                        store
                            .getState()
                            .directories.get(ROOT)
                            ?.entries.some((entry) => entry.path === folder) ?? false;
                    store.setState({
                        note: null,
                        expanded,
                        file: {
                            path,
                            origin: "created",
                            content: textContent(text, hash),
                            draft: null,
                            saving: false,
                            saveError: null,
                        },
                    });
                    if (!listed) directoryRead(ROOT, false);
                    directoryRead(folder, false);
                },
                (error: unknown) => {
                    const current = store.getState().note;
                    if (disposed || current === null) return;
                    store.setState({
                        note: {
                            ...current,
                            pending: false,
                            error: hashMismatch(error)
                                ? `The inbox already has a note called ${slug}.md. Choose another title.`
                                : happyAgentUserError(error).message,
                        },
                    });
                },
            );
        },
        filesAdd(files) {
            if (disposed || remote === null) return;
            for (const file of files) fileAdd(file);
        },
        additionDismiss(id) {
            const additions = store.getState().additions;
            if (disposed || !additions.some((addition) => addition.id === id)) return;
            // The finished ones before it were already replaced by it, so they go too.
            store.setState({
                additions: additions.filter(
                    (addition) =>
                        addition.id > id || (addition.id < id && addition.status.kind === "adding"),
                ),
            });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            controller?.abort();
            controller = undefined;
            statusRelease?.();
            statusRelease = undefined;
            listeners.clear();
        },
    };
}

/** A stand-in where this window has no Happy Agent connection to ask. */
export const happyAgentBibleFilesStoreNoop: HappyAgentBibleFilesStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    directoryToggle: () => undefined,
    directoryMoreLoad: () => undefined,
    fileOpen: () => undefined,
    fileClose: () => undefined,
    fileTextUpdate: () => undefined,
    fileSave: () => undefined,
    fileRevert: () => undefined,
    noteOpen: () => undefined,
    noteClose: () => undefined,
    noteTitleUpdate: () => undefined,
    noteSubmit: () => undefined,
    filesAdd: () => undefined,
    additionDismiss: () => undefined,
    [Symbol.dispose]: () => undefined,
};
