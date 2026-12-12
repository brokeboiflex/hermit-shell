import { BoxIcon, CpuIcon, HardDriveIcon, MemoryStickIcon, type LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import type {
    HappyAgentSystemMonitorSnapshot,
    HappyAgentSystemMonitorProcessColumn,
} from "happy-desktop-state";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { ScrollArea } from "../../Scrollbar";
import {
    HappyAgentSurfaceHeader,
    type HappyAgentSurfaceChatToggle,
} from "./HappyAgentSurfaceHeader";
import type { HappyAgentSurfaceView } from "./surfacePresentation";
import {
    SystemMonitorHistoryChart as Trend,
    SystemMonitorAsciiMeter as Meter,
    SystemMonitorAsciiCores,
} from "./systemMonitorGraphics";
import { HappyAgentSystemMonitorProcessesPanel } from "./HappyAgentSystemMonitorProcessesPanel";
import { DitherChart } from "../../dither/DitherChart";
import {
    systemMonitorBytes as bytes,
    systemMonitorPercent as percent,
    systemMonitorRatio as ratio,
} from "./systemMonitorFormat";

export interface HappyAgentSystemMonitorSurfacePageProps {
    surface: HappyAgentSurfaceView;
    monitor: HappyAgentSystemMonitorSnapshot;
    onProcessFilterChange: (value: string) => void;
    onProcessSortChange: (column: HappyAgentSystemMonitorProcessColumn) => void;
    chat?: HappyAgentSurfaceChatToggle;
    className?: string;
    style?: CSSProperties;
}

const rate = (value: number | null) => (value === null ? "—" : `${bytes(value)}/s`);
const temperature = (value: number | null) => (value === null ? "—" : `${Math.round(value)} °C`);

function uptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor(seconds / 3600) % 24;
    const minutes = Math.floor(seconds / 60) % 60;
    return days > 0 ? `${days}d ${hours}h` : `${hours}h ${minutes}m`;
}

/** One reading in a card: its name, and its value with an optional meter. */
function Detail(props: { label: string; value: string; meter?: number | null }) {
    return (
        <div className="flex flex-1 justify-between gap-3 text-xs">
            <span className="wrap-anywhere text-muted-foreground">{props.label}</span>
            {props.meter === undefined ? (
                <span className="text-right tabular-nums">{props.value}</span>
            ) : (
                <div className="flex items-center gap-2">
                    <Meter value={props.meter} label={props.label} compact />
                    <span className="text-right tabular-nums">{props.value}</span>
                </div>
            )}
        </div>
    );
}

/**
 * One resource as a stock Card, as card-example and dashboard-01's section
 * cards draw a metric: its name with a glyph in the header, then its reading
 * beside its history, then the details.
 */
function ResourceCard(props: {
    title: string;
    icon: LucideIcon;
    tone: string;
    value: string;
    subtitle: string;
    chart: ReactNode;
    children: ReactNode;
}) {
    const Glyph = props.icon;
    return (
        <Card className="min-w-74 grow basis-[calc(50%-8px)]" data-tone={props.tone}>
            <CardHeader>
                <CardTitle>
                    <span className="flex items-center gap-2">
                        <Glyph className="size-4 text-muted-foreground" />
                        {props.title}
                    </span>
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-4">
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                            <strong className="text-3xl font-medium tracking-tight whitespace-nowrap tabular-nums">
                                {props.value}
                            </strong>
                            <span
                                className="text-xs wrap-anywhere text-muted-foreground"
                                title={props.subtitle}
                            >
                                {props.subtitle}
                            </span>
                        </div>
                        {props.chart}
                    </div>
                    <div className="flex flex-col gap-2">{props.children}</div>
                </div>
            </CardContent>
        </Card>
    );
}

/** A daemon machine's live telemetry, including its last known sample during reconnects. */
export function HappyAgentSystemMonitorSurfacePage(props: HappyAgentSystemMonitorSurfacePageProps) {
    const { sample, status } = props.monitor;
    const history = sample?.history ?? [];
    const gpuValues =
        sample?.gpus
            .map((gpu) => gpu.usagePercent)
            .filter((value): value is number => value !== null) ?? [];
    const gpuUsage = gpuValues.length ? Math.max(...gpuValues) : null;
    const diskTotal = sample?.disks.reduce((sum, disk) => sum + disk.totalBytes, 0) ?? 0;
    const diskUsed = sample?.disks.reduce((sum, disk) => sum + disk.usedBytes, 0) ?? 0;
    const notices = {
        loading: "Connecting to this machine…",
        ready: "Live",
        reconnecting: "Reconnecting · showing last sample",
        missing: "This System Monitor is no longer available.",
        unsupported: "This Hermit Agent does not support System Monitor yet.",
    };
    return (
        <div
            className={[
                // A dashboard of side-by-side panels, so it keeps a column of
                // its own, wider than the content column; its header lines up
                // with that column instead.
                "flex bg-background text-foreground h-full min-h-0 min-w-0 flex-1 flex-col [--happy-agent-surface-column-inset:24px] [--happy-agent-surface-column:1360px]",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="system-monitor"
            style={props.style}
        >
            <HappyAgentSurfaceHeader
                surface={props.surface}
                {...(props.chat ? { chat: props.chat } : {})}
            />
            <ScrollArea
                className="flex min-h-0 flex-1"
                viewportClassName="flex flex-col overflow-y-auto"
            >
                <div className="mx-auto box-border flex w-full max-w-(--happy-agent-surface-column) flex-col gap-4 p-(--happy-agent-surface-column-inset)">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex min-w-0 flex-col gap-1">
                            <span className="text-xs font-medium text-muted-foreground">
                                Machine overview
                            </span>
                            <h1 className="m-0 text-3xl font-semibold tracking-tight wrap-anywhere">
                                {sample?.host.hostname ?? "System Monitor"}
                            </h1>
                            <span className="text-xs text-muted-foreground">
                                {sample
                                    ? `${sample.host.osName} · ${sample.host.arch} · Uptime ${uptime(sample.host.uptimeSeconds)}`
                                    : "CPU, graphics, memory, and storage at a glance"}
                            </span>
                        </div>
                        <Badge data-live={status === "ready"} role="status" variant="outline">
                            <span
                                aria-hidden="true"
                                className={
                                    status === "ready"
                                        ? "size-1.5 rounded-full bg-(--success)"
                                        : "size-1.5 rounded-full bg-muted-foreground"
                                }
                            />
                            {notices[status]}
                        </Badge>
                    </div>
                    {props.monitor.error ? (
                        <Alert>
                            <AlertDescription>{props.monitor.error}</AlertDescription>
                        </Alert>
                    ) : null}
                    <div className="flex flex-wrap gap-4">
                        <ResourceCard
                            title="CPU"
                            icon={CpuIcon}
                            tone="cpu"
                            value={sample ? percent(sample.cpu.usagePercent) : "—"}
                            subtitle={sample?.cpu.model ?? "Waiting for processor data"}
                            chart={
                                <Trend
                                    points={history.map((point) => ({
                                        sampledAt: point.sampledAt,
                                        value: point.cpuPercent,
                                    }))}
                                    maximum={100}
                                    label="CPU usage history"
                                />
                            }
                        >
                            <SystemMonitorAsciiCores
                                values={sample?.cpu.perCoreUsagePercent ?? null}
                            />
                            <Detail
                                label="Logical cores"
                                value={sample ? String(sample.cpu.logicalCores) : "—"}
                            />
                            <Detail
                                label="Frequency"
                                value={
                                    sample?.cpu.speedMhz == null
                                        ? "—"
                                        : `${(sample.cpu.speedMhz / 1000).toFixed(2)} GHz`
                                }
                            />
                            <Detail
                                label="Temperature"
                                value={temperature(sample?.cpu.temperatureCelsius ?? null)}
                            />
                        </ResourceCard>
                        <ResourceCard
                            title="GPU"
                            icon={BoxIcon}
                            tone="gpu"
                            value={percent(gpuUsage)}
                            subtitle={
                                sample
                                    ? sample.gpus.length
                                        ? sample.gpus.map((gpu) => gpu.name).join(" · ")
                                        : "No GPU detected"
                                    : "Waiting for graphics data"
                            }
                            chart={
                                <Trend
                                    points={history.map((point) => ({
                                        sampledAt: point.sampledAt,
                                        value: point.gpuPercent,
                                    }))}
                                    maximum={100}
                                    label="GPU usage history"
                                />
                            }
                        >
                            {sample?.gpus.length ? (
                                sample.gpus.map((gpu, index) => (
                                    <div
                                        className="flex flex-col gap-2"
                                        key={`${gpu.name}-${index}`}
                                    >
                                        {sample.gpus.length > 1 ? (
                                            <Detail
                                                label={gpu.name}
                                                value={percent(gpu.usagePercent)}
                                            />
                                        ) : null}
                                        <Detail
                                            label="Video memory"
                                            value={
                                                gpu.memoryTotalBytes === null
                                                    ? "—"
                                                    : `${bytes(gpu.memoryUsedBytes)} / ${bytes(gpu.memoryTotalBytes)}`
                                            }
                                        />
                                        <Detail
                                            label="Temperature"
                                            value={temperature(gpu.temperatureCelsius)}
                                        />
                                        <Detail
                                            label="Power"
                                            value={
                                                gpu.powerWatts === null
                                                    ? "—"
                                                    : `${gpu.powerWatts.toFixed(1)} W`
                                            }
                                        />
                                    </div>
                                ))
                            ) : (
                                <p className="m-0 text-xs text-muted-foreground">
                                    {sample
                                        ? "Graphics metrics are unavailable on this machine."
                                        : "Graphics metrics will appear here."}
                                </p>
                            )}
                        </ResourceCard>
                        <ResourceCard
                            title="Memory"
                            icon={MemoryStickIcon}
                            tone="memory"
                            value={sample ? bytes(sample.memory.usedBytes) : "—"}
                            subtitle={
                                sample
                                    ? `of ${bytes(sample.memory.totalBytes)} physical memory`
                                    : "Waiting for memory data"
                            }
                            chart={
                                <Trend
                                    points={history.map((point) => ({
                                        sampledAt: point.sampledAt,
                                        value: point.memoryUsedBytes,
                                    }))}
                                    {...(sample ? { maximum: sample.memory.totalBytes } : {})}
                                    label="Memory usage history"
                                    valueFormat={bytes}
                                />
                            }
                        >
                            <Meter
                                value={
                                    sample
                                        ? ratio(sample.memory.usedBytes, sample.memory.totalBytes)
                                        : null
                                }
                                label="Physical memory used"
                            />
                            <Detail
                                label="Available"
                                value={bytes(sample?.memory.availableBytes ?? null)}
                            />
                            {sample && sample.memory.cachedBytes !== null ? (
                                <Detail
                                    label="Cached"
                                    value={bytes(sample.memory.cachedBytes)}
                                    meter={ratio(
                                        sample.memory.cachedBytes,
                                        sample.memory.totalBytes,
                                    )}
                                />
                            ) : null}
                            <Detail
                                label="Swap"
                                meter={
                                    sample?.memory.swapTotalBytes == null ||
                                    sample.memory.swapUsedBytes === null
                                        ? null
                                        : ratio(
                                              sample.memory.swapUsedBytes,
                                              sample.memory.swapTotalBytes,
                                          )
                                }
                                value={
                                    sample?.memory.swapTotalBytes == null
                                        ? "—"
                                        : `${bytes(sample.memory.swapUsedBytes)} / ${bytes(sample.memory.swapTotalBytes)}`
                                }
                            />
                        </ResourceCard>
                        <ResourceCard
                            title="Disk"
                            icon={HardDriveIcon}
                            tone="disk"
                            value={sample?.disks.length ? percent(ratio(diskUsed, diskTotal)) : "—"}
                            subtitle={
                                sample?.disks.length
                                    ? `${bytes(diskUsed)} of ${bytes(diskTotal)} used`
                                    : "No volumes available"
                            }
                            chart={
                                <div className="flex min-w-33 flex-1 flex-col gap-0.5">
                                    <div className="flex gap-3 font-mono text-[9px] leading-3 text-muted-foreground">
                                        <span className="text-(--status-info)">Read I/O</span>
                                        <span className="text-(--status-warning)">Write I/O</span>
                                    </div>
                                    <DitherChart
                                        label="Disk read and write I/O history"
                                        series={[
                                            {
                                                id: "read",
                                                label: "Read",
                                                color: "blue",
                                                points: history.map((point) => ({
                                                    x: point.sampledAt,
                                                    value: point.diskReadBytesPerSecond,
                                                })),
                                            },
                                            {
                                                id: "write",
                                                label: "Write",
                                                color: "orange",
                                                points: history.map((point) => ({
                                                    x: point.sampledAt,
                                                    value: point.diskWriteBytesPerSecond,
                                                })),
                                            },
                                        ]}
                                        valueFormat={rate}
                                        xFormat={(x) => new Date(x).toLocaleTimeString("en-US")}
                                    />
                                </div>
                            }
                        >
                            <div className="flex flex-wrap gap-6">
                                <Detail
                                    label="Read"
                                    value={rate(sample?.diskIo?.readBytesPerSecond ?? null)}
                                />
                                <Detail
                                    label="Write"
                                    value={rate(sample?.diskIo?.writeBytesPerSecond ?? null)}
                                />
                            </div>
                            {sample?.disks.map((disk) => (
                                <div
                                    className="flex flex-col gap-2"
                                    key={`${disk.device}:${disk.mountPoint}`}
                                >
                                    <Detail
                                        label={disk.mountPoint}
                                        value={`${bytes(disk.availableBytes)} free`}
                                    />
                                    <Meter
                                        value={ratio(disk.usedBytes, disk.totalBytes)}
                                        label={`${disk.mountPoint} storage used`}
                                    />
                                    <span className="text-xs text-muted-foreground">
                                        {disk.fileSystem ?? "Unknown filesystem"} ·{" "}
                                        {bytes(disk.totalBytes)}
                                    </span>
                                </div>
                            ))}
                        </ResourceCard>
                    </div>
                    <HappyAgentSystemMonitorProcessesPanel
                        monitor={props.monitor}
                        onProcessFilterChange={props.onProcessFilterChange}
                        onProcessSortChange={props.onProcessSortChange}
                    />
                    <div className="flex flex-wrap justify-between gap-4 text-xs text-muted-foreground">
                        <span>
                            {history.length > 1
                                ? `${Math.round(((history.at(-1)?.sampledAt ?? 0) - (history[0]?.sampledAt ?? 0)) / 1000)} seconds of activity`
                                : "Collecting activity history"}
                        </span>
                        <span>
                            {sample
                                ? `Sampled ${new Date(sample.sampledAt).toLocaleTimeString("en-US")} · Every ${(sample.intervalMs / 1000).toLocaleString("en-US")}s`
                                : "Waiting for the first sample"}
                        </span>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}
