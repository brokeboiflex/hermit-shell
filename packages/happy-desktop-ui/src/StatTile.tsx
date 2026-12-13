import { MinusIcon, TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { type CSSProperties } from "react";
import { Badge } from "./components/ui/badge";
import {
    Card,
    CardAction,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";

export type StatTrend = "up" | "down" | "flat";
export type StatTone = "neutral" | "accent" | "success" | "warning" | "danger";
export type StatDelta = {
    value: string;
    trend: StatTrend;
};
export type StatTileProps = {
    /** Placement only (width, flex item, margin). */
    className?: string;
    "data-testid"?: string;
    /** Placement only, like `className`. */
    style?: CSSProperties;
    label: string;
    value: string;
    delta?: StatDelta;
    icon?: IconName;
    tone?: StatTone;
    hint?: string;
};

const trendIcons = {
    up: TrendingUpIcon,
    down: TrendingDownIcon,
    flat: MinusIcon,
} as const;

/** The metric's icon ink by tone: shadcn's roles, and the status tokens where shadcn has none. */
const toneInk: Record<StatTone, string> = {
    neutral: "text-muted-foreground",
    accent: "text-primary",
    success: "text-(--success)",
    warning: "text-(--status-warning)",
    danger: "text-destructive",
};

/**
 * C-031 StatTile — one metric at a glance, composed the way shadcn's
 * dashboard-01 block composes its section cards: a stock Card whose header
 * carries the label as the description and the value as the title, the trend
 * delta as an outline Badge in the card action, and the hint in the footer.
 * `tone` colours the metric's icon; `delta.trend` picks the trend icon.
 */
export function StatTile(props: StatTileProps) {
    const tone = props.tone ?? "neutral";
    const delta = props.delta;
    const TrendIcon = delta ? trendIcons[delta.trend] : undefined;
    return (
        <Card
            className={props.className}
            data-happy-desktop-ui="stat-tile"
            data-testid={props["data-testid"]}
            data-tone={tone}
            style={props.style}
        >
            <CardHeader>
                <CardDescription data-happy-desktop-ui="stat-tile-label">
                    {props.label}
                </CardDescription>
                {/* A grid item takes its content's width unless told otherwise,
                    so a long value would push past the card instead of
                    ellipsizing; min-w-0 keeps it inside its column. */}
                <CardTitle className="min-w-0">
                    <span
                        className="block truncate text-2xl font-semibold tabular-nums"
                        data-happy-desktop-ui="stat-tile-value"
                    >
                        {props.value}
                    </span>
                </CardTitle>
                {delta && TrendIcon ? (
                    <CardAction>
                        <Badge
                            data-happy-desktop-ui="stat-tile-delta"
                            data-trend={delta.trend}
                            variant="outline"
                        >
                            <TrendIcon data-icon="inline-start" />
                            {delta.value}
                        </Badge>
                    </CardAction>
                ) : props.icon ? (
                    <CardAction>
                        <Icon className={toneInk[tone]} name={props.icon} size={16} />
                    </CardAction>
                ) : null}
            </CardHeader>
            {props.hint || (delta && props.icon) ? (
                <CardFooter>
                    <div
                        className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground"
                        data-happy-desktop-ui="stat-tile-footer"
                    >
                        {delta && props.icon ? (
                            <Icon
                                className={cn("shrink-0", toneInk[tone])}
                                name={props.icon}
                                size={16}
                            />
                        ) : null}
                        {props.hint ? (
                            <span className="truncate" data-happy-desktop-ui="stat-tile-hint">
                                {props.hint}
                            </span>
                        ) : null}
                    </div>
                </CardFooter>
            ) : null}
        </Card>
    );
}
