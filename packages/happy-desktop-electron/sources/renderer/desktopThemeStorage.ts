import type { HermitThemeRecordStorage } from "happy-desktop-state";

const STORE = "theme";
const KEY = "active";

function storageError(error: DOMException | null): Error {
    return error?.name === "QuotaExceededError"
        ? new Error("There is not enough disk space for this theme.")
        : (error ?? new Error("Theme storage failed."));
}

function request<Value>(pending: IDBRequest<Value>): Promise<Value> {
    return new Promise((resolve, reject) => {
        pending.onsuccess = () => resolve(pending.result);
        pending.onerror = () => reject(storageError(pending.error));
    });
}

let queue: Promise<unknown> = Promise.resolve();

function serialized<Value>(task: () => Promise<Value>): Promise<Value> {
    const next = queue.then(task, task);
    queue = next.then(
        () => undefined,
        () => undefined,
    );
    return next;
}

async function transact<Value>(
    mode: IDBTransactionMode,
    run: (store: IDBObjectStore) => Promise<Value>,
): Promise<Value> {
    const opening = window.indexedDB.open("hermit-theme", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    const db = await request(opening);
    try {
        const tx = db.transaction(STORE, mode);
        const done = new Promise<void>((resolve, reject) => {
            const fail = () => reject(storageError(tx.error));
            tx.oncomplete = () => resolve();
            tx.onerror = fail;
            tx.onabort = fail;
        });
        const [value] = await Promise.all([run(tx.objectStore(STORE)), done]);
        return value;
    } finally {
        db.close();
    }
}

/** One serialized, atomic IndexedDB record holding the active custom theme JSON. */
export const desktopThemeStorage: HermitThemeRecordStorage = {
    get: () =>
        serialized(() => transact("readonly", (s) => request<string | undefined>(s.get(KEY)))),
    put: (json) =>
        serialized(() =>
            transact("readwrite", async (s) => {
                await request(s.put(json, KEY));
            }),
        ),
    remove: () =>
        serialized(() =>
            transact("readwrite", async (s) => {
                await request(s.delete(KEY));
            }),
        ),
};
