import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { Fragment } from "react";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Card, CardContent } from "../../components/ui/card";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemFooter,
    ItemGroup,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import { Progress } from "../../components/ui/progress";
import { EmptyState } from "../../EmptyState";
import { relativeTime } from "../../relativeTime";
import { systemMonitorBytes } from "../surfaces/systemMonitorFormat";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

/**
 * Where a transfer is. Four can still move: `queued` before it starts, `moving`
 * while files go, `waiting` while the other computer is out of reach, and
 * `active` for a state this build has no word for. Four have ended.
 */
export type HappyAgentTransferStatus =
    | "queued"
    | "moving"
    | "waiting"
    | "active"
    | "completed"
    | "failed"
    | "cancelled"
    | "ended";

/** The last Cancel asked of a transfer. */
export type HappyAgentTransferCancel =
    | { readonly status: "pending" }
    /** The request was refused or never arrived, in the words it was refused with. */
    | { readonly status: "failed"; readonly message: string };

/** One file or folder moved between this computer and another. */
export interface HappyAgentTransfer {
    /** Keys the row. */
    readonly id: string;
    /** `incoming`: it comes from the other computer. `outgoing`: it goes there. */
    readonly direction: "incoming" | "outgoing";
    /** What the other computer is called. */
    readonly computer: string;
    /** The name of the file or folder moved. */
    readonly name: string;
    /** Where it comes from, in full. */
    readonly source: string;
    /** Where it is written, in full, once that is settled. */
    readonly destination?: string;
    readonly status: HappyAgentTransferStatus;
    /** The Happy Agent's own sentence: why it failed, was cancelled, or is waiting. */
    readonly reason?: string;
    readonly filesDone: number;
    readonly filesFailed: number;
    /** Zero until the source has been listed. */
    readonly filesTotal: number;
    readonly bytesDone: number;
    readonly bytesTotal: number;
    /** Epoch milliseconds: when it started while it can move, when it ended after. */
    readonly at: number;
    readonly cancel?: HappyAgentTransferCancel;
}

/** What is known of the file transfers. */
export type HappyAgentTransfersState =
    | { readonly kind: "loading" }
    | { readonly kind: "read-failed"; readonly message: string }
    | {
          readonly kind: "ready";
          /** Ones that can still move first, then the latest that ended. */
          readonly transfers: readonly HappyAgentTransfer[];
      };

export interface HappyAgentTransfersProps {
    readonly transfers: HappyAgentTransfersState;
    /** The reference time "started 5 minutes ago" is drawn against (epoch ms). */
    readonly now: number;
    /** Why actions cannot currently reach this Happy Agent. */
    readonly unavailable?: string;
    onTransferCancel(id: string): void;
}

function canMove(status: HappyAgentTransferStatus): boolean {
    return (
        status === "queued" || status === "moving" || status === "waiting" || status === "active"
    );
}

/**
 * C-352 HappyAgentTransfers — the File transfers group of the Devices
 * category: what agents are moving between the computers, and what they moved.
 *
 * Agents start transfers; this only shows them and stops one that is moving.
 * The list is a stock ItemGroup in the section's Card; a row is an Item whose
 * footer holds the stock Progress over two lines of detail. A row keeps one
 * size through every state: its progress track and its two lines of detail are
 * always there, and Cancel's box is held where it is not offered, so progress,
 * an ending or a refused Cancel moves nothing under it.
 */
export function HappyAgentTransfers(props: HappyAgentTransfersProps) {
    const { transfers } = props;
    return (
        <HappyAgentSettingsSection rows="cards" title="File transfers">
            {transfers.kind === "loading" ? (
                <HappyAgentSettingsPending label="Reading transfers…" />
            ) : transfers.kind === "read-failed" ? (
                <Banner tone="danger" title="Transfers unavailable">
                    {transfers.message}
                </Banner>
            ) : transfers.transfers.length === 0 ? (
                <EmptyState
                    description="Agents move files between your computers when a task needs it. They show here while they move, and for a while after."
                    icon="files"
                    size="inline"
                    title="No transfers yet"
                />
            ) : (
                <Card>
                    <CardContent>
                        <ItemGroup aria-label="File transfers">
                            {transfers.transfers.map((transfer, index) => (
                                <Fragment key={transfer.id}>
                                    {index > 0 ? <ItemSeparator /> : null}
                                    <TransferRow
                                        now={props.now}
                                        onTransferCancel={props.onTransferCancel}
                                        transfer={transfer}
                                        unavailable={props.unavailable}
                                    />
                                </Fragment>
                            ))}
                        </ItemGroup>
                    </CardContent>
                </Card>
            )}
        </HappyAgentSettingsSection>
    );
}

const STATUS_LABELS: Record<
    HappyAgentTransferStatus,
    { readonly label: string; readonly variant: "neutral" | "info" | "success" | "danger" }
> = {
    queued: { label: "Waiting to start", variant: "neutral" },
    moving: { label: "Moving", variant: "info" },
    waiting: { label: "Paused", variant: "neutral" },
    active: { label: "In progress", variant: "info" },
    completed: { label: "Done", variant: "success" },
    failed: { label: "Failed", variant: "danger" },
    cancelled: { label: "Cancelled", variant: "neutral" },
    ended: { label: "Ended", variant: "neutral" },
};

function filesText(count: number): string {
    return `${count.toLocaleString("en-US")} ${count === 1 ? "file" : "files"}`;
}

/** What moved so far, in files and in size. Nothing is claimed before the source is listed. */
function progressText(transfer: HappyAgentTransfer): string {
    if (transfer.filesTotal === 0) return "Looking at what to move…";
    return `${transfer.filesDone.toLocaleString("en-US")} of ${filesText(transfer.filesTotal)} · ${systemMonitorBytes(transfer.bytesDone)} of ${systemMonitorBytes(transfer.bytesTotal)}`;
}

/**
 * What the second line says. The fixed words come first and the Happy Agent's
 * own sentence last, so a long one is what the two lines cut short.
 */
function detailText(transfer: HappyAgentTransfer): {
    readonly text: string;
    readonly problem: boolean;
} {
    const { cancel } = transfer;
    if (cancel?.status === "pending") return { text: "Cancelling…", problem: false };
    if (cancel?.status === "failed")
        return { text: `Couldn’t cancel: ${cancel.message}`, problem: true };
    const failedFiles =
        transfer.filesFailed === 0
            ? ""
            : `, ${transfer.filesFailed.toLocaleString("en-US")} failed`;
    switch (transfer.status) {
        case "queued":
            return { text: "Waiting to start.", problem: false };
        case "waiting":
            return {
                text: `${progressText(transfer)} · ${transfer.reason ?? "Waiting for the other computer."}`,
                problem: false,
            };
        case "moving":
        case "active":
            return { text: progressText(transfer), problem: false };
        case "completed":
            return {
                text:
                    transfer.filesTotal === 0
                        ? "Nothing needed to move."
                        : `${filesText(transfer.filesTotal)} · ${systemMonitorBytes(transfer.bytesTotal)}${failedFiles}`,
                problem: transfer.filesFailed > 0,
            };
        case "failed":
            return { text: transfer.reason ?? "It did not finish.", problem: true };
        case "cancelled":
            return {
                text:
                    transfer.filesTotal === 0
                        ? "Cancelled before anything moved."
                        : `Cancelled after ${transfer.filesDone.toLocaleString("en-US")} of ${filesText(transfer.filesTotal)}.`,
                problem: false,
            };
        case "ended":
            return { text: transfer.reason ?? "It has ended.", problem: false };
    }
}

function TransferRow(props: {
    readonly transfer: HappyAgentTransfer;
    readonly now: number;
    readonly unavailable: string | undefined;
    onTransferCancel(id: string): void;
}) {
    const { transfer } = props;
    const movable = canMove(transfer.status);
    const status = STATUS_LABELS[transfer.status];
    const detail = detailText(transfer);
    const cancelling = transfer.cancel?.status === "pending";
    const known = transfer.bytesTotal > 0;
    const fraction = known ? Math.min(1, transfer.bytesDone / transfer.bytesTotal) : 0;
    const where = `${transfer.direction === "incoming" ? "From" : "To"} ${transfer.computer}`;
    const when = movable
        ? `started ${relativeTime(transfer.at, props.now)}`
        : relativeTime(transfer.at, props.now);
    const path =
        transfer.destination === undefined
            ? transfer.source
            : `${transfer.source}\n→ ${transfer.destination}`;
    return (
        <Item
            data-happy-desktop-ui="happy-agent-transfer"
            data-status={transfer.status}
            role="listitem"
        >
            <ItemMedia variant="icon">
                {transfer.direction === "incoming" ? <ArrowDownIcon /> : <ArrowUpIcon />}
            </ItemMedia>
            <ItemContent className="min-w-56">
                <ItemTitle className="max-w-full" title={path}>
                    <span className="truncate">{transfer.name}</span>
                </ItemTitle>
                <ItemDescription title={where}>{`${where} · ${when}`}</ItemDescription>
            </ItemContent>
            <ItemActions>
                <HappyAgentSettingsStatus label={status.label} variant={status.variant} />
                {/* The button's box is held while it is not offered, so the row never resizes. */}
                <span className={movable ? "flex" : "invisible flex"}>
                    <Button
                        aria-label={`Cancel moving ${transfer.name}`}
                        disabled={!movable || cancelling || props.unavailable !== undefined}
                        loading={movable && cancelling}
                        onClick={() => props.onTransferCancel(transfer.id)}
                        size="small"
                        title={props.unavailable}
                        variant="secondary"
                    >
                        Cancel
                    </Button>
                </span>
            </ItemActions>
            <ItemFooter>
                <div className="flex w-full flex-col gap-2">
                    {/* The track is always there, so an ending changes the words and nothing else. */}
                    <Progress
                        aria-label={`Progress of ${transfer.name}`}
                        value={known ? Math.round(fraction * 100) : null}
                    />
                    <p
                        className={
                            detail.problem
                                ? "line-clamp-2 min-h-[2lh] text-sm [overflow-wrap:anywhere] text-destructive"
                                : "line-clamp-2 min-h-[2lh] text-sm [overflow-wrap:anywhere] text-muted-foreground"
                        }
                        data-tone={detail.problem ? "problem" : undefined}
                        role="status"
                        title={detail.text}
                    >
                        {detail.text}
                    </p>
                </div>
            </ItemFooter>
        </Item>
    );
}
