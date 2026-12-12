import { useSyncExternalStore } from "react";
import { Table, TableBody, TableCell, TableRow } from "./components/ui/table";

/** The small, renderer-local diagnostic sample shown in an explicit debug window. */
export interface LivePerformanceSnapshot {
    readonly droppedFrames: number;
    readonly fps?: number;
    readonly jsHeapLimitBytes?: number;
    readonly jsHeapUsedBytes?: number;
    readonly longestFrameMs?: number;
    readonly paused: boolean;
}

/** A lifecycle-bound source for live renderer diagnostics. */
export interface LivePerformanceStore {
    get(): LivePerformanceSnapshot;
    subscribe(listener: () => void): () => void;
}

const bytesNumberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

function bytesShort(value: number | undefined): string {
    if (value === undefined || !Number.isFinite(value) || value < 0) return "—";
    if (value >= 1024 * 1024 * 1024)
        return `${bytesNumberFormat.format(value / (1024 * 1024 * 1024))}G`;
    if (value >= 1024 * 1024) return `${bytesNumberFormat.format(value / (1024 * 1024))}M`;
    if (value >= 1024) return `${bytesNumberFormat.format(value / 1024)}K`;
    return `${bytesNumberFormat.format(value)}B`;
}

function performanceLabel(snapshot: LivePerformanceSnapshot): string {
    if (snapshot.paused) return "Performance paused while the window is hidden.";
    const fps =
        snapshot.fps === undefined ? "waiting for a sample" : `${snapshot.fps} frames per second`;
    const heap =
        snapshot.jsHeapUsedBytes === undefined
            ? "JavaScript heap unavailable"
            : `JavaScript heap ${bytesShort(snapshot.jsHeapUsedBytes)}${
                  snapshot.jsHeapLimitBytes === undefined
                      ? ""
                      : ` of ${bytesShort(snapshot.jsHeapLimitBytes)}`
              }`;
    const dropped = `${snapshot.droppedFrames} dropped frames in the last sample window`;
    const longest =
        snapshot.longestFrameMs === undefined
            ? ""
            : `; longest frame ${snapshot.longestFrameMs} milliseconds`;
    return `Renderer performance: ${fps}; ${heap}; ${dropped}${longest}.`;
}

/**
 * A quiet readout for the development panel: shadcn's Table as its demo draws
 * one, the metric's name in a font-medium cell and its value right-aligned in
 * the next, so a changing number keeps one column. It subscribes to one
 * external sampler, never opens a product-state subscription, and does not
 * announce each one-second change to assistive technology.
 */
export function LivePerformanceIndicator(props: { store: LivePerformanceStore }) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const label = performanceLabel(snapshot);
    const fps = snapshot.paused ? "paused" : `${snapshot.fps ?? "—"} fps`;
    const heap =
        snapshot.jsHeapUsedBytes === undefined
            ? "unavailable"
            : `${bytesShort(snapshot.jsHeapUsedBytes)}${
                  snapshot.jsHeapLimitBytes === undefined
                      ? ""
                      : ` / ${bytesShort(snapshot.jsHeapLimitBytes)}`
              }`;
    const longest = snapshot.longestFrameMs === undefined ? "—" : `${snapshot.longestFrameMs} ms`;
    const rows: readonly { id: string; name: string; value: string | number }[] = [
        { id: "fps", name: "FPS", value: fps },
        { id: "heap", name: "JS heap", value: heap },
        { id: "longest", name: "Longest frame", value: longest },
        { id: "dropped", name: "Dropped", value: snapshot.droppedFrames },
    ];
    return (
        <div
            aria-label={label}
            className="tabular-nums"
            data-happy-desktop-ui="live-performance"
            role="group"
            title={label}
        >
            <Table>
                <TableBody>
                    {rows.map((row) => (
                        <TableRow key={row.id}>
                            <TableCell
                                className="font-medium"
                                data-happy-desktop-ui={`live-performance-${row.id}-label`}
                            >
                                {row.name}
                            </TableCell>
                            <TableCell
                                className="text-right"
                                data-dropped={
                                    row.id === "dropped" && snapshot.droppedFrames > 0
                                        ? "true"
                                        : undefined
                                }
                                data-happy-desktop-ui={`live-performance-${row.id}`}
                            >
                                {row.id === "dropped" && snapshot.droppedFrames > 0 ? (
                                    <span className="text-destructive">{row.value}</span>
                                ) : (
                                    row.value
                                )}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}
