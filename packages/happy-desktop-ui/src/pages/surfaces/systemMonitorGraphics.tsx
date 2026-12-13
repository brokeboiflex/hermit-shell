import { Progress } from "../../components/ui/progress";
import { DitherChart } from "../../dither/DitherChart";
import { DitherSparkline } from "../../dither/DitherSparkline";
import type { DitherColor } from "../../dither/ditherTypes";
import { cn } from "../../lib/utils";
import { systemMonitorPercent } from "./systemMonitorFormat";
const BLOCKS = ["·", "▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
export const systemMonitorLevel = (
    percent: number | null,
): "unavailable" | "calm" | "warm" | "hot" =>
    percent === null ? "unavailable" : percent >= 85 ? "hot" : percent >= 60 ? "warm" : "calm";

/** A level's ink from the shadcn theme tokens. */
const LEVEL_INK = {
    calm: "text-chart-1",
    warm: "text-chart-4",
    hot: "text-destructive",
    unavailable: "text-muted-foreground/45",
} as const;

function monitorColor(value: number | null): DitherColor {
    const level = systemMonitorLevel(value);
    return level === "hot"
        ? "red"
        : level === "warm"
          ? "orange"
          : level === "unavailable"
            ? "grey"
            : "blue";
}

export function SystemMonitorHistoryChart(props: {
    points: readonly { sampledAt: number; value: number | null }[];
    maximum?: number;
    label: string;
    valueFormat?: (value: number | null) => string;
}) {
    const value = props.points.at(-1)?.value ?? null;
    const level = value === null ? null : (value / Math.max(1, props.maximum ?? 100)) * 100;
    return (
        <DitherChart
            label={props.label}
            maximum={props.maximum}
            className="min-w-33 flex-1"
            series={[
                {
                    id: "usage",
                    label: props.label,
                    color: monitorColor(level),
                    points: props.points.map((point) => ({
                        x: point.sampledAt,
                        value: point.value,
                    })),
                },
            ]}
            valueFormat={props.valueFormat ?? systemMonitorPercent}
            xFormat={(x) => new Date(x).toLocaleTimeString("en-US")}
        />
    );
}

export function SystemMonitorAsciiMeter(props: {
    value: number | null;
    label: string;
    compact?: boolean;
}) {
    const value = props.value === null ? null : Math.max(0, Math.min(100, props.value));
    const level = systemMonitorLevel(value);
    if (props.compact) {
        return (
            <Progress
                aria-label={props.label}
                className="w-12 flex-none"
                data-level={level}
                value={value === null ? 0 : Math.round(value)}
            />
        );
    }
    return (
        <div className="flex w-full items-center gap-3" data-level={level}>
            <Progress
                aria-label={props.label}
                className="min-w-0 flex-1"
                value={value === null ? 0 : Math.round(value)}
            />
            <span className="flex-none text-xs text-muted-foreground tabular-nums">
                {value === null ? "—" : `${Math.round(value)}%`}
            </span>
        </div>
    );
}

export function SystemMonitorProcessSpark(props: {
    values: readonly (number | null)[];
    label: string;
}) {
    return (
        <DitherSparkline
            values={props.values}
            label={props.label}
            color={monitorColor(props.values.at(-1) ?? null)}
        />
    );
}

export function SystemMonitorAsciiCores(props: { values: readonly number[] | null }) {
    return (
        <div className="flex flex-wrap gap-0.5" role="group" aria-label="Usage per logical core">
            {props.values?.map((usage, index) => (
                <span
                    className={cn(
                        "flex max-w-4 min-w-1.5 flex-1 justify-center overflow-hidden font-mono text-base leading-4",
                        LEVEL_INK[systemMonitorLevel(usage)],
                    )}
                    data-level={systemMonitorLevel(usage)}
                    key={index}
                    role="meter"
                    aria-label={`Core ${index + 1}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={usage}
                    title={`Core ${index + 1}: ${usage.toFixed(1)}%`}
                >
                    {BLOCKS[Math.max(0, Math.min(8, Math.ceil((usage / 100) * 8)))]}
                </span>
            ))}
        </div>
    );
}
