import { useSyncExternalStore } from "react";
import type {
    HappyAgentChiefOfStaffRequest,
    HappyAgentClockStore,
    HappyAgentMeshInvitation,
    HappyAgentMeshJoinStatus,
    HappyAgentMeshLinking,
    HappyAgentMeshNode,
    HappyAgentMeshNodeRemoval,
    HappyAgentMeshNodeWake,
    HappyAgentMeshSnapshot,
    HappyAgentMeshStore,
    HappyAgentMeshTransfer,
    HappyAgentMeshTransferSnapshot,
    HappyAgentMeshTransferStore,
} from "happy-desktop-state";
import { happyAgentMeshComfyui } from "happy-desktop-state";
import {
    HappyAgentDevicesSettings,
    type HappyAgentDevice,
    type HappyAgentDeviceAddSide,
    type HappyAgentDeviceAdding,
    type HappyAgentDeviceCodeEntered,
    type HappyAgentDeviceCodeShown,
    type HappyAgentDeviceDetails,
    type HappyAgentDeviceRemoval,
    type HappyAgentDeviceWake,
    type HappyAgentDevicesState,
    type HappyAgentLinkedDevice,
    type HappyAgentTransfer,
    type HappyAgentTransfersState,
} from "happy-desktop-ui";

const noSubscribe = () => () => undefined;
const clockStopped = () => 0;
const emptyTransfersGet = (): undefined => undefined;

/**
 * The Devices category for one Happy Agent. It owns the one subscription to
 * that Happy Agent's mesh, which is what starts the read and the following, so
 * both last exactly as long as the category is on screen; and its own clock,
 * for "last seen 5 minutes ago".
 *
 * The app only asks its Happy Agent to act on a computer the Happy Agent
 * already listed, by the ID it listed it under. It names no machine, resolves
 * no address and holds no credential. A code that links two computers is the
 * Happy Agent's: made by it, or handed to it. The app shows the one and passes
 * on the other as it was typed, and reads, checks, logs and keeps neither.
 */
export function AppDevicesSettings(props: {
    readonly mesh: HappyAgentMeshStore;
    /**
     * The file transfers between the computers. Absent where there is no
     * Happy Agent, when the page has no such group.
     */
    readonly transfers?: HappyAgentMeshTransferStore;
    /** Absent while there is no Happy Agent, when nothing shown is timed. */
    readonly clock?: HappyAgentClockStore;
    readonly unavailable?: string;
    online(): boolean;
    /** Writes a request into the Chief of Staff's draft and opens it; absent where there is none. */
    readonly chiefOfStaffAsk?: (request: HappyAgentChiefOfStaffRequest) => Promise<void>;
}) {
    const { mesh } = props;
    const snapshot = useSyncExternalStore(mesh.subscribe, mesh.get, mesh.get);
    const now = useSyncExternalStore(
        props.clock?.subscribe ?? noSubscribe,
        props.clock?.get ?? clockStopped,
        props.clock?.get ?? clockStopped,
    );
    const transfers = props.transfers;
    const transferSnapshot = useSyncExternalStore(
        transfers?.subscribe ?? noSubscribe,
        transfers?.get ?? emptyTransfersGet,
        transfers?.get ?? emptyTransfersGet,
    );
    const ask = props.chiefOfStaffAsk;
    const nodes = snapshot.mesh.kind === "ready" ? snapshot.mesh.nodes : [];
    return (
        <HappyAgentDevicesSettings
            devices={appDevicesProject(snapshot)}
            now={now}
            {...(transferSnapshot === undefined
                ? {}
                : transfersProject(transferSnapshot, snapshot))}
            onTransferCancel={(id) => {
                if (props.online()) transfers?.transferCancel(id);
            }}
            onDeviceWake={(id) => {
                if (props.online()) mesh.nodeWake(id);
            }}
            {...(snapshot.linking ? { adding: addingProject(snapshot.linking, nodes) } : {})}
            onDeviceAddOpen={() => {
                if (props.online()) mesh.linkingOpen();
            }}
            // Closing needs no connection: the code is let go here either way.
            onDeviceAddClose={() => mesh.linkingClose()}
            onDeviceAddSideSelect={(side) =>
                mesh.linkingSideSelect(side === "show" ? "invite" : "join")
            }
            onCodeShow={() => {
                if (props.online()) mesh.invitationCreate();
            }}
            onCodeCancel={() => {
                if (props.online()) mesh.invitationCancel();
            }}
            onCodeChange={(code) => mesh.codeUpdate(code)}
            onCodeSubmit={() => {
                if (props.online()) mesh.codeAccept();
            }}
            {...(snapshot.removal ? { removal: removalProject(snapshot.removal) } : {})}
            onDeviceRemoveRequest={(id) => {
                if (props.online()) mesh.nodeRemoveRequest(id);
            }}
            onDeviceRemoveConfirm={() => {
                if (props.online()) mesh.nodeRemoveConfirm();
            }}
            onDeviceRemoveClose={() => mesh.nodeRemoveClose()}
            {...(ask
                ? {
                      onWakeAssist: (id: string) => {
                          const request = wakeFailureRequest(mesh.get(), id);
                          return request ? ask(request) : Promise.resolve();
                      },
                      onDeviceAddAssist: (side: HappyAgentDeviceAddSide) => {
                          const request = linkFailureRequest(mesh.get(), side);
                          return request ? ask(request) : Promise.resolve();
                      },
                      onDeviceRemoveAssist: () => {
                          const request = removeFailureRequest(mesh.get());
                          return request ? ask(request) : Promise.resolve();
                      },
                  }
                : {})}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

/** The mesh as the Devices page shows it: this computer, then each linked one. */
function appDevicesProject(snapshot: HappyAgentMeshSnapshot): HappyAgentDevicesState {
    const { mesh } = snapshot;
    if (mesh.kind !== "ready") return mesh;
    const self = mesh.nodes.find((node) => node.self);
    return {
        kind: "ready",
        ...(self ? { self: deviceProject(self, "This computer") } : {}),
        linked: mesh.nodes.flatMap((node): HappyAgentLinkedDevice[] => {
            // Every linked computer has an ID; only this one can be without.
            if (node.self || node.nodeId === null) return [];
            const wake = snapshot.wakes.get(node.nodeId);
            return [
                {
                    ...deviceProject(node, node.nodeId),
                    id: node.nodeId,
                    online: node.online,
                    wakeable: node.wakeable,
                    ...(wake ? { wake: wakeProject(wake, mesh.nodes) } : {}),
                    // The Happy Agent says which it can remove, and where each comes from.
                    removable: node.removable === true,
                    fromSettingsFile: node.source === "config",
                },
            ];
        }),
        linkable: mesh.pairing,
    };
}

/**
 * The file transfers as the page shows them, with each other computer named
 * from the live list. Absent for a Happy Agent that keeps none, so the page
 * has no group rather than an empty one.
 */
function transfersProject(
    transfers: HappyAgentMeshTransferSnapshot,
    mesh: HappyAgentMeshSnapshot,
): { readonly transfers?: HappyAgentTransfersState } {
    const read = transfers.transfers;
    if (read.kind === "unsupported") return {};
    if (read.kind !== "ready") return { transfers: read };
    const nodes = mesh.mesh.kind === "ready" ? mesh.mesh.nodes : [];
    return {
        transfers: {
            kind: "ready",
            transfers: read.transfers.map(
                (transfer): HappyAgentTransfer => transferProject(transfer, transfers, nodes),
            ),
        },
    };
}

/** The last part of a path as the computer it is on writes it: `/` or `\` between names. */
function pathName(path: string): string {
    const parts = path.split(/[\\/]+/).filter((part) => part !== "");
    return parts.at(-1) ?? path;
}

function transferProject(
    transfer: HappyAgentMeshTransfer,
    transfers: HappyAgentMeshTransferSnapshot,
    nodes: readonly HappyAgentMeshNode[],
): HappyAgentTransfer {
    const cancel = transfers.cancels.get(transfer.id);
    const ended = transfer.finishedAt !== null;
    return {
        id: transfer.id,
        direction: transfer.direction,
        computer: nodeName(nodes, transfer.nodeId),
        // The item is named where it is written once that is settled, which carries a rename.
        name: pathName(transfer.destination ?? transfer.source),
        source: transfer.source,
        ...(transfer.destination === null ? {} : { destination: transfer.destination }),
        status: transferStatus(transfer.state, ended),
        ...(transfer.error === null ? {} : { reason: transfer.error }),
        filesDone: transfer.filesDone,
        filesFailed: transfer.filesFailed,
        filesTotal: transfer.filesTotal,
        bytesDone: transfer.bytesDone,
        bytesTotal: transfer.bytesTotal,
        at: ended && transfer.finishedAt !== null ? transfer.finishedAt : transfer.createdAt,
        ...(cancel === undefined
            ? {}
            : {
                  cancel:
                      cancel.kind === "pending"
                          ? { status: "pending" as const }
                          : { status: "failed" as const, message: cancel.message },
              }),
    };
}

/** A transfer has ended exactly when it has a finish time; the state only says how. */
function transferStatus(state: string, ended: boolean): HappyAgentTransfer["status"] {
    if (ended) {
        return state === "completed" || state === "failed" || state === "cancelled"
            ? state
            : "ended";
    }
    switch (state) {
        case "queued":
            return "queued";
        case "running":
            return "moving";
        case "waiting":
            return "waiting";
        default:
            return "active";
    }
}

/** A computer is called what it calls itself; before it has said, `unnamed`. */
function deviceProject(node: HappyAgentMeshNode, unnamed: string): HappyAgentDevice {
    return {
        name: node.record?.name ?? unnamed,
        ...(node.since === null ? {} : { since: node.since }),
        ...(node.record ? { details: detailsProject(node.record) } : {}),
    };
}

function detailsProject(
    record: NonNullable<HappyAgentMeshNode["record"]>,
): HappyAgentDeviceDetails {
    return {
        platform: record.platform,
        hostname: record.hostname,
        processor: { model: record.cpu.model, cores: record.cpu.cores },
        memoryBytes: record.memoryBytes,
        graphics: record.gpus.map((gpu) => ({
            name: gpu.name,
            ...(gpu.vramBytes === null ? {} : { memoryBytes: gpu.vramBytes }),
        })),
        ...comfyuiProject(record),
    };
}

function comfyuiProject(
    record: NonNullable<HappyAgentMeshNode["record"]>,
): Pick<HappyAgentDeviceDetails, "comfyui"> {
    const comfyui = happyAgentMeshComfyui(record);
    return comfyui === undefined ? {} : { comfyui };
}

function nodeName(nodes: readonly HappyAgentMeshNode[], nodeId: string): string {
    return nodes.find((node) => node.nodeId === nodeId)?.record?.name ?? nodeId;
}

function wakeProject(
    wake: HappyAgentMeshNodeWake,
    nodes: readonly HappyAgentMeshNode[],
): HappyAgentDeviceWake {
    switch (wake.kind) {
        case "pending":
            return { status: "pending" };
        case "sent":
            return {
                status: "sent",
                senders: wake.senders.map((sender) => ({
                    name: nodeName(nodes, sender.nodeId),
                    self: sender.self,
                })),
            };
        case "unsent":
            return { status: "unsent", reason: wake.reason };
        case "failed":
            return { status: "failed", message: wake.message };
    }
}

/** The Add device surface as its dialog shows it, with computers named from the live list. */
function addingProject(
    linking: HappyAgentMeshLinking,
    nodes: readonly HappyAgentMeshNode[],
): HappyAgentDeviceAdding {
    return {
        side: linking.side === "invite" ? "show" : "enter",
        shown: shownProject(linking.invitation, nodes),
        code: linking.join.code,
        entered: enteredProject(linking.join.status, nodes),
    };
}

function shownProject(
    invitation: HappyAgentMeshInvitation,
    nodes: readonly HappyAgentMeshNode[],
): HappyAgentDeviceCodeShown {
    switch (invitation.kind) {
        case "idle":
            return { status: "idle" };
        case "creating":
            return { status: "creating" };
        case "open":
            return {
                status: "open",
                code: invitation.code,
                expiresAt: invitation.expiresAt,
                localOnly: invitation.loopbackOnly,
                cancelling: invitation.cancelling,
                ...(invitation.cancelError === undefined
                    ? {}
                    : { cancelError: invitation.cancelError }),
            };
        case "joined":
            return {
                status: "joined",
                names: invitation.nodeIds.map((nodeId) => nodeName(nodes, nodeId)),
            };
        case "ended":
            return { status: "ended", cause: invitation.cause };
        case "failed":
            return { status: "failed", failure: invitation.failure };
    }
}

function enteredProject(
    status: HappyAgentMeshJoinStatus,
    nodes: readonly HappyAgentMeshNode[],
): HappyAgentDeviceCodeEntered {
    switch (status.kind) {
        case "idle":
            return { status: "idle" };
        case "pending":
            return { status: "pending" };
        case "joined": {
            const node = nodes.find((candidate) => candidate.nodeId === status.nodeId);
            return {
                status: "joined",
                // The list names it once it has described itself; until then, the name its code carried.
                name: node?.record?.name ?? status.name,
                // Its link is up when the list says so, which can be a moment after the answer.
                online: node?.online === true,
            };
        }
        case "failed":
            return { status: "failed", failure: status.failure };
    }
}

function removalProject(removal: HappyAgentMeshNodeRemoval): HappyAgentDeviceRemoval {
    // As its row named it: what it called itself, or else its ID.
    const name = removal.name ?? removal.nodeId;
    switch (removal.status.kind) {
        case "confirming":
            return { name, state: { status: "confirming" } };
        case "pending":
            return { name, state: { status: "pending" } };
        case "failed":
            return { name, state: { status: "failed", failure: removal.status.failure } };
        case "untold":
            return { name, state: { status: "untold", outcome: removal.status.outcome } };
    }
}

/** The request a wake that was not sent hands the Chief of Staff, in the Happy Agent's own words. */
function wakeFailureRequest(
    snapshot: HappyAgentMeshSnapshot,
    nodeId: string,
): HappyAgentChiefOfStaffRequest | undefined {
    const wake = snapshot.wakes.get(nodeId);
    if (wake?.kind !== "unsent" && wake?.kind !== "failed") return undefined;
    return {
        kind: "deviceWakeFailed",
        deviceId: nodeId,
        deviceName: nodeName(snapshot.mesh.kind === "ready" ? snapshot.mesh.nodes : [], nodeId),
        message: wake.kind === "unsent" ? wake.detail : wake.message,
    };
}

/**
 * The request a failed half of adding a device hands the Chief of Staff: which
 * half, and the Happy Agent's reason and words. The code is never part of it.
 */
function linkFailureRequest(
    snapshot: HappyAgentMeshSnapshot,
    side: HappyAgentDeviceAddSide,
): HappyAgentChiefOfStaffRequest | undefined {
    const linking = snapshot.linking;
    if (linking === null) return undefined;
    const failure =
        side === "show"
            ? linking.invitation.kind === "failed"
                ? linking.invitation.failure
                : undefined
            : linking.join.status.kind === "failed"
              ? linking.join.status.failure
              : undefined;
    if (failure === undefined) return undefined;
    return {
        kind: "deviceLinkFailed",
        step: side === "show" ? "codeShow" : "codeEnter",
        reason: failure.reason,
        message: failure.message,
    };
}

/** The request a refused removal hands the Chief of Staff. */
function removeFailureRequest(
    snapshot: HappyAgentMeshSnapshot,
): HappyAgentChiefOfStaffRequest | undefined {
    const removal = snapshot.removal;
    if (removal?.status.kind !== "failed") return undefined;
    return {
        kind: "deviceRemoveFailed",
        deviceId: removal.nodeId,
        deviceName: removal.name ?? removal.nodeId,
        reason: removal.status.failure.reason,
        message: removal.status.failure.message,
    };
}
