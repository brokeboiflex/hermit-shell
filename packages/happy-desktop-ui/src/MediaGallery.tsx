import { FileTextIcon, ImageIcon, PlayIcon } from "lucide-react";
import { type CSSProperties, type ReactNode } from "react";
import { AspectRatio } from "./components/ui/aspect-ratio";
import { Badge } from "./components/ui/badge";
import { Item, ItemContent, ItemDescription, ItemHeader, ItemTitle } from "./components/ui/item";
import { cn } from "./lib/utils";

export type MediaKind = "photo" | "video" | "gif" | "file";
export type MediaItem = {
    id: string;
    kind: MediaKind;
    name?: string;
    thumbnailUrl?: string;
    size?: string;
    duration?: string;
};
export type MediaGalleryProps = {
    /** Placement only (width, margin). */
    className?: string;
    "data-testid"?: string;
    /** Placement only, like `className`. */
    style?: CSSProperties;
    items: MediaItem[];
    columns?: number;
    onOpen?: (id: string) => void;
    empty?: ReactNode;
};

/* The glyph for a tile with no thumbnail, by kind. */
const glyphIcons = {
    photo: ImageIcon,
    video: PlayIcon,
    gif: PlayIcon,
    file: FileTextIcon,
} as const;

/* Only ambiguous thumbnail kinds carry a kind badge overlay. */
const kindLabels: Partial<Record<MediaKind, string>> = {
    video: "Video",
    gif: "GIF",
};

/*
 * One tile: a stock Item, as the Item docs' "Header" example composes a
 * picture card, rendered as a button (the docs' `render` pattern) because the
 * whole tile opens the item. Its ItemHeader holds a 4:3 stock AspectRatio with
 * the picture (as the aspect-ratio example draws one) and stock Badges laid
 * over it; ItemContent carries the name and size.
 */
function MediaTile(props: { item: MediaItem; onOpen?: (id: string) => void }) {
    const item = props.item;
    const kindLabel = kindLabels[item.kind];
    const Glyph = glyphIcons[item.kind];
    return (
        <Item
            className="min-w-0"
            data-happy-desktop-ui="media-tile"
            data-kind={item.kind}
            data-media-id={item.id}
            onClick={() => props.onOpen?.(item.id)}
            render={<button type="button" />}
            variant="outline"
        >
            <ItemHeader>
                <AspectRatio className="w-full" ratio={4 / 3}>
                    <div
                        className="relative size-full overflow-hidden rounded-lg bg-muted"
                        data-happy-desktop-ui="media-thumb"
                    >
                        {item.thumbnailUrl ? (
                            <img
                                alt={item.name ?? ""}
                                className="h-full w-full object-cover"
                                data-happy-desktop-ui="media-image"
                                src={item.thumbnailUrl}
                            />
                        ) : (
                            <span
                                className="absolute inset-0 flex items-center justify-center text-muted-foreground"
                                data-happy-desktop-ui="media-glyph"
                            >
                                <Glyph className="size-6" />
                            </span>
                        )}
                        {kindLabel ? (
                            <Badge
                                className="absolute top-2 left-2"
                                data-happy-desktop-ui="media-kind"
                                variant="secondary"
                            >
                                {kindLabel}
                            </Badge>
                        ) : null}
                        {item.duration ? (
                            <Badge
                                className="absolute right-2 bottom-2"
                                data-happy-desktop-ui="media-duration"
                                variant="secondary"
                            >
                                <span className="tabular-nums">{item.duration}</span>
                            </Badge>
                        ) : null}
                    </div>
                </AspectRatio>
            </ItemHeader>
            {item.name !== undefined || item.size !== undefined ? (
                <ItemContent className="min-w-0" data-happy-desktop-ui="media-footer">
                    {item.name ? (
                        <ItemTitle className="max-w-full" data-happy-desktop-ui="media-name">
                            <span className="min-w-0 truncate">{item.name}</span>
                        </ItemTitle>
                    ) : null}
                    {item.size ? (
                        <ItemDescription data-happy-desktop-ui="media-size">
                            {item.size}
                        </ItemDescription>
                    ) : null}
                </ItemContent>
            ) : null}
        </Item>
    );
}

/**
 * C-038 MediaGallery — files/media grid: equal tracks of tiles, each a 4:3
 * thumbnail (a picture, or the kind's glyph on the muted fill) with an optional
 * kind and duration badge, over its name and size. Product data (thumbnails,
 * sizes, durations) arrives via props; the component never loads a network
 * asset of its own.
 */
export function MediaGallery(props: MediaGalleryProps) {
    const columns = props.columns ?? 4;
    const isEmpty = props.items.length === 0 && props.empty !== undefined;
    return (
        <div
            className={cn("grid gap-3", props.className)}
            data-happy-desktop-ui="media-gallery"
            data-testid={props["data-testid"]}
            style={{
                ...props.style,
                gridTemplateColumns: `repeat(${String(columns)}, minmax(0, 1fr))`,
            }}
        >
            {isEmpty ? (
                <div className="col-span-full min-w-0" data-happy-desktop-ui="media-empty">
                    {props.empty}
                </div>
            ) : (
                props.items.map((item) => (
                    <MediaTile item={item} key={item.id} onOpen={props.onOpen} />
                ))
            )}
        </div>
    );
}
