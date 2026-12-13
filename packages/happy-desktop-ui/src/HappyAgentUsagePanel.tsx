import type { CSSProperties } from "react";
import {
    happyAgentProviderServiceName,
    type HappyAgentContextGauge,
    type HappyAgentSessionUsage,
    type HappyAgentUsageGroup,
    type HappyAgentUsageQuota,
    type HappyAgentUsageQuotaWindow,
} from "happy-desktop-state";
import { CircleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Card, CardDescription, CardHeader, CardTitle } from "./components/ui/card";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "./components/ui/empty";
import { FieldDescription, FieldLegend, FieldSet } from "./components/ui/field";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemTitle,
} from "./components/ui/item";
import { Progress, ProgressLabel, ProgressValue } from "./components/ui/progress";
import { Separator } from "./components/ui/separator";
import { Spinner } from "./components/ui/spinner";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "./components/ui/table";
import { ContextBreakdown } from "./ContextBreakdown";
import { cn } from "./lib/utils";
import { ScrollArea } from "./Scrollbar";
import { USAGE_CRITICAL_PERCENT, usagePercentClamp, usageWindowTone } from "./usageTone";

export type HappyAgentUsagePanelProps = {
    /** The projected usage snapshot; omit while the first load is in flight. */
    usage?: HappyAgentSessionUsage;
    /**
     * The conversation's context window, drawn above the accounting as a breakdown of where
     * it has gone. It exists before the first usage reading does, so it is drawn whatever
     * the usage load is doing.
     */
    contextGauge?: HappyAgentContextGauge;
    /** True while a load/poll is in flight (shows a subtle loading affordance). */
    loading?: boolean;
    /** Displayable error from a failed load; replaces the body when set. */
    error?: string;
    /** `panel` fills and scrolls a side-panel tab; the default is inline content. */
    placement?: "content" | "panel";
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const TOKENS = new Intl.NumberFormat("en-US");
const TOKENS_COMPACT = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
});
const COST = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function formatTokens(value: number, compact = false): string {
    return (compact ? TOKENS_COMPACT : TOKENS).format(value);
}

function formatCost(value: number): string {
    // Sub-cent costs still read meaningfully at four decimals; larger ones use two.
    return value > 0 && value < 0.01 ? `$${value.toFixed(4)}` : COST.format(value);
}

const QUOTA_LABELS: Record<HappyAgentUsageQuotaWindow["kind"], string> = {
    fiveHour: "5 hours",
    weekly: "Week",
};

/** Formats an epoch-millis reset time as a short local day/time. */
function formatReset(resetsAt: number): string {
    return new Date(resetsAt).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

/** One model's accounting as a stock TableRow: tokens in full, the cost at the end. */
function GroupRow(props: { group: HappyAgentUsageGroup }) {
    const { group } = props;
    const cacheTokens = group.cacheReadTokens + group.cacheWriteTokens;
    return (
        <TableRow data-happy-desktop-ui="happy-agent-usage-group">
            <TableCell>
                <span
                    className="block max-w-48 truncate font-medium"
                    data-happy-desktop-ui="happy-agent-usage-model"
                    title={group.modelId}
                >
                    {group.modelId}
                </span>
            </TableCell>
            <TableCell className="text-right">{formatTokens(group.inputTokens)}</TableCell>
            <TableCell className="text-right">{formatTokens(group.outputTokens)}</TableCell>
            <TableCell className="text-right">{formatTokens(cacheTokens)}</TableCell>
            <TableCell className="text-right">{formatTokens(group.totalTokens)}</TableCell>
            <TableCell className="text-right">{formatCost(group.cost)}</TableCell>
        </TableRow>
    );
}

/**
 * One model's accounting at the side panel's narrow width, where six table
 * columns do not fit: a stock Item with the model and its total, the in / out /
 * cache split under it, and the cost at the end.
 */
function GroupItem(props: { group: HappyAgentUsageGroup }) {
    const { group } = props;
    const cacheTokens = group.cacheReadTokens + group.cacheWriteTokens;
    const compact = (value: number) => formatTokens(value, true);
    return (
        <Item
            data-happy-desktop-ui="happy-agent-usage-group"
            role="listitem"
            size="sm"
            variant="outline"
        >
            <ItemContent className="min-w-0">
                <ItemTitle className="max-w-full">
                    <span
                        className="truncate"
                        data-happy-desktop-ui="happy-agent-usage-model"
                        title={group.modelId}
                    >
                        {group.modelId}
                    </span>
                    <span
                        className="shrink-0 font-normal text-muted-foreground tabular-nums"
                        title={`${formatTokens(group.totalTokens)} tokens`}
                    >
                        {compact(group.totalTokens)}
                    </span>
                </ItemTitle>
                <ItemDescription>
                    {`${compact(group.inputTokens)} in · ${compact(group.outputTokens)} out · ${compact(cacheTokens)} cache`}
                </ItemDescription>
            </ItemContent>
            <ItemActions>
                <span className="text-sm font-medium tabular-nums">{formatCost(group.cost)}</span>
            </ItemActions>
        </Item>
    );
}

/**
 * One provider's rate-limit windows, each a stock Progress as its "With Label"
 * example lays one out: the window and when it starts over, the share spent at
 * the end of the line, the bar beneath. The share turns destructive once the
 * window is nearly spent.
 */
function QuotaRow(props: { quota: HappyAgentUsageQuota }) {
    const { quota } = props;
    const name = quota.providerName ?? quota.providerId;
    const service = quota.providerType
        ? happyAgentProviderServiceName(quota.providerType, name)
        : undefined;
    return (
        <FieldSet className="gap-3" data-happy-desktop-ui="happy-agent-usage-quota">
            <FieldLegend variant="label">{service ? `${service} · ${name}` : name}</FieldLegend>
            {quota.windows.length === 0 ? (
                <FieldDescription>No limits reported</FieldDescription>
            ) : (
                quota.windows.map((window) => {
                    const percent = usagePercentClamp(window.usedPercent);
                    const used = `${String(Math.round(percent))}%`;
                    return (
                        <Progress
                            data-happy-desktop-ui="happy-agent-usage-quota-window"
                            data-full={percent >= USAGE_CRITICAL_PERCENT ? "" : undefined}
                            data-tone={usageWindowTone(percent)}
                            getAriaValueText={() => `${used} of ${QUOTA_LABELS[window.kind]} used`}
                            key={window.kind}
                            value={percent}
                        >
                            <ProgressLabel>
                                {QUOTA_LABELS[window.kind]}
                                <span className="font-normal text-muted-foreground">
                                    {" "}
                                    resets {formatReset(window.resetsAt)}
                                </span>
                            </ProgressLabel>
                            <ProgressValue>
                                {() => (
                                    <span
                                        className={
                                            percent >= USAGE_CRITICAL_PERCENT
                                                ? "text-destructive"
                                                : undefined
                                        }
                                    >
                                        {used}
                                    </span>
                                )}
                            </ProgressValue>
                        </Progress>
                    );
                })
            )}
        </FieldSet>
    );
}

/**
 * HappyAgentUsagePanel — presentational token/cost accounting for a session (`/usage`).
 * Renders where the context window has gone, per-model token+cost groups, a
 * session total, and any provider rate-limit windows. Purely
 * driven by a `HappyAgentSessionUsage` snapshot plus loading/error flags, so the owning
 * surface fetches (and polls while visible) and passes the result down. Holds no
 * state and starts no work of its own.
 *
 * The context window is a `ContextBreakdown` when the surface knows the window
 * (`contextGauge`). A model that declares no window has nothing to break down,
 * so its occupancy stays the one line under the table.
 *
 * It is a content block rather than a card: the reading is named and framed by
 * the side-panel tab or other surface that carries it, so it neither repeats
 * that title nor draws a second border inside the first one.
 *
 * Stock parts throughout: the per-model accounting is a Table where there is
 * room for its six columns and an ItemGroup of one Item per model in the
 * narrow side panel; each rate-limit window is a Progress laid out as the model
 * picker draws one (name and reset, share, bar), whose share turns destructive
 * once the window is nearly spent.
 */
export function HappyAgentUsagePanel(props: HappyAgentUsagePanelProps) {
    const { contextGauge, usage } = props;
    const panel = props.placement === "panel";
    const content = (
        <section
            className={cn("flex w-full flex-col gap-4", props.className)}
            data-happy-desktop-ui="happy-agent-usage-panel"
            data-loading={props.loading ? "" : undefined}
            data-placement={panel ? "panel" : undefined}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {contextGauge ? (
                <>
                    <ContextBreakdown
                        approximate={contextGauge.approximate}
                        compactTokens={contextGauge.compactTokens}
                        measured={contextGauge.measured}
                        model={usage?.context?.modelId}
                        totalTokens={contextGauge.totalTokens}
                        usedTokens={contextGauge.usedTokens}
                    />
                    <Separator />
                </>
            ) : null}
            {props.error !== undefined ? (
                <Alert data-happy-desktop-ui="happy-agent-usage-error" variant="destructive">
                    <CircleAlertIcon />
                    <AlertDescription>{props.error}</AlertDescription>
                </Alert>
            ) : usage === undefined ? (
                <Empty data-happy-desktop-ui="happy-agent-usage-empty">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <Spinner />
                        </EmptyMedia>
                        <EmptyTitle>Loading usage…</EmptyTitle>
                    </EmptyHeader>
                </Empty>
            ) : (
                <>
                    <div className="flex gap-3" data-happy-desktop-ui="happy-agent-usage-totals">
                        <Card className="min-w-0 flex-1" size="sm">
                            <CardHeader>
                                <CardTitle>
                                    <span className="tabular-nums">
                                        {formatTokens(usage.totalTokens)}
                                    </span>
                                </CardTitle>
                                <CardDescription>tokens</CardDescription>
                            </CardHeader>
                        </Card>
                        <Card className="min-w-0 flex-1" size="sm">
                            <CardHeader>
                                <CardTitle>
                                    <span className="tabular-nums">
                                        {formatCost(usage.totalCost)}
                                    </span>
                                </CardTitle>
                                <CardDescription>cost</CardDescription>
                            </CardHeader>
                        </Card>
                    </div>

                    {usage.groups.length > 0 && panel ? (
                        <ItemGroup data-happy-desktop-ui="happy-agent-usage-table">
                            {usage.groups.map((group) => (
                                <GroupItem
                                    group={group}
                                    key={`${group.providerId}:${group.modelId}`}
                                />
                            ))}
                        </ItemGroup>
                    ) : usage.groups.length > 0 ? (
                        <Table data-happy-desktop-ui="happy-agent-usage-table">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Model</TableHead>
                                    <TableHead className="text-right">In</TableHead>
                                    <TableHead className="text-right">Out</TableHead>
                                    <TableHead className="text-right">Cache</TableHead>
                                    <TableHead className="text-right">Total</TableHead>
                                    <TableHead className="text-right">Cost</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {usage.groups.map((group) => (
                                    <GroupRow
                                        group={group}
                                        key={`${group.providerId}:${group.modelId}`}
                                    />
                                ))}
                            </TableBody>
                        </Table>
                    ) : (
                        <Empty>
                            <EmptyHeader>
                                <EmptyTitle>No model usage yet.</EmptyTitle>
                            </EmptyHeader>
                        </Empty>
                    )}

                    {usage.context && contextGauge === undefined ? (
                        <FieldDescription data-happy-desktop-ui="happy-agent-usage-context">
                            Context: {formatTokens(usage.context.totalTokens)} tokens
                            {usage.context.approximate ? " (approximate)" : ""} on{" "}
                            {usage.context.modelId}
                        </FieldDescription>
                    ) : null}

                    {usage.quotas.length > 0 ? (
                        <>
                            <Separator />
                            <div
                                className="flex flex-col gap-6"
                                data-happy-desktop-ui="happy-agent-usage-quotas"
                            >
                                {usage.quotas.map((quota) => (
                                    <QuotaRow key={quota.providerId} quota={quota} />
                                ))}
                            </div>
                        </>
                    ) : null}
                </>
            )}
        </section>
    );
    return panel ? (
        <ScrollArea
            className="min-h-0 w-full flex-1"
            data-happy-desktop-ui="happy-agent-usage-panel-scroll"
            viewportClassName="flex flex-col overflow-y-auto"
        >
            <div className="flex w-full flex-col px-2 py-3">{content}</div>
        </ScrollArea>
    ) : (
        content
    );
}
