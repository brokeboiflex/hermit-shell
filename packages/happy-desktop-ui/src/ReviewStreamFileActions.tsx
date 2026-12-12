import { CheckIcon, ChevronDownIcon, ChevronRightIcon, ExternalLinkIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import { Toggle } from "./components/ui/toggle";
import { CopyButton } from "./CopyButton";

export type ReviewStreamFileActionsProps = {
    readonly path: string;
    /** Whether the file is currently shown as a header only. */
    readonly collapsed: boolean;
    /** Whether the reviewer has said they are done with it. */
    readonly viewed: boolean;
    readonly onCollapsedToggle?: (path: string) => void;
    readonly onViewedToggle?: (path: string) => void;
    readonly onOpen?: (path: string) => void;
};

/**
 * What can be done with one file of a change, in that file's own header.
 *
 * Reading a change is bookkeeping as much as reading: which files are done,
 * which are still to come, and which one needs opening properly. So the header
 * carries the three quiet acts — copy its path, close it, open it on its own —
 * and the one that is the reviewer's own record: this one is reviewed.
 *
 * The three stay out of the way until the pointer is on the header, because a
 * stream of thirty headers each wearing three controls is a toolbar with a diff
 * underneath it. The reviewed mark does not hide: it is the answer to "where
 * had I got to", which has to be legible without touching anything.
 */
export function ReviewStreamFileActions(props: ReviewStreamFileActionsProps) {
    return (
        /* Slotted into the diff renderer's header, whose own text is
           monospace, so the controls state the page face. */
        <span
            className="flex flex-none items-center gap-2 [font-family:var(--font-sans)]"
            data-happy-desktop-ui="review-stream-file-actions"
        >
            {/* Out of the way until the header is under the pointer, which the
                renderer reports through `--happy-header-pointer` (see
                `PIERRE_DIFF_HEADER_CSS`). Kept in the layout rather than
                removed, so the counts beside them do not jump as the pointer
                travels down a stream of thirty headers; keyboard reach does not
                depend on the pointer. */}
            <span className="flex items-center gap-0.5 opacity-[var(--happy-header-pointer,0)] transition-opacity duration-120 focus-within:opacity-100">
                <CopyButton
                    data-testid="review-stream-file-copy"
                    label="Copy path"
                    text={props.path}
                />
                {props.onCollapsedToggle === undefined ? null : (
                    <Button
                        aria-label={props.collapsed ? "Open this file" : "Close this file"}
                        data-testid="review-stream-file-collapse"
                        onClick={() => props.onCollapsedToggle?.(props.path)}
                        size="icon-xs"
                        variant="ghost"
                    >
                        {props.collapsed ? <ChevronRightIcon /> : <ChevronDownIcon />}
                    </Button>
                )}
                {props.onOpen === undefined ? null : (
                    <Button
                        aria-label="Open this file on its own"
                        data-testid="review-stream-file-open"
                        onClick={() => props.onOpen?.(props.path)}
                        size="icon-xs"
                        variant="ghost"
                    >
                        <ExternalLinkIcon />
                    </Button>
                )}
            </span>
            {props.onViewedToggle === undefined ? null : (
                /* The reviewer's own record of where they had got to, so once
                   marked it stays legible without the pointer. */
                <span
                    className={
                        props.viewed
                            ? "flex"
                            : "flex opacity-[var(--happy-header-pointer,0)] transition-opacity duration-120 focus-within:opacity-100"
                    }
                >
                    <Toggle
                        data-happy-desktop-ui="review-stream-file-viewed"
                        data-testid="review-stream-file-viewed"
                        data-viewed={props.viewed ? "" : undefined}
                        onPressedChange={() => props.onViewedToggle?.(props.path)}
                        pressed={props.viewed}
                        size="sm"
                    >
                        {props.viewed ? <CheckIcon data-icon="inline-start" /> : null}
                        {props.viewed ? "Viewed" : "Mark as viewed"}
                    </Toggle>
                </span>
            )}
        </span>
    );
}
