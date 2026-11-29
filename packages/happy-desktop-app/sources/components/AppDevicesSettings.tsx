import { useSyncExternalStore } from "react";
import type {
    HappyAgentChiefOfStaffRequest,
    HappyAgentClockStore,
    HappyAgentMeshNode,
    HappyAgentMeshNodeWake,
    HappyAgentMeshSnapshot,
    HappyAgentMeshStore,
} from "happy-desktop-state";
import {
    HappyAgentDevicesSettings,
    type HappyAgentDevice,
    type HappyAgentDeviceDetails,
    type HappyAgentDeviceWake,
    type HappyAgentDevicesState,
    type HappyAgentLinkedDevice,
} from "happy-desktop-ui";

const noSubscribe = () => () => undefined;
const clockStopped = () => 0;

/**
 * The Devices category for one Happy Agent. It owns the one subscription to
 * that Happy Agent's mesh, which is what starts the read and the following, so
 * both last exactly as long as the category is on screen; and its own clock,
 * for "last seen 5 minutes ago".
 *
 * The app only asks its Happy Agent to act on a computer the Happy Agent
 * already listed, by the ID it listed it under. It names no machine, resolves
 * no address and holds no credential.
 */
export function AppDevicesSettings(props: {
    readonly mesh: HappyAgentMeshStore;
    /** Absent while there is no Happy Agent, when nothing shown is timed. */
    readonly clock?: HappyAgentClockStore;
    readonly unavailable?: string;
    online(): boolean;
    /** Writes a request into the Chief of Staff's draft and opens it; absent where there is none. */
    readonly chiefOfStaffAsk?: (request: HappyAgentChiefOfStaffRequest) => Promise<void>;
}) {
    const snapshot = useSyncExternalStore(props.mesh.subscribe, props.mesh.get, props.mesh.get);
    const now = useSyncExternalStore(
        props.clock?.subscribe ?? noSubscribe,
        props.clock?.get ?? clockStopped,
        props.clock?.get ?? clockStopped,
    );
    const ask = props.chiefOfStaffAsk;
    return (
        <HappyAgentDevicesSettings
            devices={appDevicesProject(snapshot)}
            now={now}
            onDeviceWake={(id) => {
                if (props.online()) props.mesh.nodeWake(id);
            }}
            {...(ask
                ? {
                      onWakeAssist: (id: string) => {
                          const request = wakeFailureRequest(props.mesh.get(), id);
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
                },
            ];
        }),
    };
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
        // The record's `services` names none yet. Each service the client comes
        // to type gets its name here; a property it does not type is not read.
        services: [],
    };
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
