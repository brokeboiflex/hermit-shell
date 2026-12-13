import { useSyncExternalStore } from "react";
import {
    happyAgentDevicePairPreview,
    happyAgentDevicesStoreNoop,
    happyAgentMeshComfyui,
    happyAgentMobileConnectorStoreNoop,
    type HappyAgentChiefOfStaffRequest,
    type HappyAgentClockStore,
    type HappyAgentDeviceLinkRequestState,
    type HappyAgentDevicesSnapshot,
    type HappyAgentDevicesStore,
    type HappyAgentMeshInvitation,
    type HappyAgentMeshJoinStatus,
    type HappyAgentMeshLinking,
    type HappyAgentMeshLinkingSide,
    type HappyAgentMeshNode,
    type HappyAgentMeshNodeRemoval,
    type HappyAgentMeshNodeWake,
    type HappyAgentMeshSnapshot,
    type HappyAgentMeshStore,
    type HappyAgentMeshTransfer,
    type HappyAgentMeshTransferSnapshot,
    type HappyAgentMeshTransferStore,
    type HappyAgentMobileConnectorSnapshot,
    type HappyAgentMobileConnectorStore,
} from "happy-desktop-state";
import {
    DeviceMap,
    HappyAgentDevicesSettings,
    MobileDirectRemoveConfirmation,
    type DeviceMapLinkNotice,
    type DeviceMapLinkWant,
    type DeviceMapPairPreview,
    type DeviceMapState,
    type HappyAgentDevice,
    type HappyAgentDeviceAddSide,
    type HappyAgentDeviceAdding,
    type HappyAgentDeviceCodeEntered,
    type HappyAgentDeviceCodeShown,
    type HappyAgentDeviceDetails,
    type HappyAgentDevicePhonePairing,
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
 * The Devices category for one Happy Agent. It owns the subscriptions to that
 * Happy Agent's mesh, device map, file transfers, mobile connector (for the
 * "Use your phone" tab and phone removal), and clock.
 */
export function AppDevicesSettings(props: {
    readonly mesh: HappyAgentMeshStore;
    /** Device-map surface store over `GET /v0/mesh/nodes` and `mesh.updated`. */
    readonly devices?: HappyAgentDevicesStore;
    /** Direct mobile connector store, used for "Use your phone" pairing and phone removal. */
    readonly mobileConnector?: HappyAgentMobileConnectorStore;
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
    const devicesStore = props.devices ?? happyAgentDevicesStoreNoop;
    const mobileConnectorStore = props.mobileConnector ?? happyAgentMobileConnectorStoreNoop;

    const snapshot = useSyncExternalStore(mesh.subscribe, mesh.get, mesh.get);
    const devicesSnapshot = useSyncExternalStore(
        devicesStore.subscribe,
        devicesStore.get,
        devicesStore.get,
    );
    const mobileConnector = useSyncExternalStore(
        mobileConnectorStore.subscribe,
        mobileConnectorStore.get,
        mobileConnectorStore.get,
    );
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

    const openAddDialog = (side: HappyAgentMeshLinkingSide = "phone") => {
        if (!props.online()) return;
        mesh.linkingOpen(side);
        if (side === "phone") mobileConnectorStore.pairingOpen();
        else mobileConnectorStore.pairingClose();
    };

    const closeAddDialog = () => {
        mesh.linkingClose();
        mobileConnectorStore.pairingClose();
    };

    const selectAddSide = (side: HappyAgentDeviceAddSide) => {
        const next: HappyAgentMeshLinkingSide =
            side === "phone" ? "phone" : side === "show" ? "invite" : "join";
        mesh.linkingSideSelect(next);
        if (next === "phone") {
            if (props.online()) mobileConnectorStore.pairingOpen();
        } else {
            mobileConnectorStore.pairingClose();
        }
    };

    const addingPhone: HappyAgentDevicePhonePairing | undefined =
        props.mobileConnector === undefined ? undefined : phonePairingProject(mobileConnector, now);

    const mapState = deviceMapProject(devicesSnapshot);
    const notices = linkNoticesProject(devicesSnapshot);

    const removingPhoneDevice =
        mobileConnector.removal !== undefined && mobileConnector.connector.kind === "ready"
            ? mobileConnector.connector.connector.devices.find(
                  (device) => device.id === mobileConnector.removal?.deviceId,
              )
            : undefined;

    const deviceMapNode =
        props.devices === undefined ? undefined : (
            <DeviceMap
                notices={notices}
                now={now}
                onAddDeviceOpen={(side) => openAddDialog(side === "show" ? "invite" : "phone")}
                onDeviceUnlinkAll={(nodeId) => {
                    if (!props.online()) return;
                    const readyMap = devicesSnapshot.map;
                    if (readyMap.kind !== "ready") return;
                    const touching = readyMap.computerLinks.filter(
                        (link) => link.a === nodeId || link.b === nodeId,
                    );
                    if (touching.length === 0) {
                        mesh.nodeRemoveRequest(nodeId);
                        return;
                    }
                    for (const link of touching) {
                        devicesStore.linkWantRequest(link.a, link.b, "none");
                    }
                }}
                onDeviceWake={(nodeId) => {
                    if (props.online()) mesh.nodeWake(nodeId);
                }}
                onLinkWantDismiss={(a, b) => devicesStore.linkWantDismiss(a, b)}
                onLinkWantRequest={(a, b, want) => {
                    if (props.online()) devicesStore.linkWantRequest(a, b, want);
                }}
                onLinkWantRetry={(a, b) => {
                    if (props.online()) devicesStore.linkWantRetry(a, b);
                }}
                onPhoneRemoveRequest={(deviceId) => {
                    if (props.online()) mobileConnectorStore.deviceRemoveRequest(deviceId);
                }}
                previewComputerPair={(a, b, want) => previewProject(devicesSnapshot, a, b, want)}
                state={mapState}
                {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
            />
        );

    return (
        <>
            <HappyAgentDevicesSettings
                {...(deviceMapNode ? { deviceMap: deviceMapNode } : {})}
                devices={appDevicesProject(snapshot, devicesSnapshot)}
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
                {...(addingPhone ? { addingPhone } : {})}
                onDeviceAddOpen={() => openAddDialog("phone")}
                onDeviceAddClose={closeAddDialog}
                onDeviceAddSideSelect={selectAddSide}
                onPhoneStart={() => {
                    if (props.online()) mobileConnectorStore.pairingStart();
                }}
                onPhoneConfirm={() => {
                    if (props.online()) mobileConnectorStore.pairingConfirm();
                }}
                onPhoneReject={() => {
                    if (props.online()) mobileConnectorStore.pairingReject();
                }}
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
            {mobileConnector.removal && removingPhoneDevice ? (
                <MobileDirectRemoveConfirmation
                    device={removingPhoneDevice}
                    onCancel={mobileConnectorStore.deviceRemoveCancel}
                    onConfirm={() => {
                        if (props.online()) mobileConnectorStore.deviceRemoveConfirm();
                    }}
                    removal={mobileConnector.removal}
                />
            ) : null}
        </>
    );
}

function phonePairingProject(
    snapshot: HappyAgentMobileConnectorSnapshot,
    now: number,
): HappyAgentDevicePhonePairing {
    return {
        connector: snapshot.connector,
        now,
        starting: snapshot.starting,
        confirming: snapshot.confirming,
        cancelling: snapshot.cancelling,
        ...(snapshot.actionError ? { actionError: snapshot.actionError } : {}),
    };
}

function deviceMapProject(snapshot: HappyAgentDevicesSnapshot): DeviceMapState {
    return snapshot.map;
}

function nameInMap(snapshot: HappyAgentDevicesSnapshot, id: string): string {
    if (snapshot.map.kind !== "ready") return id;
    if (snapshot.map.self?.nodeId === id || snapshot.map.self?.id === id)
        return snapshot.map.self.name;
    const comp = snapshot.map.computers.find((c) => c.nodeId === id || c.id === id);
    if (comp) return comp.name;
    const unlinked = snapshot.map.unlinked.find((t) =>
        t.kind === "computer" ? t.nodeId === id || t.id === id : t.id === id,
    );
    if (unlinked) return unlinked.name;
    return id;
}

function previewProject(
    snapshot: HappyAgentDevicesSnapshot,
    a: string,
    b: string,
    want: DeviceMapLinkWant,
): DeviceMapPairPreview {
    if (snapshot.map.kind !== "ready") return { kind: "unchanged" };
    const preview = happyAgentDevicePairPreview(snapshot.map, a, b, want);
    switch (preview.kind) {
        case "unchanged":
        case "done":
            return preview;
        case "pending":
            return {
                kind: "pending",
                waitingNames: preview.waitingFor.map((id) => nameInMap(snapshot, id)),
            };
        case "outOfReach":
            return preview;
    }
}

function linkNoticesProject(snapshot: HappyAgentDevicesSnapshot): readonly DeviceMapLinkNotice[] {
    const out: DeviceMapLinkNotice[] = [];
    for (const [key, req] of snapshot.requests.entries()) {
        out.push(requestToNotice(key, req, snapshot));
    }
    return out;
}

function requestToNotice(
    key: string,
    req: HappyAgentDeviceLinkRequestState,
    snapshot: HappyAgentDevicesSnapshot,
): DeviceMapLinkNotice {
    switch (req.kind) {
        case "pending":
            return { kind: "pending", key, a: req.a, b: req.b, want: req.want };
        case "failed":
            return {
                kind: "failed",
                key,
                a: req.a,
                b: req.b,
                want: req.want,
                message: req.message,
            };
        case "outOfReach": {
            const actors: string[] = [];
            if (req.endA === "outOfReach") actors.push(nameInMap(snapshot, req.a));
            if (req.endB === "outOfReach") actors.push(nameInMap(snapshot, req.b));
            const where =
                actors.length > 0 ? actors.join(" or ") : "your phone or the other computer";
            return {
                kind: "outOfReach",
                key,
                a: req.a,
                b: req.b,
                want: req.want,
                message: `Change this on your phone or on ${where}.`,
            };
        }
    }
}

function linkedControlSummary(
    devicesSnapshot: HappyAgentDevicesSnapshot,
    selfId: string | null,
    selfName: string,
    peerId: string,
    peerName: string,
): string | undefined {
    if (devicesSnapshot.map.kind !== "ready" || selfId === null) return undefined;
    const [a, b] = selfId < peerId ? [selfId, peerId] : [peerId, selfId];
    const link = devicesSnapshot.map.computerLinks.find((l) => l.a === a && l.b === b);
    if (!link) return undefined;
    const selfIsA = a === selfId;
    const describe = (want: DeviceMapLinkWant): string => {
        if (want === "both") return "Both ways";
        if (want === "none") return "Not linked";
        const selfUsesPeer = selfIsA ? want === "aControlsB" : want === "bControlsA";
        return selfUsesPeer
            ? `Only ${selfName} uses ${peerName}`
            : `Only ${peerName} uses ${selfName}`;
    };
    if (link.pending) {
        const waitNames = link.pending.waitingFor
            .map((id) => nameInMap(devicesSnapshot, id))
            .join(", ");
        return `${describe(link.current)} · Pending: ${describe(link.pending.want)} (waits for ${waitNames})`;
    }
    return describe(link.current);
}

/** The mesh as the Devices page shows it: this computer, then each linked one. */
function appDevicesProject(
    snapshot: HappyAgentMeshSnapshot,
    devicesSnapshot: HappyAgentDevicesSnapshot,
): HappyAgentDevicesState {
    const { mesh } = snapshot;
    if (mesh.kind !== "ready") return mesh;
    const self = mesh.nodes.find((node) => node.self);
    const selfName = self?.record?.name ?? "This computer";
    return {
        kind: "ready",
        ...(self ? { self: deviceProject(self, "This computer") } : {}),
        linked: mesh.nodes.flatMap((node): HappyAgentLinkedDevice[] => {
            // Every linked computer has an ID; only this one can be without.
            if (node.self || node.nodeId === null) return [];
            const wake = snapshot.wakes.get(node.nodeId);
            const peerName = node.record?.name ?? node.nodeId;
            const controlSummary = linkedControlSummary(
                devicesSnapshot,
                self?.nodeId ?? null,
                selfName,
                node.nodeId,
                peerName,
            );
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
                    ...(controlSummary === undefined ? {} : { controlSummary }),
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
        side: linking.side === "phone" ? "phone" : linking.side === "invite" ? "show" : "enter",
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
    if (linking === null || side === "phone") return undefined;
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
