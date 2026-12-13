import { LinkIcon } from "lucide-react";
import { useContext, useState, type ReactNode } from "react";
import type { HappyAgentArtifact, HappyAgentArtifactId } from "happy-desktop-state";
import { happyAgentArtifactTypeLabel } from "happy-desktop-state";
import { AspectRatio } from "../../components/ui/aspect-ratio";
import { Badge } from "../../components/ui/badge";
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuTrigger,
} from "../../components/ui/context-menu";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemTitle,
} from "../../components/ui/item";
import { MediaImageTile } from "../../ConversationMedia";
import { LinkCopyContext } from "../../LinkContextMenu";
import { cn } from "../../lib/utils";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";
import { ArtifactTypeGlyph, type HappyAgentArtifactLabels } from "./artifactPresentation";

export interface HappyAgentArtifactRowProps {
    artifact: HappyAgentArtifact;
    labels: HappyAgentArtifactLabels;
    /** `page` is the catalog's full row; `panel` is the narrow one beside a chat. */
    density: "page" | "panel";
    /** The artifact is the one open in the viewer. */
    selected?: boolean;
    onOpen: (artifactId: HappyAgentArtifactId) => void;
}

/** The 16:9 slot a row leads with, by density: its picture, or its type's glyph. */
const THUMBNAIL = {
    page: { width: 80, height: 45, glyph: 18, widthClass: "w-20" },
    panel: { width: 64, height: 36, glyph: 16, widthClass: "w-16" },
} as const;

/**
 * One artifact in a list: its picture, what it is called, where it was made and
 * by whom, when it last changed, and how many versions it has. The whole row
 * opens it, and its context menu copies its link. A deleted artifact stays
 * readable as a record of what was there, struck through and marked as gone.
 *
 * The row is a stock Item drawn as a button, in the list item that carries its
 * hover and selected fill (shadcn gives an Item a hover only when it is a
 * link). Its context menu is the stock ContextMenu, opened from that list
 * item.
 *
 * Every row leads with the same 16:9 slot, so every row is one height: a wide
 * cover fills it, a square one stands whole in its middle on the artifact's
 * background, an image or video without a cover fills it with its own
 * picture, and any other artifact, or a deleted one, wears its type's glyph
 * there instead. The picture is the daemon's still preview where it made one,
 * painted first as its ThumbHash, and never moves: an animated cover read
 * whole shows only its first frame.
 */
export function HappyAgentArtifactRow(props: HappyAgentArtifactRowProps) {
    const artifact = props.artifact;
    // An artifact on a server with no link that leaves the app has no menu.
    const link = useContext(LinkCopyContext)(`happy://artifacts/${artifact.id}`);
    /* Whether this row's context menu is open, so the row stays marked while it is. */
    const [menuOpen, setMenuOpen] = useState(false);
    const deleted = artifact.status === "deleted";
    const thumbnail = THUMBNAIL[props.density];
    const picture = deleted ? null : artifact.thumbnail;
    const square = picture?.kind === "cover" && picture.aspect === "square";
    const placeholderUrl =
        picture === null || picture.thumbhash === null
            ? undefined
            : thumbhashDataUrl(picture.thumbhash);
    const changed =
        deleted && artifact.deletedAt !== null
            ? `Deleted ${props.labels.time(artifact.deletedAt)}`
            : props.labels.time(artifact.updatedAt);
    // The catalog row has the width to say everything; the row beside a chat
    // keeps where and when, since the chat already says most of the rest.
    const place = props.labels.source(artifact.source);
    const author = props.labels.author(artifact.createdBy);
    const meta =
        props.density === "page"
            ? [
                  happyAgentArtifactTypeLabel(artifact.type),
                  place,
                  ...(author === place ? [] : [author]),
              ]
            : [place];
    const row = (
        <Item
            aria-current={props.selected ? "true" : undefined}
            data-artifact-id={artifact.id}
            data-density={props.density}
            data-happy-desktop-ui="happy-agent-artifact-row"
            data-status={artifact.status}
            onClick={(event) => {
                event.preventDefault();
                props.onOpen(artifact.id);
            }}
            render={(anchorProps) => (
                <a {...anchorProps} href={link ?? `#artifact-${artifact.id}`}>
                    {anchorProps.children}
                </a>
            )}
            size={props.density === "page" ? "sm" : "xs"}
            /* The open artifact, and the row its menu is open on, take the
               stock Item's muted variant. */
            variant={props.selected || menuOpen ? "muted" : "default"}
        >
            <ItemMedia>
                <AspectRatio className={cn("flex-none", thumbnail.widthClass)} ratio={16 / 9}>
                    <span
                        aria-hidden="true"
                        className="flex size-full items-center justify-center overflow-hidden rounded-md bg-muted text-muted-foreground"
                        data-aspect={picture?.kind === "cover" ? picture.aspect : undefined}
                        data-happy-desktop-ui="happy-agent-artifact-row-thumbnail"
                        data-type={artifact.type}
                        style={
                            picture?.kind === "cover" && artifact.background !== null
                                ? { background: artifact.background }
                                : undefined
                        }
                    >
                        {picture === null ? (
                            <ArtifactTypeGlyph size={thumbnail.glyph} type={artifact.type} />
                        ) : (
                            // The slot clips and rounds the picture, and a square
                            // one stands on the slot's own colour.
                            <MediaImageTile
                                alt=""
                                className="rounded-none bg-transparent after:hidden"
                                fit={square ? "contain" : "cover"}
                                height={thumbnail.height}
                                {...(placeholderUrl === undefined ? {} : { placeholderUrl })}
                                still={picture.kind === "cover" && !picture.preview}
                                url={picture.url}
                                width={square ? thumbnail.height : thumbnail.width}
                            />
                        )}
                    </span>
                </AspectRatio>
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="max-w-full">
                    <span
                        className={cn(
                            "min-w-0 truncate",
                            deleted && "text-muted-foreground line-through",
                        )}
                    >
                        {artifact.title || "Untitled"}
                    </span>
                    {deleted ? <Badge variant="destructive">Deleted</Badge> : null}
                </ItemTitle>
                <ItemDescription>
                    <span className="flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
                        {meta.map((part, index) => (
                            // A fixed sequence of facts, never reordered.
                            <MetaPart key={index} lead={index > 0}>
                                <span className="min-w-0 truncate">{part}</span>
                            </MetaPart>
                        ))}
                        {/* When is the one fact a narrow row must keep whole. */}
                        <MetaPart lead>
                            <span className="flex-none">{changed}</span>
                        </MetaPart>
                    </span>
                </ItemDescription>
            </ItemContent>
            <ItemActions className="self-start">
                <Badge title={`Version ${String(artifact.latestVersion)}`} variant="outline">
                    <span className="font-mono tabular-nums">v{artifact.latestVersion}</span>
                </Badge>
            </ItemActions>
        </Item>
    );
    /* A plain slot under the row carries its hover fill: shadcn gives an Item
       a hover only when it is a link. */
    const listItem = "flex min-w-0 rounded-lg hover:bg-muted/50";
    if (link === undefined)
        return (
            <div
                className={listItem}
                data-selected={props.selected ? "" : undefined}
                role="listitem"
            >
                {row}
            </div>
        );
    return (
        <div className={listItem} data-selected={props.selected ? "" : undefined} role="listitem">
            <ContextMenu onOpenChange={setMenuOpen}>
                <ContextMenuTrigger render={<div className="flex min-w-0 flex-1" />}>
                    {row}
                </ContextMenuTrigger>
                <ContextMenuContent data-testid="happy-agent-artifact-row-menu">
                    <ContextMenuItem
                        onClick={() => {
                            void navigator.clipboard.writeText(link).catch(() => undefined);
                        }}
                    >
                        <LinkIcon />
                        Copy link to artifact
                    </ContextMenuItem>
                </ContextMenuContent>
            </ContextMenu>
        </div>
    );
}

/** One fact of the row's second line, after a dot when another came before it. */
function MetaPart(props: { lead: boolean; children: ReactNode }) {
    return (
        <>
            {props.lead ? (
                <span aria-hidden="true" className="flex-none">
                    ·
                </span>
            ) : null}
            {props.children}
        </>
    );
}
