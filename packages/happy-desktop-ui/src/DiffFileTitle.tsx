import { ArrowRightIcon } from "lucide-react";
import { FileKindIcon } from "./FileKindIcon";
import { FilePathLabel } from "./FilePathLabel";
import { useFileRevealMenu } from "./FileRevealMenu";

/**
 * A diff's file name, said the way the listing says it.
 *
 * The renderer's own header leads with a mark for the kind of change and then
 * one flat run of path text. The kind of change is what the reader just chose
 * from a row that said so, and the counts beside the name repeat it; what the
 * header never says is what the file is. So the mark stands down, the listing's
 * glyph and colour take its place, and the path is the same Breadcrumb every
 * file header uses. A rename says where the file came from first.
 *
 * Pierre slots this into its header in light DOM inside a block `div` of its
 * own, which diff-surface.css dissolves, so this title is the shrinking flex
 * item of Pierre's header row (`min-w-0`).
 */
export function DiffFileTitle(props: { path: string; previousPath?: string }) {
    const revealMenu = useFileRevealMenu(props.path);
    return (
        <span
            className="flex min-w-0 items-center gap-2"
            data-happy-desktop-ui="diff-file-title"
            // Which file this header belongs to, readable from the header
            // itself: a stream of them has to be able to say which one the
            // reader is currently inside.
            data-path={props.path}
            onContextMenu={revealMenu.onContextMenu}
        >
            {revealMenu.menu}
            <FileKindIcon path={props.path} size={16} />
            {props.previousPath === undefined ? null : (
                <>
                    <FilePathLabel path={props.previousPath} />
                    <ArrowRightIcon
                        aria-label="renamed to"
                        className="size-3.5 shrink-0 text-muted-foreground"
                    />
                </>
            )}
            <FilePathLabel path={props.path} />
        </span>
    );
}
