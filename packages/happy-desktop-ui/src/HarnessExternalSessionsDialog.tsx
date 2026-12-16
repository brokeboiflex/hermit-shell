import type { CSSProperties } from "react";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Empty, EmptyDescription, EmptyHeader } from "./components/ui/empty";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemTitle,
} from "./components/ui/item";
import { Spinner } from "./components/ui/spinner";
import { HarnessDialogFrame } from "./HarnessDialogFrame";
import { Icon } from "./Icon";
import { SegmentedControl } from "./SegmentedControl";

/** One harness option displayed inside `HarnessExternalSessionsDialog`. */
export type HarnessExternalSessionHarnessOption = {
    readonly id: string;
    readonly name: string;
};

/** One external session row displayed inside `HarnessExternalSessionsDialog`. */
export type HarnessExternalSessionItem = {
    readonly id: string;
    readonly cwd: string | null;
    readonly title: string | null;
    readonly updatedAt: number | null;
    readonly createdAt: number | null;
    readonly messageCount: number | null;
};

export type HarnessExternalSessionsDialogProps = {
    readonly harnesses: readonly HarnessExternalSessionHarnessOption[];
    readonly selectedHarnessId: string | null;
    readonly sessions: readonly HarnessExternalSessionItem[];
    readonly loading: boolean;
    readonly loadingMore: boolean;
    readonly hasMore: boolean;
    readonly importingSessionId: string | null;
    readonly error: string | null;
    /** Disables harness switching, importing, and pagination while leaving dismissal enabled. */
    readonly disabled?: boolean;
    /** Optional heading for the destructive error alert. */
    readonly errorTitle?: string;
    /** Optional reference epoch millis for deterministic relative timestamps. */
    readonly now?: number;
    readonly onSelectHarness: (harnessId: string) => void;
    readonly onImport: (sessionId: string) => void;
    readonly onLoadMore: () => void;
    readonly onClose: () => void;
    readonly className?: string;
    readonly style?: CSSProperties;
    readonly "data-testid"?: string;
};

const UTC_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
});

const LOCAL_DATE_TIME_FORMAT = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
});

function sessionTimestampFormat(timestamp: number | null, now: number | undefined): string | null {
    if (timestamp === null || !Number.isFinite(timestamp)) return null;
    if (now === undefined) {
        return LOCAL_DATE_TIME_FORMAT.format(timestamp);
    }
    const elapsedMs = Math.max(0, now - timestamp);
    const minutes = Math.floor(elapsedMs / 60_000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return UTC_DATE_FORMAT.format(timestamp);
}

/**
 * Dialog for browsing and importing existing sessions discovered on configured
 * harnesses. Pure props-driven: the owner supplies harness options, pagination,
 * import state, and errors.
 */
export function HarnessExternalSessionsDialog(props: HarnessExternalSessionsDialogProps) {
    const busy = props.importingSessionId !== null;
    const controlsDisabled = busy || props.disabled === true;
    const dismiss = busy ? undefined : props.onClose;
    const selectedHarnessId = props.selectedHarnessId ?? "";

    return (
        <HarnessDialogFrame
            className={props.className}
            data-testid={props["data-testid"]}
            footer={
                <Button disabled={busy} onClick={props.onClose} type="button" variant="outline">
                    Done
                </Button>
            }
            onClose={dismiss}
            onDismiss={dismiss}
            style={props.style}
            title="Import session"
        >
            <div
                className="flex min-w-0 flex-col gap-4"
                data-happy-desktop-ui="harness-external-sessions-dialog"
            >
                {props.harnesses.length > 1 ? (
                    <SegmentedControl
                        aria-label="Harness"
                        data-happy-desktop-ui="harness-external-sessions-switcher"
                        disabled={controlsDisabled}
                        fullWidth
                        onChange={props.onSelectHarness}
                        segments={props.harnesses.map((harness) => ({
                            value: harness.id,
                            label: harness.name,
                        }))}
                        size="small"
                        value={selectedHarnessId}
                    />
                ) : props.harnesses.length === 1 ? (
                    <div className="flex items-center gap-2">
                        <Badge
                            data-happy-desktop-ui="harness-external-sessions-badge"
                            variant="secondary"
                        >
                            {props.harnesses[0]!.name}
                        </Badge>
                    </div>
                ) : null}

                {props.error !== null ? (
                    <Alert variant="destructive">
                        <Icon name="alert" />
                        <AlertTitle>{props.errorTitle ?? "Couldn’t complete request"}</AlertTitle>
                        <AlertDescription>{props.error}</AlertDescription>
                    </Alert>
                ) : null}

                {props.harnesses.length === 0 ? (
                    <Empty data-happy-desktop-ui="harness-external-sessions-empty">
                        <EmptyHeader>
                            <EmptyDescription>
                                No harnesses on this machine expose importable sessions.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : props.loading ? (
                    <div
                        className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground"
                        data-happy-desktop-ui="harness-external-sessions-loading"
                        role="status"
                    >
                        <Spinner className="size-4" />
                        <span>Loading sessions…</span>
                    </div>
                ) : props.sessions.length === 0 ? (
                    <Empty data-happy-desktop-ui="harness-external-sessions-empty">
                        <EmptyHeader>
                            <EmptyDescription>No sessions found for this harness.</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div
                        className="flex min-w-0 flex-col gap-3 p-1"
                        data-happy-desktop-ui="harness-external-sessions-list"
                    >
                        <ItemGroup aria-label="Importable sessions">
                            {props.sessions.map((session) => {
                                const trimmedTitle = session.title?.trim();
                                const label =
                                    trimmedTitle && trimmedTitle.length > 0
                                        ? trimmedTitle
                                        : session.id;
                                const timestamp = session.updatedAt ?? session.createdAt;
                                const timeText = sessionTimestampFormat(timestamp, props.now);
                                const metaParts: string[] = [];
                                if (session.messageCount !== null) {
                                    metaParts.push(
                                        session.messageCount === 1
                                            ? "1 message"
                                            : `${session.messageCount} messages`,
                                    );
                                }
                                if (timeText !== null) {
                                    metaParts.push(timeText);
                                }
                                const importing = props.importingSessionId === session.id;
                                return (
                                    <Item
                                        data-happy-desktop-ui="harness-external-sessions-row"
                                        key={session.id}
                                        role="listitem"
                                        size="sm"
                                        variant="outline"
                                    >
                                        <ItemContent className="min-w-0 gap-0.5">
                                            <ItemTitle className="w-full min-w-0">
                                                <span className="min-w-0 truncate" title={label}>
                                                    {label}
                                                </span>
                                            </ItemTitle>
                                            {session.cwd !== null ? (
                                                <ItemDescription
                                                    className="min-w-0 truncate font-mono text-xs leading-4"
                                                    title={session.cwd}
                                                >
                                                    {session.cwd}
                                                </ItemDescription>
                                            ) : null}
                                            {metaParts.length > 0 ? (
                                                <span className="text-xs leading-4 text-muted-foreground tabular-nums">
                                                    {metaParts.join(" · ")}
                                                </span>
                                            ) : null}
                                        </ItemContent>
                                        <ItemActions className="shrink-0">
                                            <Button
                                                aria-label={`Import ${label}`}
                                                disabled={controlsDisabled}
                                                onClick={() => props.onImport(session.id)}
                                                size="sm"
                                                type="button"
                                            >
                                                {importing ? (
                                                    <Spinner data-icon="inline-start" />
                                                ) : null}
                                                Import
                                            </Button>
                                        </ItemActions>
                                    </Item>
                                );
                            })}
                        </ItemGroup>
                        {props.hasMore ? (
                            <div className="flex justify-center">
                                <Button
                                    disabled={props.loadingMore || controlsDisabled}
                                    onClick={props.onLoadMore}
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                >
                                    {props.loadingMore ? (
                                        <Spinner data-icon="inline-start" />
                                    ) : null}
                                    Load more
                                </Button>
                            </div>
                        ) : null}
                    </div>
                )}
            </div>
        </HarnessDialogFrame>
    );
}
