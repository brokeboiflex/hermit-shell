import { CircleAlertIcon, CircleCheckIcon } from "lucide-react";
import { type CSSProperties } from "react";
import { Button } from "./components/ui/button";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "./components/ui/empty";
import { Spinner } from "./components/ui/spinner";
import { cn } from "./lib/utils";
import { WindowDragRegion } from "./TitleBar";

export type HappyAgentConnectionState = "connecting" | "connected" | "disconnected";
export type HappyAgentDaemonState = "unknown" | "starting" | "ready" | "error";

export interface HappyAgentConnectionStatusProps {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** Transport reachability, independent of daemon health. */
    connection: HappyAgentConnectionState;
    /** Daemon liveness reported by the last successful probe. */
    daemon: HappyAgentDaemonState;
    /** Daemon version, when a probe has succeeded. */
    version?: string;
    /** Error detail for a daemon error or a probe failure. */
    message?: string;
    /** Consecutive failed reconnect attempts; zero while connected. */
    attempt: number;
    onRetry(): void;
}

interface StatusModel {
    readonly loading: boolean;
    readonly status: string;
    readonly progress: string;
}

function statusModel(props: HappyAgentConnectionStatusProps): StatusModel {
    if (props.connection === "connecting")
        return {
            loading: true,
            status: "Connecting to Hermit Agent",
            progress: "Checking the local service…",
        };
    if (props.connection === "disconnected")
        return {
            loading: true,
            status: "Reconnecting to Hermit Agent",
            progress:
                props.attempt > 1
                    ? `Waiting for the local service · attempt ${props.attempt}`
                    : "Waiting for the local service…",
        };
    // connection === "connected": the transport is live; the daemon reports health.
    if (props.daemon === "starting")
        return {
            loading: true,
            status: "Starting Hermit Agent",
            progress: "Waiting for the daemon to become ready…",
        };
    if (props.daemon === "error")
        return {
            loading: false,
            status: "Hermit Agent needs attention",
            progress: props.message ?? "The local daemon reported an error.",
        };
    return {
        loading: false,
        status: "Hermit Agent is ready",
        progress: props.version ? `Local daemon ${props.version}` : "Local daemon connected",
    };
}

/**
 * C-147 HappyAgentConnectionStatus — the desktop status surface for the HTTP connection
 * to a local Happy Agent daemon: a stock Empty centred in the window, its media a
 * Spinner while something is still happening (a check or an alert mark once it has
 * settled), the status as its title and the progress as its description. A quiet
 * Retry appears only when the owner can intervene. Props-only and desktop-only.
 */
export function HappyAgentConnectionStatus(props: HappyAgentConnectionStatusProps) {
    const model = statusModel(props);
    const canRetry =
        props.connection === "disconnected" ||
        (props.connection === "connected" && props.daemon === "error");
    const failed = props.connection === "connected" && props.daemon === "error";
    return (
        <>
            <WindowDragRegion />
            <section
                className={cn(
                    "flex size-full min-h-0 min-w-0 items-center justify-center bg-background p-6 text-foreground",
                    props.className,
                )}
                data-testid={props["data-testid"] ?? "happy-agent-connection-status"}
                data-happy-desktop-ui="happy-agent-connection-status"
                data-state={props.connection === "connected" ? props.daemon : props.connection}
                style={props.style}
            >
                <Empty
                    aria-live="polite"
                    data-happy-desktop-ui="happy-agent-connection-status-body"
                >
                    <EmptyHeader>
                        <EmptyMedia
                            data-happy-desktop-ui="happy-agent-connection-status-loader"
                            variant="icon"
                        >
                            {model.loading ? (
                                <Spinner
                                    aria-label={model.status}
                                    data-happy-desktop-ui="spinner"
                                />
                            ) : failed ? (
                                <CircleAlertIcon aria-hidden="true" />
                            ) : (
                                <CircleCheckIcon aria-hidden="true" />
                            )}
                        </EmptyMedia>
                        <EmptyTitle data-happy-desktop-ui="happy-agent-connection-status-label">
                            {model.status}
                        </EmptyTitle>
                        <EmptyDescription data-happy-desktop-ui="happy-agent-connection-status-progress">
                            {model.progress}
                        </EmptyDescription>
                    </EmptyHeader>
                    {canRetry ? (
                        <EmptyContent>
                            <Button
                                onClick={props.onRetry}
                                size="sm"
                                type="button"
                                variant="outline"
                            >
                                Retry now
                            </Button>
                        </EmptyContent>
                    ) : null}
                </Empty>
            </section>
        </>
    );
}
