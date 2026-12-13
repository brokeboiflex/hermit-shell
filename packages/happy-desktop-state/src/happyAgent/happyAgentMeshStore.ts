import {
    HappyAgentApiError,
    type HappyAgentClient,
    type MeshInvitationCreateResponse,
    type MeshInvitationId,
    type MeshNode,
    type MeshNodeId,
    type MeshNodeListResponse,
    type MeshNodeRemoveResponse,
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
    | {
          readonly kind: "ready";
          /** This computer first, then every linked one, in the order the Happy Agent lists them. */
          readonly nodes: readonly HappyAgentMeshNode[];
          /**
           * Its health reports `capabilities.meshPairing`: it can link another
           * computer with a code, and remove one. Without it neither is offered.
           */
          readonly pairing: boolean;
      };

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

const LINK_REFUSALS = [
    "invalid_code",
    "unsupported_code",
    "expired",
    "closed",
    "refused",
    "unreachable",
    "rate_limited",
    "same_node",
    "configured",
    "connected",
    "too_many_invitations",
    "listener_unavailable",
    "no_address",
    "not_found",
    "failed",
] as const;

/**
 * The Happy Agent's stable `reason` for refusing to make or take a code, or to
 * remove a computer. `other` is a reason this build does not know, or a request
 * that was refused or lost before the Happy Agent could name one.
 */
export type HappyAgentMeshLinkRefusal = (typeof LINK_REFUSALS)[number] | "other";

/** Why a code could not be made or used, or a computer not removed. */
export interface HappyAgentMeshLinkFailure {
    readonly reason: HappyAgentMeshLinkRefusal;
    /** The Happy Agent's own sentence, or the transport's when it never answered. */
    readonly message: string;
}

/** The half of adding a device that shows a code made on this computer. */
export type HappyAgentMeshInvitation =
    | { readonly kind: "idle" }
    | { readonly kind: "creating" }
    | {
          readonly kind: "open";
          /**
           * The one-time code the other computer is given. It is the credential
           * while it lasts: it is held here only while its surface is open, is
           * passed along as it was received, and is never logged or stored.
           */
          readonly code: string;
          /** Epoch milliseconds after which the Happy Agent refuses the code. */
          readonly expiresAt: number;
          /** The code names this computer alone, so no other computer can use it. */
          readonly loopbackOnly: boolean;
          readonly cancelling: boolean;
          /** Why the last cancel did not happen. Cleared by the next one. */
          readonly cancelError?: string;
      }
    /**
     * The computers the Happy Agent's list gained through a code while this
     * one was open. There is no other notice that a code was used.
     */
    | { readonly kind: "joined"; readonly nodeIds: readonly MeshNodeId[] }
    /** The code stopped working unused: its time ran out, or the Happy Agent no longer holds it. */
    | { readonly kind: "ended"; readonly cause: "expired" | "closed" }
    | { readonly kind: "failed"; readonly failure: HappyAgentMeshLinkFailure };

/** How entering a code made on another computer is going. */
export type HappyAgentMeshJoinStatus =
    | { readonly kind: "idle" }
    | { readonly kind: "pending" }
    /**
     * The Happy Agent's answer: the computer it is now linked with, under the
     * name its code carried. The computer shows in the list when the Happy
     * Agent lists it.
     */
    | { readonly kind: "joined"; readonly nodeId: MeshNodeId; readonly name: string }
    | { readonly kind: "failed"; readonly failure: HappyAgentMeshLinkFailure };

/** The half of adding a device that takes a code made on another computer. */
export interface HappyAgentMeshJoin {
    /**
     * The code as it was typed or pasted. It is handed to the Happy Agent
     * unread and unchanged, held only while its surface is open, and let go
     * once it has linked.
     */
    readonly code: string;
    readonly status: HappyAgentMeshJoinStatus;
}

/** Which tab of adding a device is in front: using your phone, showing a code, or entering one. */
export type HappyAgentMeshLinkingSide = "phone" | "invite" | "join";

/** The open Add device surface. Each half keeps its own state behind the other. */
export interface HappyAgentMeshLinking {
    readonly side: HappyAgentMeshLinkingSide;
    readonly invitation: HappyAgentMeshInvitation;
    readonly join: HappyAgentMeshJoin;
}

const UNTOLD_OUTCOMES = ["unreachable", "kept"] as const;

/**
 * Why a removed computer still lists this one: it could not be asked, or its
 * own settings file names this computer. `other` is an outcome this build does
 * not know.
 */
export type HappyAgentMeshNodeUntold = (typeof UNTOLD_OUTCOMES)[number] | "other";

/** The open Remove surface for one linked computer. */
export interface HappyAgentMeshNodeRemoval {
    readonly nodeId: MeshNodeId;
    /**
     * What the computer called itself when its removal was asked for, or
     * `null` when it had not said. Removed, it is no longer listed to ask.
     */
    readonly name: string | null;
    readonly status:
        | { readonly kind: "confirming" }
        | { readonly kind: "pending" }
        | { readonly kind: "failed"; readonly failure: HappyAgentMeshLinkFailure }
        /** Removed here, but the other computer was not brought to forget this one. */
        | {
              readonly kind: "untold";
              readonly outcome: HappyAgentMeshNodeUntold;
              /** The Happy Agent's own sentence saying so. */
              readonly detail: string;
          };
}

export interface HappyAgentMeshSnapshot {
    readonly mesh: HappyAgentMeshRead;
    /**
     * The last wake of each computer that is still offline. A computer the
     * Happy Agent reports online again, or no longer lists, loses its entry.
     */
    readonly wakes: ReadonlyMap<MeshNodeId, HappyAgentMeshNodeWake>;
    /** The open Add device surface, or `null`. */
    readonly linking: HappyAgentMeshLinking | null;
    /** The open Remove surface, or `null`. */
    readonly removal: HappyAgentMeshNodeRemoval | null;
}

/**
 * One Happy Agent's mesh: this computer and the ones it is linked with, what
 * each offers, waking one that sleeps, linking another with a code, and
 * removing one. It stays with its Happy Agent through outages and reconciles
 * when the connection returns.
 *
 * A computer is linked when the Happy Agent lists it, and removed when the
 * Happy Agent no longer does. No action here adds a computer to the list or
 * takes one out of it.
 */
export interface HappyAgentMeshStore {
    get(): HappyAgentMeshSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Asks the Happy Agent to send a wake signal to one linked computer. The
     * computer shows online only once the Happy Agent reports its link back.
     */
    nodeWake(nodeId: MeshNodeId): void;
    /** Opens the Add device surface (defaulting to Use your phone). Nothing is asked of the Happy Agent yet. */
    linkingOpen(side?: HappyAgentMeshLinkingSide): void;
    /**
     * Closes the Add device surface and asks the Happy Agent to stop honouring
     * its code. A code being entered is the Happy Agent's to finish, so the
     * surface stays until that answer is in.
     */
    linkingClose(): void;
    linkingSideSelect(side: HappyAgentMeshLinkingSide): void;
    /**
     * Asks the Happy Agent for a code to show. Making the first one has the
     * Happy Agent listen on the network, which the system may ask the person
     * to allow.
     */
    invitationCreate(): void;
    /** Asks the Happy Agent to stop honouring the code on show. */
    invitationCancel(): void;
    /** The code typed or pasted so far. Editing it puts the last answer away. */
    codeUpdate(value: string): void;
    /** Hands the typed code to the Happy Agent, which links with the computer that made it. */
    codeAccept(): void;
    /** Opens the Remove surface for a linked computer the Happy Agent says it can remove. */
    nodeRemoveRequest(nodeId: MeshNodeId): void;
    /** The person confirms, or tries again after a refusal. */
    nodeRemoveConfirm(): void;
    /** Closes the Remove surface. A removal on its way is not stopped. */
    nodeRemoveClose(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentMeshStoreDeps {
    readonly sync: HappyAgentSync;
    readonly client: Pick<
        HappyAgentClient,
        | "getHealth"
        | "listMeshNodes"
        | "wakeMeshNode"
        | "createMeshInvitation"
        | "listMeshInvitations"
        | "cancelMeshInvitation"
        | "acceptMeshInvitation"
        | "removeMeshNode"
    >;
}

const NO_WAKES: ReadonlyMap<MeshNodeId, HappyAgentMeshNodeWake> = new Map();

const INITIAL: HappyAgentMeshSnapshot = {
    mesh: { kind: "loading" },
    wakes: NO_WAKES,
    linking: null,
    removal: null,
};

const PENDING: HappyAgentMeshNodeWake = { kind: "pending" };

const LINKING_OPENED: HappyAgentMeshLinking = {
    side: "phone",
    invitation: { kind: "idle" },
    join: { code: "", status: { kind: "idle" } },
};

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
 * A refusal as the Happy Agent named it. Its error body carries the stable
 * `reason` beside the sentence; anything else is `other` with its own words.
 */
function linkFailureOf(error: unknown): HappyAgentMeshLinkFailure {
    const named = error instanceof HappyAgentApiError ? error.body?.["reason"] : undefined;
    return {
        reason: LINK_REFUSALS.find((reason) => reason === named) ?? "other",
        message: happyAgentUserError(error).message,
    };
}

function untoldOf(outcome: string): HappyAgentMeshNodeUntold {
    return UNTOLD_OUTCOMES.find((known) => known === outcome) ?? "other";
}

/**
 * Creates the mesh store for one Happy Agent connection.
 *
 * The constructor opens nothing. The first subscriber reads the registry, when
 * the Happy Agent's health says it has one, and follows `mesh.updated`; every
 * response and event is the complete registry, and the one with the greater
 * version wins. Nothing here polls. The last subscriber leaving forgets how
 * finished wakes ended and closes the Add device and Remove surfaces, since no
 * surface is left to show them; a code that was on show is cancelled.
 */
export function happyAgentMeshStoreCreate(deps: HappyAgentMeshStoreDeps): HappyAgentMeshStore {
    const store = createStore<HappyAgentMeshSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    let controller: AbortController | undefined;
    let disposed = false;
    let version: string | undefined;
    /** The last read's `capabilities.meshPairing`. */
    let pairing = false;
    /** Increments when the Add device surface opens or closes, so a late answer knows it is unwanted. */
    let opened = 0;
    /** Increments whenever the code on show is asked for, replaced or let go. */
    let issued = 0;
    /** The Happy Agent's public name for the code on show. It is not the code, and cannot link. */
    let invitationId: MeshInvitationId | undefined;
    /** The computers listed when the code on show arrived: none of them came through it. */
    let invitationBaseline = new Set<MeshNodeId>();
    /** Runs out with the code on show. */
    let invitationExpiry: ReturnType<typeof setTimeout> | undefined;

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

    /**
     * A Remove surface outlives its computer only while the answer is awaited
     * or being read: one that left the list by itself has nothing to remove.
     */
    const removalKeep = (
        nodes: readonly HappyAgentMeshNode[],
    ): HappyAgentMeshNodeRemoval | null => {
        const removal = store.getState().removal;
        if (removal === null) return null;
        if (removal.status.kind === "pending" || removal.status.kind === "untold") return removal;
        return nodes.some((node) => node.nodeId === removal.nodeId) ? removal : null;
    };

    /** Replaces the showing half of the open Add device surface. */
    const invitationSet = (invitation: HappyAgentMeshInvitation): void => {
        const linking = store.getState().linking;
        if (linking !== null) store.setState({ linking: { ...linking, invitation } });
    };

    const invitationExpiryClear = (): void => {
        if (invitationExpiry !== undefined) clearTimeout(invitationExpiry);
        invitationExpiry = undefined;
    };

    /**
     * Lets go of the code on show and asks the Happy Agent to stop honouring
     * it. One that was already used or has run out answers `404`, which is as
     * good; nothing is left on screen to report any other answer to.
     */
    const invitationRelease = (): void => {
        issued += 1;
        invitationExpiryClear();
        const id = invitationId;
        invitationId = undefined;
        invitationBaseline = new Set();
        if (id !== undefined) void deps.client.cancelMeshInvitation(id).catch(() => undefined);
    };

    /** The code's own time ran out. The Happy Agent refuses it from the same moment. */
    const invitationExpire = (): void => {
        invitationExpiry = undefined;
        if (disposed || store.getState().linking?.invitation.kind !== "open") return;
        invitationSet({ kind: "ended", cause: "expired" });
    };

    /** The private writer for a code the Happy Agent made. */
    const invitationAdopt = (asked: number, response: MeshInvitationCreateResponse): void => {
        const { invitationId: id, expiresAt, loopbackOnly } = response.invitation;
        // The surface closed, or asked again, while the code was on its way: nobody will see it.
        if (disposed || asked !== issued || store.getState().linking === null) {
            void deps.client.cancelMeshInvitation(id).catch(() => undefined);
            return;
        }
        invitationId = id;
        // Nobody had the code before now, so every computer listed now came some other way.
        invitationBaseline = new Set(
            nodesOf().flatMap((node) => (node.nodeId === null ? [] : [node.nodeId])),
        );
        invitationExpiry = setTimeout(invitationExpire, Math.max(0, expiresAt - Date.now()));
        invitationSet({
            kind: "open",
            code: response.code,
            expiresAt,
            loopbackOnly,
            cancelling: false,
        });
    };

    /** A cancel the Happy Agent carried out, or had nothing left to carry out. */
    const invitationCancelled = (asked: number): void => {
        if (disposed || asked !== issued) return;
        // A computer that joined in the meantime has already said so.
        if (store.getState().linking?.invitation.kind !== "open") return;
        invitationExpiryClear();
        invitationId = undefined;
        invitationBaseline = new Set();
        invitationSet({ kind: "idle" });
    };

    /**
     * Whether the list gained a computer through a code while this surface's
     * code was open. The Happy Agent sends no notice that a code was used: the
     * computer arriving in its list is the notice.
     */
    const invitationJoinedCheck = (): void => {
        const linking = store.getState().linking;
        if (linking === null || linking.invitation.kind !== "open") return;
        // A code being entered here brings a computer too; which one is known when it answers.
        if (linking.join.status.kind === "pending") return;
        const arrived = nodesOf().flatMap((node) =>
            node.nodeId !== null &&
            !node.self &&
            node.source === "pairing" &&
            !invitationBaseline.has(node.nodeId)
                ? [node.nodeId]
                : [],
        );
        if (arrived.length === 0) return;
        // The code stays named, so closing still asks for it to stop, in case another brought them.
        invitationExpiryClear();
        invitationSet({ kind: "joined", nodeIds: arrived });
    };

    /** Closes the Add device surface, whatever it was doing. */
    const linkingEnd = (): void => {
        if (store.getState().linking === null) return;
        opened += 1;
        invitationRelease();
        store.setState({ linking: null });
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
        const removal = removalKeep(nodes);
        // A registry that says nothing new republishes nothing.
        if (
            current.mesh.kind === "ready" &&
            current.mesh.nodes === nodes &&
            current.mesh.pairing === pairing &&
            current.wakes === wakes &&
            current.removal === removal
        )
            return;
        store.setState({ mesh: { kind: "ready", nodes, pairing }, wakes, removal });
        invitationJoinedCheck();
    };

    /** What the Happy Agent's health says about linking, read with the registry. */
    const pairingAdopt = (next: boolean): void => {
        pairing = next;
        const mesh = store.getState().mesh;
        if (mesh.kind === "ready" && mesh.pairing !== next)
            store.setState({ mesh: { ...mesh, pairing: next } });
        if (next) return;
        // A Happy Agent that cannot link or remove has no surface for either.
        linkingEnd();
        const removal = store.getState().removal;
        if (removal !== null && removal.status.kind !== "pending")
            store.setState({ removal: null });
    };

    const read = async (signal: AbortSignal): Promise<void> => {
        const response = await happyAgentSyncRead(
            signal,
            async () => {
                const health = deps.sync.health() ?? (await deps.client.getHealth({ signal }));
                if (!happyAgentHealthCapability(health, "mesh")) return UNSUPPORTED;
                try {
                    return {
                        registry: await deps.client.listMeshNodes({ signal }),
                        pairing: happyAgentHealthCapability(health, "meshPairing"),
                    };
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
            pairingAdopt(false);
            store.setState({ mesh: { kind: "unsupported" }, wakes: wakesKeep(() => false) });
            return;
        }
        pairingAdopt(response.pairing);
        adopt(response.registry);
    };

    /**
     * After a gap in the feed, asks whether the Happy Agent still holds the
     * code on show: a restarted Happy Agent holds none. It lists a computer a
     * code brought before it lets the code go, so a code that is gone with no
     * computer to show for it in a registry read afterwards ended unused.
     */
    const invitationVerify = async (signal: AbortSignal): Promise<void> => {
        const id = invitationId;
        if (id === undefined || store.getState().linking?.invitation.kind !== "open") return;
        const asked = issued;
        const { invitations } = await deps.client.listMeshInvitations({ signal });
        if (signal.aborted || disposed || asked !== issued) return;
        if (invitations.some((invitation) => invitation.invitationId === id)) return;
        await read(signal);
        if (signal.aborted || disposed || asked !== issued) return;
        if (store.getState().linking?.invitation.kind !== "open") return;
        invitationExpiryClear();
        invitationId = undefined;
        invitationSet({ kind: "ended", cause: "closed" });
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
                    await invitationVerify(active.signal);
                } else if (input.kind === "reconcile") {
                    await read(active.signal);
                    await invitationVerify(active.signal);
                } else if (input.update.kind === "connected") {
                    await read(active.signal);
                    await invitationVerify(active.signal);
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

    /** The private writer for the Happy Agent's answer to a code entered here. */
    const joinSettle = (surface: number, status: HappyAgentMeshJoinStatus): void => {
        const linking = store.getState().linking;
        // The surface that asked is gone. The list still says what became of it.
        if (disposed || surface !== opened || linking === null) return;
        // The computer this brought did not come through the code on show.
        if (status.kind === "joined") invitationBaseline.add(status.nodeId);
        store.setState({
            linking: {
                ...linking,
                // A code that linked is spent; one that was refused stays to be corrected.
                join: { code: status.kind === "joined" ? "" : linking.join.code, status },
            },
        });
        invitationJoinedCheck();
    };

    /**
     * The private writer for the Happy Agent's answer to a removal. The
     * computer leaves the list when the Happy Agent's registry says so.
     */
    const removalSettle = (nodeId: MeshNodeId, response: MeshNodeRemoveResponse): void => {
        const removal = store.getState().removal;
        if (disposed || removal?.nodeId !== nodeId || removal.status.kind !== "pending") return;
        // Told, the other computer forgot this one too; untold, someone has to be there to read it.
        if (response.peerForgot || listeners.size === 0) {
            store.setState({ removal: null });
            return;
        }
        store.setState({
            removal: {
                ...removal,
                status: {
                    kind: "untold",
                    outcome: untoldOf(response.peerOutcome),
                    detail: response.message,
                },
            },
        });
    };

    const removalFail = (nodeId: MeshNodeId, failure: HappyAgentMeshLinkFailure): void => {
        const removal = store.getState().removal;
        if (disposed || removal?.nodeId !== nodeId || removal.status.kind !== "pending") return;
        // With no surface left to say why, the computer simply stays listed.
        store.setState({
            removal:
                listeners.size === 0 ? null : { ...removal, status: { kind: "failed", failure } },
        });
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
                // No surface is left to show a code, an answer, or a confirmation.
                linkingEnd();
                const removal = store.getState().removal;
                store.setState({
                    wakes: wakesKeep(() => false),
                    removal: removal?.status.kind === "pending" ? removal : null,
                });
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
        linkingOpen(side) {
            const current = store.getState();
            if (disposed || current.linking !== null) return;
            if (current.mesh.kind !== "ready" || !current.mesh.pairing) return;
            opened += 1;
            store.setState({
                linking: side === undefined ? LINKING_OPENED : { ...LINKING_OPENED, side },
            });
        },
        linkingClose() {
            if (disposed || store.getState().linking?.join.status.kind === "pending") return;
            linkingEnd();
        },
        linkingSideSelect(side) {
            const linking = store.getState().linking;
            if (disposed || linking === null || linking.side === side) return;
            store.setState({ linking: { ...linking, side } });
        },
        invitationCreate() {
            const linking = store.getState().linking;
            if (disposed || linking === null) return;
            // One code at a time: the one on show is cancelled before another is asked for.
            if (linking.invitation.kind === "creating" || linking.invitation.kind === "open")
                return;
            invitationRelease();
            const asked = issued;
            invitationSet({ kind: "creating" });
            void deps.client.createMeshInvitation().then(
                (response) => invitationAdopt(asked, response),
                (error: unknown) => {
                    if (disposed || asked !== issued) return;
                    invitationSet({ kind: "failed", failure: linkFailureOf(error) });
                },
            );
        },
        invitationCancel() {
            const invitation = store.getState().linking?.invitation;
            const id = invitationId;
            if (disposed || invitation?.kind !== "open" || invitation.cancelling) return;
            if (id === undefined) return;
            const asked = issued;
            const { cancelError: _cleared, ...open } = invitation;
            invitationSet({ ...open, cancelling: true });
            void deps.client.cancelMeshInvitation(id).then(
                () => invitationCancelled(asked),
                (error: unknown) => {
                    // Already used or run out: there is nothing left to cancel.
                    if (error instanceof HappyAgentApiError && error.status === 404) {
                        invitationCancelled(asked);
                        return;
                    }
                    const current = store.getState().linking?.invitation;
                    if (disposed || asked !== issued || current?.kind !== "open") return;
                    invitationSet({
                        ...current,
                        cancelling: false,
                        cancelError: happyAgentUserError(error).message,
                    });
                },
            );
        },
        codeUpdate(value) {
            const linking = store.getState().linking;
            if (disposed || linking === null || linking.join.status.kind === "pending") return;
            if (linking.join.code === value && linking.join.status.kind === "idle") return;
            store.setState({
                linking: { ...linking, join: { code: value, status: { kind: "idle" } } },
            });
        },
        codeAccept() {
            const linking = store.getState().linking;
            if (disposed || linking === null || linking.join.status.kind === "pending") return;
            const { code } = linking.join;
            // Emptiness is all that is checked here: what a code is, the Happy Agent says.
            if (code.trim() === "") return;
            const surface = opened;
            store.setState({
                linking: { ...linking, join: { code, status: { kind: "pending" } } },
            });
            void deps.client.acceptMeshInvitation(code).then(
                (response) =>
                    joinSettle(surface, {
                        kind: "joined",
                        nodeId: response.nodeId,
                        name: response.name,
                    }),
                (error: unknown) =>
                    joinSettle(surface, { kind: "failed", failure: linkFailureOf(error) }),
            );
        },
        nodeRemoveRequest(nodeId) {
            const current = store.getState();
            if (disposed || current.removal?.status.kind === "pending") return;
            if (current.mesh.kind !== "ready" || !current.mesh.pairing) return;
            const node = current.mesh.nodes.find((candidate) => candidate.nodeId === nodeId);
            // Only a linked computer the Happy Agent says it can remove.
            if (node === undefined || node.self || node.removable !== true) return;
            store.setState({
                removal: {
                    nodeId,
                    name: node.record?.name ?? null,
                    status: { kind: "confirming" },
                },
            });
        },
        nodeRemoveConfirm() {
            const removal = store.getState().removal;
            if (disposed || removal === null) return;
            if (removal.status.kind !== "confirming" && removal.status.kind !== "failed") return;
            const { nodeId } = removal;
            store.setState({ removal: { ...removal, status: { kind: "pending" } } });
            void deps.client.removeMeshNode(nodeId).then(
                (response) => removalSettle(nodeId, response),
                (error: unknown) => removalFail(nodeId, linkFailureOf(error)),
            );
        },
        nodeRemoveClose() {
            const removal = store.getState().removal;
            if (disposed || removal === null || removal.status.kind === "pending") return;
            store.setState({ removal: null });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            // A code nobody will see again is asked to stop working.
            invitationRelease();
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
    linkingOpen: () => undefined,
    linkingClose: () => undefined,
    linkingSideSelect: () => undefined,
    invitationCreate: () => undefined,
    invitationCancel: () => undefined,
    codeUpdate: () => undefined,
    codeAccept: () => undefined,
    nodeRemoveRequest: () => undefined,
    nodeRemoveConfirm: () => undefined,
    nodeRemoveClose: () => undefined,
    [Symbol.dispose]: () => undefined,
};
