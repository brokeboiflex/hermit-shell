import { useRef, useState, type CSSProperties, type DragEvent } from "react";
import { HAPPY_AGENT_BIBLE_INBOX, happyAgentBibleNoteSlug } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { FileEditor } from "../../FileEditor";
import { FilePreview, filePreviewKind, type FilePreviewContent } from "../../FilePreview";
import { FileTree, type FileTreeNode } from "../../FileTree";
import { Icon } from "../../Icon";
import { MarkdownDocument } from "../../MarkdownDocument";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { relativeTime } from "../../relativeTime";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import {
    happyAgentBibleErrorSentence,
    type HappyAgentBibleSyncState,
} from "../settings/HappyAgentBibleSettings";
import { systemMonitorBytes } from "../surfaces/systemMonitorFormat";

/** What is known of the Bible the page browses. */
export type HappyAgentBiblePageState =
    | { readonly kind: "loading" }
    /** The Happy Agent on this computer keeps no Bible. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    /** No repository is connected on this computer. */
    | { readonly kind: "disconnected" }
    | {
          readonly kind: "connected";
          readonly state: HappyAgentBibleSyncState;
          readonly syncedAt?: number;
          /** What stopped the last sync, while `failed`. */
          readonly error?: string;
          /** How many files over 50 MB stay on this computer, out of the repository. */
          readonly skipped?: number;
      };

/** The file open on the right. */
export type HappyAgentBibleFileView =
    | { readonly kind: "loading"; readonly path: string }
    | { readonly kind: "failed"; readonly path: string; readonly message: string }
    /** A text file, read and edited as text; a Markdown one also reads as a document. */
    | {
          readonly kind: "text";
          readonly path: string;
          /** The text in the editor: the edits, or the file as it is. */
          readonly value: string;
          /** There are edits that are not saved. */
          readonly dirty: boolean;
          readonly saving: boolean;
          readonly saveError?: string;
          /** The file changed elsewhere since the edits began. */
          readonly changed?: boolean;
          /** Made here as a new note, so it opens to be written. */
          readonly created?: boolean;
      }
    /** Bytes that are not text: shown from `url` when it is a picture, a recording, or a PDF. */
    | {
          readonly kind: "bytes";
          readonly path: string;
          readonly size: number;
          readonly url?: string;
      };

/** One file being added, or how adding it ended. */
export interface HappyAgentBibleAdditionView {
    readonly id: number;
    readonly name: string;
    readonly status: "adding" | "added" | "failed";
    /** Where it landed once added; why not once failed. */
    readonly detail?: string;
}

/** The open New note dialog. */
export interface HappyAgentBibleNoteView {
    readonly title: string;
    readonly pending: boolean;
    readonly error?: string;
}

export interface HappyAgentBiblePageProps {
    readonly bible: HappyAgentBiblePageState;
    /** The reference time "synced 5 minutes ago" is drawn against (epoch ms). */
    readonly now: number;
    /** The Bible's folders as far as they are open, `.git` never among them. */
    readonly nodes: readonly FileTreeNode[];
    /** The Bible folder itself has not been listed yet. */
    readonly treeLoading?: boolean;
    /** Why the Bible folder could not be listed. */
    readonly treeError?: string;
    readonly file?: HappyAgentBibleFileView;
    readonly note?: HappyAgentBibleNoteView;
    /** Files added from this window, most recent last. */
    readonly additions: readonly HappyAgentBibleAdditionView[];
    /** Why actions cannot currently reach this Happy Agent. */
    readonly unavailable?: string;
    onDirectoryToggle(path: string, expanded: boolean): void;
    onDirectoryMoreLoad(path: string): void;
    onFileOpen(path: string): void;
    onFileClose(): void;
    onFileTextChange(text: string): void;
    onFileSave(): void;
    onFileRevert(): void;
    onNoteOpen(): void;
    onNoteClose(): void;
    onNoteTitleChange(title: string): void;
    onNoteSubmit(): void;
    onFilesAdd(files: readonly File[]): void;
    onAdditionDismiss(id: number): void;
    /** Opens Settings › Bible. */
    onSettingsOpen(): void;
    /** Opens the task whose agent is merging; absent where there is none to open. */
    onMergeTaskOpen?(): void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** The header's one line about syncing. */
function syncText(bible: Extract<HappyAgentBiblePageState, { kind: "connected" }>, now: number) {
    switch (bible.state) {
        case "disconnected":
            return "Not connected";
        case "cloning":
            return "Cloning…";
        case "syncing":
            return "Syncing…";
        case "synced":
            return bible.syncedAt === undefined
                ? "Synced"
                : `Synced ${relativeTime(bible.syncedAt, now)}`;
        case "merging":
            return "Merging changes";
        case "failed":
            return "Sync failed";
    }
}

/** Whether a drag carries files from the computer. */
function draggingFiles(event: DragEvent<HTMLElement>): boolean {
    return [...event.dataTransfer.types].includes("Files");
}

/**
 * C-356 HappyAgentBiblePage — the person's Bible: its folders on the left,
 * the file picked on the right, read as a document, a picture or a recording,
 * and a text file edited and saved in place. New notes and files dropped onto
 * the page or picked go into the inbox, where agents sort them as the Bible's
 * RULES.md says.
 *
 * Nothing moves while files are dragged over it: the drop target is an
 * outline drawn inside the page's own box. The foot of the page is always
 * one row tall and says the one thing most worth knowing: files being added,
 * a Happy Agent that cannot be reached, how adding a file ended, why syncing
 * stopped, files too big to sync, or else how to add files.
 *
 * Props only. The page holds only what is passing: whether files are being
 * dragged over it.
 */
export function HappyAgentBiblePage(props: HappyAgentBiblePageProps) {
    const [dropping, setDropping] = useState(false);
    const picker = useRef<HTMLInputElement>(null);
    const { bible } = props;
    const connected = bible.kind === "connected";
    // Nothing can be written before the first copy exists on this computer.
    const blockedReason =
        props.unavailable ??
        (connected && bible.state === "cloning"
            ? "The Bible is still being copied to this computer."
            : undefined);
    const blocked = blockedReason !== undefined;
    const subtitle = connected ? syncText(bible, props.now) : undefined;
    return (
        <div
            className={["happy-agent-bible", props.className].filter(Boolean).join(" ")}
            data-dropping={dropping ? "" : undefined}
            data-happy-desktop-ui="happy-agent-bible"
            data-testid={props["data-testid"]}
            onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                    setDropping(false);
            }}
            onDragOver={(event) => {
                if (!connected || blocked || !draggingFiles(event)) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
                if (!dropping) setDropping(true);
            }}
            onDrop={(event) => {
                setDropping(false);
                if (!connected || blocked || !draggingFiles(event)) return;
                event.preventDefault();
                const files = [...event.dataTransfer.files];
                if (files.length > 0) props.onFilesAdd(files);
            }}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-agent-bible__header"
                title="Bible"
                {...(subtitle === undefined ? {} : { subtitle })}
                trailing={
                    connected ? (
                        <>
                            {bible.state === "failed" ? (
                                <Button
                                    onClick={props.onSettingsOpen}
                                    size="small"
                                    {...(bible.error === undefined ? {} : { title: bible.error })}
                                    variant="ghost"
                                >
                                    See why
                                </Button>
                            ) : null}
                            {bible.state === "merging" && props.onMergeTaskOpen ? (
                                <Button
                                    onClick={() => props.onMergeTaskOpen?.()}
                                    size="small"
                                    variant="ghost"
                                >
                                    Open merge task
                                </Button>
                            ) : null}
                            <Button
                                disabled={blocked}
                                icon="plus"
                                onClick={() => picker.current?.click()}
                                size="small"
                                title={blockedReason ?? "Copy files into the inbox"}
                                variant="secondary"
                            >
                                Add files
                            </Button>
                            <Button
                                disabled={blocked}
                                icon="compose"
                                onClick={props.onNoteOpen}
                                size="small"
                                title={blockedReason}
                                variant="primary"
                            >
                                New note
                            </Button>
                            <input
                                aria-hidden="true"
                                className="happy-agent-bible__picker"
                                hidden
                                multiple
                                onChange={(event) => {
                                    const files = [...(event.currentTarget.files ?? [])];
                                    event.currentTarget.value = "";
                                    if (files.length > 0) props.onFilesAdd(files);
                                }}
                                ref={picker}
                                tabIndex={-1}
                                type="file"
                            />
                        </>
                    ) : null
                }
            />
            {connected ? <BibleBrowser {...props} /> : <BibleAbsent {...props} />}
            {connected ? (
                <Foot
                    additions={props.additions}
                    bible={bible}
                    onDismiss={props.onAdditionDismiss}
                    {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
                />
            ) : null}
            {props.note ? (
                <NoteDialog
                    note={props.note}
                    onClose={props.onNoteClose}
                    onSubmit={props.onNoteSubmit}
                    onTitleChange={props.onNoteTitleChange}
                />
            ) : null}
        </div>
    );
}

/** The page of a Bible there is nothing to browse in yet, saying why. */
function BibleAbsent(props: HappyAgentBiblePageProps) {
    const { bible } = props;
    return (
        <div className="happy-agent-bible__absent">
            {bible.kind === "loading" && props.unavailable !== undefined ? (
                // Nothing is known of the Bible until its Happy Agent answers.
                <EmptyState
                    description={props.unavailable}
                    icon="repository"
                    size="panel"
                    title="Bible unavailable"
                />
            ) : bible.kind === "loading" ? (
                <div className="happy-agent-bible__pending">
                    <Spinner size={16} />
                    <span>Reading the Bible…</span>
                </div>
            ) : bible.kind === "unsupported" ? (
                <EmptyState
                    description="The Hermit Agent on this computer can’t keep a Bible yet. Update it to sync your notes and files between your computers."
                    icon="repository"
                    size="panel"
                    title="The Bible needs a newer Hermit Agent"
                />
            ) : bible.kind === "read-failed" ? (
                <Banner tone="danger" title="Bible unavailable">
                    {bible.message}
                </Banner>
            ) : (
                <EmptyState
                    action={{ label: "Open settings", onClick: props.onSettingsOpen }}
                    description="The Bible is your knowledge base: one git repository every agent on every computer reads and writes. Connect one in Settings › Bible."
                    icon="repository"
                    size="panel"
                    title="No Bible connected"
                />
            )}
        </div>
    );
}

function BibleBrowser(props: HappyAgentBiblePageProps) {
    const file = props.file;
    const cloning = props.bible.kind === "connected" && props.bible.state === "cloning";
    return (
        <div className="happy-agent-bible__body">
            <aside aria-label="Bible files" className="happy-agent-bible__files">
                {props.treeError !== undefined ? (
                    <div className="happy-agent-bible__tree-notice" role="status">
                        {props.treeError}
                    </div>
                ) : (
                    <FileTree
                        className="happy-agent-bible__tree"
                        emptyLabel="The Bible is empty. Add a note or a file."
                        label="Bible files"
                        loading={props.treeLoading === true}
                        loadingLabel="Reading the Bible…"
                        nodes={props.nodes}
                        onLoadMore={props.onDirectoryMoreLoad}
                        onSelect={(id) => props.onFileOpen(id)}
                        onToggle={props.onDirectoryToggle}
                        {...(file === undefined ? {} : { selectedId: file.path })}
                        virtualize
                    />
                )}
            </aside>
            <section aria-label="Open file" className="happy-agent-bible__file">
                {file === undefined ? (
                    <EmptyState
                        description={
                            cloning
                                ? "The Bible’s notes and files appear on the left once it has been copied to this computer."
                                : "Pick a note or a file on the left to read it here. Drop files anywhere on this page to add them to the inbox."
                        }
                        icon="doc"
                        size="panel"
                        title="Nothing open"
                    />
                ) : (
                    <BibleFile {...props} file={file} />
                )}
            </section>
        </div>
    );
}

function BibleFile(props: HappyAgentBiblePageProps & { readonly file: HappyAgentBibleFileView }) {
    const { file } = props;
    if (file.kind === "text") {
        const markdown = filePreviewKind(file.path) === "markdown";
        const notice =
            file.saveError ??
            (file.changed
                ? "This note changed while you were editing it. Revert to see the new version."
                : undefined);
        return (
            <FileEditor
                {...(notice === undefined
                    ? {}
                    : {
                          banner: (
                              <Banner
                                  tone={file.saveError === undefined ? "warning" : "danger"}
                                  title={
                                      file.saveError === undefined
                                          ? "Changed elsewhere"
                                          : "Not saved"
                                  }
                              >
                                  {notice}
                              </Banner>
                          ),
                      })}
                closeLabel="Close file"
                dirty={file.dirty}
                documentKey={file.path}
                initialFace={file.created ? "source" : "rendered"}
                // A different file is a different reading of it, which opens on its own face.
                key={file.path}
                onClose={props.onFileClose}
                onRevert={props.onFileRevert}
                onSave={props.onFileSave}
                onValueChange={props.onFileTextChange}
                path={file.path}
                {...(markdown ? { rendered: <MarkdownDocument text={file.value} /> } : {})}
                saveDisabled={props.unavailable !== undefined}
                saveShown
                saving={file.saving}
                {...(file.saving ? { status: "Saving…" } : {})}
                value={file.value}
                wrap
            />
        );
    }
    const content: FilePreviewContent =
        file.kind === "loading"
            ? { type: "loading" }
            : file.kind === "failed"
              ? { type: "error", message: file.message }
              : file.url === undefined
                ? { type: "unavailable" }
                : { type: "url", url: file.url };
    return (
        <FilePreview
            closeLabel="Close file"
            content={content}
            onClose={props.onFileClose}
            path={file.path}
            {...(file.kind === "bytes" ? { size: systemMonitorBytes(file.size) } : {})}
        />
    );
}

/** What the foot of the page says, and the finished addition it can dismiss. */
interface FootNotice {
    readonly text: string;
    readonly tone: "quiet" | "problem";
    readonly adding: boolean;
    readonly dismissId?: number;
}

/**
 * The one thing the foot says, most pressing first: files on their way;
 * a Happy Agent that cannot be reached, which every action here waits for;
 * a file that could not be added, until it is dismissed; why syncing
 * stopped; where the latest file was added, until it is dismissed; files
 * too big to sync; and otherwise how files are added.
 */
function footNotice(
    additions: readonly HappyAgentBibleAdditionView[],
    bible: Extract<HappyAgentBiblePageState, { kind: "connected" }>,
    unavailable: string | undefined,
): FootNotice {
    const adding = additions.filter((addition) => addition.status === "adding");
    const first = adding[0];
    if (adding.length > 1)
        return {
            text: `Adding ${String(adding.length)} files to the inbox…`,
            tone: "quiet",
            adding: true,
        };
    if (first !== undefined)
        return { text: `Adding ${first.name} to the inbox…`, tone: "quiet", adding: true };
    if (unavailable !== undefined)
        return {
            text: `${unavailable} Saving and adding files resume once it answers.`,
            tone: "quiet",
            adding: false,
        };
    const last = additions.at(-1);
    if (last?.status === "failed")
        return {
            text: last.detail ?? `${last.name} could not be added.`,
            tone: "problem",
            adding: false,
            dismissId: last.id,
        };
    if (bible.state === "failed")
        return {
            text: `${happyAgentBibleErrorSentence(bible.error)} Syncing is tried again at the next change, or within a minute.`,
            tone: "problem",
            adding: false,
        };
    if (last !== undefined)
        return {
            text: `Added ${last.detail ?? last.name}.`,
            tone: "quiet",
            adding: false,
            dismissId: last.id,
        };
    const skipped = bible.skipped ?? 0;
    if (skipped > 0)
        return {
            text:
                skipped === 1
                    ? "1 file over 50 MB stays on this computer and is not synced. Settings › Bible lists it."
                    : `${String(skipped)} files over 50 MB stay on this computer and are not synced. Settings › Bible lists them.`,
            tone: "quiet",
            adding: false,
        };
    if (bible.state === "cloning")
        return {
            text: "Copying the Bible to this computer. Notes and files can be added once it is here.",
            tone: "quiet",
            adding: false,
        };
    return { text: "Drop files here to add them to the inbox.", tone: "quiet", adding: false };
}

/**
 * The foot of the page: one row, always there, whatever it says, so nothing
 * above it ever resizes. Its mark and its Dismiss keep their places while
 * they have nothing to show.
 */
function Foot(props: {
    readonly additions: readonly HappyAgentBibleAdditionView[];
    readonly bible: Extract<HappyAgentBiblePageState, { kind: "connected" }>;
    readonly unavailable?: string;
    onDismiss(id: number): void;
}) {
    const notice = footNotice(props.additions, props.bible, props.unavailable);
    const { dismissId } = notice;
    return (
        <div
            className="happy-agent-bible__additions"
            data-happy-desktop-ui="happy-agent-bible-additions"
            data-tone={notice.tone === "problem" ? "problem" : undefined}
        >
            <span aria-hidden="true" className="happy-agent-bible__additions-mark">
                {notice.adding ? (
                    <Spinner size={12} tone="muted" />
                ) : notice.tone === "problem" ? (
                    <Icon name="alert" size={12} />
                ) : null}
            </span>
            <span className="happy-agent-bible__additions-text" role="status" title={notice.text}>
                {notice.text}
            </span>
            <span
                className="happy-agent-bible__additions-dismiss"
                data-shown={dismissId === undefined ? "false" : "true"}
            >
                <Button
                    aria-label="Dismiss"
                    disabled={dismissId === undefined}
                    icon="close"
                    iconOnly
                    onClick={() => {
                        if (dismissId !== undefined) props.onDismiss(dismissId);
                    }}
                    size="small"
                    variant="ghost"
                />
            </span>
        </div>
    );
}

function NoteDialog(props: {
    readonly note: HappyAgentBibleNoteView;
    onTitleChange(title: string): void;
    onSubmit(): void;
    onClose(): void;
}) {
    const slug = happyAgentBibleNoteSlug(props.note.title.trim());
    const ready = slug !== "" && !props.note.pending;
    return (
        <ModalOverlay {...(props.note.pending ? {} : { onDismiss: props.onClose })}>
            <Modal
                data-testid="happy-agent-bible-note-dialog"
                footer={
                    <>
                        <Button
                            disabled={props.note.pending}
                            onClick={props.onClose}
                            variant="ghost"
                        >
                            Cancel
                        </Button>
                        <Button
                            disabled={!ready}
                            loading={props.note.pending}
                            onClick={props.onSubmit}
                            variant="primary"
                        >
                            Create
                        </Button>
                    </>
                }
                onClose={props.onClose}
                size="small"
                title="New note"
            >
                <div className="happy-agent-bible__dialog">
                    <TextField
                        autoFocus
                        disabled={props.note.pending}
                        fullWidth
                        label="Title"
                        onSubmit={() => {
                            if (ready) props.onSubmit();
                        }}
                        onValueChange={props.onTitleChange}
                        value={props.note.title}
                        {...(props.note.error === undefined ? {} : { error: props.note.error })}
                    />
                    <p className="happy-agent-bible__dialog-note">
                        {slug === ""
                            ? "It goes in the inbox. Agents file it where the Bible’s RULES.md says."
                            : `It goes in the inbox as ${HAPPY_AGENT_BIBLE_INBOX}/${slug}.md. Agents file it where the Bible’s RULES.md says.`}
                    </p>
                </div>
            </Modal>
        </ModalOverlay>
    );
}
