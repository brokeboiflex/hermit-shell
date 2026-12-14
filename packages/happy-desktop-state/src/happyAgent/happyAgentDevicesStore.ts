import {
    HappyAgentApiError,
    type HappyAgentClient,
    type LinkWant,
    type MeshLinkEndStatus,
    type MeshLinksPending,
    type MeshNode,
    type MeshNodeId,
    type MeshNodeListResponse,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { HappyAgentMeshLinkRefusal } from "./happyAgentMeshStore.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/** Platform identity for a computer or phone tile on the device map. */
export type HappyAgentDevicePlatform = "darwin" | "win32" | "linux" | "ios" | "android" | "other";

/** Connectivity status of a computer on the device map. */
export type HappyAgentDeviceMapStatus = "online" | "offline" | "unknown";

/** One computer tile derived from the mesh registry and peer/phone link facts. */
export interface HappyAgentDeviceComputerTile {
    readonly kind: "computer";
    /** Stable tile identity: the nodeId when configured, else the self sentinel. */
    readonly id: string;
    /** Peer-messaging nodeId, or `null` only for this computer before one is configured. */
    readonly nodeId: MeshNodeId | null;
    readonly self: boolean;
    readonly name: string;
    readonly platform: HappyAgentDevicePlatform;
    readonly status: HappyAgentDeviceMapStatus;
    readonly since: number | null;
    readonly wakeable: boolean;
    readonly removable: boolean;
    readonly fromSettingsFile: boolean;
    readonly directlyLinked: boolean;
    /** Display names of phones that reported this computer. */
    readonly reportedByPhones: readonly string[];
}

/** One phone tile deduplicated across all computer records by `phoneId`. */
export interface HappyAgentDevicePhoneTile {
    readonly kind: "phone";
    readonly id: string;
    readonly phoneId: string | null;
    /** The deviceId on this computer (`self`) if paired here, else `null`. */
    readonly selfDeviceId: string | null;
    readonly name: string;
    readonly platform: "ios" | "android" | "other";
    /** Computers this phone controls, by nodeId. */
    readonly computerNodeIds: readonly MeshNodeId[];
}

export type HappyAgentDeviceTile = HappyAgentDeviceComputerTile | HappyAgentDevicePhoneTile;

/** Authoritative pending pair change reported in node records. */
export interface HappyAgentDevicePendingChange {
    readonly want: LinkWant;
    readonly waitingFor: readonly MeshNodeId[];
}

/** One computer↔computer pair with active arrows or a durable pending change (`a < b`). */
export interface HappyAgentDeviceComputerLink {
    readonly kind: "computer";
    readonly key: string;
    readonly a: MeshNodeId;
    readonly b: MeshNodeId;
    readonly aControlsB: boolean;
    readonly bControlsA: boolean;
    readonly current: LinkWant;
    readonly pending: HappyAgentDevicePendingChange | null;
}

/** One phone → computer arrow (always one-way: phone controls computer). */
export interface HappyAgentDevicePhoneLink {
    readonly kind: "phone";
    readonly key: string;
    readonly phoneTileId: string;
    readonly computerNodeId: MeshNodeId;
    readonly removableHere: boolean;
    readonly selfDeviceId: string | null;
}

export type HappyAgentDeviceLink = HappyAgentDeviceComputerLink | HappyAgentDevicePhoneLink;

/** Client-tracked in-flight, failed, or out-of-reach link request for a canonical pair `(a, b)`. */
export type HappyAgentDeviceLinkRequestState =
    | {
          readonly kind: "pending";
          readonly a: MeshNodeId;
          readonly b: MeshNodeId;
          readonly want: LinkWant;
          readonly idempotencyKey: string;
      }
    | {
          readonly kind: "failed";
          readonly a: MeshNodeId;
          readonly b: MeshNodeId;
          readonly want: LinkWant;
          readonly idempotencyKey: string;
          readonly reason: HappyAgentMeshLinkRefusal;
          readonly message: string;
      }
    | {
          readonly kind: "outOfReach";
          readonly a: MeshNodeId;
          readonly b: MeshNodeId;
          readonly want: LinkWant;
          readonly endA: MeshLinkEndStatus;
          readonly endB: MeshLinkEndStatus;
      };

/** What this Happy Agent has said about its device map. */
export type HappyAgentDevicesRead =
    | { readonly kind: "loading" }
    /** Health does not report `capabilities.mesh`, or the route answered 404. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    | {
          readonly kind: "ready";
          readonly linkable: boolean;
          readonly self: HappyAgentDeviceComputerTile | null;
          /** Phones connected to self's computer group, in first-seen order. */
          readonly phones: readonly HappyAgentDevicePhoneTile[];
          /** Other computers in self's connected group, in first-seen order. */
          readonly computers: readonly HappyAgentDeviceComputerTile[];
          /** Known devices with no arrow to or from self's computer group, in first-seen order. */
          readonly unlinked: readonly HappyAgentDeviceTile[];
          /** Computer↔computer links (active or pending) among computers on the map. */
          readonly computerLinks: readonly HappyAgentDeviceComputerLink[];
          /** Phone→computer links for phones and computers on the map. */
          readonly phoneLinks: readonly HappyAgentDevicePhoneLink[];
          /** Computers this desktop has direct reach over (`self` + peers that let `self` control them). */
          readonly inReachNodeIds: readonly MeshNodeId[];
      };

export interface HappyAgentDevicesSnapshot {
    readonly map: HappyAgentDevicesRead;
    /** In-flight, failed, or out-of-reach link-change requests keyed by canonical pair key. */
    readonly requests: ReadonlyMap<string, HappyAgentDeviceLinkRequestState>;
}

/** Typed output events emitted synchronously by local actions on `HappyAgentDevicesStore`. */
export type HappyAgentDevicesOutput =
    | {
          readonly type: "linkWantRequested";
          readonly a: MeshNodeId;
          readonly b: MeshNodeId;
          readonly want: LinkWant;
          readonly idempotencyKey: string;
      }
    | {
          readonly type: "linkWantRetried";
          readonly a: MeshNodeId;
          readonly b: MeshNodeId;
          readonly want: LinkWant;
          readonly idempotencyKey: string;
      }
    | {
          readonly type: "linkWantDismissed";
          readonly a: MeshNodeId;
          readonly b: MeshNodeId;
      };

/** Preview of what requesting `want` for `(a, b)` from this desktop will do. */
export type HappyAgentDevicePairPreview =
    | { readonly kind: "unchanged" }
    | { readonly kind: "done" }
    | { readonly kind: "pending"; readonly waitingFor: readonly MeshNodeId[] }
    | { readonly kind: "settingsFile" }
    | {
          readonly kind: "outOfReach";
          /** Names of devices where this change can be made (paired phones or computers covering every changing end). */
          readonly actors: readonly string[];
      };

/**
 * Surface store for the Settings › Devices visual map.
 *
 * Reads `GET /v0/mesh/nodes` and follows `mesh.updated` while subscribed, deriving
 * tiles, arrows, pending changes, and outside-the-flow devices from the records'
 * `links`. Preserves first-seen order so existing tiles never jump when new devices
 * arrive. Retried `PUT /v0/mesh/links` requests reuse one idempotency key per attempt series.
 */
export interface HappyAgentDevicesStore {
    get(): HappyAgentDevicesSnapshot;
    subscribe(listener: () => void): () => void;
    /** Requests a desired control state for computer pair `(a, b)` via `PUT /v0/mesh/links`. */
    linkWantRequest(a: MeshNodeId, b: MeshNodeId, want: LinkWant): void;
    /**
     * Unlinks `nodeId` from every computer pair touching it, unlinking peer↔peer pairs
     * first and awaiting them before unlinking self↔peer so reach over `nodeId` is kept
     * while remote unlinks run.
     */
    deviceUnlinkAllRequest(nodeId: MeshNodeId): void;
    /** Retries the last failed change for `(a, b)` reusing the same idempotency key. */
    linkWantRetry(a: MeshNodeId, b: MeshNodeId): void;
    /** Clears a failed or out-of-reach notice for pair `(a, b)`. */
    linkWantDismiss(a: MeshNodeId, b: MeshNodeId): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentDevicesStoreDeps {
    readonly sync: HappyAgentSync;
    readonly client: Pick<HappyAgentClient, "getHealth" | "listMeshNodes" | "setMeshLinks">;
    readonly onOutput?: (output: HappyAgentDevicesOutput) => void;
}

const SELF_FALLBACK_ID = "__self__";
const UNSUPPORTED = Symbol("unsupported");
const NO_REQUESTS: ReadonlyMap<string, HappyAgentDeviceLinkRequestState> = new Map();

const INITIAL: HappyAgentDevicesSnapshot = {
    map: { kind: "loading" },
    requests: NO_REQUESTS,
};

const LINK_REFUSALS: readonly HappyAgentMeshLinkRefusal[] = [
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
];

function linkRefusalOf(reason: unknown): HappyAgentMeshLinkRefusal {
    return LINK_REFUSALS.find((known) => known === reason) ?? "other";
}

function linkErrorOf(error: unknown): {
    readonly reason: HappyAgentMeshLinkRefusal;
    readonly message: string;
} {
    const named = error instanceof HappyAgentApiError ? error.body?.["reason"] : undefined;
    return {
        reason: linkRefusalOf(named),
        message: happyAgentUserError(error).message,
    };
}

/** Canonical unordered pair key for two computer nodeIds (`a < b`). */
export function happyAgentDeviceLinkKey(a: MeshNodeId, b: MeshNodeId): string {
    return a < b ? `${a}\0${b}` : `${b}\0${a}`;
}

/** Reorders `(a, b, want)` into canonical `a < b` order, flipping directional `want` if swapped. */
export function happyAgentDeviceLinkCanonical(
    a: MeshNodeId,
    b: MeshNodeId,
    want: LinkWant,
): {
    readonly key: string;
    readonly a: MeshNodeId;
    readonly b: MeshNodeId;
    readonly want: LinkWant;
} {
    if (a < b) return { key: `${a}\0${b}`, a, b, want };
    const flipped: LinkWant =
        want === "aControlsB" ? "bControlsA" : want === "bControlsA" ? "aControlsB" : want;
    return { key: `${b}\0${a}`, a: b, b: a, want: flipped };
}

function platformNormalize(raw: string): HappyAgentDevicePlatform {
    switch (raw.toLowerCase()) {
        case "darwin":
        case "macos":
            return "darwin";
        case "win32":
        case "windows":
            return "win32";
        case "linux":
            return "linux";
        case "ios":
            return "ios";
        case "android":
            return "android";
        default:
            return "other";
    }
}

function phonePlatformNormalize(raw: string): "ios" | "android" | "other" {
    switch (raw.toLowerCase()) {
        case "ios":
            return "ios";
        case "android":
            return "android";
        default:
            return "other";
    }
}

function wantFromFlags(aControlsB: boolean, bControlsA: boolean): LinkWant {
    if (aControlsB && bControlsA) return "both";
    if (aControlsB) return "aControlsB";
    if (bControlsA) return "bControlsA";
    return "none";
}

interface MutableComputer {
    readonly id: string;
    readonly nodeId: MeshNodeId | null;
    readonly self: boolean;
    name: string;
    platform: HappyAgentDevicePlatform;
    status: HappyAgentDeviceMapStatus;
    since: number | null;
    wakeable: boolean;
    removable: boolean;
    fromSettingsFile: boolean;
    directlyLinked: boolean;
    readonly reportedByPhones: Set<string>;
}

interface MutablePhone {
    readonly id: string;
    phoneId: string | null;
    selfDeviceId: string | null;
    name: string;
    platform: "ios" | "android" | "other";
    readonly computerNodeIds: Set<MeshNodeId>;
}

/**
 * Pure derivation of the device map from a `GET /v0/mesh/nodes` registry snapshot.
 * Updates `firstSeenOrder` in place so previously seen devices keep their slots.
 */
export function happyAgentDeviceMapDerive(
    nodes: readonly MeshNode[],
    linkable: boolean,
    firstSeenOrder: Map<string, number>,
): Extract<HappyAgentDevicesRead, { kind: "ready" }> {
    const orderAssign = (id: string): number => {
        const existing = firstSeenOrder.get(id);
        if (existing !== undefined) return existing;
        const next = firstSeenOrder.size;
        firstSeenOrder.set(id, next);
        return next;
    };

    const selfNode = nodes.find((node) => node.self) ?? null;
    const selfId = selfNode?.nodeId ?? null;
    const nodesById = new Map<MeshNodeId, MeshNode>();
    for (const node of nodes) {
        if (node.nodeId !== null) nodesById.set(node.nodeId, node);
    }

    // 1. Collect computers from self, direct peers, peers' links, and phones' reports.
    const computers = new Map<string, MutableComputer>();
    const ensureComputer = (
        nodeId: MeshNodeId,
        hintName: string,
        hintPlatform: string,
    ): MutableComputer => {
        const existing = computers.get(nodeId);
        if (existing) {
            if (existing.name === nodeId && hintName !== "" && hintName !== nodeId)
                existing.name = hintName;
            if (existing.platform === "other" && hintPlatform !== "")
                existing.platform = platformNormalize(hintPlatform);
            return existing;
        }
        const created: MutableComputer = {
            id: nodeId,
            nodeId,
            self: false,
            name: hintName !== "" ? hintName : nodeId,
            platform: platformNormalize(hintPlatform),
            status: "unknown",
            since: null,
            wakeable: false,
            removable: false,
            fromSettingsFile: false,
            directlyLinked: false,
            reportedByPhones: new Set(),
        };
        computers.set(nodeId, created);
        return created;
    };

    if (selfNode !== null) {
        const id = selfNode.nodeId ?? SELF_FALLBACK_ID;
        computers.set(id, {
            id,
            nodeId: selfNode.nodeId,
            self: true,
            name: selfNode.record?.name ?? "This computer",
            platform: platformNormalize(selfNode.record?.platform ?? ""),
            status: "online",
            since: selfNode.since,
            wakeable: false,
            removable: false,
            fromSettingsFile: false,
            directlyLinked: false,
            reportedByPhones: new Set(),
        });
    }

    for (const node of nodes) {
        if (node.self || node.nodeId === null) continue;
        computers.set(node.nodeId, {
            id: node.nodeId,
            nodeId: node.nodeId,
            self: false,
            name: node.record?.name ?? node.nodeId,
            platform: platformNormalize(node.record?.platform ?? ""),
            status: node.online ? "online" : "offline",
            since: node.since,
            wakeable: node.wakeable,
            removable: node.removable === true,
            fromSettingsFile: node.source === "config",
            directlyLinked: true,
            reportedByPhones: new Set(),
        });
    }

    for (const node of nodes) {
        const links = node.record?.links;
        if (!links) continue;
        for (const peer of links.peers) {
            ensureComputer(peer.nodeId, peer.name, peer.platform);
        }
    }

    // 2. Deduplicate phones across all computer records using `phoneId` (and cross-referenced deviceIds).
    const deviceKeyToPhoneId = new Map<string, string>();
    for (const node of nodes) {
        const ownerId = node.nodeId ?? SELF_FALLBACK_ID;
        for (const phone of node.record?.links?.phones ?? []) {
            if (phone.phoneId === null) continue;
            deviceKeyToPhoneId.set(`${ownerId}\0${phone.deviceId}`, phone.phoneId);
            for (const comp of phone.computers) {
                deviceKeyToPhoneId.set(`${comp.nodeId}\0${comp.deviceId}`, phone.phoneId);
            }
        }
    }

    const phones = new Map<string, MutablePhone>();
    for (const node of nodes) {
        const ownerId = node.nodeId ?? SELF_FALLBACK_ID;
        const ownerNodeId = node.nodeId;
        for (const phone of node.record?.links?.phones ?? []) {
            const resolvedPhoneId =
                phone.phoneId ?? deviceKeyToPhoneId.get(`${ownerId}\0${phone.deviceId}`) ?? null;
            const tileId =
                resolvedPhoneId !== null
                    ? `phone:${resolvedPhoneId}`
                    : `phone-device:${ownerId}:${phone.deviceId}`;
            let entry = phones.get(tileId);
            if (!entry) {
                entry = {
                    id: tileId,
                    phoneId: resolvedPhoneId,
                    selfDeviceId: null,
                    name: phone.name || "Phone",
                    platform: phonePlatformNormalize(phone.platform),
                    computerNodeIds: new Set(),
                };
                phones.set(tileId, entry);
            }
            if (node.self) {
                entry.selfDeviceId = phone.deviceId;
                if (phone.name) entry.name = phone.name;
                entry.platform = phonePlatformNormalize(phone.platform);
            }
            if (ownerNodeId !== null) {
                entry.computerNodeIds.add(ownerNodeId);
            }
            for (const comp of phone.computers) {
                const compEntry = ensureComputer(comp.nodeId, comp.name, comp.platform);
                compEntry.reportedByPhones.add(entry.name);
                entry.computerNodeIds.add(comp.nodeId);
            }
        }
    }

    // 3. Collect pending changes (self's pending takes precedence over peers').
    const pendingByPair = new Map<
        string,
        {
            readonly a: MeshNodeId;
            readonly b: MeshNodeId;
            readonly pending: HappyAgentDevicePendingChange;
        }
    >();
    const addPending = (entries: readonly MeshLinksPending[], overwrite: boolean): void => {
        for (const entry of entries) {
            if (entry.a === entry.b) continue;
            const canonical = happyAgentDeviceLinkCanonical(entry.a, entry.b, entry.want);
            if (!overwrite && pendingByPair.has(canonical.key)) continue;
            pendingByPair.set(canonical.key, {
                a: canonical.a,
                b: canonical.b,
                pending: {
                    want: canonical.want,
                    waitingFor: [...entry.waitingFor],
                },
            });
            ensureComputer(canonical.a, canonical.a, "");
            ensureComputer(canonical.b, canonical.b, "");
        }
    };
    if (selfNode?.record?.links?.pending) addPending(selfNode.record.links.pending, true);
    for (const node of nodes) {
        if (node.self || !node.record?.links?.pending) continue;
        addPending(node.record.links.pending, false);
    }

    // 4. Derive directed computer→computer control flags and computer↔computer links.
    // `controls(source, target)` returns whether `source` controls `target`, or `null` if unknown.
    const controls = (source: MeshNodeId, target: MeshNodeId): boolean | null => {
        if (source === target) return false;
        if (target === selfId) {
            const peerNode = nodesById.get(source);
            if (peerNode && !peerNode.self) return peerNode.peerControlsThis ?? true;
            const selfPeer = selfNode?.record?.links?.peers.find((p) => p.nodeId === source);
            if (selfPeer) return selfPeer.peerControlsThis;
            return false;
        }
        const targetNode = nodesById.get(target);
        if (targetNode) {
            const targetLinks = targetNode.record?.links;
            if (targetLinks) {
                const entry = targetLinks.peers.find((p) => p.nodeId === source);
                return entry ? entry.peerControlsThis : false;
            }
            // Legacy peer without `links` in its record: if it is directly linked with self, default both ways.
            if (source === selfId && !targetNode.self) return true;
            return null;
        }
        return null;
    };

    const candidatePairs = new Map<string, readonly [MeshNodeId, MeshNodeId]>();
    const registerPair = (x: MeshNodeId, y: MeshNodeId): void => {
        if (x === y) return;
        const a = x < y ? x : y;
        const b = x < y ? y : x;
        candidatePairs.set(`${a}\0${b}`, [a, b]);
    };

    if (selfId !== null) {
        for (const node of nodes) {
            if (!node.self && node.nodeId !== null) registerPair(selfId, node.nodeId);
        }
    }
    for (const node of nodes) {
        if (node.nodeId === null) continue;
        for (const peer of node.record?.links?.peers ?? []) {
            registerPair(node.nodeId, peer.nodeId);
        }
    }
    for (const entry of pendingByPair.values()) {
        registerPair(entry.a, entry.b);
    }

    const allComputerLinks: HappyAgentDeviceComputerLink[] = [];
    for (const [key, [a, b]] of [...candidatePairs.entries()].sort(([k1], [k2]) =>
        k1 < k2 ? -1 : k1 > k2 ? 1 : 0,
    )) {
        const ab = controls(a, b);
        const ba = controls(b, a);
        const pendingEntry = pendingByPair.get(key)?.pending ?? null;
        // For a 2-hop peer whose own record isn't held here, if the known peer lists it,
        // treat the unknown reverse direction as true when the known direction is false so
        // an active 2-hop link isn't dropped as zero-arrow.
        const aControlsB = ab ?? (ba === false ? true : false);
        const bControlsA = ba ?? (ab === false ? true : false);
        const current = wantFromFlags(aControlsB, bControlsA);
        if (current === "none" && pendingEntry === null) continue;
        allComputerLinks.push({
            kind: "computer",
            key,
            a,
            b,
            aControlsB,
            bControlsA,
            current,
            pending: pendingEntry,
        });
    }

    // 5. Partition into connected group (self's computer component + phones pointing into it)
    //    vs outside-the-flow ("Not linked" strip).
    const connectedComputerIds = new Set<string>();
    const selfTileId = selfNode ? (selfNode.nodeId ?? SELF_FALLBACK_ID) : null;
    if (selfTileId !== null) {
        connectedComputerIds.add(selfTileId);
        if (selfId !== null) {
            const adjacency = new Map<MeshNodeId, Set<MeshNodeId>>();
            const addEdge = (u: MeshNodeId, v: MeshNodeId) => {
                let setU = adjacency.get(u);
                if (!setU) {
                    setU = new Set();
                    adjacency.set(u, setU);
                }
                setU.add(v);
            };
            for (const link of allComputerLinks) {
                const active = link.current !== "none" || link.pending !== null;
                if (!active) continue;
                addEdge(link.a, link.b);
                addEdge(link.b, link.a);
            }
            const queue: MeshNodeId[] = [selfId];
            while (queue.length > 0) {
                const current = queue.shift()!;
                for (const neighbor of adjacency.get(current) ?? []) {
                    if (connectedComputerIds.has(neighbor)) continue;
                    connectedComputerIds.add(neighbor);
                    queue.push(neighbor);
                }
            }
        }
    }

    // Direct reach: self + directly linked peers that let self control them.
    const inReachNodeIds: MeshNodeId[] = [];
    if (selfId !== null) {
        inReachNodeIds.push(selfId);
        for (const node of nodes) {
            if (node.self || node.nodeId === null) continue;
            if (controls(selfId, node.nodeId) === true) inReachNodeIds.push(node.nodeId);
        }
    }

    // Deterministic baseline order before assigning first-seen indices.
    const sortedComputers = [...computers.values()].sort((left, right) =>
        left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
    );
    const sortedPhones = [...phones.values()].sort((left, right) =>
        left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
    );
    for (const c of sortedComputers) orderAssign(c.id);
    for (const p of sortedPhones) orderAssign(p.id);

    const byFirstSeen = <T extends { readonly id: string }>(items: T[]): T[] =>
        items.sort((left, right) => orderAssign(left.id) - orderAssign(right.id));

    const toComputerTile = (c: MutableComputer): HappyAgentDeviceComputerTile => ({
        kind: "computer",
        id: c.id,
        nodeId: c.nodeId,
        self: c.self,
        name: c.name,
        platform: c.platform,
        status: c.status,
        since: c.since,
        wakeable: c.wakeable,
        removable: c.removable,
        fromSettingsFile: c.fromSettingsFile,
        directlyLinked: c.directlyLinked,
        reportedByPhones: [...c.reportedByPhones].sort(),
    });

    const toPhoneTile = (p: MutablePhone): HappyAgentDevicePhoneTile => ({
        kind: "phone",
        id: p.id,
        phoneId: p.phoneId,
        selfDeviceId: p.selfDeviceId,
        name: p.name,
        platform: p.platform,
        computerNodeIds: [...p.computerNodeIds].sort(),
    });

    let selfTile: HappyAgentDeviceComputerTile | null = null;
    const connectedComputers: HappyAgentDeviceComputerTile[] = [];
    const unlinkedDevices: HappyAgentDeviceTile[] = [];

    for (const comp of byFirstSeen([...computers.values()])) {
        const tile = toComputerTile(comp);
        if (comp.self) {
            selfTile = tile;
        } else if (connectedComputerIds.has(comp.id)) {
            connectedComputers.push(tile);
        } else {
            unlinkedDevices.push(tile);
        }
    }

    const connectedPhones: HappyAgentDevicePhoneTile[] = [];
    for (const phone of byFirstSeen([...phones.values()])) {
        const tile = toPhoneTile(phone);
        const connectedToGroup =
            phone.selfDeviceId !== null ||
            tile.computerNodeIds.some((cid) => connectedComputerIds.has(cid));
        if (connectedToGroup) connectedPhones.push(tile);
        else unlinkedDevices.push(tile);
    }

    const mapComputerLinks = allComputerLinks.filter(
        (link) =>
            (link.current !== "none" || link.pending !== null) &&
            connectedComputerIds.has(link.a) &&
            connectedComputerIds.has(link.b),
    );

    const phoneLinks: HappyAgentDevicePhoneLink[] = [];
    for (const phone of connectedPhones) {
        for (const compId of phone.computerNodeIds) {
            if (!connectedComputerIds.has(compId)) continue;
            const isSelfTarget = selfId !== null && compId === selfId;
            phoneLinks.push({
                kind: "phone",
                key: `${phone.id}\0${compId}`,
                phoneTileId: phone.id,
                computerNodeId: compId,
                removableHere: isSelfTarget && phone.selfDeviceId !== null,
                selfDeviceId: isSelfTarget ? phone.selfDeviceId : null,
            });
        }
        // If self has no nodeId configured yet, a phone paired with self still draws an arrow to self!
        if (selfId === null && selfTile !== null && phone.selfDeviceId !== null) {
            phoneLinks.push({
                kind: "phone",
                key: `${phone.id}\0${SELF_FALLBACK_ID}`,
                phoneTileId: phone.id,
                computerNodeId: SELF_FALLBACK_ID,
                removableHere: true,
                selfDeviceId: phone.selfDeviceId,
            });
        }
    }

    return {
        kind: "ready",
        linkable,
        self: selfTile,
        phones: connectedPhones,
        computers: connectedComputers,
        unlinked: unlinkedDevices,
        computerLinks: mapComputerLinks,
        phoneLinks,
        inReachNodeIds,
    };
}

/**
 * Predicts what requesting `want` for computer pair `(a, b)` from this desktop will do,
 * matching `PUT /v0/mesh/links` on the daemon:
 * - `"unchanged"` when `want` already equals the pair's current durable state (and cancels any pending change);
 * - `"done"` when every end that needs to change is in reach and online;
 * - `"pending"` when every end that needs to change is in reach, with `waitingFor` offline;
 * - `"outOfReach"` when an end that needs to change is outside this computer's reach, naming
 *   which paired phones or computers can make the change.
 */
export function happyAgentDevicePairPreview(
    map: Extract<HappyAgentDevicesRead, { kind: "ready" }>,
    a: MeshNodeId,
    b: MeshNodeId,
    want: LinkWant,
): HappyAgentDevicePairPreview {
    const canonical = happyAgentDeviceLinkCanonical(a, b, want);
    const { a: c1, b: c2, want: cWant } = canonical;
    const existing = map.computerLinks.find((link) => link.key === canonical.key);
    const current: LinkWant = existing?.current ?? "none";
    const currentAcontrolsB = existing?.aControlsB ?? false;
    const currentBcontrolsA = existing?.bControlsA ?? false;
    const selfId = map.self?.nodeId ?? null;
    const inReach = new Set(map.inReachNodeIds);

    const allComputers: readonly HappyAgentDeviceComputerTile[] = [
        ...(map.self ? [map.self] : []),
        ...map.computers,
        ...map.unlinked.filter(
            (tile): tile is HappyAgentDeviceComputerTile => tile.kind === "computer",
        ),
    ];
    const compById = new Map<string, HappyAgentDeviceComputerTile>();
    for (const c of allComputers) {
        if (c.nodeId !== null) compById.set(c.nodeId, c);
    }
    const online = (id: MeshNodeId): boolean =>
        id === selfId || compById.get(id)?.status === "online";

    const allPhones: readonly HappyAgentDevicePhoneTile[] = [
        ...map.phones,
        ...map.unlinked.filter((tile): tile is HappyAgentDevicePhoneTile => tile.kind === "phone"),
    ];
    const computerControls = (source: MeshNodeId, target: MeshNodeId): boolean => {
        if (source === target) return true;
        const [lA, lB] = source < target ? [source, target] : [target, source];
        const link = map.computerLinks.find((l) => l.a === lA && l.b === lB);
        if (!link) return false;
        return source === lA ? link.aControlsB : link.bControlsA;
    };
    const actorsFor = (changingIds: readonly MeshNodeId[]): readonly string[] => {
        if (changingIds.length === 0) return [];
        const names: string[] = [];
        const add = (name: string) => {
            if (!names.includes(name)) names.push(name);
        };
        // Only suggest phones paired with every end that changes.
        for (const phone of allPhones) {
            if (changingIds.every((id) => phone.computerNodeIds.includes(id))) {
                add(phone.name);
            }
        }
        // Only suggest computers (other than self) that cover every end that changes.
        for (const comp of allComputers) {
            if (comp.nodeId === null || comp.nodeId === selfId) continue;
            const compId = comp.nodeId;
            if (changingIds.every((id) => computerControls(compId, id))) {
                add(comp.name);
            }
        }
        return names;
    };

    const pending = existing?.pending ?? null;
    if (cWant === current && pending === null) return { kind: "unchanged" };
    if (cWant === current && pending !== null) return { kind: "done" };

    // Case 1: direct pair involving self.
    if (selfId !== null && (c1 === selfId || c2 === selfId)) {
        const peer = c1 === selfId ? c2 : c1;
        const peerComp = compById.get(peer);
        if (cWant === "none") {
            if (peerComp?.fromSettingsFile) {
                return { kind: "settingsFile" };
            }
            if (!online(peer)) {
                return { kind: "pending", waitingFor: [peer] };
            }
            return { kind: "done" };
        }
        // Not a direct peer yet: desktop cannot pair directly without a code or a phone.
        if (!peerComp?.directlyLinked) {
            return { kind: "outOfReach", actors: actorsFor([c1, c2]) };
        }
        const selfFirst = c1 === selfId;
        const wantSelfControlsPeer =
            cWant === "both" || (selfFirst ? cWant === "aControlsB" : cWant === "bControlsA");
        const wantPeerControlsSelf =
            cWant === "both" || (selfFirst ? cWant === "bControlsA" : cWant === "aControlsB");
        const currentSelfControlsPeer = selfFirst ? currentAcontrolsB : currentBcontrolsA;
        const currentPeerControlsSelf = selfFirst ? currentBcontrolsA : currentAcontrolsB;
        const peerNeedsChange = currentSelfControlsPeer !== wantSelfControlsPeer;
        const selfNeedsChange = currentPeerControlsSelf !== wantPeerControlsSelf;
        if (peerNeedsChange && !currentSelfControlsPeer) {
            const changingIds: MeshNodeId[] = [...(selfNeedsChange ? [selfId] : []), peer];
            return { kind: "outOfReach", actors: actorsFor(changingIds) };
        }
        if (peerNeedsChange && !online(peer)) {
            return { kind: "pending", waitingFor: [peer] };
        }
        return { kind: "done" };
    }

    // Case 2: remote pair (neither c1 nor c2 is self).
    const reach1 = inReach.has(c1);
    const reach2 = inReach.has(c2);
    const online1 = online(c1);
    const online2 = online(c2);

    if (cWant === "none") {
        if (!reach1 || !reach2) {
            return { kind: "outOfReach", actors: actorsFor([c1, c2]) };
        }
        const waitingFor: MeshNodeId[] = [...(!online1 ? [c1] : []), ...(!online2 ? [c2] : [])];
        if (waitingFor.length > 0) return { kind: "pending", waitingFor };
        return { kind: "done" };
    }

    if (current === "none") {
        if (!reach1 || !reach2) {
            return { kind: "outOfReach", actors: actorsFor([c1, c2]) };
        }
        const waitingFor = [...(!online1 ? [c1] : []), ...(!online2 ? [c2] : [])];
        if (waitingFor.length > 0) return { kind: "pending", waitingFor };
        return { kind: "done" };
    }

    const want2Controls1 = cWant === "both" || cWant === "bControlsA";
    const want1Controls2 = cWant === "both" || cWant === "aControlsB";
    const needs1 = currentBcontrolsA !== want2Controls1;
    const needs2 = currentAcontrolsB !== want1Controls2;
    const changingIds: MeshNodeId[] = [...(needs1 ? [c1] : []), ...(needs2 ? [c2] : [])];
    if ((needs1 && !reach1) || (needs2 && !reach2)) {
        return { kind: "outOfReach", actors: actorsFor(changingIds) };
    }
    const waitingFor: MeshNodeId[] = [
        ...(needs1 && !online1 ? [c1] : []),
        ...(needs2 && !online2 ? [c2] : []),
    ];
    if (waitingFor.length > 0) return { kind: "pending", waitingFor };
    return { kind: "done" };
}

/**
 * Creates the device-map surface store for one Happy Agent connection.
 *
 * The constructor opens nothing. The first subscriber reads `GET /v0/mesh/nodes`
 * and follows `mesh.updated`; the last subscriber leaving stops following and
 * clears settled client-side error banners.
 */
export function happyAgentDevicesStoreCreate(
    deps: HappyAgentDevicesStoreDeps,
): HappyAgentDevicesStore {
    const store = createStore<HappyAgentDevicesSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    const firstSeenOrder = new Map<string, number>();
    const requestGeneration = new Map<string, number>();
    let controller: AbortController | undefined;
    let disposed = false;
    let version: string | undefined;
    let linkable = false;

    const requestSet = (key: string, next: HappyAgentDeviceLinkRequestState | undefined): void => {
        const current = store.getState().requests;
        const updated = new Map(current);
        if (next === undefined) updated.delete(key);
        else updated.set(key, next);
        store.setState({ requests: updated.size === 0 ? NO_REQUESTS : updated });
    };

    const adopt = (response: MeshNodeListResponse): void => {
        if (disposed) return;
        if (version !== undefined && response.version <= version) return;
        version = response.version;
        const map = happyAgentDeviceMapDerive(response.nodes, linkable, firstSeenOrder);
        store.setState({ map });
    };

    const linkableAdopt = (next: boolean): void => {
        if (linkable === next) return;
        linkable = next;
        const current = store.getState().map;
        if (current.kind === "ready") {
            store.setState({ map: { ...current, linkable: next } });
        }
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
                        linkable: happyAgentHealthCapability(health, "meshPairing"),
                    };
                } catch (error) {
                    if (error instanceof HappyAgentApiError && error.status === 404)
                        return UNSUPPORTED;
                    throw error;
                }
            },
            (error) => {
                if (store.getState().map.kind !== "ready") {
                    store.setState({
                        map: {
                            kind: "read-failed",
                            message: happyAgentUserError(error).message,
                        },
                    });
                }
            },
        );
        if (signal.aborted || disposed) return;
        if (response === UNSUPPORTED) {
            version = undefined;
            linkable = false;
            store.setState({ map: { kind: "unsupported" }, requests: NO_REQUESTS });
            return;
        }
        linkableAdopt(response.linkable);
        adopt(response.registry);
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
                    version = undefined;
                    await read(active.signal);
                } else if (input.kind === "reconcile" || input.update.kind === "connected") {
                    await read(active.signal);
                } else if (
                    input.update.kind === "event" &&
                    input.update.event.type === "mesh.updated"
                ) {
                    adopt(input.update.event.payload);
                }
            } catch (error) {
                if (active.signal.aborted) return;
                if (store.getState().map.kind !== "ready") {
                    store.setState({
                        map: {
                            kind: "read-failed",
                            message: happyAgentUserError(error).message,
                        },
                    });
                }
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

    const submit = (
        a: MeshNodeId,
        b: MeshNodeId,
        want: LinkWant,
        idempotencyKey: string,
        key: string,
    ): Promise<void> => {
        const generation = (requestGeneration.get(key) ?? 0) + 1;
        requestGeneration.set(key, generation);
        requestSet(key, { kind: "pending", a, b, want, idempotencyKey });
        return deps.client.setMeshLinks({ a, b, want, idempotencyKey }).then(
            (response) => {
                if (disposed || requestGeneration.get(key) !== generation) return;
                if (response.failed !== null) {
                    requestSet(key, {
                        kind: "failed",
                        a,
                        b,
                        want,
                        idempotencyKey,
                        reason: linkRefusalOf(response.failed.reason),
                        message: response.failed.message,
                    });
                    return;
                }
                if (response.a === "outOfReach" || response.b === "outOfReach") {
                    requestSet(key, {
                        kind: "outOfReach",
                        a,
                        b,
                        want,
                        endA: response.a,
                        endB: response.b,
                    });
                    return;
                }
                // Done or durably pending on the daemon; the registry event carries the result.
                requestSet(key, undefined);
            },
            (error: unknown) => {
                if (disposed || requestGeneration.get(key) !== generation) return;
                const failure = linkErrorOf(error);
                requestSet(key, {
                    kind: "failed",
                    a,
                    b,
                    want,
                    idempotencyKey,
                    reason: failure.reason,
                    message: failure.message,
                });
            },
        );
    };

    const requestLink = (a: MeshNodeId, b: MeshNodeId, want: LinkWant): Promise<void> => {
        if (disposed || a === b) return Promise.resolve();
        const canonical = happyAgentDeviceLinkCanonical(a, b, want);
        const existing = store.getState().requests.get(canonical.key);
        if (existing?.kind === "pending" && existing.want === canonical.want) {
            return Promise.resolve();
        }
        const idempotencyKey =
            existing?.kind === "failed" && existing.want === canonical.want
                ? existing.idempotencyKey
                : globalThis.crypto.randomUUID();
        const done = submit(
            canonical.a,
            canonical.b,
            canonical.want,
            idempotencyKey,
            canonical.key,
        );
        deps.onOutput?.({
            type: "linkWantRequested",
            a: canonical.a,
            b: canonical.b,
            want: canonical.want,
            idempotencyKey,
        });
        return done;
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
                // Keep in-flight requests; drop settled banners nobody is viewing.
                const current = store.getState().requests;
                const kept = new Map([...current].filter(([, req]) => req.kind === "pending"));
                if (kept.size !== current.size) {
                    store.setState({ requests: kept.size === 0 ? NO_REQUESTS : kept });
                }
            };
        },
        linkWantRequest(a, b, want) {
            void requestLink(a, b, want);
        },
        deviceUnlinkAllRequest(nodeId) {
            if (disposed) return;
            const currentMap = store.getState().map;
            if (currentMap.kind !== "ready") return;
            const selfId = currentMap.self?.nodeId ?? null;
            const touching = currentMap.computerLinks.filter(
                (link) => link.a === nodeId || link.b === nodeId,
            );
            if (touching.length === 0) return;
            const peerToPeer = touching.filter(
                (link) => selfId === null || (link.a !== selfId && link.b !== selfId),
            );
            const selfToPeer = touching.filter(
                (link) => selfId !== null && (link.a === selfId || link.b === selfId),
            );
            void Promise.all(peerToPeer.map((link) => requestLink(link.a, link.b, "none"))).then(
                () => {
                    if (disposed) return;
                    for (const link of selfToPeer) {
                        void requestLink(link.a, link.b, "none");
                    }
                },
            );
        },
        linkWantRetry(a, b) {
            if (disposed || a === b) return;
            const key = happyAgentDeviceLinkKey(a, b);
            const existing = store.getState().requests.get(key);
            if (existing?.kind !== "failed") return;
            void submit(existing.a, existing.b, existing.want, existing.idempotencyKey, key);
            deps.onOutput?.({
                type: "linkWantRetried",
                a: existing.a,
                b: existing.b,
                want: existing.want,
                idempotencyKey: existing.idempotencyKey,
            });
        },
        linkWantDismiss(a, b) {
            if (disposed || a === b) return;
            const key = happyAgentDeviceLinkKey(a, b);
            const existing = store.getState().requests.get(key);
            if (existing === undefined || existing.kind === "pending") return;
            requestSet(key, undefined);
            deps.onOutput?.({
                type: "linkWantDismissed",
                a: existing.a,
                b: existing.b,
            });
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

/** A stand-in where this window has no Happy Agent connection to ask. */
export const happyAgentDevicesStoreNoop: HappyAgentDevicesStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    linkWantRequest: () => undefined,
    deviceUnlinkAllRequest: () => undefined,
    linkWantRetry: () => undefined,
    linkWantDismiss: () => undefined,
    [Symbol.dispose]: () => undefined,
};
