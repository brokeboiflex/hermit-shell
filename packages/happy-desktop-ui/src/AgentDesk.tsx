import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type HTMLAttributes } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { SparklesIcon } from "lucide-react";
import { type ToneName } from "./Avatar";
import { Badge } from "./Badge";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import { Progress } from "./components/ui/progress";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
import { ScrollArea } from "./Scrollbar";
import { Toolbar } from "./Toolbar";
export type DeskRun = {
    agent: string;
    detail?: string;
    eta?: string;
    id: string;
    /** @deprecated The run card names its agent in words; kept so callers compile. */
    initials: string;
    progress?: number;
    title: string;
    /** @deprecated Ignored, as above. */
    tone?: ToneName;
};
export type DeskListItem = {
    icon?: IconName;
    id: string;
    meta?: string;
    title: string;
};
export type AgentDeskProps = Omit<HTMLAttributes<HTMLDivElement>, "style"> & {
    done?: DeskListItem[];
    onItemSelect?: (id: string) => void;
    queued?: DeskListItem[];
    running: DeskRun[];
    runningLabel?: string;
    style?: CSSProperties;
    title?: string;
};
function clampProgress(value: number | undefined) {
    return Math.min(100, Math.max(0, value ?? 0));
}

/** One section of the desk's lists: a quiet label over a stock ItemGroup of rows that open. */
function DeskList(props: {
    fallbackIcon: IconName;
    items: readonly DeskListItem[];
    label: string;
    onItemSelect: ((id: string) => void) | undefined;
    section: "queued" | "done";
}) {
    return (
        <section className="flex flex-col gap-1" aria-label={props.label}>
            <h3
                className="px-2.5 text-xs font-medium text-muted-foreground"
                data-happy-desktop-ui="agent-desk-section-label"
                data-section={props.section}
            >
                {props.label}
            </h3>
            <ItemGroup>
                {props.items.map((item) => (
                    <Item
                        data-happy-desktop-ui={`agent-desk-${props.section}`}
                        key={item.id}
                        onClick={() => props.onItemSelect?.(item.id)}
                        render={<ButtonPrimitive />}
                        role="listitem"
                        size="xs"
                    >
                        <ItemMedia variant="icon">
                            <Icon name={item.icon ?? props.fallbackIcon} />
                        </ItemMedia>
                        <ItemContent className="min-w-0">
                            <ItemTitle
                                className="max-w-full"
                                data-happy-desktop-ui="agent-desk-row-title"
                            >
                                <span className="truncate">{item.title}</span>
                            </ItemTitle>
                        </ItemContent>
                        {item.meta ? (
                            <ItemActions>
                                <span
                                    className="text-xs text-muted-foreground"
                                    data-happy-desktop-ui="agent-desk-row-meta"
                                >
                                    {item.meta}
                                </span>
                            </ItemActions>
                        ) : null}
                    </Item>
                ))}
            </ItemGroup>
        </section>
    );
}

/**
 * AgentDesk — the docked right-panel overview of agent activity. A header
 * names the desk with a stock Badge counting running work; below it each
 * running run is a small stock Card (title, agent and detail, its time left
 * as an outline Badge, a stock Progress), then the queued and done-today
 * lists of stock Items that open their work. Fluid width (designed for the
 * 340px AppShell panel), fills its container's height, and scrolls its body.
 */
export function AgentDesk(props: AgentDeskProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "done",
        "onItemSelect",
        "queued",
        "running",
        "runningLabel",
        "style",
        "title",
    ]);
    const runningLabel = local.runningLabel ?? `${local.running.length} running`;
    return (
        <div
            {...rest}
            className={cn("flex h-full min-h-0 flex-col", local.className)}
            data-happy-desktop-ui="agent-desk"
            style={local.style}
        >
            <Toolbar
                className="flex-none"
                leading={
                    <SparklesIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                }
                title={local.title ?? "Agent desk"}
                trailing={<Badge label={runningLabel} variant="accent" />}
            />
            <ScrollArea
                className="min-h-0 flex-1"
                data-happy-desktop-ui="agent-desk-body"
                viewportClassName="flex flex-col overflow-y-auto"
            >
                <div
                    className="flex flex-col gap-4 px-3 pt-1 pb-4"
                    data-happy-desktop-ui="agent-desk-body-content"
                >
                    {local.running.length > 0 ? (
                        <div className="flex flex-col gap-3">
                            {local.running.map((run) => (
                                <Card
                                    aria-label={`${run.agent} · ${run.title}`}
                                    data-happy-desktop-ui="agent-desk-run"
                                    key={run.id}
                                    role="group"
                                    size="sm"
                                >
                                    <CardHeader>
                                        <CardTitle data-happy-desktop-ui="agent-desk-run-title">
                                            {run.title}
                                        </CardTitle>
                                        <CardDescription data-happy-desktop-ui="agent-desk-run-detail">
                                            {[run.agent, run.detail].filter(Boolean).join(" · ")}
                                        </CardDescription>
                                        {run.eta ? (
                                            <CardAction data-happy-desktop-ui="agent-desk-run-eta">
                                                <Badge label={run.eta} variant="outline" />
                                            </CardAction>
                                        ) : null}
                                    </CardHeader>
                                    {run.progress !== undefined ? (
                                        <CardContent>
                                            <Progress
                                                aria-label={`${run.title} progress`}
                                                data-happy-desktop-ui="agent-desk-run-track"
                                                value={clampProgress(run.progress)}
                                            />
                                        </CardContent>
                                    ) : null}
                                </Card>
                            ))}
                        </div>
                    ) : null}
                    {(local.queued?.length ?? 0) > 0 ? (
                        <DeskList
                            fallbackIcon="clock"
                            items={local.queued ?? []}
                            label="Queued"
                            onItemSelect={local.onItemSelect}
                            section="queued"
                        />
                    ) : null}
                    {(local.done?.length ?? 0) > 0 ? (
                        <DeskList
                            fallbackIcon="check"
                            items={local.done ?? []}
                            label="Done today"
                            onItemSelect={local.onItemSelect}
                            section="done"
                        />
                    ) : null}
                </div>
            </ScrollArea>
        </div>
    );
}
