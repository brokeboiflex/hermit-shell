import {
    DownloadIcon,
    FileArchiveIcon,
    FileIcon,
    FileImageIcon,
    FileMusicIcon,
    FileVideoCameraIcon,
    type LucideIcon,
} from "lucide-react";
import { type CSSProperties } from "react";
import { partitionComponentProps } from "./componentProps";
import {
    Attachment,
    AttachmentAction,
    AttachmentActions,
    AttachmentContent,
    AttachmentDescription,
    AttachmentMedia,
    AttachmentTitle,
    AttachmentTrigger,
} from "./components/ui/attachment";
import { cn } from "./lib/utils";
export type FileAttachmentKind = "file" | "photo" | "video" | "gif" | "audio" | "archive";
export type FileAttachmentVariant = "compact" | "chat";
export type FileAttachmentProps = {
    /** Keeps the download action visible in deterministic blueprint fixtures. */
    actionsVisible?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** File name, shown truncated with an ellipsis when it overflows. */
    name: string;
    /** Human size string, e.g. "283 KB". */
    size?: string;
    /** Image shown in the file-kind tile instead of its generic glyph. */
    thumbnailUrl?: string;
    /** Low-resolution data URL painted behind the thumbnail until it loads. */
    thumbnailPlaceholderUrl?: string;
    kind?: FileAttachmentKind;
    /** Larger card used for attachments in a chat message list. */
    variant?: FileAttachmentVariant;
    /** Click handler — the whole tile becomes one button (download/open); never a new tab. */
    onOpen?: () => void;
    "aria-label"?: string;
};
const kindIcons: Record<FileAttachmentKind, LucideIcon> = {
    file: FileIcon,
    photo: FileImageIcon,
    video: FileVideoCameraIcon,
    gif: FileVideoCameraIcon,
    audio: FileMusicIcon,
    archive: FileArchiveIcon,
};
const kindLabels: Record<FileAttachmentKind, string> = {
    archive: "Archive",
    audio: "Audio",
    file: "File",
    gif: "GIF",
    photo: "Image",
    video: "Video",
};
/**
 * The chat card's height: the stock default-size Attachment's 1px border and
 * `p-2` around AttachmentMedia's 40px (`w-10`, square) box. The transcript's
 * row model places a message's cards from it.
 */
export const FILE_ATTACHMENT_CHAT_HEIGHT = 2 + 2 * 8 + 40;
/**
 * C-049 FileAttachment — a non-image file as shadcn's stock Attachment: the
 * kind's lucide glyph (or the thumbnail) in AttachmentMedia, the name and
 * "TYPE · size" in AttachmentContent. A clickable attachment is one action, an
 * AttachmentTrigger over the whole tile, as attachment-example's Triggers do.
 * The compact pill is the small size; the chat card is the default size with a
 * download action, the tile's own trigger repeated where the eye looks for it.
 */
export function FileAttachment(props: FileAttachmentProps) {
    const [local] = partitionComponentProps(props, [
        "actionsVisible",
        "className",
        "data-testid",
        "style",
        "name",
        "size",
        "thumbnailUrl",
        "thumbnailPlaceholderUrl",
        "kind",
        "variant",
        "onOpen",
        "aria-label",
    ]);
    const kind = local.kind ?? "file";
    const variant = local.variant ?? "compact";
    const extension = local.name.match(/\.([a-z0-9]{1,8})$/i)?.[1];
    const typeLabel = extension ? extension.toUpperCase() : kindLabels[kind];
    const Glyph = kindIcons[kind];
    const onOpen = local.onOpen;
    const label = local["aria-label"] ?? `Open ${local.name}`;
    return (
        <Attachment
            className={cn(variant === "chat" ? "w-full max-w-sm" : undefined, local.className)}
            data-actions-visible={local.actionsVisible ? "" : undefined}
            data-happy-desktop-ui="file-attachment"
            data-kind={kind}
            data-testid={local["data-testid"]}
            data-variant={variant}
            size={variant === "chat" ? "default" : "sm"}
            style={local.style}
        >
            {local.thumbnailUrl ? (
                <AttachmentMedia data-happy-desktop-ui="file-attachment-icon" variant="image">
                    <img
                        alt=""
                        data-happy-desktop-ui="file-attachment-thumbnail"
                        draggable={false}
                        src={local.thumbnailUrl}
                        style={
                            local.thumbnailPlaceholderUrl
                                ? {
                                      backgroundImage: `url("${local.thumbnailPlaceholderUrl}")`,
                                      backgroundSize: "cover",
                                  }
                                : undefined
                        }
                    />
                </AttachmentMedia>
            ) : (
                <AttachmentMedia data-happy-desktop-ui="file-attachment-icon">
                    <Glyph />
                </AttachmentMedia>
            )}
            <AttachmentContent data-happy-desktop-ui="file-attachment-copy">
                <AttachmentTitle data-happy-desktop-ui="file-attachment-name">
                    {local.name}
                </AttachmentTitle>
                {variant === "chat" || local.size ? (
                    <AttachmentDescription data-happy-desktop-ui="file-attachment-meta">
                        {variant === "chat"
                            ? [typeLabel, local.size].filter(Boolean).join(" · ")
                            : local.size}
                    </AttachmentDescription>
                ) : null}
            </AttachmentContent>
            {onOpen && variant === "chat" ? (
                <AttachmentActions data-happy-desktop-ui="file-attachment-action">
                    <AttachmentAction aria-label={`Download ${typeLabel}`} onClick={() => onOpen()}>
                        <DownloadIcon />
                    </AttachmentAction>
                </AttachmentActions>
            ) : null}
            {onOpen ? <AttachmentTrigger aria-label={label} onClick={() => onOpen()} /> : null}
        </Attachment>
    );
}
