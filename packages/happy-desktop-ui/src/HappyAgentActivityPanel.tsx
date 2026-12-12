import type { CSSProperties, ReactNode } from "react";
import type {
    HappyAgentBackgroundProcess,
    HappyAgentGoal,
    HappyAgentGoalStatus,
    SubagentSummary,
    HappyAgentTodo,
    HappyAgentTaskStatus,
} from "happy-desktop-state";
import { ChevronRightIcon } from "lucide-react";
import { CompactActivityRow } from "./CompactActivityRow";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./components/ui/collapsible";
import { Empty, EmptyDescription, EmptyHeader } from "./components/ui/empty";
import { ScrollArea } from "./components/ui/scroll-area";
import { DelegatedAgentActivity } from "./DelegatedAgentActivity";
import { cn } from "./lib/utils";

export type HappyAgentActivityPanelProps = {
    /** Opens the native Completed disclosure on its first render; omitted is closed. */
    completedInitiallyOpen?: boolean;
    /** The session's persistent goal, when one is set (`/goal`). */
    goal?: HappyAgentGoal;
    /** The session task list in display order (`/tasks`). */
    tasks: readonly HappyAgentTodo[];
    /** Delegated subagents for the live monitor (`/agents`). */
    subagents: readonly SubagentSummary[];
    /** Running background terminals (`/ps`). */
    backgroundProcesses: readonly HappyAgentBackgroundProcess[];
    /** Requests termination of one background terminal (`/stop`); omit to hide the control. */
    onBackgroundProcessStop?: (processId: number) => void;
    /** Opens one delegated child session through the owning workspace. */
    onSubagentSelect?: (sessionId: string) => void;
    /** Reference "now" (epoch millis) for computing subagent elapsed time. */
    now: number;
    /** `panel` fills and scrolls a side-panel tab; the default is inline content. */
    placement?: "content" | "panel";
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const GOAL_STATUS_LABELS: Record<HappyAgentGoalStatus, string> = {
    active: "Active",
    blocked: "Blocked",
    complete: "Done",
    paused: "Paused",
};

const TASK_STATUS_LABELS: Record<HappyAgentTaskStatus, string> = {
    pending: "Pending",
    in_progress: "In progress",
    completed: "Done",
};

function priorityOrdered<T>(items: readonly T[], priority: (item: T) => number): readonly T[] {
    return items
        .map((item, index) => ({ item, index }))
        .sort(
            (left, right) => priority(left.item) - priority(right.item) || left.index - right.index,
        )
        .map(({ item }) => item);
}

function taskPriority(task: HappyAgentTodo): number {
    return task.status === "in_progress" ? 0 : task.status === "pending" ? 1 : 2;
}

function subagentPriority(subagent: SubagentSummary): number {
    switch (subagent.status) {
        case "running":
            return 0;
        case "queued":
            return 1;
        case "idle":
            return 2;
        case "suspended":
            return 3;
        case "completed":
            return 4;
        case "aborted":
        case "error":
        case "archived":
            return 5;
    }
}

/** A section's name in the panel's quiet heading type, with its count as a stock Badge. */
function SectionHeading(props: { count?: number; label: string }) {
    return (
        <h3 className="flex h-5 items-center gap-2 px-2 text-xs font-medium text-muted-foreground">
            <span data-happy-desktop-ui="happy-agent-activity-heading-label">{props.label}</span>
            {props.count === undefined ? null : (
                <Badge data-happy-desktop-ui="happy-agent-activity-count" variant="secondary">
                    {props.count}
                </Badge>
            )}
        </h3>
    );
}

function GoalSection(props: { goal: HappyAgentGoal }) {
    const { goal } = props;
    return (
        <section className="flex flex-col gap-2" data-happy-desktop-ui="happy-agent-activity-goal">
            <SectionHeading label="Goal" />
            <div className="flex flex-col" data-happy-desktop-ui="happy-agent-activity-list">
                <CompactActivityRow
                    arguments={[goal.objective]}
                    accessibleLabel={`Goal ${goal.objective}, ${GOAL_STATUS_LABELS[goal.status]}`}
                    icon="tasks"
                    meta={[GOAL_STATUS_LABELS[goal.status]]}
                    placement="panel"
                    verb="Goal"
                />
            </div>
        </section>
    );
}

function TaskRow(props: { task: HappyAgentTodo }) {
    const { task } = props;
    const label = task.status === "in_progress" && task.activeForm ? task.activeForm : task.subject;
    return (
        <li data-happy-desktop-ui="happy-agent-activity-task">
            <CompactActivityRow
                arguments={[label]}
                accessibleLabel={`Task ${label}, ${TASK_STATUS_LABELS[task.status]}`}
                icon="tasks"
                meta={[TASK_STATUS_LABELS[task.status]]}
                placement="panel"
                verb="Task"
            />
        </li>
    );
}

function SubagentRow(props: {
    subagent: SubagentSummary;
    now: number;
    onSelect?: (sessionId: string) => void;
}) {
    const { subagent, now } = props;
    return (
        <li data-happy-desktop-ui="happy-agent-activity-subagent">
            <DelegatedAgentActivity
                child={{
                    sessionId: subagent.id,
                    description: subagent.description,
                    ...(subagent.taskName === undefined ? {} : { taskName: subagent.taskName }),
                    modelId: subagent.modelId,
                    status: subagent.status,
                    ...(subagent.activeSince === undefined
                        ? {}
                        : { activeSince: subagent.activeSince }),
                    ...(subagent.elapsedMs === undefined ? {} : { elapsedMs: subagent.elapsedMs }),
                    ...(subagent.totalTokens === undefined
                        ? {}
                        : { totalTokens: subagent.totalTokens }),
                }}
                completedLabel="Done"
                now={now}
                onSelect={props.onSelect}
                placement="panel"
            />
        </li>
    );
}

function BackgroundProcessRow(props: {
    process: HappyAgentBackgroundProcess;
    onStop?: (processId: number) => void;
}) {
    const { process } = props;
    return (
        <li data-happy-desktop-ui="happy-agent-activity-process">
            <CompactActivityRow
                arguments={[process.command]}
                accessibleLabel={`Terminal ${process.command}, running`}
                icon="terminal"
                meta={["running", process.cwd]}
                placement="panel"
                trailing={
                    props.onStop ? (
                        <span
                            data-happy-desktop-ui="happy-agent-activity-process-stop"
                            data-testid="happy-agent-activity-process-stop"
                        >
                            <Button
                                data-happy-desktop-ui="button"
                                onClick={() => props.onStop?.(process.id)}
                                size="xs"
                                variant="ghost"
                            >
                                Stop
                            </Button>
                        </span>
                    ) : undefined
                }
                verb="Terminal"
            />
        </li>
    );
}

/** One section's rows, on the readouts' own rhythm. */
function SectionList(props: { children: ReactNode }) {
    return (
        <ul className="flex w-full flex-col" data-happy-desktop-ui="happy-agent-activity-list">
            {props.children}
        </ul>
    );
}

function AgentSection(props: {
    agents: readonly SubagentSummary[];
    now: number;
    onSelect?: (sessionId: string) => void;
}) {
    if (props.agents.length === 0) return null;
    return (
        <section
            className="flex flex-col gap-2"
            data-happy-desktop-ui="happy-agent-activity-subagents"
        >
            <SectionHeading count={props.agents.length} label="Agents" />
            <SectionList>
                {props.agents.map((subagent) => (
                    <SubagentRow
                        key={subagent.id}
                        now={props.now}
                        onSelect={props.onSelect}
                        subagent={subagent}
                    />
                ))}
            </SectionList>
        </section>
    );
}

function TerminalSection(props: {
    processes: readonly HappyAgentBackgroundProcess[];
    onStop?: (processId: number) => void;
}) {
    if (props.processes.length === 0) return null;
    return (
        <section
            className="flex flex-col gap-2"
            data-happy-desktop-ui="happy-agent-activity-processes"
        >
            <SectionHeading count={props.processes.length} label="Terminals" />
            <SectionList>
                {props.processes.map((process) => (
                    <BackgroundProcessRow
                        key={process.id}
                        process={process}
                        onStop={props.onStop}
                    />
                ))}
            </SectionList>
        </section>
    );
}

/**
 * HappyAgentActivityPanel — the read-only session activity monitor combining the TUI's
 * `/goal`, `/tasks`, `/agents`, and `/ps` views. Live agents and terminals lead;
 * settled agents remain mounted inside a collapsed disclosure. An optional
 * selection callback turns agent readouts into session-navigation buttons. Every
 * value flows from the reactive session snapshot (reconciled from
 * `tasks_changed`/`goal_changed`/`subagent_changed`/`background_processes_changed`
 * SSE events), so this component holds no product state and starts no work.
 */
export function HappyAgentActivityPanel(props: HappyAgentActivityPanelProps) {
    const { goal, tasks, subagents, backgroundProcesses } = props;
    const orderedTasks = priorityOrdered(tasks, taskPriority);
    const orderedSubagents = priorityOrdered(subagents, subagentPriority);
    const runningSubagents = orderedSubagents.filter(
        (subagent) =>
            subagent.status === "idle" ||
            subagent.status === "queued" ||
            subagent.status === "running" ||
            subagent.status === "suspended",
    );
    const completedSubagents = orderedSubagents.filter(
        (subagent) =>
            subagent.status === "completed" ||
            subagent.status === "aborted" ||
            subagent.status === "error" ||
            subagent.status === "archived",
    );
    const hasRunning = runningSubagents.length > 0 || backgroundProcesses.length > 0;
    const empty =
        goal === undefined &&
        tasks.length === 0 &&
        subagents.length === 0 &&
        backgroundProcesses.length === 0;
    const content = (
        <section
            className={cn("flex w-full flex-col gap-4", props.className)}
            data-happy-desktop-ui="happy-agent-activity-panel"
            data-placement={props.placement === "panel" ? "panel" : undefined}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {empty ? (
                <Empty data-happy-desktop-ui="happy-agent-activity-empty">
                    <EmptyHeader>
                        <EmptyDescription>
                            No goal, tasks, agents, or background terminals for this session yet.
                        </EmptyDescription>
                    </EmptyHeader>
                </Empty>
            ) : (
                <>
                    {hasRunning ? (
                        <section
                            className="flex flex-col gap-2"
                            data-happy-desktop-ui="happy-agent-activity-running"
                        >
                            <h2 className="px-2 text-sm font-medium text-muted-foreground">
                                Running
                            </h2>
                            <div className="flex flex-col gap-3">
                                <AgentSection
                                    agents={runningSubagents}
                                    now={props.now}
                                    onSelect={props.onSubagentSelect}
                                />
                                <TerminalSection
                                    processes={backgroundProcesses}
                                    onStop={props.onBackgroundProcessStop}
                                />
                            </div>
                        </section>
                    ) : null}

                    {goal ? <GoalSection goal={goal} /> : null}

                    {tasks.length > 0 ? (
                        <section
                            className="flex flex-col gap-2"
                            data-happy-desktop-ui="happy-agent-activity-tasks"
                        >
                            <SectionHeading count={tasks.length} label="Tasks" />
                            <SectionList>
                                {orderedTasks.map((task) => (
                                    <TaskRow key={task.id} task={task} />
                                ))}
                            </SectionList>
                        </section>
                    ) : null}

                    {completedSubagents.length > 0 ? (
                        // Settled agents stay mounted while the disclosure is
                        // closed, so opening it shows the same rows, not new ones.
                        <Collapsible
                            className="flex flex-col gap-2"
                            data-happy-desktop-ui="happy-agent-activity-completed"
                            defaultOpen={props.completedInitiallyOpen === true}
                        >
                            <CollapsibleTrigger
                                render={<Button className="w-full" size="sm" variant="ghost" />}
                            >
                                <ChevronRightIcon className="group-data-panel-open/button:rotate-90" />
                                <span>Completed</span>
                                <Badge className="ml-auto" variant="secondary">
                                    {completedSubagents.length}
                                </Badge>
                            </CollapsibleTrigger>
                            <CollapsibleContent keepMounted>
                                <AgentSection
                                    agents={completedSubagents}
                                    now={props.now}
                                    onSelect={props.onSubagentSelect}
                                />
                            </CollapsibleContent>
                        </Collapsible>
                    ) : null}
                </>
            )}
        </section>
    );
    return props.placement === "panel" ? (
        // The tab's whole height: a plain flex item whose one grid cell, sized
        // minmax(0, 1fr) both ways, stretches the stock ScrollArea to it and
        // keeps wide rows from widening it (Base UI pins the root's own
        // position, so the area cannot be placed absolutely).
        <div className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
            <ScrollArea data-happy-desktop-ui="happy-agent-activity-panel-scroll">
                <div className="flex w-full flex-col px-2 py-3">{content}</div>
            </ScrollArea>
        </div>
    ) : (
        content
    );
}
