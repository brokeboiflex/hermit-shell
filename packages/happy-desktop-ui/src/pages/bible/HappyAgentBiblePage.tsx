import { useId, useRef, useState, type CSSProperties, type DragEvent } from "react";
import {
    CircleAlertIcon,
    FileTextIcon,
    LibraryIcon,
    PlusIcon,
    SquarePenIcon,
    TriangleAlertIcon,
    XIcon,
} from "lucide-react";
import { HAPPY_AGENT_BIBLE_INBOX, happyAgentBibleNoteSlug } from "happy-desktop-state";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "../../components/ui/dialog";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "../../components/ui/field";
import { Input } from "../../components/ui/input";
import { Spinner } from "../../components/ui/spinner";
import { FileEditor } from "../../FileEditor";
import { FilePreview, filePreviewKind, type FilePreviewContent } from "../../FilePreview";
import { FileTree, type FileTreeNode } from "../../FileTree";
import { cn } from "../../lib/utils";
import { MarkdownDocument } from "../../MarkdownDocument";
import { relativeTime } from "../../relativeTime";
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
 * Nothing moves while files are dragged over it: the drop target is a ring
 * drawn inside the page's own box. The foot of the page is always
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
            className={cn(
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground data-dropping:outline-2 data-dropping:-outline-offset-2 data-dropping:outline-ring",
                props.className,
            )}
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
                className="happy-agent-bible__header px-(--happy-content-gutter)"
                title="Bible"
                {...(subtitle === undefined ? {} : { subtitle })}
                trailing={
                    connected ? (
                        <>
                            {bible.state === "failed" ? (
                                <Button
                                    onClick={props.onSettingsOpen}
                                    size="sm"
                                    {...(bible.error === undefined ? {} : { title: bible.error })}
                                    variant="ghost"
                                >
                                    See why
                                </Button>
                            ) : null}
                            {bible.state === "merging" && props.onMergeTaskOpen ? (
                                <Button
                                    onClick={() => props.onMergeTaskOpen?.()}
                                    size="sm"
                                    variant="ghost"
                                >
                                    Open merge task
                                </Button>
                            ) : null}
                            <Button
                                disabled={blocked}
                                onClick={() => picker.current?.click()}
                                size="sm"
                                title={blockedReason ?? "Copy files into the inbox"}
                                variant="outline"
                            >
                                <PlusIcon data-icon="inline-start" />
                                Add files
                            </Button>
                            <Button
                                disabled={blocked}
                                onClick={props.onNoteOpen}
                                size="sm"
                                title={blockedReason}
                            >
                                <SquarePenIcon data-icon="inline-start" />
                                New note
                            </Button>
                            <input
                                aria-hidden="true"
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
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-6">
            {bible.kind === "loading" && props.unavailable !== undefined ? (
                // Nothing is known of the Bible until its Happy Agent answers.
                <BibleEmpty description={props.unavailable} title="Bible unavailable" />
            ) : bible.kind === "loading" ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner />
                    <span>Reading the Bible…</span>
                </div>
            ) : bible.kind === "unsupported" ? (
                <BibleEmpty
                    description="The Hermit Agent on this computer can’t keep a Bible yet. Update it to sync your notes and files between your computers."
                    title="The Bible needs a newer Hermit Agent"
                />
            ) : bible.kind === "read-failed" ? (
                <Alert className="max-w-md" variant="destructive">
                    <CircleAlertIcon />
                    <AlertTitle>Bible unavailable</AlertTitle>
                    <AlertDescription>{bible.message}</AlertDescription>
                </Alert>
            ) : (
                <BibleEmpty
                    description="The Bible is your knowledge base: one git repository every agent on every computer reads and writes. Connect one in Settings › Bible."
                    settings={props.onSettingsOpen}
                    title="No Bible connected"
                />
            )}
        </div>
    );
}

/** A Bible there is nothing of yet, said as the stock Empty, with the way to Settings › Bible. */
function BibleEmpty(props: { title: string; description: string; settings?: () => void }) {
    return (
        <Empty>
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <LibraryIcon />
                </EmptyMedia>
                <EmptyTitle>{props.title}</EmptyTitle>
                <EmptyDescription>{props.description}</EmptyDescription>
            </EmptyHeader>
            {props.settings ? (
                <EmptyContent>
                    <Button onClick={props.settings} variant="outline">
                        Open settings
                    </Button>
                </EmptyContent>
            ) : null}
        </Empty>
    );
}

function BibleBrowser(props: HappyAgentBiblePageProps) {
    const file = props.file;
    const cloning = props.bible.kind === "connected" && props.bible.state === "cloning";
    return (
        <div className="flex min-h-0 min-w-0 flex-1">
            <aside
                aria-label="Bible files"
                className="flex w-[clamp(220px,28%,320px)] min-h-0 flex-none flex-col border-r"
            >
                {props.treeError !== undefined ? (
                    <p className="m-0 flex-1 px-4 py-3 text-sm text-muted-foreground" role="status">
                        {props.treeError}
                    </p>
                ) : (
                    <FileTree
                        className="min-h-0 flex-1"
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
            <section aria-label="Open file" className="flex min-h-0 min-w-0 flex-1 flex-col">
                {file === undefined ? (
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <FileTextIcon />
                            </EmptyMedia>
                            <EmptyTitle>Nothing open</EmptyTitle>
                            <EmptyDescription>
                                {cloning
                                    ? "The Bible’s notes and files appear on the left once it has been copied to this computer."
                                    : "Pick a note or a file on the left to read it here. Drop files anywhere on this page to add them to the inbox."}
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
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
                          banner:
                              file.saveError === undefined ? (
                                  <Alert role="status">
                                      <TriangleAlertIcon />
                                      <AlertTitle>Changed elsewhere</AlertTitle>
                                      <AlertDescription>{notice}</AlertDescription>
                                  </Alert>
                              ) : (
                                  <Alert variant="destructive">
                                      <CircleAlertIcon />
                                      <AlertTitle>Not saved</AlertTitle>
                                      <AlertDescription>{notice}</AlertDescription>
                                  </Alert>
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
            className="box-border flex h-12 flex-none items-center gap-2 border-t pr-2 pl-(--happy-content-gutter) text-xs text-muted-foreground data-[tone=problem]:text-destructive"
            data-happy-desktop-ui="happy-agent-bible-additions"
            data-tone={notice.tone === "problem" ? "problem" : undefined}
        >
            {/* The mark's box is held while there is nothing to mark. */}
            <span
                aria-hidden="true"
                className="flex size-3 flex-none items-center justify-center [&>svg]:size-3"
            >
                {notice.adding ? (
                    <Spinner />
                ) : notice.tone === "problem" ? (
                    <CircleAlertIcon />
                ) : null}
            </span>
            <span className="line-clamp-2 min-w-0 flex-auto" role="status" title={notice.text}>
                {notice.text}
            </span>
            {/* Dismiss keeps its place while there is nothing to dismiss. */}
            <span className={cn("flex flex-none", dismissId === undefined && "invisible")}>
                <Button
                    aria-label="Dismiss"
                    disabled={dismissId === undefined}
                    onClick={() => {
                        if (dismissId !== undefined) props.onDismiss(dismissId);
                    }}
                    size="icon-sm"
                    variant="ghost"
                >
                    <XIcon />
                </Button>
            </span>
        </div>
    );
}

/**
 * New note, as dialog-example's "With Form" draws a form in a dialog: the
 * title field, where the note will go, and Cancel and Create. Enter in the
 * title creates it. It cannot be dismissed while the note is being made.
 */
function NoteDialog(props: {
    readonly note: HappyAgentBibleNoteView;
    onTitleChange(title: string): void;
    onSubmit(): void;
    onClose(): void;
}) {
    const titleId = useId();
    const slug = happyAgentBibleNoteSlug(props.note.title.trim());
    const ready = slug !== "" && !props.note.pending;
    const pending = props.note.pending;
    return (
        <Dialog
            onOpenChange={(open) => {
                if (!open && !pending) props.onClose();
            }}
            open
        >
            <DialogContent data-testid="happy-agent-bible-note-dialog" showCloseButton={!pending}>
                <form
                    className="contents"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (ready) props.onSubmit();
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>New note</DialogTitle>
                    </DialogHeader>
                    <FieldGroup>
                        <Field data-invalid={props.note.error === undefined ? undefined : true}>
                            <FieldLabel htmlFor={titleId}>Title</FieldLabel>
                            <Input
                                aria-invalid={props.note.error === undefined ? undefined : true}
                                autoFocus
                                disabled={pending}
                                id={titleId}
                                onChange={(event) => props.onTitleChange(event.currentTarget.value)}
                                value={props.note.title}
                            />
                            {props.note.error === undefined ? null : (
                                <FieldError>{props.note.error}</FieldError>
                            )}
                            <FieldDescription>
                                {slug === ""
                                    ? "It goes in the inbox. Agents file it where the Bible’s RULES.md says."
                                    : `It goes in the inbox as ${HAPPY_AGENT_BIBLE_INBOX}/${slug}.md. Agents file it where the Bible’s RULES.md says.`}
                            </FieldDescription>
                        </Field>
                    </FieldGroup>
                    <DialogFooter>
                        <DialogClose
                            disabled={pending}
                            render={<Button type="button" variant="outline" />}
                        >
                            Cancel
                        </DialogClose>
                        <Button disabled={!ready} type="submit">
                            {pending ? <Spinner data-icon="inline-start" /> : null}
                            Create
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
