import {
    ArrowLeftIcon,
    CheckIcon,
    CircleAlertIcon,
    DownloadIcon,
    ExternalLinkIcon,
    FileIcon,
    HistoryIcon,
    InfoIcon,
    LinkIcon,
    Maximize2Icon,
    PlusIcon,
    Trash2Icon,
} from "lucide-react";
import { useContext, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
    happyAgentArtifactBackground,
    happyAgentArtifactMarkdownDiffOffered,
    happyAgentArtifactReferenceResolve,
    happyAgentArtifactTypeLabel,
    type HappyAgentArtifact,
    type HappyAgentArtifactContent,
    type HappyAgentArtifactDeletion,
    type HappyAgentArtifactFileLink,
    type HappyAgentArtifactId,
    type HappyAgentArtifactLive,
    type HappyAgentArtifactMarkdownView,
    type HappyAgentArtifactVersion,
    type HappyAgentArtifactViewerSnapshot,
} from "happy-desktop-state";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "../../components/ui/alert";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import { AspectRatio } from "../../components/ui/aspect-ratio";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldLabel,
    FieldLegend,
    FieldSet,
    FieldTitle,
} from "../../components/ui/field";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from "../../components/ui/item";
import { RadioGroup, RadioGroupItem } from "../../components/ui/radio-group";
import { Separator } from "../../components/ui/separator";
import { Spinner } from "../../components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { Toggle } from "../../components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "../../components/ui/toggle-group";
import { Icon, type IconName } from "../../Icon";
import { cn } from "../../lib/utils";
import { GenUiArtifact } from "../../genUi/GenUiArtifact";
import { HtmlPreviewFrame } from "../../HtmlPreviewFrame";
import type { HtmlPreviewRenderer } from "../../htmlPreview";
import { ImageViewer } from "../../ImageViewer";
import { LinkCopyContext } from "../../LinkContextMenu";
import { MarkdownDiff } from "../../MarkdownDiff";
import { markdownDiffCompute } from "../../markdownDiffModel";
import { MarkdownDocument, type MarkdownDocumentReferences } from "../../MarkdownDocument";
import { ScrollArea } from "../../Scrollbar";
import { VideoViewer } from "../../VideoViewer";
import {
    artifactFileName,
    artifactMadeBy,
    artifactSizeText,
    type HappyAgentArtifactLabels,
} from "./artifactPresentation";
import { ArtifactHeader } from "./ArtifactHeader";
import { ArtifactLivePage, type ArtifactLiveRenderer } from "./ArtifactLivePage";
import { genUiArtifactHost, type GenUiInlineHost } from "./ArtifactInlineContent";
import { HappyAgentArtifactHtmlFrame } from "./HappyAgentArtifactHtmlFrame";
import type { MessageReferences } from "../../messageReferences";

export interface HappyAgentArtifactViewerProps {
    /** The open artifact, its history, and the version on screen, as the viewer store holds them. */
    viewer: HappyAgentArtifactViewerSnapshot;
    labels: HappyAgentArtifactLabels;
    onVersionSelect: (number: number) => void;
    /** Shows a Markdown version as its diff against the version before it, or as the document. */
    onMarkdownViewSelect: (view: HappyAgentArtifactMarkdownView) => void;
    /** Reads the next page of older versions. */
    onVersionsLoadMore: () => void;
    onDeletionRequest: () => void;
    onDeletionCancel: () => void;
    onDeletionConfirm: () => void;
    /**
     * Saves one file of the version on screen. A link in the artifact to another
     * of its files lands here too: the file is the artifact's, and there is no
     * page here to navigate to.
     */
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
    /**
     * Leaves the viewer for wherever it was opened from. Absent where there is
     * nowhere to go back to, such as a tab, which its own close button ends.
     */
    onBack?: () => void;
    /**
     * Whether the versions column starts out shown. It starts hidden: the
     * artifact comes first, and the History button brings the column up.
     */
    defaultHistoryShown?: boolean;
    /**
     * Drawn as a tab's content — beside a chat in the side panel, or as a tab
     * of the main content — under a strip that is already the window's header
     * row, so the viewer's own header is a slim toolbar.
     */
    tab?: boolean;
    /**
     * Keeps the artifact among the reader's Surfaces, or takes it out. Absent
     * where the Happy Agent has no Surfaces.
     */
    surface?: { readonly added: boolean; readonly onToggle: () => void };
    /**
     * The host's isolated guest for an HTML version served as a site. Absent
     * where the host has none, in which case the viewer never holds a site.
     */
    renderPage?: HtmlPreviewRenderer;
    /**
     * The host's browser for a live artifact's page, bound to the network the
     * artifact was made on and a profile of the artifact's own. Absent where
     * the host has none, in which case the viewer names the page's address.
     */
    renderLive?: ArtifactLiveRenderer;
    /**
     * Opens the live page on screen as a browser tab bound to the artifact,
     * where it has the browser's own toolbar. Absent where there is no tab
     * to open it in.
     */
    onLiveOpen?: (live: HappyAgentArtifactLive) => void;
    /**
     * Reads and opens the `happy://` links to Happy entities a Markdown
     * version carries, as a message's do. Absent, each reads as its label.
     */
    entities?: MessageReferences;
    /**
     * Runs what a Gen UI version's controls ask for. Absent, they report
     * nowhere: the viewer has no conversation of its own to send to.
     */
    genUi?: GenUiInlineHost;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentArtifactViewer — one artifact: what it is, where it was made and by
 * whom, every version of it, and the version on screen shown the way its type
 * reads best.
 *
 * Every file it shows comes from one numbered version, so a page and the
 * pictures it names can never come from two different versions. The history
 * beside it picks which version that is; picking the newest follows the newest
 * again as the artifact changes. A Markdown version with one before it can be
 * read as a rendered diff against that version, or as the document alone.
 * Deleting asks first, and names the version it is deleting so a change made
 * meanwhile is not deleted unseen.
 *
 * A page that declares itself an app fills the slot edge to edge and never
 * scrolls as a page, and the header offers to show it full screen: the slot
 * alone takes the screen, Escape or the window's own control brings it back,
 * and a hint says so for a moment as it opens.
 */
export function HappyAgentArtifactViewer(props: HappyAgentArtifactViewerProps) {
    const viewer = props.viewer;
    const [historyShown, setHistoryShown] = useState(props.defaultHistoryShown ?? false);
    const state = viewer.artifact;
    const artifact = state.type === "ready" ? state.value : undefined;
    const shown = artifact ? (viewer.versionSelected ?? artifact.latestVersion) : 0;
    const diffOffered =
        artifact?.status === "active" &&
        happyAgentArtifactMarkdownDiffOffered(artifact.type, shown);
    // Checked again where it becomes a style: a snapshot can be built by hand.
    const background = happyAgentArtifactBackground(viewer.version?.background);
    const app =
        artifact?.status === "active" &&
        viewer.content.type === "html" &&
        viewer.content.pageMode === "app";
    // The slot is what goes full screen, so the page keeps its guest, its
    // state, and its place; the window only reports when it went and came back.
    const stage = useRef<HTMLDivElement | null>(null);
    const [fullScreen, setFullScreen] = useState(false);
    const stageAttach = (node: HTMLDivElement | null) => {
        stage.current = node;
        if (!node) return;
        const changed = () => setFullScreen(document.fullscreenElement === node);
        // Escape typed into the page reaches the page's engine (`escapePressed`);
        // typed anywhere else in the window, it lands here. An engine that
        // already leaves full screen on Escape has left it by now.
        const keyDown = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || document.fullscreenElement !== node) return;
            document.exitFullscreen().catch(() => undefined);
        };
        node.addEventListener("fullscreenchange", changed);
        document.addEventListener("keydown", keyDown);
        return () => {
            node.removeEventListener("fullscreenchange", changed);
            document.removeEventListener("keydown", keyDown);
            stage.current = null;
        };
    };
    const fullScreenEnter = () => {
        stage.current?.requestFullscreen().catch(() => undefined);
    };
    const fullScreenExit = () => {
        if (document.fullscreenElement === stage.current)
            document.exitFullscreen().catch(() => undefined);
    };
    // An app's own exit, `window.happyApp.close()`: out of full screen if it
    // is there, otherwise back from the viewer, as the header's arrow goes.
    // A tab has no way back of its own; its close button is the tab's.
    const onBack = props.onBack;
    const appClose = () => {
        if (document.fullscreenElement === stage.current) fullScreenExit();
        else onBack?.();
    };
    const live =
        artifact?.status === "active" && viewer.content.type === "live"
            ? viewer.content.live
            : undefined;
    const onLiveOpen = props.onLiveOpen;
    const back = props.onBack ? (
        <Button
            aria-label="Back"
            onClick={props.onBack}
            size="icon-sm"
            title="Back"
            variant="ghost"
        >
            <ArrowLeftIcon />
        </Button>
    ) : undefined;
    return (
        <div
            className={cn(
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            )}
            data-happy-desktop-ui="happy-agent-artifact-viewer"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {artifact ? (
                <>
                    <ArtifactHeader
                        className="happy-agent-artifact-viewer__header"
                        {...(props.tab ? { compact: true } : {})}
                        {...(back ? { leading: back } : {})}
                        subtitle={app ? "App" : happyAgentArtifactTypeLabel(artifact.type)}
                        title={artifact.title || "Untitled"}
                        trailing={
                            <>
                                {/* First, so the controls after it stay where
                                    they were when the version turns out to be
                                    an app. */}
                                {app ? (
                                    <Button
                                        data-testid="happy-agent-artifact-full-screen"
                                        onClick={fullScreenEnter}
                                        size="sm"
                                        title="Show full screen · Esc exits"
                                        variant="ghost"
                                    >
                                        <Maximize2Icon data-icon="inline-start" />
                                        Full screen
                                    </Button>
                                ) : null}
                                {live && onLiveOpen ? (
                                    <Button
                                        data-testid="happy-agent-artifact-live-open"
                                        onClick={() => onLiveOpen(live)}
                                        size="sm"
                                        title="Open this page in a browser tab"
                                        variant="ghost"
                                    >
                                        <ExternalLinkIcon data-icon="inline-start" />
                                        Open in tab
                                    </Button>
                                ) : null}
                                {diffOffered ? (
                                    <Tabs
                                        data-testid="happy-agent-artifact-markdown-view"
                                        onValueChange={(value) => {
                                            if (value !== viewer.markdownView)
                                                props.onMarkdownViewSelect(
                                                    value === "diff" ? "diff" : "document",
                                                );
                                        }}
                                        value={viewer.markdownView}
                                    >
                                        <TabsList aria-label="How this version is shown">
                                            <TabsTrigger
                                                title={`Changes since version ${String(shown - 1)}`}
                                                value="diff"
                                            >
                                                Diff
                                            </TabsTrigger>
                                            <TabsTrigger value="document">
                                                {shown === artifact.latestVersion
                                                    ? "Latest"
                                                    : `Version ${String(shown)}`}
                                            </TabsTrigger>
                                        </TabsList>
                                    </Tabs>
                                ) : null}
                                {artifact.status === "active" ? (
                                    <Toggle
                                        onPressedChange={(pressed) => setHistoryShown(pressed)}
                                        pressed={historyShown}
                                        size="sm"
                                    >
                                        <HistoryIcon data-icon="inline-start" />
                                        History
                                    </Toggle>
                                ) : null}
                                {artifact.status === "active" && props.surface ? (
                                    <Toggle
                                        data-testid="happy-agent-artifact-surface"
                                        onPressedChange={props.surface.onToggle}
                                        pressed={props.surface.added}
                                        size="sm"
                                        title={
                                            props.surface.added ? "Remove from sidebar" : undefined
                                        }
                                    >
                                        {props.surface.added ? (
                                            <CheckIcon data-icon="inline-start" />
                                        ) : (
                                            <PlusIcon data-icon="inline-start" />
                                        )}
                                        {props.surface.added ? "In sidebar" : "Add to sidebar"}
                                    </Toggle>
                                ) : null}
                                {artifact.status === "active" ? (
                                    <ArtifactLinkCopy artifactId={artifact.id} />
                                ) : null}
                                {artifact.status === "active" ? (
                                    <Button
                                        data-testid="happy-agent-artifact-delete"
                                        disabled={viewer.deletion.phase !== "idle"}
                                        onClick={props.onDeletionRequest}
                                        size="sm"
                                        variant="ghost"
                                    >
                                        <Trash2Icon data-icon="inline-start" />
                                        Delete
                                    </Button>
                                ) : null}
                            </>
                        }
                    />
                    {viewer.versionSelected !== undefined && artifact.status === "active" ? (
                        <ArtifactOlder
                            labels={props.labels}
                            onLatestShow={() => props.onVersionSelect(artifact.latestVersion)}
                            {...(viewer.version ? { version: viewer.version } : {})}
                            versionSelected={viewer.versionSelected}
                        />
                    ) : null}
                    <div
                        className="flex min-h-0 min-w-0 flex-1 flex-row"
                        data-happy-desktop-ui="happy-agent-artifact-viewer-main"
                    >
                        {/* The slot the version is shown in. It paints nothing of
                            its own, so the page shows through, unless the
                            version names a colour to be shown on. Full screen,
                            the slot is the whole screen: it keeps the page's
                            ground rather than the engine's black backdrop. */}
                        <div
                            className="relative flex min-h-0 min-w-0 flex-1 flex-col [&:fullscreen]:bg-background"
                            data-happy-desktop-ui="happy-agent-artifact-viewer-body"
                            data-page-mode={app ? "app" : undefined}
                            ref={stageAttach}
                            style={
                                background && artifact.status === "active"
                                    ? { backgroundColor: background }
                                    : undefined
                            }
                        >
                            {artifact.status === "deleted" ? (
                                <ViewerEmpty
                                    description={deletedSentence(artifact, props.labels)}
                                    icon="trash"
                                    title="This artifact was deleted"
                                />
                            ) : (
                                <ArtifactContent
                                    artifactId={artifact.id}
                                    content={viewer.content}
                                    diff={diffOffered && viewer.markdownView === "diff"}
                                    {...(props.entities ? { entities: props.entities } : {})}
                                    files={viewer.files}
                                    key={viewer.version?.number ?? 0}
                                    onFileDownload={props.onFileDownload}
                                    {...(fullScreen ? { escapePressed: fullScreenExit } : {})}
                                    {...(app ? { closeRequested: appClose } : {})}
                                    {...(props.renderPage ? { renderPage: props.renderPage } : {})}
                                    {...(props.renderLive ? { renderLive: props.renderLive } : {})}
                                    {...(props.genUi ? { genUi: props.genUi } : {})}
                                    title={artifact.title}
                                />
                            )}
                            {/* Says once how to leave, then fades so it never
                                sits over the app. */}
                            {fullScreen ? (
                                <div
                                    className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 animate-out rounded-full bg-foreground/80 px-4 py-2 text-sm text-background delay-1900 duration-500 fade-out fill-mode-forwards"
                                    data-happy-desktop-ui="happy-agent-artifact-full-screen-hint"
                                    role="status"
                                >
                                    Press Esc to exit full screen
                                </div>
                            ) : null}
                        </div>
                        {artifact.status === "active" && historyShown ? (
                            <ArtifactHistory
                                artifact={artifact}
                                labels={props.labels}
                                onFileDownload={props.onFileDownload}
                                onVersionSelect={props.onVersionSelect}
                                onVersionsLoadMore={props.onVersionsLoadMore}
                                viewer={viewer}
                            />
                        ) : null}
                    </div>
                    {viewer.deletion.phase === "idle" ? null : (
                        <ArtifactDeleteDialog
                            deletion={viewer.deletion}
                            onCancel={props.onDeletionCancel}
                            onConfirm={props.onDeletionConfirm}
                            title={artifact.title}
                        />
                    )}
                </>
            ) : (
                <>
                    <ArtifactHeader
                        className="happy-agent-artifact-viewer__header"
                        {...(props.tab ? { compact: true } : {})}
                        {...(back ? { leading: back } : {})}
                        title="Artifact"
                    />
                    {state.type === "missing" ? (
                        <ViewerEmpty
                            description="Nothing with this name is published on this Hermit Agent."
                            icon="package"
                            title="Artifact not found"
                        />
                    ) : state.type === "error" ? (
                        <ViewerEmpty
                            description={state.error.message}
                            icon="alert"
                            title="The artifact could not be read"
                        />
                    ) : (
                        <ViewerEmpty
                            description="Reading the artifact and its history."
                            icon="clock"
                            title="Loading artifact…"
                        />
                    )}
                </>
            )}
        </div>
    );
}

/** How long the copied check stays before the button offers the link again. */
const LINK_COPIED_MS = 1_600;

/**
 * Copies the artifact's link, in the form the window writes for a link that
 * leaves it: its share link. The check confirms the copy for a moment; the
 * label stays, so the controls beside it never move. A server with no link
 * that leaves the app offers nothing to copy.
 */
function ArtifactLinkCopy(props: { artifactId: HappyAgentArtifactId }) {
    const link = useContext(LinkCopyContext)(`happy://artifacts/${props.artifactId}`);
    const [copied, setCopied] = useState(false);
    const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    if (link === undefined) return null;
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            if (copiedTimer.current !== undefined) clearTimeout(copiedTimer.current);
            copiedTimer.current = setTimeout(() => {
                copiedTimer.current = undefined;
                setCopied(false);
            }, LINK_COPIED_MS);
        } catch {
            // The browser owns clipboard permission; keep the action retryable.
        }
    };
    return (
        <Button
            data-testid="happy-agent-artifact-link-copy"
            onClick={() => void copy()}
            size="sm"
            title={copied ? "Copied" : "Copy link to artifact"}
            variant="ghost"
        >
            {copied ? (
                <CheckIcon data-icon="inline-start" />
            ) : (
                <LinkIcon data-icon="inline-start" />
            )}
            Copy link
        </Button>
    );
}

/** A state of the viewer's slot with nothing to show: deleted, missing, failed, or still reading. */
function ViewerEmpty(props: { icon: IconName; title: string; description?: string }) {
    return (
        <Empty>
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <Icon name={props.icon} />
                </EmptyMedia>
                <EmptyTitle>{props.title}</EmptyTitle>
                {props.description ? (
                    <EmptyDescription>{props.description}</EmptyDescription>
                ) : null}
            </EmptyHeader>
        </Empty>
    );
}

function deletedSentence(artifact: HappyAgentArtifact, labels: HappyAgentArtifactLabels): string {
    const by = artifact.deletedBy ? labels.author(artifact.deletedBy) : "Someone";
    const where = labels.source(artifact.deletedSource);
    const when = artifact.deletedAt === null ? "" : ` on ${labels.time(artifact.deletedAt)}`;
    return `Deleted by ${artifactMadeBy(by, where)}${when}. Its versions are no longer served.`;
}

/**
 * Said only when the reader is looking back at an older version, with the way
 * back to the newest, since everything below then describes a version that is
 * no longer current.
 */
function ArtifactOlder(props: {
    labels: HappyAgentArtifactLabels;
    version?: HappyAgentArtifactVersion;
    versionSelected: number;
    onLatestShow: () => void;
}) {
    const labels = props.labels;
    const shown = props.versionSelected;
    // The rule runs across the pane; the notice above it stands on the column.
    return (
        <div
            className="flex flex-none border-b px-(--happy-content-inline) py-3"
            data-happy-desktop-ui="happy-agent-artifact-viewer-older"
        >
            <Alert role="status">
                <HistoryIcon />
                <AlertTitle>{`Showing version ${String(shown)}`}</AlertTitle>
                <AlertDescription>
                    {props.version && props.version.number === shown
                        ? `Made by ${artifactMadeBy(labels.author(props.version.createdBy), labels.source(props.version.source))} · ${labels.time(props.version.createdAt)}.`
                        : "An older version of this artifact."}
                </AlertDescription>
                <AlertAction>
                    <Button onClick={props.onLatestShow} size="xs" variant="outline">
                        Show latest
                    </Button>
                </AlertAction>
            </Alert>
        </div>
    );
}

/** The version on screen, shown the way its type reads best. */
function ArtifactContent(props: {
    artifactId: HappyAgentArtifactId;
    content: HappyAgentArtifactContent;
    /** A Markdown version is read as its diff against the version before it. */
    diff: boolean;
    entities?: MessageReferences;
    files: readonly HappyAgentArtifactFileLink[];
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
    /** Escape was pressed inside a running page; heard only while it is full screen. */
    escapePressed?: () => void;
    /** A running app asked to close; offered only for a page that declared itself one. */
    closeRequested?: () => void;
    renderPage?: HtmlPreviewRenderer;
    renderLive?: ArtifactLiveRenderer;
    genUi?: GenUiInlineHost;
    title: string;
}): ReactNode {
    const content = props.content;
    switch (content.type) {
        case "loading":
            return (
                <ViewerEmpty
                    description="Reading this version's files."
                    icon="clock"
                    title="Loading…"
                />
            );
        case "error":
            return (
                <ViewerFallback>
                    <Alert variant="destructive">
                        <CircleAlertIcon />
                        <AlertTitle>This version could not be shown</AlertTitle>
                        <AlertDescription>{content.error.message}</AlertDescription>
                    </Alert>
                    <ArtifactFileList files={props.files} onFileDownload={props.onFileDownload} />
                </ViewerFallback>
            );
        case "markdown": {
            const fileOf = (path: string) => props.files.find((link) => link.file.path === path);
            const before = content.before;
            const references: MarkdownDocumentReferences = {
                // A picture the diff shows removed may be gone from this
                // version; it is still the earlier version's.
                image: (src) => {
                    const target = happyAgentArtifactReferenceResolve(content.entryPath, src);
                    if (target.type !== "file") return undefined;
                    return (
                        content.files.get(target.path) ??
                        (props.diff ? before?.files.get(target.path) : undefined)
                    );
                },
                link: (href) => {
                    const target = happyAgentArtifactReferenceResolve(content.entryPath, href);
                    return target.type === "file" && content.files.has(target.path)
                        ? target.path
                        : undefined;
                },
            };
            const onFileOpen = (path: string) => {
                const link = fileOf(path);
                if (link) props.onFileDownload(link);
            };
            if (props.diff && before !== undefined && before.text !== content.text)
                return (
                    <MarkdownDiff
                        data-testid="happy-agent-artifact-markdown-diff"
                        diff={markdownDiffCompute(before.text, content.text)}
                        {...(props.entities ? { entities: props.entities } : {})}
                        onFileOpen={onFileOpen}
                        references={references}
                        // A long document is mostly unchanged, and the diff is
                        // read for the change; a little context stays beside it.
                        unchangedContext={2}
                    />
                );
            const document = (
                <MarkdownDocument
                    {...(props.entities ? { entities: props.entities } : {})}
                    onFileOpen={onFileOpen}
                    references={references}
                    text={content.text}
                />
            );
            if (!props.diff) return document;
            // Asked for a diff there is none of: say why above the document.
            return (
                <>
                    <div
                        className="flex flex-none border-b px-(--happy-content-inline) py-3"
                        data-happy-desktop-ui="happy-agent-artifact-viewer-note"
                    >
                        <Alert role="status">
                            <InfoIcon />
                            <AlertTitle>No diff to show</AlertTitle>
                            <AlertDescription>
                                {before === undefined
                                    ? "The version before this one could not be read, so this version is shown on its own."
                                    : `The text is the same as in version ${String(before.number)}.`}
                            </AlertDescription>
                        </Alert>
                    </div>
                    {document}
                </>
            );
        }
        case "html":
            return content.page.kind === "site" ? (
                <HtmlPreviewFrame
                    canvas="none"
                    data-testid="happy-agent-artifact-page"
                    {...(props.escapePressed ? { escapePressed: props.escapePressed } : {})}
                    {...(props.closeRequested ? { closeRequested: props.closeRequested } : {})}
                    {...(props.renderPage ? { renderContent: props.renderPage } : {})}
                    source={content.page.url}
                />
            ) : (
                <HappyAgentArtifactHtmlFrame
                    assets={content.page.assets}
                    entryPath={content.entryPath}
                    omitted={content.page.omitted}
                    reason={content.page.reason}
                    text={content.page.text}
                    title={props.title || "Web page"}
                />
            );
        case "live":
            return (
                <ArtifactLivePage
                    artifactId={props.artifactId}
                    data-testid="happy-agent-artifact-live"
                    live={content.live}
                    {...(props.renderLive ? { renderContent: props.renderLive } : {})}
                />
            );
        case "image":
            return (
                <ImageViewer
                    content={{ type: "url", url: content.image.url }}
                    name={artifactFileName(content.image.file.path)}
                    tone="immersive"
                />
            );
        case "image_series":
            return <ArtifactGallery images={content.images} />;
        case "video":
            return (
                <VideoViewer
                    content={{ type: "url", url: content.video.url }}
                    name={artifactFileName(content.video.file.path)}
                    tone="immersive"
                />
            );
        case "document":
            return content.inlineUrl !== undefined ? (
                <iframe
                    className="min-h-0 w-full flex-1 border-0"
                    data-happy-desktop-ui="happy-agent-artifact-document"
                    src={content.inlineUrl}
                    title={artifactFileName(content.document.file.path)}
                />
            ) : (
                <ViewerFallback>
                    <ArtifactFileCard
                        link={content.document}
                        onFileDownload={props.onFileDownload}
                    />
                </ViewerFallback>
            );
        case "gen_ui":
            return (
                // A Gen UI version reads like a reply: one chat-width column on
                // the page, with room on each side for a card's frame.
                <ScrollArea
                    axes="both"
                    className="min-h-0 min-w-0 flex-1"
                    data-testid="happy-agent-artifact-gen-ui"
                    viewportClassName="flex flex-col overflow-auto"
                >
                    <div className="box-border flex w-full max-w-(--happy-content-measure) flex-col self-center px-[calc(var(--happy-content-gutter)+var(--happy-chat-frame-outset))] py-6">
                        <GenUiArtifact
                            files={content.files}
                            render={content.render}
                            source={content.source}
                            {...(props.genUi ? genUiArtifactHost(props.genUi) : {})}
                        />
                    </div>
                </ScrollArea>
            );
        case "files":
            return (
                <ViewerFallback>
                    <Alert role="status">
                        <InfoIcon />
                        <AlertTitle>Shown as its files</AlertTitle>
                        <AlertDescription>
                            This kind of artifact has no viewer here yet. Its files can still be
                            downloaded.
                        </AlertDescription>
                    </Alert>
                    <ArtifactFileList files={props.files} onFileDownload={props.onFileDownload} />
                </ViewerFallback>
            );
    }
}

/** A version shown as notices and files, on the content column. */
function ViewerFallback(props: { children: ReactNode }) {
    return (
        <div className="box-border flex w-full max-w-(--happy-content-measure) flex-col gap-4 self-center px-(--happy-content-gutter) py-6">
            {props.children}
        </div>
    );
}

/**
 * The pictures of an image series in the order they were listed, one large
 * with the whole run below it. Which one is large is this surface's own
 * business, and a new version starts again from the first. The run is the
 * stock ToggleGroup of 64px tiles, as toggle-group-example's "Font Weight"
 * draws its choices.
 */
function ArtifactGallery(props: { images: readonly HappyAgentArtifactFileLink[] }) {
    const [selected, setSelected] = useState(0);
    const index = Math.min(selected, props.images.length - 1);
    const shown = props.images[index];
    if (!shown) return <ViewerEmpty icon="image" title="This series has no pictures" />;
    return (
        <div
            className="flex min-h-0 min-w-0 flex-1 flex-col"
            data-happy-desktop-ui="happy-agent-artifact-gallery"
        >
            <div className="flex min-h-0 min-w-0 flex-1">
                <ImageViewer
                    adjacentImages={{
                        previous:
                            props.images[(index - 1 + props.images.length) % props.images.length]
                                ?.url,
                        next: props.images[(index + 1) % props.images.length]?.url,
                    }}
                    content={{ type: "url", url: shown.url }}
                    name={artifactFileName(shown.file.path)}
                    tone="immersive"
                />
            </div>
            <Separator />
            <ScrollArea
                axes="horizontal"
                className="w-full flex-none"
                data-happy-desktop-ui="happy-agent-artifact-gallery-strip"
                viewportClassName="flex overflow-x-auto"
            >
                <div className="flex flex-none px-3 py-2">
                    <ToggleGroup
                        aria-label="Pictures in this series"
                        onValueChange={(value) => {
                            const next = value[0];
                            if (next !== undefined) setSelected(Number(next));
                        }}
                        size="lg"
                        spacing={2}
                        value={[String(index)]}
                        variant="outline"
                    >
                        {props.images.map((image, imageIndex) => (
                            <ToggleGroupItem
                                aria-label={artifactFileName(image.file.path)}
                                className="flex size-16 items-center justify-center px-1 py-0.5"
                                data-happy-desktop-ui="happy-agent-artifact-gallery-thumb"
                                key={image.file.path}
                                title={`${String(imageIndex + 1)} of ${String(props.images.length)} · ${artifactFileName(image.file.path)}`}
                                value={String(imageIndex)}
                            >
                                <AspectRatio className="w-full" ratio={1}>
                                    <img
                                        alt=""
                                        className="size-full rounded-sm object-cover"
                                        draggable={false}
                                        loading="lazy"
                                        src={image.url}
                                    />
                                </AspectRatio>
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                </div>
            </ScrollArea>
        </div>
    );
}

/** One file stated plainly — its name, its kind, its size — with the way to save it. */
function ArtifactFileCard(props: {
    link: HappyAgentArtifactFileLink;
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
}) {
    const file = props.link.file;
    return (
        <Item data-happy-desktop-ui="happy-agent-artifact-file-card" variant="outline">
            <ItemMedia variant="icon">
                <FileIcon />
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="max-w-full">
                    <span className="min-w-0 truncate">{artifactFileName(file.path)}</span>
                </ItemTitle>
                <ItemDescription>
                    {file.mimeType} · {artifactSizeText(file.size)}
                </ItemDescription>
            </ItemContent>
            <ItemActions>
                <Button onClick={() => props.onFileDownload(props.link)} size="sm">
                    <DownloadIcon data-icon="inline-start" />
                    Download
                </Button>
            </ItemActions>
        </Item>
    );
}

/** Every file of the version on screen, each one savable. */
function ArtifactFileList(props: {
    files: readonly HappyAgentArtifactFileLink[];
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
}) {
    return (
        <ItemGroup data-happy-desktop-ui="happy-agent-artifact-files">
            {props.files.map((link) => (
                <Item key={link.file.path} role="listitem" size="xs">
                    <ItemContent className="min-w-0">
                        <ItemTitle className="max-w-full">
                            <span className="min-w-0 truncate" title={link.file.path}>
                                {link.file.path}
                            </span>
                        </ItemTitle>
                        <ItemDescription>{artifactSizeText(link.file.size)}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                        <Button
                            aria-label={`Download ${artifactFileName(link.file.path)}`}
                            onClick={() => props.onFileDownload(link)}
                            size="icon-sm"
                            title="Download"
                            variant="ghost"
                        >
                            <DownloadIcon />
                        </Button>
                    </ItemActions>
                </Item>
            ))}
        </ItemGroup>
    );
}

/**
 * The column beside the artifact: every version, newest first, each with who
 * made it, where, and when, picked as radio-group-example's "With
 * Descriptions" picks; then the files of the version on screen.
 */
function ArtifactHistory(props: {
    artifact: HappyAgentArtifact;
    viewer: HappyAgentArtifactViewerSnapshot;
    labels: HappyAgentArtifactLabels;
    onVersionSelect: (number: number) => void;
    onVersionsLoadMore: () => void;
    onFileDownload: (link: HappyAgentArtifactFileLink) => void;
}) {
    const baseId = useId();
    const viewer = props.viewer;
    const shown = viewer.versionSelected ?? props.artifact.latestVersion;
    return (
        <aside
            aria-label="Versions and files"
            className="flex min-h-0 w-[260px] flex-none"
            data-happy-desktop-ui="happy-agent-artifact-history"
        >
            <Separator orientation="vertical" />
            <ScrollArea
                className="min-h-0 w-full flex-auto"
                viewportClassName="flex flex-col overflow-y-auto"
            >
                <div className="box-border flex w-full flex-col gap-4 px-3 pt-3 pb-6">
                    <FieldSet className="w-full">
                        <FieldLegend variant="label">Versions</FieldLegend>
                        {viewer.versions.length === 0 ? (
                            <Empty>
                                <EmptyHeader>
                                    {viewer.versionsLoading ? (
                                        <EmptyMedia variant="icon">
                                            <Spinner />
                                        </EmptyMedia>
                                    ) : null}
                                    <EmptyTitle>
                                        {viewer.versionsLoading
                                            ? "Reading the history…"
                                            : "No history to show."}
                                    </EmptyTitle>
                                </EmptyHeader>
                            </Empty>
                        ) : (
                            <RadioGroup
                                aria-label="Versions"
                                data-happy-desktop-ui="happy-agent-artifact-versions"
                                onValueChange={(value) => {
                                    const number = Number(value);
                                    if (number !== shown) props.onVersionSelect(number);
                                }}
                                value={String(shown)}
                            >
                                {viewer.versions.map((version) => {
                                    const id = `${baseId}-${String(version.number)}`;
                                    return (
                                        <FieldLabel
                                            className="min-w-0"
                                            data-happy-desktop-ui="happy-agent-artifact-version"
                                            data-version={version.number}
                                            htmlFor={id}
                                            key={version.number}
                                        >
                                            <Field className="min-w-0" orientation="horizontal">
                                                <FieldContent className="min-w-0">
                                                    <FieldTitle>
                                                        Version {version.number}
                                                        {version.number ===
                                                        props.artifact.latestVersion ? (
                                                            <Badge variant="secondary">
                                                                Latest
                                                            </Badge>
                                                        ) : null}
                                                    </FieldTitle>
                                                    <FieldDescription>
                                                        <span className="block truncate">
                                                            {artifactMadeBy(
                                                                props.labels.author(
                                                                    version.createdBy,
                                                                ),
                                                                props.labels.source(version.source),
                                                            )}
                                                        </span>
                                                        <span className="block truncate">
                                                            {props.labels.time(version.createdAt)}
                                                        </span>
                                                    </FieldDescription>
                                                </FieldContent>
                                                <RadioGroupItem
                                                    id={id}
                                                    value={String(version.number)}
                                                />
                                            </Field>
                                        </FieldLabel>
                                    );
                                })}
                            </RadioGroup>
                        )}
                        {viewer.versionsHasMore ? (
                            <Button
                                className="self-center"
                                disabled={viewer.versionsLoading}
                                onClick={props.onVersionsLoadMore}
                                size="sm"
                                variant="ghost"
                            >
                                {viewer.versionsLoading ? (
                                    <Spinner data-icon="inline-start" />
                                ) : null}
                                Show older versions
                            </Button>
                        ) : null}
                    </FieldSet>
                    {viewer.files.length > 0 ? (
                        <FieldSet className="w-full">
                            <FieldLegend variant="label">Files in version {shown}</FieldLegend>
                            <ArtifactFileList
                                files={viewer.files}
                                onFileDownload={props.onFileDownload}
                            />
                        </FieldSet>
                    ) : null}
                </div>
            </ScrollArea>
        </aside>
    );
}

/**
 * The confirmation before an artifact is deleted for everyone: the stock
 * AlertDialog as alert-dialog-example's "Destructive" draws it. It stays up
 * while the deletion is under way, and says so inside itself when the daemon
 * refuses — most often because the artifact changed while it was open.
 */
function ArtifactDeleteDialog(props: {
    deletion: Exclude<HappyAgentArtifactDeletion, { readonly phase: "idle" }>;
    title: string;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    const pending = props.deletion.phase === "pending";
    const title = props.title || "Untitled";
    return (
        <AlertDialog
            onOpenChange={(open) => {
                if (!open && !pending) props.onCancel();
            }}
            open
        >
            <AlertDialogContent size="sm">
                <AlertDialogHeader>
                    <AlertDialogMedia>
                        <Trash2Icon className="text-destructive" />
                    </AlertDialogMedia>
                    <AlertDialogTitle>{`Delete “${title}”?`}</AlertDialogTitle>
                    <AlertDialogDescription>
                        This deletes {title} for everyone. Its versions stop being served, and it
                        stays listed only as deleted.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {props.deletion.phase === "failed" ? (
                    <Alert variant="destructive">
                        <CircleAlertIcon />
                        <AlertTitle>Not deleted</AlertTitle>
                        <AlertDescription>{props.deletion.error.message}</AlertDescription>
                    </Alert>
                ) : null}
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={pending} variant="ghost">
                        Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                        data-testid="happy-agent-artifact-delete-confirm"
                        disabled={pending}
                        onClick={props.onConfirm}
                        variant="destructive"
                    >
                        {pending ? <Spinner data-icon="inline-start" /> : null}
                        {pending ? "Deleting…" : "Delete artifact"}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
