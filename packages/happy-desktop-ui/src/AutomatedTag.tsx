import { Icon } from "./Icon";
import { cn } from "./lib/utils";
export type AutomatedTagProps = {
    /** Layout placement only (margin, alignment, position). */
    className?: string;
    /**
     * `muted` (default) is the muted metadata text for the page and card
     * surfaces. `inherit` keeps the surface's own foreground, for a tag that
     * sits on a coloured surface such as the reader's own primary bubble, where
     * muted-foreground cannot be read (and some palettes pair primary and its
     * foreground at barely 3:1, so the tag is not faded further).
     */
    tone?: "muted" | "inherit";
    /**
     * Accessible sentence read in place of the visible caption. Defaults to a
     * plain description of automation attribution so a screen reader announces
     * the meaning rather than the bare word.
     */
    "aria-label"?: string;
};
/**
 * Inline marker for a user-attributed message that was posted through
 * automation — a plugin or API acting on the author's behalf — rather than
 * typed by hand. It is author metadata, not a status: a Lucide glyph beside
 * "Automated" in the small muted text shadcn's examples use for metadata (or,
 * on a coloured surface, in that surface's own foreground), with
 * no shadcn component and no fill or border. It carries no product logic; the
 * caller decides when a message is automated and composes it beside the author.
 */
export function AutomatedTag(props: AutomatedTagProps) {
    return (
        <span
            aria-label={props["aria-label"] ?? "Posted automatically on the author’s behalf"}
            className={cn(
                "inline-flex items-center gap-1 text-xs",
                props.tone === "inherit" ? undefined : "text-muted-foreground",
                props.className,
            )}
            data-happy-desktop-ui="automated-tag"
            role="note"
        >
            <Icon name="agents" size={12} />
            <span aria-hidden="true" data-happy-desktop-ui="automated-tag-label">
                Automated
            </span>
        </span>
    );
}
