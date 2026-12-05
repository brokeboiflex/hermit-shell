import {
    HappyAgentApiError,
    type BibleStatus,
    type HappyAgentClient,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { happyAgentUserError } from "./happyAgentSupport.js";
import type { HappyAgentTaskId } from "./happyAgentTypes.js";

const BIBLE_STATES = ["disconnected", "cloning", "syncing", "synced", "merging", "failed"] as const;

/**
 * Where the Bible stands on one computer. A state a newer Happy Agent names
 * that this build does not know reads as `syncing`, as the Happy Agent asks.
 */
export type HappyAgentBibleState = (typeof BIBLE_STATES)[number];

/** A file over 50 MB that stays out of the repository, relative to the Bible folder. */
export interface HappyAgentBibleSkippedFile {
    readonly path: string;
    readonly size: number;
}

/** The Bible as the Happy Agent last described it. */
export interface HappyAgentBibleStatus {
    /** The repository URL, or `null` when this computer has no Bible. */
    readonly remote: string | null;
    /** The Bible folder on this computer, whether or not it exists yet. */
    readonly path: string;
    readonly state: HappyAgentBibleState;
    /** The commit this copy is at, or `null` before it has one. */
    readonly head: string | null;
    /** When this copy last came to match the repository, in epoch milliseconds. */
    readonly syncedAt: number | null;
    /** One sentence a person can act on while `failed`. */
    readonly error: string | null;
    /** The task whose agent is merging, while `merging`. */
    readonly mergeTaskId: HappyAgentTaskId | null;
    readonly skipped: readonly HappyAgentBibleSkippedFile[];
    readonly updatedAt: number;
}

/** What this Happy Agent has said about its Bible. */
export type HappyAgentBibleRead =
    | { readonly kind: "loading" }
    /** Its health does not report `capabilities.bible`, or it lacks the route. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    | { readonly kind: "ready"; readonly status: HappyAgentBibleStatus };

/** Naming the repository this computer's Bible syncs with, or letting it go. */
export interface HappyAgentBibleRemote {
    /** The repository URL typed so far. It is handed to the Happy Agent as typed. */
    readonly draft: string;
    /** A connect or a disconnect on its way to the Happy Agent. */
    readonly pending: "connect" | "disconnect" | null;
    /** Why the last one was refused, in the Happy Agent's words. Editing clears it. */
    readonly error: string | null;
}

export interface HappyAgentBibleSnapshot {
    readonly bible: HappyAgentBibleRead;
    readonly remote: HappyAgentBibleRemote;
}

/**
 * One Happy Agent's Bible: the person's knowledge base, one git repository
 * the Happy Agent keeps in sync on this computer. This store holds where it
 * stands and connects or disconnects it; its files are the files store's.
 */
export interface HappyAgentBibleStore {
    get(): HappyAgentBibleSnapshot;
    subscribe(listener: () => void): () => void;
    /** The repository URL as it is typed. */
    remoteUpdate(value: string): void;
    /** Asks the Happy Agent to connect this computer to the typed repository. */
    remoteConnect(): void;
    /** Asks the Happy Agent to stop syncing. The folder and its files stay where they are. */
    remoteDisconnect(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentBibleStoreDeps {
    readonly sync: HappyAgentSync;
    readonly client: Pick<HappyAgentClient, "getHealth" | "getBible" | "connectBible">;
}

const REMOTE_IDLE: HappyAgentBibleRemote = { draft: "", pending: null, error: null };

const INITIAL: HappyAgentBibleSnapshot = { bible: { kind: "loading" }, remote: REMOTE_IDLE };

/** The Happy Agent has no Bible to read. */
const UNSUPPORTED = Symbol("unsupported");

/** The client's status as this build's closed contract. */
export function happyAgentBibleStatusProject(status: BibleStatus): HappyAgentBibleStatus {
    return {
        remote: status.remote,
        path: status.path,
        state: BIBLE_STATES.find((state) => state === status.state) ?? "syncing",
        head: status.head,
        syncedAt: status.syncedAt,
        error: status.error,
        mergeTaskId: status.mergeTaskId as HappyAgentTaskId | null,
        skipped: status.skipped.map(({ path, size }) => ({ path, size })),
        updatedAt: status.updatedAt,
    };
}

/**
 * Creates the Bible store for one Happy Agent connection.
 *
 * The constructor opens nothing. The first subscriber reads the status, when
 * the Happy Agent's health says it has a Bible, and follows `bible.updated`
 * after the connection's cursor; every response and event is the complete
 * status, and the one with the greater `updatedAt` wins. On a gap or a new
 * Happy Agent process the status is read again. Nothing here polls.
 */
export function happyAgentBibleStoreCreate(deps: HappyAgentBibleStoreDeps): HappyAgentBibleStore {
    const store = createStore<HappyAgentBibleSnapshot>()(() => INITIAL);
    const listeners = new Set<() => void>();
    let controller: AbortController | undefined;
    let disposed = false;
    /** A new Happy Agent process answers next, whose status replaces whatever is held. */
    let replaced = false;

    const remoteSet = (remote: HappyAgentBibleRemote): void => {
        store.setState({ remote });
    };

    /** The private writer: the Happy Agent's status, from a read, an event, or an answer. */
    const adopt = (next: BibleStatus): void => {
        if (disposed) return;
        const current = store.getState().bible;
        if (!replaced && current.kind === "ready" && next.updatedAt <= current.status.updatedAt)
            return;
        replaced = false;
        store.setState({ bible: { kind: "ready", status: happyAgentBibleStatusProject(next) } });
    };

    const read = async (signal: AbortSignal): Promise<void> => {
        const response = await happyAgentSyncRead(
            signal,
            async () => {
                const health = deps.sync.health() ?? (await deps.client.getHealth({ signal }));
                if (!happyAgentHealthCapability(health, "bible")) return UNSUPPORTED;
                try {
                    return (await deps.client.getBible({ signal })).bible;
                } catch (error) {
                    // One that advertises the Bible but lacks the route is the older Happy Agent it is.
                    if (error instanceof HappyAgentApiError && error.status === 404)
                        return UNSUPPORTED;
                    throw error;
                }
            },
            (error) => {
                // Keep what is already known; only a first read has nothing to show.
                if (store.getState().bible.kind !== "ready")
                    store.setState({
                        bible: { kind: "read-failed", message: happyAgentUserError(error).message },
                    });
            },
        );
        if (signal.aborted || disposed) return;
        if (response === UNSUPPORTED) {
            store.setState({ bible: { kind: "unsupported" } });
            return;
        }
        adopt(response);
    };

    const follow = async (active: AbortController): Promise<void> => {
        for await (const input of deps.sync.follow({
            signal: active.signal,
            events: ["bible.updated"],
        })) {
            if (active.signal.aborted) return;
            try {
                if (input.kind === "error") throw input.error;
                if (input.kind === "bootstrap") {
                    // A fresh Happy Agent process may tell time from a different start.
                    replaced = true;
                    await read(active.signal);
                } else if (input.kind === "reconcile") {
                    await read(active.signal);
                } else if (input.update.kind === "connected") {
                    await read(active.signal);
                } else if (
                    input.update.kind === "event" &&
                    input.update.event.type === "bible.updated"
                ) {
                    adopt(input.update.event.payload.bible);
                }
            } catch (error) {
                if (active.signal.aborted) return;
                if (store.getState().bible.kind !== "ready")
                    store.setState({
                        bible: { kind: "read-failed", message: happyAgentUserError(error).message },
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

    /** Sends one connect or disconnect; its answer is the status after the change. */
    const remoteSend = (remote: string | null, pending: "connect" | "disconnect"): void => {
        const current = store.getState().remote;
        remoteSet({ ...current, pending, error: null });
        void deps.client.connectBible({ remote }).then(
            (response) => {
                if (disposed) return;
                adopt(response.bible);
                const settled = store.getState().remote;
                // A connected repository is shown from the status, so the typed one is let go.
                remoteSet({
                    draft: pending === "connect" ? "" : settled.draft,
                    pending: null,
                    error: null,
                });
            },
            (error: unknown) => {
                if (disposed) return;
                remoteSet({
                    ...store.getState().remote,
                    pending: null,
                    error: happyAgentUserError(error).message,
                });
            },
        );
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
            };
        },
        remoteUpdate(value) {
            const current = store.getState().remote;
            if (disposed || current.pending !== null) return;
            if (current.draft === value && current.error === null) return;
            remoteSet({ draft: value, pending: null, error: null });
        },
        remoteConnect() {
            const { bible, remote } = store.getState();
            if (disposed || remote.pending !== null || bible.kind !== "ready") return;
            // Emptiness is all that is checked here: what a repository URL is, the Happy Agent says.
            const value = remote.draft.trim();
            if (value === "") return;
            remoteSend(value, "connect");
        },
        remoteDisconnect() {
            const { bible, remote } = store.getState();
            if (disposed || remote.pending !== null || bible.kind !== "ready") return;
            if (bible.status.remote === null) return;
            remoteSend(null, "disconnect");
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
export const happyAgentBibleStoreNoop: HappyAgentBibleStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    remoteUpdate: () => undefined,
    remoteConnect: () => undefined,
    remoteDisconnect: () => undefined,
    [Symbol.dispose]: () => undefined,
};
