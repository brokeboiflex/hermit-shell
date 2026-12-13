import { Trash2Icon } from "lucide-react";
import { Avatar } from "../../Avatar";
import { Button } from "../../components/ui/button";
import { Checkbox } from "../../components/ui/checkbox";
import { Input } from "../../components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../components/ui/tooltip";
import { cn } from "../../lib/utils";
import { REORDERING_LIST_STATIC } from "../../ReorderingList";
import { initialsOf, type HappyAgentSurfacePersonView } from "./surfacePresentation";

/** The todo's text is bounded by the daemon. */
const TEXT_LIMIT = 10_000;

export interface HappyAgentTodoRowProps {
    text: string;
    /**
     * The label when the todo heads a section of the list rather than being
     * something to do. A heading has no checkbox, so it is never ticked off.
     */
    heading?: string;
    completed: boolean;
    /** Who wrote it, once they are known; absent when the todo credits nobody. */
    author?: HappyAgentSurfacePersonView;
    /** The text being typed while the todo is edited in place; absent otherwise. */
    editing?: string;
    onCompletedChange: (completed: boolean) => void;
    onEditStart: () => void;
    onEditTextChange: (text: string) => void;
    onEditCommit: () => void;
    onEditCancel: () => void;
    onDelete: () => void;
}

/**
 * One todo in a fixed 40px row: its checkbox, its text, the face of who wrote
 * it when that is known, and a delete control that shows while the row is
 * hovered or focused. The row is painted as a card, in Card's own colours, so
 * it reads over any part of the list's picture. A heading is the same row with
 * its label in place of the checkbox and text, bare over the picture and set
 * on the row's floor so it sits with the section it names; it is dragged,
 * edited, and deleted the same way, and is a card again while it is edited.
 *
 * In a reorderable list the row's body is what is dragged. Its controls — the
 * checkbox, the delete button, and the field while the text is edited — are
 * marked static, so a press on them is only ever a press. A click on the text
 * that never became a drag edits it in place: Enter or leaving the field
 * saves, Escape puts it back.
 */
export function HappyAgentTodoRow(props: HappyAgentTodoRowProps) {
    const heading = props.heading;
    const editing = props.editing !== undefined;
    const bare = heading !== undefined && !editing;
    return (
        <div
            className={cn(
                "group/row flex min-w-0 flex-auto items-center gap-2 rounded-lg pr-1.5",
                bare
                    ? "items-end pb-1 pl-1"
                    : "bg-card pl-3 text-card-foreground shadow-xs ring-1 ring-foreground/10",
            )}
            data-completed={props.completed ? "" : undefined}
            data-editing={editing ? "" : undefined}
            data-happy-desktop-ui="happy-agent-todo-row"
            data-kind={heading === undefined ? "todo" : "heading"}
        >
            {heading === undefined ? (
                <span className="flex flex-none items-center" {...REORDERING_LIST_STATIC}>
                    <Checkbox
                        aria-label={
                            props.completed
                                ? `Mark “${props.text}” not done`
                                : `Mark “${props.text}” done`
                        }
                        checked={props.completed}
                        onCheckedChange={(checked) => props.onCompletedChange(checked)}
                    />
                </span>
            ) : null}
            {props.editing !== undefined ? (
                <Input
                    {...REORDERING_LIST_STATIC}
                    aria-label="Todo text"
                    autoFocus
                    className="min-w-0 flex-auto"
                    maxLength={TEXT_LIMIT}
                    onBlur={props.onEditCommit}
                    onChange={(event) => props.onEditTextChange(event.currentTarget.value)}
                    onFocus={(event) => event.currentTarget.select()}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                            event.preventDefault();
                            props.onEditCommit();
                        } else if (event.key === "Escape") {
                            event.preventDefault();
                            event.stopPropagation();
                            props.onEditCancel();
                        }
                    }}
                    type="text"
                    value={props.editing}
                />
            ) : heading === undefined ? (
                <Button
                    className="min-w-0 flex-auto"
                    onClick={props.onEditStart}
                    title={props.text}
                    variant="ghost"
                >
                    <span
                        className={cn(
                            "w-full truncate text-left font-normal",
                            props.completed && "text-muted-foreground line-through",
                        )}
                    >
                        {props.text}
                    </span>
                </Button>
            ) : (
                <h2 className="m-0 flex min-w-0 flex-auto">
                    <Button
                        className="min-w-0 shrink"
                        onClick={props.onEditStart}
                        size="sm"
                        title={heading}
                        variant="ghost"
                    >
                        <span
                            className={cn(
                                "truncate text-base font-semibold",
                                props.completed && "font-medium text-muted-foreground",
                            )}
                        >
                            {heading}
                        </span>
                    </Button>
                </h2>
            )}
            {props.author && heading === undefined ? (
                // Part of the body, so a press on the face drags the row like
                // a press anywhere else on it.
                <Tooltip>
                    <TooltipTrigger render={<span className="flex flex-none" />}>
                        <Avatar
                            aria-label={`Added by ${props.author.name}`}
                            imageUrl={props.author.photo?.url}
                            initials={initialsOf(props.author.name)}
                            size="xs"
                        />
                    </TooltipTrigger>
                    <TooltipContent side="top">Added by {props.author.name}</TooltipContent>
                </Tooltip>
            ) : null}
            <span className="flex flex-none opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100">
                <Button
                    {...REORDERING_LIST_STATIC}
                    aria-label={
                        heading === undefined
                            ? `Delete “${props.text}”`
                            : `Delete heading “${heading}”`
                    }
                    onClick={props.onDelete}
                    size="icon-sm"
                    variant="ghost"
                >
                    <Trash2Icon />
                </Button>
            </span>
        </div>
    );
}
