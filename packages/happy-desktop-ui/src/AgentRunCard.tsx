import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { ChevronDownIcon, CircleCheckIcon, CircleIcon, GitBranchIcon } from "lucide-react";
import { type ToneName } from "./Avatar";
import { Badge, type BadgeVariant } from "./Badge";
import { Button, type ButtonVariant } from "./Button";
import { Button as StockButton } from "./components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import { Progress } from "./components/ui/progress";
import { Spinner } from "./components/ui/spinner";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "./components/ui/trace";
import { compactCount, changeCountLabel } from "./countText";
import { cn } from "./lib/utils";
export type AgentRunStatus = "queued" | "working" | "review" | "complete";
export type AgentRunStep = {
    label: string;
    status: "done" | "working" | "pending";
};
export type AgentRun = {
    agent: string;
    branch?: string;
    /** @deprecated The card names its agent in words; kept so callers compile. */
    initials: string;
    /** 0..100, drives the working progress bar. */
    progress?: number;
    stats?: {
        added?: number;
        files?: number;
        note?: string;
        removed?: number;
        steps?: number;
    };
    status: AgentRunStatus;
    steps: AgentRunStep[];
    title: string;
    /** @deprecated Ignored, as above. */
    tone?: ToneName;
};
export type AgentRunAction = {
    id: string;
    label: string;
    variant?: ButtonVariant;
};
export type AgentRunCardProps = Omit<HTMLAttributes<HTMLElement>, "style"> & {
    actions?: AgentRunAction[];
    /** Diff snippet slot, rendered when expanded. */
    children?: ReactNode;
    expanded: boolean;
    onAction?: (id: string) => void;
    onExpandedChange: (expanded: boolean) => void;
    run: AgentRun;
    style?: CSSProperties;
};
const statusBadges: Record<
    AgentRunStatus,
    {
        label: string;
        variant: BadgeVariant;
    }
> = {
    complete: { label: "Completed", variant: "neutral" },
    queued: { label: "Queued", variant: "outline" },
    review: { label: "Needs review", variant: "accent" },
    working: { label: "Running", variant: "neutral" },
};
function clampProgress(progress: number | undefined) {
    return Math.min(100, Math.max(0, progress ?? 0));
}
/**
 * The hero card of the product: an agent run, as a stock Card. The header
 * names the run and its agent, with the status Badge and the ghost toggle that
 * opens the steps as its action; a working run shows a stock Progress; the
 * content states the diff and the branch; opened, a stock Trace lists the
 * steps and the diff slot follows; the footer holds the run's Buttons.
 */
export function AgentRunCard(props: AgentRunCardProps) {
    const [local, rest] = partitionComponentProps(props, [
        "actions",
        "children",
        "className",
        "expanded",
        "onAction",
        "onExpandedChange",
        "run",
        "style",
    ]);
    const badge = statusBadges[local.run.status];
    const stats = local.run.stats;
    const detail = stats
        ? [
              stats.files === undefined ? undefined : `${String(stats.files)} files`,
              stats.steps === undefined ? undefined : `${String(stats.steps)} steps`,
              stats.note,
          ]
              .filter(Boolean)
              .join(" · ")
        : "";
    const hasFacts = Boolean(stats || local.run.branch);
    return (
        <Card
            {...rest}
            className={cn("w-full max-w-[680px]", local.className)}
            data-expanded={local.expanded ? "" : undefined}
            data-happy-desktop-ui="agent-run-card"
            data-status={local.run.status}
            style={local.style}
        >
            <CardHeader data-happy-desktop-ui="agent-run-card-header">
                <CardTitle data-happy-desktop-ui="agent-run-card-title">
                    {local.run.title}
                </CardTitle>
                <CardDescription data-happy-desktop-ui="agent-run-card-name">
                    {local.run.agent} · run
                </CardDescription>
                <CardAction>
                    <div className="flex items-center gap-1">
                        <Badge label={badge.label} variant={badge.variant} />
                        <StockButton
                            aria-expanded={local.expanded}
                            aria-label={
                                local.expanded ? "Collapse run details" : "Expand run details"
                            }
                            data-happy-desktop-ui="agent-run-card-toggle"
                            onClick={() => local.onExpandedChange(!local.expanded)}
                            size="icon-xs"
                            variant="ghost"
                        >
                            <ChevronDownIcon
                                className={cn(
                                    "transition-transform",
                                    local.expanded ? "rotate-180" : undefined,
                                )}
                            />
                        </StockButton>
                    </div>
                </CardAction>
            </CardHeader>
            {local.run.status === "working" ? (
                <CardContent>
                    <Progress
                        aria-label="Run progress"
                        data-happy-desktop-ui="agent-run-card-progress"
                        value={clampProgress(local.run.progress)}
                    />
                </CardContent>
            ) : null}
            {hasFacts ? (
                <CardContent>
                    <div className="flex flex-col gap-1.5 font-mono text-xs text-muted-foreground">
                        {stats ? (
                            <div
                                className="flex min-w-0 items-center gap-3"
                                data-happy-desktop-ui="agent-run-card-meta"
                            >
                                {/* A side that changed nothing is not news; "+0" is
                                    a number the reader has to read before learning
                                    there was nothing to learn. */}
                                {stats.added ? (
                                    <span
                                        aria-hidden="true"
                                        className="shrink-0 text-(color:--git-added-text)"
                                        data-happy-desktop-ui="agent-run-card-added"
                                    >
                                        +{compactCount(stats.added)}
                                    </span>
                                ) : null}
                                {stats.removed ? (
                                    <span
                                        aria-hidden="true"
                                        className="shrink-0 text-(color:--git-removed-text)"
                                        data-happy-desktop-ui="agent-run-card-removed"
                                    >
                                        &minus;{compactCount(stats.removed)}
                                    </span>
                                ) : null}
                                {stats.added || stats.removed ? (
                                    <span className="sr-only">
                                        {changeCountLabel(stats.added ?? 0, stats.removed ?? 0)}
                                    </span>
                                ) : null}
                                {detail ? (
                                    <span
                                        className="min-w-0 truncate"
                                        data-happy-desktop-ui="agent-run-card-detail"
                                    >
                                        {detail}
                                    </span>
                                ) : null}
                            </div>
                        ) : null}
                        {local.run.branch ? (
                            <div
                                className="flex min-w-0 items-center gap-1.5"
                                data-happy-desktop-ui="agent-run-card-branch"
                            >
                                <GitBranchIcon aria-hidden="true" className="size-3.5 shrink-0" />
                                <span
                                    className="min-w-0 truncate"
                                    data-happy-desktop-ui="agent-run-card-branch-name"
                                >
                                    {local.run.branch}
                                </span>
                            </div>
                        ) : null}
                    </div>
                </CardContent>
            ) : null}
            {local.expanded && local.run.steps.length > 0 ? (
                <CardContent>
                    <Trace data-happy-desktop-ui="agent-run-card-steps">
                        {local.run.steps.map((step, index) => (
                            <TraceLine
                                data-happy-desktop-ui="agent-run-card-step"
                                data-step-status={step.status}
                                key={`${step.label}-${index}`}
                                status={
                                    step.status === "working"
                                        ? "running"
                                        : step.status === "pending"
                                          ? "pending"
                                          : undefined
                                }
                            >
                                <TraceIcon data-happy-desktop-ui="agent-run-card-step-glyph">
                                    {step.status === "done" ? (
                                        <CircleCheckIcon />
                                    ) : step.status === "working" ? (
                                        <Spinner />
                                    ) : (
                                        <CircleIcon />
                                    )}
                                </TraceIcon>
                                <TraceTitle data-happy-desktop-ui="agent-run-card-step-label">
                                    {step.label}
                                </TraceTitle>
                            </TraceLine>
                        ))}
                    </Trace>
                </CardContent>
            ) : null}
            {local.expanded && local.children ? (
                <CardContent data-happy-desktop-ui="agent-run-card-body">
                    {local.children}
                </CardContent>
            ) : null}
            {local.actions?.length ? (
                <CardFooter className="gap-2" data-happy-desktop-ui="agent-run-card-actions">
                    {local.actions.map((action) => (
                        <Button
                            key={action.id}
                            onClick={() => local.onAction?.(action.id)}
                            size="small"
                            variant={action.variant ?? "secondary"}
                        >
                            {action.label}
                        </Button>
                    ))}
                </CardFooter>
            ) : null}
        </Card>
    );
}
