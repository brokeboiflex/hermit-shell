import { useRef, type CSSProperties } from "react";
import { FileIcon, FileTextIcon, MessageSquareTextIcon } from "lucide-react";
import {
    Attachment,
    AttachmentContent,
    AttachmentDescription,
    AttachmentGroup,
    AttachmentMedia,
    AttachmentTitle,
    AttachmentTrigger,
} from "./components/ui/attachment";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "./components/ui/hover-card";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "./components/ui/item";
import { ComposerAttachmentRemoveButton } from "./ComposerAttachmentRemoveButton";
import type { ImageViewerLoadedImage } from "./ImageViewer";
import { ScrollArea } from "./Scrollbar";

export type ComposerAttachmentPreviewKind = "comments" | "file" | "image" | "video";

/** One review note behind a `comments` chip, already said the way it reads. */
export type ComposerAttachmentNote = {
    id: string;
    /** Where the note is attached, such as `line R16` or `this file`. */
    place: string;
    path: string;
    /** Written before the file changed again, so its line has moved. */
    stale?: boolean;
    text: string;
};

export type ComposerAttachmentPreview = {
    detail?: string;
    id: string;
    kind: ComposerAttachmentPreviewKind;
    name: string;
    /** What a `comments` chip is carrying, revealed under the pointer. */
    notes?: readonly ComposerAttachmentNote[];
    url?: string;
};

export type ComposerAttachmentPreviewsProps = {
    className?: string;
    "data-testid"?: string;
    items: readonly ComposerAttachmentPreview[];
    /** Opens image or video media in the draft's full-window viewer. */
    onOpen?: (id: string, loadedImage?: ImageViewerLoadedImage) => void;
    onRemove?: (id: string) => void;
    readOnly?: boolean;
    style?: CSSProperties;
};

const kindWord: Record<ComposerAttachmentPreviewKind, string> = {
    comments: "Review notes",
    file: "File",
    image: "Image",
    video: "Video",
};

/**
 * The draft's attachments above the composer's text, as shadcn's attachment
 * example draws them: an AttachmentGroup of small Attachments, each with its
 * picture, recording or file glyph (AttachmentMedia), its name and size
 * (AttachmentContent), a remove AttachmentAction, and — for pictures and
 * recordings — an AttachmentTrigger that opens it in the viewer. Review notes
 * have nothing to look at, so their attachment says how many are going and
 * shows them in a HoverCard under the pointer.
 */
export function ComposerAttachmentPreviews(props: ComposerAttachmentPreviewsProps) {
    const images = useRef(new Map<string, HTMLImageElement>());
    const open = (item: ComposerAttachmentPreview) => {
        const image = images.current.get(item.id);
        const loadedImage =
            item.url && image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0
                ? { url: item.url, width: image.naturalWidth, height: image.naturalHeight }
                : undefined;
        props.onOpen?.(item.id, loadedImage);
    };
    return (
        <AttachmentGroup
            className={["w-full", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="composer-attachments"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.items.map((item) => (
                <Attachment
                    aria-label={item.detail ? `${item.name}, ${item.detail}` : item.name}
                    data-happy-desktop-ui="composer-attachment"
                    data-kind={item.kind}
                    key={item.id}
                    role="group"
                    size="sm"
                    title={item.kind === "comments" ? undefined : item.name}
                >
                    {item.kind === "image" && item.url ? (
                        <AttachmentMedia variant="image">
                            <img
                                alt=""
                                data-happy-desktop-ui="composer-attachment-image"
                                draggable={false}
                                ref={(element) => {
                                    if (!element) return;
                                    images.current.set(item.id, element);
                                    return () => {
                                        images.current.delete(item.id);
                                    };
                                }}
                                src={item.url}
                            />
                        </AttachmentMedia>
                    ) : item.kind === "video" && item.url ? (
                        <AttachmentMedia variant="image">
                            <video
                                aria-hidden="true"
                                className="size-full object-cover"
                                data-happy-desktop-ui="composer-attachment-video"
                                muted
                                playsInline
                                preload="metadata"
                                src={item.url}
                            />
                        </AttachmentMedia>
                    ) : (
                        <AttachmentMedia>
                            {item.kind === "comments" ? (
                                <MessageSquareTextIcon />
                            ) : item.kind === "file" ? (
                                <FileTextIcon />
                            ) : (
                                <FileIcon />
                            )}
                        </AttachmentMedia>
                    )}
                    <AttachmentContent>
                        <AttachmentTitle>{item.name}</AttachmentTitle>
                        <AttachmentDescription>
                            {item.detail
                                ? `${kindWord[item.kind]} · ${item.detail}`
                                : kindWord[item.kind]}
                        </AttachmentDescription>
                    </AttachmentContent>
                    {!props.readOnly && props.onRemove ? (
                        <ComposerAttachmentRemoveButton
                            name={item.name}
                            onRemove={() => props.onRemove?.(item.id)}
                        />
                    ) : null}
                    {item.kind === "comments" && item.notes && item.notes.length > 0 ? (
                        <HoverCard>
                            <HoverCardTrigger
                                delay={180}
                                render={
                                    <AttachmentTrigger
                                        aria-label={`Show ${item.name}`}
                                        data-happy-desktop-ui="composer-attachment-comments"
                                    />
                                }
                            />
                            <HoverCardContent
                                align="start"
                                className="w-96"
                                data-happy-desktop-ui="composer-attachment-notes"
                                side="top"
                            >
                                <ScrollArea className="max-h-80">
                                    <ItemGroup>
                                        {item.notes.map((note) => (
                                            <Item key={note.id} size="xs">
                                                <ItemContent>
                                                    <ItemDescription>
                                                        {note.path} ·{" "}
                                                        {note.stale
                                                            ? `${note.place} · moved`
                                                            : note.place}
                                                    </ItemDescription>
                                                    <ItemTitle>
                                                        <span className="whitespace-pre-wrap">
                                                            {note.text}
                                                        </span>
                                                    </ItemTitle>
                                                </ItemContent>
                                            </Item>
                                        ))}
                                    </ItemGroup>
                                </ScrollArea>
                            </HoverCardContent>
                        </HoverCard>
                    ) : null}
                    {(item.kind === "image" || item.kind === "video") &&
                    item.url &&
                    props.onOpen ? (
                        <AttachmentTrigger
                            aria-label={`Preview ${item.name}`}
                            data-happy-desktop-ui="composer-attachment-open"
                            onClick={() => open(item)}
                        />
                    ) : null}
                </Attachment>
            ))}
        </AttachmentGroup>
    );
}
