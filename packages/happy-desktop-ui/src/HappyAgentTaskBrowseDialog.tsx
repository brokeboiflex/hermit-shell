import { CircleAlertIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { Avatar } from "./Avatar";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "./components/ui/empty";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import { Spinner } from "./components/ui/spinner";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";

/** One task the reader can see, as the browse list states it. */
export type HappyAgentTaskBrowseEntry = {
    id: string;
    name: string;
    /**
     * The team member who owns it. Absent where every task is the reader's own
     * — a standalone Happy Agent — and the row then shows no face and no name.
     */
    owner?: {
        /** The owner's name; absent when nobody was identified. */
        name?: string;
        /** The owner's photo. Without one the placeholder `placeholderSeed` picks stands in. */
        imageUrl?: string;
        /** The owner's user id, or the task's own where nobody was identified (`Avatar`). */
        placeholderSeed?: string;
    };
    /** Whether the reader is already a member, which offers Open instead of Join. */
    joined: boolean;
    /** True while a join this window asked for has not been answered. */
    joining?: boolean;
};

export type HappyAgentTaskBrowseDialogProps = {
    tasks: readonly HappyAgentTaskBrowseEntry[];
    /** Why the last join failed, in the Happy Agent's own words. */
    error?: string;
    /** Why this Happy Agent cannot currently accept a join. */
    joinDisabledReason?: string;
    onJoin: (id: string) => void;
    onOpen: (id: string) => void;
    onClose: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** Up to two initials from a person's name, for a face with no photo. */
function ownerInitials(name: string): string {
    const words = name
        .trim()
        .split(/\s+/u)
        .filter((word) => word.length > 0);
    return words
        .slice(0, 2)
        .map((word) => word.slice(0, 1).toUpperCase())
        .join("");
}

/**
 * C-286 HappyAgentTaskBrowseDialog — every active task on one Happy Agent, to
 * join one or open one already joined.
 *
 * In a team a row is the task's owner and the task's name: the owner's photo,
 * their initials without one, and the generated mark when nobody was
 * identified, the same face the task wears in the sidebar once joined. Where
 * every task is the reader's own there is no owner to show, and a row is the
 * name alone. The caller owns the list, the in-flight joins, and the failure,
 * so every state renders from props alone.
 */
export function HappyAgentTaskBrowseDialog(props: HappyAgentTaskBrowseDialogProps) {
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                className={props.className}
                data-testid={props["data-testid"]}
                footer={
                    <Button onClick={props.onClose} variant="outline">
                        Done
                    </Button>
                }
                onClose={props.onClose}
                size="medium"
                style={props.style}
                title="Browse tasks"
            >
                <div
                    className="flex min-w-0 flex-col gap-4"
                    data-happy-desktop-ui="happy-agent-task-browse-dialog"
                >
                    {props.joinDisabledReason ? (
                        <Alert role="status">
                            <CircleAlertIcon />
                            <AlertTitle>Hermit Agent unavailable</AlertTitle>
                            <AlertDescription>{props.joinDisabledReason}</AlertDescription>
                        </Alert>
                    ) : null}
                    {props.error ? (
                        <Alert variant="destructive">
                            <CircleAlertIcon />
                            <AlertTitle>Couldn’t join task</AlertTitle>
                            <AlertDescription>{props.error}</AlertDescription>
                        </Alert>
                    ) : null}
                    {props.tasks.length === 0 ? (
                        <Empty data-happy-desktop-ui="happy-agent-task-browse-dialog-empty">
                            <EmptyHeader>
                                <EmptyDescription>
                                    No active tasks on this Hermit Agent yet.
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    ) : (
                        <ItemGroup
                            aria-label="Tasks"
                            data-happy-desktop-ui="happy-agent-task-browse-dialog-list"
                        >
                            {props.tasks.map((task) => (
                                <Item
                                    data-happy-desktop-ui="happy-agent-task-browse-dialog-row"
                                    key={task.id}
                                    role="listitem"
                                    size="sm"
                                    variant="outline"
                                >
                                    {task.owner === undefined ? null : (
                                        <ItemMedia>
                                            <Avatar
                                                imageUrl={task.owner.imageUrl}
                                                initials={ownerInitials(task.owner.name ?? "")}
                                                placeholderSeed={task.owner.placeholderSeed}
                                                size="sm"
                                            />
                                        </ItemMedia>
                                    )}
                                    <ItemContent className="min-w-0">
                                        <ItemTitle>{task.name}</ItemTitle>
                                        {task.owner?.name ? (
                                            <ItemDescription>{task.owner.name}</ItemDescription>
                                        ) : null}
                                    </ItemContent>
                                    <ItemActions>
                                        {task.joined ? (
                                            <Button
                                                aria-label={`Open ${task.name}`}
                                                onClick={() => props.onOpen(task.id)}
                                                size="sm"
                                                variant="outline"
                                            >
                                                Open
                                            </Button>
                                        ) : (
                                            <Button
                                                aria-label={`Join ${task.name}`}
                                                disabled={
                                                    props.joinDisabledReason !== undefined ||
                                                    task.joining === true
                                                }
                                                onClick={() => props.onJoin(task.id)}
                                                size="sm"
                                                title={props.joinDisabledReason}
                                            >
                                                {task.joining === true ? (
                                                    <Spinner data-icon="inline-start" />
                                                ) : null}
                                                Join
                                            </Button>
                                        )}
                                    </ItemActions>
                                </Item>
                            ))}
                        </ItemGroup>
                    )}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
