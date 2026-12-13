import { ItemMedia } from "./components/ui/item";
import { Icon, type IconName } from "./Icon";

/** @deprecated Ignored: the stock ItemMedia has no tone. */
export type IconTileTone =
    | "blue"
    | "green"
    | "orange"
    | "indigo"
    | "purple"
    | "red"
    | "teal"
    | "gray";

/** @deprecated Ignored: the stock ItemMedia `icon` variant has one size. */
export type IconTileSize = "small" | "medium";

export type IconTileProps = {
    readonly icon: IconName;
    readonly tone: IconTileTone;
    readonly size?: IconTileSize;
    /** Layout placement only (margin, alignment, position). */
    readonly className?: string;
};

/**
 * The mark at the head of a settings row or a sidebar entry: shadcn/ui's stock
 * ItemMedia, `icon` variant, around one Lucide icon, sized by its stock
 * `[&_svg]` selector.
 */
export function IconTile(props: IconTileProps) {
    return (
        <ItemMedia
            aria-hidden="true"
            className={props.className}
            data-happy-desktop-ui="icon-tile"
            variant="icon"
        >
            <Icon name={props.icon} />
        </ItemMedia>
    );
}
