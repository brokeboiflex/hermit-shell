import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { IconTile } from "../../IconTile";
import { relativeTime } from "../../relativeTime";
import { Spinner } from "../../Spinner";
import { systemMonitorBytes } from "../surfaces/systemMonitorFormat";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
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
 * Agents start transfers; this only shows them and stops one that is moving. A
 * row keeps one size through every state: its progress track and its two lines
 * of detail are always there, and Cancel's box is held where it is not offered,
 * so progress, an ending or a refused Cancel moves nothing under it.
 */
export function HappyAgentTransfers(props: HappyAgentTransfersProps) {
    const { transfers } = props;
    return (
        <HappyAgentSettingsSection rows="cards" title="File transfers">
            {transfers.kind === "loading" ? (
                <Box className="happy-agent-settings__pending">
                    <Spinner size={16} />
                    <span>Reading transfers…</span>
                </Box>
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
                <HappyAgentSettingsGroup>
                    <ul aria-label="File transfers" className="happy-agent-transfers">
                        {transfers.transfers.map((transfer) => (
                            <TransferRow
                                key={transfer.id}
                                now={props.now}
                                onTransferCancel={props.onTransferCancel}
                                transfer={transfer}
                                unavailable={props.unavailable}
                            />
                        ))}
                    </ul>
                </HappyAgentSettingsGroup>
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
        <li
            className="happy-agent-transfer"
            data-happy-desktop-ui="happy-agent-transfer"
            data-status={transfer.status}
        >
            <Box className="happy-agent-transfer__head">
                <IconTile
                    ionicon={
                        transfer.direction === "incoming"
                            ? "arrow-down-outline"
                            : "arrow-up-outline"
                    }
                    tone={transfer.direction === "incoming" ? "blue" : "indigo"}
                />
                <Box className="happy-agent-transfer__identity">
                    <span className="happy-agent-transfer__name" title={path}>
                        {transfer.name}
                    </span>
                    <span className="happy-agent-transfer__where">
                        <span className="happy-agent-transfer__computer" title={where}>
                            {where}
                        </span>
                        <span className="happy-agent-transfer__when">{` · ${when}`}</span>
                    </span>
                </Box>
                <Box className="happy-agent-transfer__state">
                    <HappyAgentSettingsStatus label={status.label} variant={status.variant} />
                    {/* The button's box is held while it is not offered, so the row never resizes. */}
                    <Box
                        className="happy-agent-transfer__action"
                        data-shown={movable ? "true" : "false"}
                    >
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
                    </Box>
                </Box>
            </Box>
            <Box className="happy-agent-transfer__detail">
                {/* The track is always there, so an ending changes a colour and nothing else. */}
                <div
                    aria-label={`Progress of ${transfer.name}`}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={known ? Math.round(fraction * 100) : undefined}
                    className="happy-agent-transfer__track"
                    data-status={transfer.status}
                    role="progressbar"
                >
                    <span
                        className="happy-agent-transfer__fill"
                        style={{ width: `${(fraction * 100).toFixed(1)}%` }}
                    />
                </div>
                <span
                    className="happy-agent-transfer__text"
                    data-tone={detail.problem ? "problem" : undefined}
                    role="status"
                    title={detail.text}
                >
                    {detail.text}
                </span>
            </Box>
        </li>
    );
}
