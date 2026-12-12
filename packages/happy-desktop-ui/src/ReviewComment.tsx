import { XIcon } from "lucide-react";
import { type CSSProperties } from "react";
import { partitionComponentProps } from "./componentProps";
import { Avatar, AvatarFallback } from "./components/ui/avatar";
import { Button } from "./components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import { Textarea } from "./components/ui/textarea";
import { cn } from "./lib/utils";

/** Which column of a diff a note is attached to. */
export type ReviewCommentSide = "deletions" | "additions";

export type ReviewCommentProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** Who left it. Initials only — this is the reader's own note, not a thread. */
    authorInitials: string;
    authorName: string;
    /** The line it is attached to. `0` addresses the file rather than a line. */
    lineNumber: number;
    side: ReviewCommentSide;
    /**
     * The note was written against text that has since changed, so its line no
     * longer describes what is on screen.
     */
    stale?: boolean;
} & (
    | {
          /** A note already written. */
          text: string;
          onRemove?: () => void;
          draft?: never;
          onDraftChange?: never;
          onSubmit?: never;
          onCancel?: never;
      }
    | {
          /** A note being written. */
          draft: string;
          onDraftChange: (text: string) => void;
          onSubmit: () => void;
          onCancel: () => void;
          text?: never;
          onRemove?: never;
      }
);

/**
 * Where a note sits, said the way a reader would say it: `R16` is line 16 of
 * the right-hand column, `L16` of the left. A note on the file itself has no
 * line, so it says so rather than claiming line zero.
 */
export function reviewCommentPlace(lineNumber: number, side: ReviewCommentSide): string {
    if (lineNumber === 0) return "this file";
    return `line ${side === "deletions" ? "L" : "R"}${String(lineNumber)}`;
}

/**
 * C-282 ReviewComment — one review note on a line of a diff, or on the file.
 *
 * It renders inside the diff, under the line it is about. That placement is the
 * feature: a remark about a named line is something an agent can act on, where
 * the same words typed into a composer are a description of a place the reader
 * then has to hope was understood.
 *
 * Two states, one component: a note that has been written, and one being
 * written. They are the same box in the same place so that committing a note
 * does not move anything.
 *
 * Props only. The caller owns the notes, the draft, and what submitting means.
 */
export function ReviewComment(props: ReviewCommentProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "authorInitials",
        "authorName",
        "lineNumber",
        "side",
        "stale",
        "text",
        "onRemove",
        "draft",
        "onDraftChange",
        "onSubmit",
        "onCancel",
    ]);
    const writing = local.onDraftChange !== undefined;
    const place = reviewCommentPlace(local.lineNumber, local.side);
    const draft = local.draft ?? "";
    return (
        /* Rendered into the diff renderer's slot, under the line it is about.
           The renderer's own text is monospace, so the note states the page
           face; the rest is the stock Card. */
        <div
            className={cn("px-3 py-1.5 [font-family:var(--font-sans)]", local.className)}
            data-happy-desktop-ui="review-comment"
            data-stale={local.stale ? "" : undefined}
            data-testid={local["data-testid"]}
            data-writing={writing ? "" : undefined}
            style={local.style}
        >
            <Card size="sm">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Avatar size="sm">
                            <AvatarFallback>{local.authorInitials}</AvatarFallback>
                        </Avatar>
                        {local.authorName}
                    </CardTitle>
                    <CardDescription data-happy-desktop-ui="review-comment-place">
                        {/* Stated on every note, written or not. A reader looking
                            at several of them needs to know which line each is
                            about without tracing it back up the column. */}
                        {local.stale
                            ? `Local comment on ${place}, before the file changed`
                            : `Local comment on ${place}`}
                    </CardDescription>
                    {local.onRemove ? (
                        <CardAction>
                            <Button
                                aria-label="Remove this comment"
                                onClick={() => local.onRemove?.()}
                                size="icon-sm"
                                variant="ghost"
                            >
                                <XIcon />
                            </Button>
                        </CardAction>
                    ) : null}
                </CardHeader>
                <CardContent>
                    {writing ? (
                        <Textarea
                            aria-label={`Comment on ${place}`}
                            autoFocus
                            onChange={(event) => local.onDraftChange?.(event.currentTarget.value)}
                            placeholder="Request a change"
                            rows={2}
                            value={draft}
                        />
                    ) : (
                        <p className="break-words whitespace-pre-wrap">{local.text}</p>
                    )}
                </CardContent>
                {writing ? (
                    <CardFooter className="justify-end gap-2">
                        <Button onClick={() => local.onCancel?.()} size="sm" variant="ghost">
                            Cancel
                        </Button>
                        <Button
                            /* Empty is not a comment. The control stays visible
                               and inert rather than appearing once something has
                               been typed, which would move the other one. */
                            disabled={draft.trim() === ""}
                            onClick={() => local.onSubmit?.()}
                            size="sm"
                        >
                            Comment
                        </Button>
                    </CardFooter>
                ) : null}
            </Card>
        </div>
    );
}
