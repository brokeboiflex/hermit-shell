/** Ported from https://github.com/Boring-Software-Inc/dither-kit at
 * 1e7faee9aa252e499651e6736ed65f7a07d9a6bd. MIT per its package.json.
 * area-chart.tsx, cartesian-root.tsx, area.tsx and tooltip.tsx consolidated for
 * Happy's typed, props-only canvas boundary. No registry, motion, or d3. */
import { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "../components/ui/tooltip";
import { cn } from "../lib/utils";
import { ditherCanvasControllerCreate } from "./ditherCanvas";
import { ditherNearestIndex } from "./ditherGeometry";
import type { DitherColor, DitherSeries } from "./ditherTypes";

export interface DitherChartProps {
    series: readonly DitherSeries[];
    maximum?: number;
    label: string;
    className?: string;
    interactive?: boolean;
    animate?: boolean;
    valueFormat: (value: number | null) => string;
    xFormat?: (value: number) => string;
}

/** A series' key in the scrub readout, in the same tokens ditherPalette paints the canvas with. */
const keyInk: Readonly<Record<DitherColor, string>> = {
    blue: "bg-(--status-info)",
    green: "bg-(--success)",
    orange: "bg-(--status-warning)",
    red: "bg-destructive",
    grey: "bg-muted-foreground",
};

/**
 * C-300 DitherChart — the dithered canvas is the renderer and keeps its own
 * drawing; the chrome around it is stock. The plot is the trigger of a stock
 * Tooltip that follows the pointer along the x axis and reads out the scrubbed
 * sample, so the readout overlays the plot and never changes its geometry.
 */
export function DitherChart(props: DitherChartProps) {
    // The controller is the canvas lifetime anchor. Retaining it across samples
    // preserves observers, the displayed surface, and the one-time entrance.
    const controller = useMemo(() => ditherCanvasControllerCreate(), []);
    const attach = useCallback(
        (canvas: HTMLCanvasElement | null) => (canvas ? controller.attach(canvas) : undefined),
        [controller],
    );
    const [hover, setHover] = useState<{ index: number; left: number } | null>(null);
    const animate = props.animate ?? true;
    // eslint-disable-next-line happy-react/no-layout-effect -- new series must update the mounted canvas after commit; ref callbacks alone cannot observe prop changes, and cleanup cancels the finite animation
    useLayoutEffect(() => {
        controller.frameUpdate({ series: props.series, maximum: props.maximum, animate });
        return controller.animationStop;
    }, [controller, props.series, props.maximum, animate]);
    const points = props.series[0]?.points ?? [];
    const interactive = props.interactive !== false;
    const scrub = (fraction: number): void => {
        const first = points[0]?.x ?? 0;
        const last = points.at(-1)?.x ?? first;
        const index = ditherNearestIndex(points, first + fraction * (last - first));
        const snapped = last === first ? 0 : ((points[index]?.x ?? first) - first) / (last - first);
        setHover({ index, left: Math.max(0, Math.min(100, fraction * 100)) });
        controller.scrubUpdate(snapped);
    };
    const clear = (): void => {
        setHover(null);
        controller.scrubUpdate(null);
    };
    const point = hover === null ? undefined : points[hover.index];
    const activePoint = point ?? points.at(-1);
    const valueText =
        interactive && activePoint
            ? `${props.xFormat ? props.xFormat(activePoint.x) : activePoint.x}: ${props.series.map((series) => `${series.label} ${props.valueFormat(series.points[ditherNearestIndex(series.points, activePoint.x)]?.value ?? null)}`).join(", ")}`
            : undefined;
    return (
        <Tooltip open={hover !== null && point !== undefined} trackCursorAxis="x">
            <TooltipTrigger
                render={
                    <div
                        aria-label={props.label}
                        aria-valuemax={interactive ? Math.max(0, points.length - 1) : undefined}
                        aria-valuemin={interactive ? 0 : undefined}
                        aria-valuenow={
                            interactive
                                ? (hover?.index ?? Math.max(0, points.length - 1))
                                : undefined
                        }
                        aria-valuetext={valueText}
                        className={cn(
                            "relative flex h-18 min-h-0 w-full min-w-0 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                            props.className,
                        )}
                        role={interactive ? "slider" : "img"}
                        tabIndex={interactive ? 0 : undefined}
                    />
                }
                onBlur={clear}
                onKeyDown={
                    interactive
                        ? (event) => {
                              if (
                                  !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) ||
                                  !points.length
                              )
                                  return;
                              event.preventDefault();
                              const index =
                                  event.key === "Home"
                                      ? 0
                                      : event.key === "End"
                                        ? points.length - 1
                                        : Math.max(
                                              0,
                                              Math.min(
                                                  points.length - 1,
                                                  (hover?.index ?? points.length - 1) +
                                                      (event.key === "ArrowLeft" ? -1 : 1),
                                              ),
                                          );
                              const first = points[0]?.x ?? 0;
                              const span = (points.at(-1)?.x ?? first) - first;
                              scrub(span > 0 ? ((points[index]?.x ?? first) - first) / span : 0);
                          }
                        : undefined
                }
                onPointerLeave={clear}
                onPointerMove={
                    interactive
                        ? (event) => {
                              const rect = event.currentTarget.getBoundingClientRect();
                              scrub(
                                  Math.max(
                                      0,
                                      Math.min(
                                          1,
                                          (event.clientX - rect.left) / Math.max(1, rect.width),
                                      ),
                                  ),
                              );
                          }
                        : undefined
                }
            >
                <canvas
                    aria-hidden="true"
                    className="flex size-full min-h-0 min-w-0 flex-1 [image-rendering:pixelated]"
                    ref={attach}
                />
            </TooltipTrigger>
            {point ? (
                <TooltipContent>
                    <div className="flex flex-col gap-1 font-mono tabular-nums">
                        <span className="opacity-70">
                            {props.xFormat ? props.xFormat(point.x) : String(point.x)}
                        </span>
                        {props.series.map((series) => (
                            <div className="flex items-center gap-2" key={series.id}>
                                <span className={cn("size-1.5 flex-none", keyInk[series.color])} />
                                <span>{series.label}</span>
                                <span className="font-medium">
                                    {props.valueFormat(
                                        series.points[ditherNearestIndex(series.points, point.x)]
                                            ?.value ?? null,
                                    )}
                                </span>
                            </div>
                        ))}
                    </div>
                </TooltipContent>
            ) : null}
        </Tooltip>
    );
}
