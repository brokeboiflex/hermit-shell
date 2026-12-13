import type {
    HappyAgentSystemMonitorSnapshot,
    HappyAgentSystemMonitorProcessColumn,
} from "happy-desktop-state";
import { ActivityIcon, ChevronDownIcon, ChevronUpIcon, SearchIcon } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "../../components/ui/card";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "../../components/ui/input-group";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "../../components/ui/table";
import { SystemMonitorAsciiMeter, SystemMonitorProcessSpark } from "./systemMonitorGraphics";
import {
    systemMonitorBytes,
    systemMonitorPercent,
    systemMonitorRatio,
} from "./systemMonitorFormat";

export interface HappyAgentSystemMonitorProcessesPanelProps {
    monitor: HappyAgentSystemMonitorSnapshot;
    onProcessFilterChange: (value: string) => void;
    onProcessSortChange: (column: HappyAgentSystemMonitorProcessColumn) => void;
}

const COLUMNS: readonly { column: HappyAgentSystemMonitorProcessColumn; label: string }[] = [
    { column: "pid", label: "PID" },
    { column: "name", label: "Name" },
    { column: "user", label: "User" },
    { column: "cpu", label: "CPU" },
    { column: "memory", label: "Memory" },
    { column: "state", label: "State" },
    { column: "threads", label: "Threads" },
];

/**
 * Each column's width, and the panel width under which it gives way: threads
 * first, then the user, then the state, as the panel narrows.
 */
const COLUMN_CLASS = {
    pid: "w-16",
    name: "w-auto",
    user: "w-24 @max-[830px]:hidden",
    cpu: "w-40 @max-[740px]:w-28",
    memory: "w-30 @max-[740px]:w-24",
    state: "w-24 @max-[740px]:hidden",
    threads: "w-20 @max-[920px]:hidden",
} as const satisfies Record<HappyAgentSystemMonitorProcessColumn, string>;

/**
 * A controlled process list: its store owns ordering, filter, and bounded PID
 * histories. A stock Card holding a stock Table, as dashboard-01 draws its
 * data table: the title, the count, and the filter in the header; a column's
 * head is a ghost Button that sorts by it.
 */
export function HappyAgentSystemMonitorProcessesPanel(
    props: HappyAgentSystemMonitorProcessesPanelProps,
) {
    const { sample, processFilter, processSort, processRows } = props.monitor;
    const processes = sample?.processes;
    return (
        <Card data-happy-desktop-ui="system-monitor-processes">
            <CardHeader>
                <CardTitle>Processes</CardTitle>
                <CardDescription>
                    {processes
                        ? `${processes.total.toLocaleString("en-US")} processes${processes.threads === null ? "" : ` · ${processes.threads.toLocaleString("en-US")} threads`}`
                        : "Live tasks on this machine"}
                    {processes && props.monitor.status !== "ready" ? " · Last sample" : ""}
                </CardDescription>
                <CardAction>
                    <InputGroup>
                        <InputGroupAddon>
                            <SearchIcon />
                        </InputGroupAddon>
                        <InputGroupInput
                            aria-label="Filter processes"
                            onChange={(event) =>
                                props.onProcessFilterChange(event.currentTarget.value)
                            }
                            placeholder="Filter processes…"
                            type="search"
                            value={processFilter}
                        />
                    </InputGroup>
                </CardAction>
            </CardHeader>
            {processes == null ? (
                <CardContent>
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <ActivityIcon />
                            </EmptyMedia>
                            <EmptyTitle>
                                {sample ? "Process metrics unavailable" : "Waiting for processes"}
                            </EmptyTitle>
                            <EmptyDescription>
                                {sample
                                    ? "This machine is not reporting its process list. Other resource metrics remain live."
                                    : "The live task list will appear with the first sample."}
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                </CardContent>
            ) : (
                <>
                    <CardContent>
                        {/* A size container, so columns give way as the panel narrows. */}
                        <div className="@container">
                            <Table
                                aria-label="Live processes"
                                aria-rowcount={processRows.length + 1}
                            >
                                <TableHeader>
                                    <TableRow>
                                        {COLUMNS.map(({ column, label }) => (
                                            <TableHead
                                                aria-sort={
                                                    column === processSort.column
                                                        ? processSort.direction
                                                        : "none"
                                                }
                                                className={COLUMN_CLASS[column]}
                                                key={column}
                                            >
                                                <Button
                                                    className="-ml-2"
                                                    onClick={() =>
                                                        props.onProcessSortChange(column)
                                                    }
                                                    size="xs"
                                                    variant="ghost"
                                                >
                                                    {label}
                                                    {processSort.column === column ? (
                                                        processSort.direction === "descending" ? (
                                                            <ChevronDownIcon data-icon="inline-end" />
                                                        ) : (
                                                            <ChevronUpIcon data-icon="inline-end" />
                                                        )
                                                    ) : null}
                                                </Button>
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {processRows.map(({ process, cpuHistory }) => (
                                        <TableRow data-process-pid={process.pid} key={process.pid}>
                                            <TableCell className={COLUMN_CLASS.pid}>
                                                <span className="font-mono text-muted-foreground tabular-nums">
                                                    {process.pid}
                                                </span>
                                            </TableCell>
                                            <TableCell
                                                className={COLUMN_CLASS.name}
                                                title={process.name}
                                            >
                                                <span className="block max-w-80 truncate">
                                                    {process.name}
                                                </span>
                                            </TableCell>
                                            <TableCell
                                                className={COLUMN_CLASS.user}
                                                title={process.user ?? undefined}
                                            >
                                                <span className="block truncate text-muted-foreground">
                                                    {process.user ?? "—"}
                                                </span>
                                            </TableCell>
                                            <TableCell className={COLUMN_CLASS.cpu}>
                                                <span className="flex flex-col gap-1">
                                                    <span className="flex items-center justify-between gap-2 tabular-nums">
                                                        <SystemMonitorAsciiMeter
                                                            value={process.cpuPercent}
                                                            label={`${process.name} CPU usage`}
                                                            compact
                                                        />
                                                        <span>
                                                            {systemMonitorPercent(
                                                                process.cpuPercent,
                                                            )}
                                                        </span>
                                                    </span>
                                                    <SystemMonitorProcessSpark
                                                        values={cpuHistory}
                                                        label={`${process.name} CPU history`}
                                                    />
                                                </span>
                                            </TableCell>
                                            <TableCell className={COLUMN_CLASS.memory}>
                                                <span className="flex flex-col gap-1 tabular-nums">
                                                    <span>
                                                        {systemMonitorBytes(process.memoryBytes)}
                                                    </span>
                                                    <SystemMonitorAsciiMeter
                                                        value={
                                                            sample
                                                                ? systemMonitorRatio(
                                                                      process.memoryBytes,
                                                                      sample.memory.totalBytes,
                                                                  )
                                                                : null
                                                        }
                                                        label={`${process.name} physical memory share`}
                                                        compact
                                                    />
                                                </span>
                                            </TableCell>
                                            <TableCell className={COLUMN_CLASS.state}>
                                                {process.state ? (
                                                    <Badge variant="outline">{process.state}</Badge>
                                                ) : (
                                                    <span className="text-muted-foreground">—</span>
                                                )}
                                            </TableCell>
                                            <TableCell className={COLUMN_CLASS.threads}>
                                                <span className="font-mono text-muted-foreground tabular-nums">
                                                    {process.threads ?? "—"}
                                                </span>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        {processRows.length === 0 ? (
                            <Empty>
                                <EmptyHeader>
                                    <EmptyTitle>
                                        {processFilter.trim()
                                            ? "No matching processes"
                                            : "No processes reported"}
                                    </EmptyTitle>
                                    <EmptyDescription>
                                        {processFilter.trim()
                                            ? "Try a different name, user, state, or PID."
                                            : "New processes appear automatically as the machine reports them."}
                                    </EmptyDescription>
                                </EmptyHeader>
                            </Empty>
                        ) : null}
                    </CardContent>
                    <CardFooter>
                        <div className="flex flex-1 flex-wrap items-center justify-between gap-2 text-xs leading-normal text-muted-foreground">
                            <span>
                                {processRows.length} of {processes.items.length} sampled · Top CPU
                                and memory consumers
                            </span>
                            <span>
                                CPU is a share of the whole machine · Order updates every 5s
                            </span>
                        </div>
                    </CardFooter>
                </>
            )}
        </Card>
    );
}
