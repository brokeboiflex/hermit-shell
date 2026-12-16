import { useId, type CSSProperties } from "react";
import { Badge } from "./components/ui/badge";
import { Spinner } from "./components/ui/spinner";
import { Icon } from "./Icon";
import { cn } from "./lib/utils";
import { ScrollArea } from "./Scrollbar";

/** Completion status of one step in an execution plan. */
export type HarnessPlanCardEntryStatus = "pending" | "in_progress" | "completed";

/** Optional priority hint on one step in an execution plan. */
export type HarnessPlanCardEntryPriority = "high" | "medium" | "low";

/** One step rendered inside `HarnessPlanCard`. */
export type HarnessPlanCardEntry = {
    readonly id?: string;
    readonly content: string;
    readonly status: HarnessPlanCardEntryStatus;
    readonly priority?: HarnessPlanCardEntryPriority;
};

export type HarnessPlanCardProps = {
    readonly entries: readonly HarnessPlanCardEntry[];
    readonly explanation?: string;
    readonly expanded: boolean;
    readonly onToggleExpanded: () => void;
    readonly className?: string;
    readonly style?: CSSProperties;
    readonly "data-testid"?: string;
};

/**
 * Compact collapsible execution plan card sized for `ConversationView`'s notice
 * slot. Pure props-driven: renders nothing when `entries` is empty.
 */
export function HarnessPlanCard(props: HarnessPlanCardProps) {
    const listId = useId();

    if (props.entries.length === 0) return null;

    let completedCount = 0;
    for (const entry of props.entries) {
        if (entry.status === "completed") completedCount += 1;
    }

    const explanation = props.explanation?.trim();
    const title = explanation && explanation.length > 0 ? explanation : "Plan";

    return (
        <section
            aria-label="Execution plan"
            className={cn(
                "flex w-full max-w-[calc(var(--happy-content-measure)-2*var(--happy-content-gutter))] flex-col self-center overflow-hidden rounded-lg border border-border bg-card text-card-foreground",
                props.className,
            )}
            data-expanded={props.expanded ? "" : undefined}
            data-happy-desktop-ui="harness-plan-card"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <button
                aria-controls={props.expanded ? listId : undefined}
                aria-expanded={props.expanded}
                className="flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                data-happy-desktop-ui="harness-plan-card-toggle"
                onClick={props.onToggleExpanded}
                type="button"
            >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                    <Icon className="text-muted-foreground" name="list-checks" size={16} />
                    <span
                        className="min-w-0 truncate font-medium text-foreground"
                        data-happy-desktop-ui="harness-plan-card-title"
                        title={title}
                    >
                        {title}
                    </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                    <Badge
                        className="tabular-nums"
                        data-happy-desktop-ui="harness-plan-card-progress"
                        variant="secondary"
                    >
                        {`${completedCount} / ${props.entries.length}`}
                    </Badge>
                    <Icon
                        className="text-muted-foreground"
                        name={props.expanded ? "chevron-down" : "chevron-right"}
                        size={14}
                    />
                </span>
            </button>
            {props.expanded ? (
                <div className="flex min-h-0 flex-col border-t border-border" id={listId}>
                    <ScrollArea className="max-h-48" data-happy-desktop-ui="harness-plan-card-list">
                        <div className="flex flex-col gap-2 px-3 py-2.5" role="list">
                            {props.entries.map((entry, index) => {
                                const key =
                                    entry.id !== undefined
                                        ? `id:${entry.id}`
                                        : `idx:${String(index)}:${entry.content}`;
                                const completed = entry.status === "completed";
                                const inProgress = entry.status === "in_progress";
                                return (
                                    <div
                                        className="flex min-w-0 items-start gap-2.5 text-sm"
                                        data-happy-desktop-ui="harness-plan-card-entry"
                                        data-status={entry.status}
                                        key={key}
                                        role="listitem"
                                    >
                                        <span className="flex h-5 shrink-0 items-center">
                                            {completed ? (
                                                <Icon
                                                    aria-label="Completed"
                                                    className="text-(color:--success)"
                                                    name="check-circle"
                                                    size={14}
                                                />
                                            ) : inProgress ? (
                                                <Spinner
                                                    aria-label="In progress"
                                                    className="size-3.5 text-foreground"
                                                />
                                            ) : (
                                                <Icon
                                                    aria-label="Pending"
                                                    className="text-muted-foreground"
                                                    name="circle"
                                                    size={14}
                                                />
                                            )}
                                        </span>
                                        <span
                                            className={cn(
                                                "min-w-0 flex-1 leading-5 wrap-anywhere",
                                                completed
                                                    ? "text-muted-foreground line-through decoration-muted-foreground/60"
                                                    : "text-foreground",
                                            )}
                                        >
                                            {entry.content}
                                        </span>
                                        {entry.priority === "high" ? (
                                            <Badge className="shrink-0" variant="outline">
                                                High priority
                                            </Badge>
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    </ScrollArea>
                </div>
            ) : null}
        </section>
    );
}
