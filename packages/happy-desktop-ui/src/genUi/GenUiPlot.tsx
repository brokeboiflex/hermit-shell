import { Fragment } from "react";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Label,
    Line,
    LineChart,
    Pie,
    PieChart,
    XAxis,
    YAxis,
} from "recharts";
import {
    ChartContainer,
    ChartLegend,
    ChartLegendContent,
    ChartTooltip,
    ChartTooltipContent,
    type ChartConfig,
} from "../components/ui/chart";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemGroup,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../components/ui/item";
import type { GenUiPlot as GenUiPlotNode } from "./genUiRender";
import { genUiPlotPaint as paint } from "./genUiTheme";

/*
 * A Gen UI `plot`: a chart whose scale, ticks, tick labels, legend and colours
 * the daemon has already computed. Drawn with the stock shadcn `chart`
 * (Recharts `ChartContainer`, `ChartTooltip`, `ChartLegend`), feeding the
 * daemon's Y-axis domain and ticks straight into Recharts. Animations stay off
 * so every measurement and screenshot is deterministic.
 */

/* A tabular figure of the 12px UI face is close to 7px wide; the gutter is
   sized from the longest tick label so the axis never clips or floats. */
const FIGURE_WIDTH = 7;

type Axis = NonNullable<GenUiPlotNode["y"]>;

function seriesKey(index: number): string {
    return `series-${String(index)}`;
}

function sliceKey(index: number): string {
    return `slice-${String(index)}`;
}

function CartesianPlot(props: { plot: GenUiPlotNode; axis: Axis }) {
    const { plot, axis } = props;
    const stacked = plot.stacked && plot.kind !== "line";
    const config: ChartConfig = Object.fromEntries(
        plot.series.map((series, index) => [
            seriesKey(index),
            {
                label: series.name,
                color: paint(series.color),
            },
        ]),
    );
    const data = plot.x.map((category, index) => {
        const row: Record<string, string | number | null> = { x: category };
        plot.series.forEach((series, seriesIndex) => {
            row[seriesKey(seriesIndex)] = series.values[index] ?? null;
        });
        return row;
    });
    const tickLabels = new Map(axis.ticks.map((tick) => [tick.value, tick.label]));
    const gutter = Math.max(
        24,
        Math.max(0, ...axis.ticks.map((tick) => tick.label.length)) * FIGURE_WIDTH + 12,
    );
    const showLegend = (plot.legend?.length ?? 0) > 0;
    const commonAxes = (
        <>
            <CartesianGrid vertical={false} />
            <XAxis axisLine={false} dataKey="x" tickLine={false} tickMargin={8} />
            <YAxis
                axisLine={false}
                domain={[axis.min, axis.max]}
                tickFormatter={(value: number) => tickLabels.get(value) ?? String(value)}
                tickLine={false}
                ticks={axis.ticks.map((tick) => tick.value)}
                width={gutter}
            />
            <ChartTooltip
                content={<ChartTooltipContent indicator={plot.kind === "bar" ? "dot" : "line"} />}
            />
            {showLegend ? (
                <ChartLegend
                    content={<ChartLegendContent verticalAlign="top" />}
                    verticalAlign="top"
                />
            ) : null}
        </>
    );

    return (
        <ChartContainer
            className="w-full"
            config={config}
            initialDimension={{ width: 480, height: 240 }}
        >
            {plot.kind === "bar" ? (
                <BarChart
                    accessibilityLayer
                    data={data}
                    margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                    {commonAxes}
                    {plot.series.map((series, index) => {
                        const key = seriesKey(index);
                        const isTop = !stacked || index === plot.series.length - 1;
                        return (
                            <Bar
                                dataKey={key}
                                fill={`var(--color-${key})`}
                                isAnimationActive={false}
                                key={key}
                                name={series.name}
                                radius={isTop ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                                stackId={stacked ? "stack" : undefined}
                            />
                        );
                    })}
                </BarChart>
            ) : plot.kind === "area" ? (
                <AreaChart
                    accessibilityLayer
                    data={data}
                    margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                    {commonAxes}
                    {plot.series.map((series, index) => {
                        const key = seriesKey(index);
                        return (
                            <Area
                                connectNulls={false}
                                dataKey={key}
                                fill={`var(--color-${key})`}
                                fillOpacity={0.22}
                                isAnimationActive={false}
                                key={key}
                                name={series.name}
                                stackId={stacked ? "stack" : undefined}
                                stroke={`var(--color-${key})`}
                                strokeWidth={2}
                                type="monotone"
                            />
                        );
                    })}
                </AreaChart>
            ) : (
                <LineChart
                    accessibilityLayer
                    data={data}
                    margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                    {commonAxes}
                    {plot.series.map((series, index) => {
                        const key = seriesKey(index);
                        return (
                            <Line
                                connectNulls={false}
                                dataKey={key}
                                dot={{ r: 3, fill: `var(--color-${key})` }}
                                isAnimationActive={false}
                                key={key}
                                name={series.name}
                                stroke={`var(--color-${key})`}
                                strokeWidth={2}
                                type="monotone"
                            />
                        );
                    })}
                </LineChart>
            )}
        </ChartContainer>
    );
}

function Donut(props: { plot: GenUiPlotNode }) {
    const { plot } = props;
    const slices = (plot.slices ?? []).filter((slice) => slice.value > 0);
    const config: ChartConfig = Object.fromEntries(
        slices.map((slice, index) => [
            sliceKey(index),
            {
                label: slice.label,
                color: paint(slice.color),
            },
        ]),
    );
    const data = slices.map((slice, index) => {
        const key = sliceKey(index);
        return {
            key,
            name: slice.label,
            value: slice.value,
            fill: `var(--color-${key})`,
        };
    });
    const legend = plot.legend ?? [];
    return (
        <div
            className="flex flex-col items-stretch gap-4 @min-[560px]:flex-row @min-[560px]:items-center @min-[560px]:gap-10"
            data-happy-desktop-ui="gen-ui-plot-donut"
        >
            <ChartContainer
                className="aspect-square w-[200px] flex-none self-center"
                config={config}
                initialDimension={{ width: 200, height: 200 }}
            >
                <PieChart>
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} cursor={false} />
                    <Pie
                        data={data}
                        dataKey="value"
                        endAngle={-270}
                        innerRadius={68}
                        isAnimationActive={false}
                        nameKey="name"
                        outerRadius={96}
                        startAngle={90}
                        strokeWidth={2}
                    >
                        {plot.center ? (
                            <Label
                                content={({ viewBox }) => {
                                    if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                                        return (
                                            <text
                                                dominantBaseline="middle"
                                                textAnchor="middle"
                                                x={viewBox.cx}
                                                y={viewBox.cy}
                                            >
                                                <tspan
                                                    className="fill-foreground text-2xl font-semibold tabular-nums"
                                                    x={viewBox.cx}
                                                    y={viewBox.cy}
                                                >
                                                    {plot.center?.value}
                                                </tspan>
                                                <tspan
                                                    className="fill-muted-foreground text-xs"
                                                    x={viewBox.cx}
                                                    y={(viewBox.cy ?? 0) + 20}
                                                >
                                                    {plot.center?.label}
                                                </tspan>
                                            </text>
                                        );
                                    }
                                    return null;
                                }}
                            />
                        ) : null}
                    </Pie>
                </PieChart>
            </ChartContainer>
            {legend.length > 0 ? (
                <ItemGroup className="flex-auto @min-[560px]:max-w-90">
                    {legend.map((row, index) => (
                        <Fragment key={index}>
                            {index > 0 ? <ItemSeparator className="my-0" /> : null}
                            <Item role="listitem" size="xs">
                                <ItemMedia>
                                    <span
                                        className="size-2.5 flex-none rounded-xs"
                                        style={{ background: paint(row.color) }}
                                    />
                                </ItemMedia>
                                <ItemContent className="min-w-0">
                                    <ItemTitle>{row.label}</ItemTitle>
                                </ItemContent>
                                <ItemActions>
                                    {row.value !== undefined ? (
                                        <span className="font-medium tabular-nums">
                                            {row.value}
                                        </span>
                                    ) : null}
                                    {row.share !== undefined ? (
                                        <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                                            {row.share}
                                        </span>
                                    ) : null}
                                </ItemActions>
                            </Item>
                        </Fragment>
                    ))}
                </ItemGroup>
            ) : null}
        </div>
    );
}

export function GenUiPlot(props: { plot: GenUiPlotNode }) {
    const { plot } = props;
    const axis = plot.y;
    return (
        <figure
            aria-label={plot.summary}
            className="@container flex min-w-0 flex-col gap-3"
            data-happy-desktop-ui="gen-ui-plot"
            data-kind={plot.kind}
            role="img"
        >
            {plot.kind === "donut" ? (
                <Donut plot={plot} />
            ) : axis ? (
                <CartesianPlot axis={axis} plot={plot} />
            ) : null}
        </figure>
    );
}
