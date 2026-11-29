import {
    HappyAgentApiError,
    type HappyAgentClient,
    type MeshNode,
    type MeshNodeId,
    type MeshNodeListResponse,
    type MeshWakeResponse,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";

/**
 * One computer of the mesh as the Happy Agent last described it: this one, or
 * one it is linked with. The shape is the client's own.
 */
export type HappyAgentMeshNode = MeshNode;

/** What this Happy Agent has said about its mesh. */
export type HappyAgentMeshRead =
    | { readonly kind: "loading" }
    /** Its health does not report `capabilities.mesh`, or it lacks the route. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    /** This computer first, then every linked one, in the order the Happy Agent lists them. */
    | { readonly kind: "ready"; readonly nodes: readonly HappyAgentMeshNode[] };

/** A computer that sent a wake signal when asked to. */
export interface HappyAgentMeshWakeSender {
    readonly nodeId: MeshNodeId;
    /** The Happy Agent that received the request sent it itself. */
    readonly self: boolean;
}

const WAKE_REFUSALS = [
    "self",
    "no_record",
    "no_interfaces",
    "no_node_on_subnet",
    "send_failed",
] as const;

/**
 * Why the Happy Agent sent no wake signal. `other` is a reason a newer Happy
 * Agent names that this build does not know.
 */
export type HappyAgentMeshWakeRefusal = (typeof WAKE_REFUSALS)[number] | "other";

/** The last wake asked of one computer: on its way, or how it ended. */
export type HappyAgentMeshNodeWake =
    | { readonly kind: "pending" }
    /** At least one signal left some computer. It does not prove the computer woke. */
    | { readonly kind: "sent"; readonly senders: readonly HappyAgentMeshWakeSender[] }
    /** The Happy Agent answered that nothing was sent, with its own sentence saying so. */
    | {
          readonly kind: "unsent";
          readonly reason: HappyAgentMeshWakeRefusal;
          readonly detail: string;
      }
    /** The request itself was refused or never arrived. */
    | { readonly kind: "failed"; readonly message: string };

export interface HappyAgentMeshSnapshot {
    readonly mesh: HappyAgentMeshRead;
    /**
     * The last wake of each computer that is still offline. A computer the
     * Happy Agent reports online again, or no longer lists, loses its entry.
     */
    readonly wakes: ReadonlyMap<MeshNodeId, HappyAgentMeshNodeWake>;
}

/**
 * One Happy Agent's mesh: this computer and the ones it is linked with, what
 * each offers, and waking one that sleeps. It stays with its Happy Agent
 * through outages and reconciles when the connection returns.
 */
export interface HappyAgentMeshStore {
    get(): HappyAgentMeshSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Asks the Happy Agent to send a wake signal to one linked computer. The
     * computer shows online only once the Happy Agent reports its link back.
     */
    nodeWake(nodeId: MeshNodeId): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentMeshStoreDeps {
    readonly sync: HappyAgentSync;
    readonly client: Pick<HappyAgentClient, "getHealth" | "listMeshNodes" | "wakeMeshNode">;
}

const NO_WAKES: ReadonlyMap<MeshNodeId, HappyAgentMeshNodeWake> = new Map();

const INITIAL: HappyAgentMeshSnapshot = { mesh: { kind: "loading" }, wakes: NO_WAKES };

const PENDING: HappyAgentMeshNodeWake = { kind: "pending" };

/** The Happy Agent has no mesh to read. */
const UNSUPPORTED = Symbol("unsupported");

function wakeRefusalOf(outcome: string): HappyAgentMeshWakeRefusal {
    return WAKE_REFUSALS.find((refusal) => refusal === outcome) ?? "other";
}

/** `sent` alone decides success; the outcome only says why nothing was sent. */
function wakeProject(response: MeshWakeResponse): HappyAgentMeshNodeWake {
    if (!response.sent)
        return {
            kind: "unsent",
            reason: wakeRefusalOf(response.outcome),
            detail: response.message,
        };
    return {
        kind: "sent",
        senders: response.attempts
            .filter((attempt) => attempt.outcome === "sent")
            .map(({ nodeId, self }) => ({ nodeId, self })),
    };
}

/** Whether a wake of this computer still has something to say: it is listed, and offline. */
function wakeRelevant(nodes: readonly HappyAgentMeshNode[], nodeId: MeshNodeId): boolean {
    const node = nodes.find((candidate) => candidate.nodeId === nodeId);
    return node !== undefined && !node.self && !node.online;
}

/**
 * Creates the mesh store for one Happy Agent connection.
 *
 * The constructor opens nothing. The first subscriber reads the registry, when
 * the Happy Agent's health says it has one, and follows `mesh.updated`; every
 * response and event is the complete registry, and the one with the greater
 * version wins. Nothing here polls. The last subscriber leaving forgets how
 * finished wakes ended, since no surface is left to show them.
 */
export function happyAgentMeshStoreCreate(deps: HappyAgentMeshStoreDeps): HappyAgentMeshStore {
    const store = createStore<HappyAgentMeshSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    let controller: AbortController | undefined;
    let disposed = false;
    let version: string | undefined;

    const nodesOf = (): readonly HappyAgentMeshNode[] => {
        const mesh = store.getState().mesh;
        return mesh.kind === "ready" ? mesh.nodes : [];
    };

    /** Replaces one computer's wake, or clears it. */
    const wakeSet = (nodeId: MeshNodeId, wake: HappyAgentMeshNodeWake | undefined): void => {
        const wakes = new Map(store.getState().wakes);
        if (wake === undefined) wakes.delete(nodeId);
        else wakes.set(nodeId, wake);
        store.setState({ wakes: wakes.size === 0 ? NO_WAKES : wakes });
    };

    /** Keeps wakes still on their way, and finished ones `keep` accepts. */
    const wakesKeep = (
        keep: (nodeId: MeshNodeId) => boolean,
    ): ReadonlyMap<MeshNodeId, HappyAgentMeshNodeWake> => {
        const current = store.getState().wakes;
        const kept = new Map(
            [...current].filter(([nodeId, wake]) => wake.kind === "pending" || keep(nodeId)),
        );
        if (kept.size === current.size) return current;
        return kept.size === 0 ? NO_WAKES : kept;
    };

    /** The private writer: the Happy Agent's registry, from a read or an event. */
    const adopt = (next: MeshNodeListResponse): void => {
        if (disposed) return;
        // UUIDv7 text orders by time, so an equal or older registry is a late arrival.
        if (version !== undefined && next.version <= version) return;
        version = next.version;
        const current = store.getState();
        const nodes = referencesPreserve(nodesOf(), next.nodes);
        const wakes = wakesKeep((nodeId) => wakeRelevant(nodes, nodeId));
        // A registry that says nothing new republishes nothing.
        if (
            current.mesh.kind === "ready" &&
            current.mesh.nodes === nodes &&
            current.wakes === wakes
        )
            return;
        store.setState({ mesh: { kind: "ready", nodes }, wakes });
    };

    const read = async (signal: AbortSignal): Promise<void> => {
        const response = await happyAgentSyncRead(
            signal,
            async () => {
                const health = deps.sync.health() ?? (await deps.client.getHealth({ signal }));
                if (!happyAgentHealthCapability(health, "mesh")) return UNSUPPORTED;
                try {
                    return await deps.client.listMeshNodes({ signal });
                } catch (error) {
                    // One that advertises the mesh but lacks the route is the
                    // older Happy Agent it effectively is.
                    if (error instanceof HappyAgentApiError && error.status === 404)
                        return UNSUPPORTED;
                    throw error;
                }
            },
            (error) => {
                // Keep what is already known; only a first read has nothing to show.
                if (store.getState().mesh.kind !== "ready")
                    store.setState({
                        mesh: { kind: "read-failed", message: happyAgentUserError(error).message },
                    });
            },
        );
        if (signal.aborted || disposed) return;
        if (response === UNSUPPORTED) {
            version = undefined;
            store.setState({ mesh: { kind: "unsupported" }, wakes: wakesKeep(() => false) });
            return;
        }
        adopt(response);
    };

    const follow = async (active: AbortController): Promise<void> => {
        for await (const input of deps.sync.follow({
            signal: active.signal,
            events: ["mesh.updated"],
        })) {
            if (active.signal.aborted) return;
            try {
                if (input.kind === "error") throw input.error;
                if (input.kind === "bootstrap") {
                    // A fresh Happy Agent process mints a new version baseline.
                    version = undefined;
                    await read(active.signal);
                } else if (input.kind === "reconcile") {
                    await read(active.signal);
                } else if (input.update.kind === "connected") {
                    await read(active.signal);
                } else if (
                    input.update.kind === "event" &&
                    input.update.event.type === "mesh.updated"
                ) {
                    adopt(input.update.event.payload);
                }
            } catch (error) {
                if (active.signal.aborted) return;
                if (store.getState().mesh.kind !== "ready")
                    store.setState({
                        mesh: { kind: "read-failed", message: happyAgentUserError(error).message },
                    });
            }
        }
    };

    const followEnsure = (): void => {
        if (disposed || listeners.size === 0 || controller !== undefined) return;
        const active = new AbortController();
        controller = active;
        void follow(active)
            .catch(() => undefined)
            .finally(() => {
                if (controller === active) controller = undefined;
            });
    };

    /** A wake's answer. It is kept only while a surface shows a computer still offline. */
    const wakeSettle = (nodeId: MeshNodeId, wake: HappyAgentMeshNodeWake): void => {
        if (disposed) return;
        wakeSet(nodeId, listeners.size > 0 && wakeRelevant(nodesOf(), nodeId) ? wake : undefined);
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            followEnsure();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size !== 0) return;
                controller?.abort();
                controller = undefined;
                store.setState({ wakes: wakesKeep(() => false) });
            };
        },
        nodeWake(nodeId) {
            if (disposed || store.getState().wakes.get(nodeId)?.kind === "pending") return;
            // Only a linked computer the Happy Agent lists as offline has anything to wake.
            if (!wakeRelevant(nodesOf(), nodeId)) return;
            wakeSet(nodeId, PENDING);
            void deps.client.wakeMeshNode(nodeId).then(
                (response) => wakeSettle(nodeId, wakeProject(response)),
                (error: unknown) =>
                    wakeSettle(nodeId, {
                        kind: "failed",
                        message: happyAgentUserError(error).message,
                    }),
            );
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            controller?.abort();
            controller = undefined;
            listeners.clear();
        },
    };
}

/**
 * A stand-in where this window has no Happy Agent connection to ask: nothing
 * is known, and nothing is followed.
 */
export const happyAgentMeshStoreNoop: HappyAgentMeshStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    nodeWake: () => undefined,
    [Symbol.dispose]: () => undefined,
};
