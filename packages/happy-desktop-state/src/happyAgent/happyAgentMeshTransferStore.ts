import {
    HappyAgentApiError,
    type HappyAgentClient,
    type MeshTransfer,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

/** One file transfer between this computer and another, as the Happy Agent last described it. */
export type HappyAgentMeshTransfer = MeshTransfer;

/** The ID a transfer is known by on both of its computers. */
export type HappyAgentMeshTransferId = MeshTransfer["id"];

/** What this Happy Agent has said about file transfers. */
export type HappyAgentMeshTransfersRead =
    | { readonly kind: "loading" }
    /** Its health does not report `capabilities.meshTransfers`, or it lacks the route. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    | {
          readonly kind: "ready";
          /**
           * Transfers that can still move, newest first, then the most recent
           * ones that ended, latest first.
           */
          readonly transfers: readonly HappyAgentMeshTransfer[];
      };

/** The last Cancel asked of one transfer. */
export type HappyAgentMeshTransferCancel =
    | { readonly kind: "pending" }
    /** The request was refused or never arrived; the transfer is as the list says. */
    | { readonly kind: "failed"; readonly message: string };

export interface HappyAgentMeshTransferSnapshot {
    readonly transfers: HappyAgentMeshTransfersRead;
    /** Only a transfer with a Cancel on its way, or one that was refused, has an entry. */
    readonly cancels: ReadonlyMap<HappyAgentMeshTransferId, HappyAgentMeshTransferCancel>;
}

/**
 * The file transfers between this computer and the ones linked with it. They
 * are started by agents; this store only follows them, and stops one.
 */
export interface HappyAgentMeshTransferStore {
    get(): HappyAgentMeshTransferSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Asks the Happy Agent to stop a transfer that is still moving. Files
     * already written stay. The transfer ends when the Happy Agent says so.
     */
    transferCancel(transferId: HappyAgentMeshTransferId): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentMeshTransferStoreDeps {
    readonly sync: HappyAgentSync;
    readonly client: Pick<
        HappyAgentClient,
        "getHealth" | "listMeshTransfers" | "cancelMeshTransfer"
    >;
}

/** Finished transfers kept for the list; older ones fall off. */
export const HAPPY_AGENT_MESH_TRANSFERS_RECENT = 10;

const NO_CANCELS: ReadonlyMap<HappyAgentMeshTransferId, HappyAgentMeshTransferCancel> = new Map();

const INITIAL: HappyAgentMeshTransferSnapshot = {
    transfers: { kind: "loading" },
    cancels: NO_CANCELS,
};

/** The Happy Agent has no transfers to read. */
const UNSUPPORTED = Symbol("unsupported");

/** A transfer has ended exactly when it has a finish time. */
function ended(transfer: HappyAgentMeshTransfer): boolean {
    return transfer.finishedAt !== null;
}

/** Active ones first, newest first; then the latest finished ones, within the cap. */
function ordered(transfers: readonly HappyAgentMeshTransfer[]): readonly HappyAgentMeshTransfer[] {
    const active = transfers
        .filter((transfer) => !ended(transfer))
        .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1));
    const recent = transfers
        .filter(ended)
        .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0) || (a.id < b.id ? -1 : 1))
        .slice(0, HAPPY_AGENT_MESH_TRANSFERS_RECENT);
    return [...active, ...recent];
}

/**
 * Takes `next` over `previous`, keeping the one with the greater `updatedAt`
 * per ID, and the earlier object when nothing changed so a row's identity holds.
 */
function adopt(
    previous: readonly HappyAgentMeshTransfer[],
    next: readonly HappyAgentMeshTransfer[],
): readonly HappyAgentMeshTransfer[] {
    const known = new Map(previous.map((transfer) => [transfer.id, transfer]));
    const merged = ordered(
        next.map((transfer) => {
            const before = known.get(transfer.id);
            return before !== undefined && before.updatedAt >= transfer.updatedAt
                ? before
                : transfer;
        }),
    );
    const same =
        merged.length === previous.length &&
        merged.every((transfer, index) => transfer === previous[index]);
    return same ? previous : merged;
}

/**
 * Creates the file transfer store for one Happy Agent connection.
 *
 * The constructor opens nothing. The first subscriber reads the list, when the
 * Happy Agent's health says it keeps one, and follows `mesh.transfer.updated`,
 * each event being one transfer's whole record. Nothing here polls. The last
 * subscriber leaving lets go of Cancel refusals, since nothing is left to show them.
 */
export function happyAgentMeshTransferStoreCreate(
    deps: HappyAgentMeshTransferStoreDeps,
): HappyAgentMeshTransferStore {
    const store = createStore<HappyAgentMeshTransferSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    let controller: AbortController | undefined;
    let disposed = false;

    const listOf = (): readonly HappyAgentMeshTransfer[] => {
        const { transfers } = store.getState();
        return transfers.kind === "ready" ? transfers.transfers : [];
    };

    /** Cancels that still have something to say: on their way, or refused for a transfer still moving. */
    const cancelsKeep = (
        transfers: readonly HappyAgentMeshTransfer[],
    ): ReadonlyMap<HappyAgentMeshTransferId, HappyAgentMeshTransferCancel> => {
        const current = store.getState().cancels;
        const kept = new Map(
            [...current].filter(([id, cancel]) => {
                if (cancel.kind === "pending") return true;
                const transfer = transfers.find((candidate) => candidate.id === id);
                return transfer !== undefined && !ended(transfer);
            }),
        );
        if (kept.size === current.size) return current;
        return kept.size === 0 ? NO_CANCELS : kept;
    };

    /** The private writer for records the Happy Agent sent: a list read, an event, or a Cancel's answer. */
    const transfersAdopt = (next: readonly HappyAgentMeshTransfer[], replace: boolean): void => {
        if (disposed) return;
        const previous = listOf();
        // An event or answer is one record among the ones already known.
        const incoming = replace
            ? next
            : [
                  ...previous.filter((transfer) => !next.some((one) => one.id === transfer.id)),
                  ...next,
              ];
        const transfers = adopt(previous, incoming);
        const cancels = cancelsKeep(transfers);
        const current = store.getState();
        if (
            current.transfers.kind === "ready" &&
            current.transfers.transfers === transfers &&
            current.cancels === cancels
        )
            return;
        store.setState({ transfers: { kind: "ready", transfers }, cancels });
    };

    const read = async (signal: AbortSignal): Promise<void> => {
        const response = await happyAgentSyncRead(
            signal,
            async () => {
                const health = deps.sync.health() ?? (await deps.client.getHealth({ signal }));
                if (!happyAgentHealthCapability(health, "meshTransfers")) return UNSUPPORTED;
                try {
                    return await deps.client.listMeshTransfers({ signal });
                } catch (error) {
                    // One that advertises transfers but lacks the route is the
                    // older Happy Agent it effectively is.
                    if (error instanceof HappyAgentApiError && error.status === 404)
                        return UNSUPPORTED;
                    throw error;
                }
            },
            (error) => {
                // Keep what is already known; only a first read has nothing to show.
                if (store.getState().transfers.kind !== "ready")
                    store.setState({
                        transfers: {
                            kind: "read-failed",
                            message: happyAgentUserError(error).message,
                        },
                    });
            },
        );
        if (signal.aborted || disposed) return;
        if (response === UNSUPPORTED) {
            store.setState({ transfers: { kind: "unsupported" }, cancels: NO_CANCELS });
            return;
        }
        transfersAdopt(response.transfers, true);
    };

    const follow = async (active: AbortController): Promise<void> => {
        for await (const input of deps.sync.follow({
            signal: active.signal,
            events: ["mesh.transfer.updated"],
        })) {
            if (active.signal.aborted) return;
            try {
                if (input.kind === "error") throw input.error;
                if (
                    input.kind === "bootstrap" ||
                    input.kind === "reconcile" ||
                    (input.kind === "update" && input.update.kind === "connected")
                ) {
                    await read(active.signal);
                } else if (
                    input.update.kind === "event" &&
                    input.update.event.type === "mesh.transfer.updated"
                ) {
                    // Until the list is read, it will carry this transfer.
                    if (store.getState().transfers.kind === "ready")
                        transfersAdopt([input.update.event.payload.transfer], false);
                }
            } catch (error) {
                if (active.signal.aborted) return;
                if (store.getState().transfers.kind !== "ready")
                    store.setState({
                        transfers: {
                            kind: "read-failed",
                            message: happyAgentUserError(error).message,
                        },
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

    const cancelSet = (
        transferId: HappyAgentMeshTransferId,
        cancel: HappyAgentMeshTransferCancel | undefined,
    ): void => {
        const cancels = new Map(store.getState().cancels);
        if (cancel === undefined) cancels.delete(transferId);
        else cancels.set(transferId, cancel);
        store.setState({ cancels: cancels.size === 0 ? NO_CANCELS : cancels });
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
                // A refusal is for a surface that is no longer there; one on its way is not stopped.
                const current = store.getState().cancels;
                const pending = new Map(
                    [...current].filter(([, cancel]) => cancel.kind === "pending"),
                );
                if (pending.size !== current.size)
                    store.setState({ cancels: pending.size === 0 ? NO_CANCELS : pending });
            };
        },
        transferCancel(transferId) {
            if (disposed || store.getState().cancels.get(transferId)?.kind === "pending") return;
            // Only a transfer the list says can still move has anything to stop.
            const transfer = listOf().find((candidate) => candidate.id === transferId);
            if (transfer === undefined || ended(transfer)) return;
            cancelSet(transferId, { kind: "pending" });
            deps.client.cancelMeshTransfer(transferId).then(
                (response) => {
                    if (disposed) return;
                    // The answer is the transfer's record; it may be the one that ends it.
                    transfersAdopt([response.transfer], false);
                    const answered = store.getState().cancels.get(transferId);
                    if (answered?.kind === "pending") cancelSet(transferId, undefined);
                },
                (error: unknown) => {
                    if (disposed || store.getState().cancels.get(transferId)?.kind !== "pending")
                        return;
                    cancelSet(
                        transferId,
                        listeners.size === 0
                            ? undefined
                            : { kind: "failed", message: happyAgentUserError(error).message },
                    );
                },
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
export const happyAgentMeshTransferStoreNoop: HappyAgentMeshTransferStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    transferCancel: () => undefined,
    [Symbol.dispose]: () => undefined,
};
