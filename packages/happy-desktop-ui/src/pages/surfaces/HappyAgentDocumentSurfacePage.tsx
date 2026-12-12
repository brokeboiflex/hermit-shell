import type { CSSProperties, ReactNode } from "react";
import type * as Y from "yjs";
import {
    DocumentEditor,
    type DocumentEditorPresence,
    type DocumentEditorPresencePayload,
    type DocumentEditorUser,
} from "../../DocumentEditor";
import { FileTextIcon } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { Badge } from "../../components/ui/badge";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import { MarkdownDocument } from "../../MarkdownDocument";
import { ScrollArea } from "../../Scrollbar";
import {
    HappyAgentSurfaceHeader,
    type HappyAgentSurfaceChatToggle,
    type HappyAgentSurfaceWidthToggle,
} from "./HappyAgentSurfaceHeader";
import type { HappyAgentSurfaceView } from "./surfacePresentation";

/**
 * Whether what was written here has reached the Happy Agent: all of it, some
 * of it still on its way, or none of it can be sent until the connection
 * returns. Typing never waits on any of these.
 */
export type HappyAgentDocumentSync = "saved" | "saving" | "offline";

/** What the document page shows under its header. */
export type HappyAgentDocumentSurfaceContent =
    /** Not read yet. */
    | { readonly kind: "loading" }
    /** Gone, or on a Happy Agent this one can't reach. */
    | { readonly kind: "missing" }
    /**
     * One shared document everyone writes in at once. Every change is made to
     * `ydoc`, and the owner carries it to everyone else; theirs arrive in it.
     */
    | {
          readonly kind: "live";
          readonly ydoc: Y.Doc;
          readonly user: DocumentEditorUser;
          readonly presence: readonly DocumentEditorPresence[];
          readonly onPresence: (payload: DocumentEditorPresencePayload) => void;
          /** The reader's pointer went down in the document, or came back up. */
          readonly onPointerPress?: (pressed: boolean) => void;
          readonly sync: HappyAgentDocumentSync;
          /**
           * Why the Happy Agent refused the last change, which was undone
           * because a shared document cannot hold what it will not keep.
           */
          readonly failure?: string;
      }
    /** A Happy Agent from before shared editing: its Markdown, to read. */
    | { readonly kind: "readOnly"; readonly text: string };

export interface HappyAgentDocumentSurfacePageProps {
    surface: HappyAgentSurfaceView;
    content: HappyAgentDocumentSurfaceContent;
    /**
     * Whether the document is the window's place to type: a character typed
     * while no other control wants it lands at the caret. On unless something
     * beside the page claims typing instead.
     */
    focusOnType?: boolean;
    /** Puts the caret in the document whenever it changes, as for a document just made. */
    focusKey?: string;
    /** The Surface's shared chat, toggled from the header. */
    chat?: HappyAgentSurfaceChatToggle;
    /** Centred on the reading column, or across the whole pane, switched from the header. */
    width?: HappyAgentSurfaceWidthToggle;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

const SYNC_LABELS = {
    saving: "Saving…",
    offline: "Offline",
} as const satisfies Record<Exclude<HappyAgentDocumentSync, "saved">, string>;

/**
 * HappyAgentDocumentSurfacePage — one shared document: its header, then the
 * document itself on the reading column, or across the whole pane, always open
 * for writing. The header's name stands over the first letter of the text.
 *
 * What is on the page is what the document is: headings, lists, quotes, and
 * code are drawn as they will read, and `/` turns a line into one. Everyone in
 * the document writes in it at once, each with their own caret, and changes
 * merge as they arrive, so nothing is ever saved over anyone. There is no
 * Save: the header says only when something written here is still on its way.
 *
 * A Happy Agent from before shared editing keeps its documents as Markdown,
 * which the page shows to read, saying that writing in it needs a newer one.
 */
export function HappyAgentDocumentSurfacePage(props: HappyAgentDocumentSurfacePageProps) {
    const content = props.content;
    const sync = content.kind === "live" && content.sync !== "saved" ? content.sync : undefined;
    const actions =
        sync === undefined ? undefined : (
            <Badge data-state={sync} data-testid="happy-agent-document-save" variant="outline">
                {SYNC_LABELS[sync]}
            </Badge>
        );
    // One quiet line on the text's own column, above the text it is about.
    const notice = (alert: ReactNode) => (
        <div className="mx-auto mt-2 flex w-full max-w-(--happy-content-measure) flex-none px-(--happy-content-gutter)">
            {alert}
        </div>
    );
    const body = () => {
        switch (content.kind) {
            case "loading":
                return <div className="flex min-h-0 min-w-0 flex-1 flex-col" />;
            case "missing":
                return (
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <FileTextIcon />
                            </EmptyMedia>
                            <EmptyTitle>This document isn’t here</EmptyTitle>
                            <EmptyDescription>
                                It may belong to a Hermit Agent this one can’t reach.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                );
            case "live":
                return (
                    <>
                        {content.failure === undefined
                            ? null
                            : notice(
                                  <Alert
                                      data-testid="happy-agent-document-failure"
                                      variant="destructive"
                                  >
                                      <AlertDescription>
                                          That change couldn’t be saved, so it was undone:{" "}
                                          {content.failure}
                                      </AlertDescription>
                                  </Alert>,
                              )}
                        <ScrollArea
                            className="min-h-0 w-full flex-1"
                            viewportClassName="flex flex-col overflow-y-auto"
                        >
                            <DocumentEditor
                                data-testid="happy-agent-document-editor"
                                focusOnType={props.focusOnType !== false}
                                {...(props.focusKey === undefined
                                    ? {}
                                    : { focusKey: props.focusKey })}
                                {...(content.onPointerPress === undefined
                                    ? {}
                                    : { onPointerPress: content.onPointerPress })}
                                onPresence={content.onPresence}
                                presence={content.presence}
                                user={content.user}
                                ydoc={content.ydoc}
                            />
                        </ScrollArea>
                    </>
                );
            case "readOnly":
                return (
                    <>
                        {notice(
                            <Alert data-testid="happy-agent-document-read-only" role="status">
                                <AlertDescription>
                                    Editing this document here needs a newer Hermit Agent.
                                </AlertDescription>
                            </Alert>,
                        )}
                        {content.text.trim().length === 0 ? null : (
                            <div
                                className="flex min-h-0 min-w-0 flex-1 flex-col"
                                data-testid="happy-agent-document-reading"
                            >
                                <MarkdownDocument text={content.text} />
                            </div>
                        )}
                    </>
                );
        }
    };
    return (
        <div
            className={[
                // The page's text column: the content column widened by the
                // editor's 64px gutters, which leave room for the side menu
                // beside each block, so its text and the header's name start on
                // one line. Across the whole pane, the editor and the reader
                // take the pane.
                "flex bg-background text-foreground min-h-0 w-full min-w-0 flex-1 flex-col [--happy-agent-surface-column-inset:64px] [--happy-agent-surface-column:calc(var(--happy-content-measure)_+_2*(var(--happy-agent-surface-column-inset)_-_var(--happy-content-gutter)))] data-[width=expanded]:[--happy-agent-surface-column:100%] data-[width=expanded]:[--happy-document-measure:100%]",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-document-surface"
            data-testid={props["data-testid"]}
            data-width={props.width?.expanded ? "expanded" : "centered"}
            style={props.style}
        >
            <HappyAgentSurfaceHeader
                actions={actions}
                {...(props.chat ? { chat: props.chat } : {})}
                {...(props.width ? { width: props.width } : {})}
                surface={props.surface}
            />
            {body()}
        </div>
    );
}
