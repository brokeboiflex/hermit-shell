import {
    hermitThemeDataUrlBlob,
    parseHermitThemeDocument,
    validateHermitThemeDocument,
    type HermitThemeDocument,
} from "./hermitThemeDocument.js";

/** One atomic record on disk (IndexedDB) holding the full active theme JSON. */
export interface HermitThemeRecordStorage {
    get(): Promise<string | undefined>;
    put(json: string): Promise<void>;
    remove(): Promise<void>;
}

export interface HermitThemeSnapshot {
    readonly theme: HermitThemeDocument | null;
    /** Object URL for an active picture/video wallpaper, managed by the store. */
    readonly mediaUrl?: string;
}

export interface HermitThemeStore {
    get(): HermitThemeSnapshot;
    subscribe(listener: () => void): () => void;
    hydrate(): void;
    themeApply(document: HermitThemeDocument): Promise<void>;
    themeReset(): Promise<void>;
    [Symbol.dispose](): void;
}

const empty: HermitThemeSnapshot = Object.freeze({ theme: null });

function mediaUrlFor(theme: HermitThemeDocument | null): string | undefined {
    if (!theme || !("dataUrl" in theme.wallpaper)) return undefined;
    if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return undefined;
    return URL.createObjectURL(hermitThemeDataUrlBlob(theme.wallpaper.dataUrl));
}

function revokeDeferred(url: string | undefined): void {
    if (!url || typeof URL === "undefined" || typeof URL.revokeObjectURL !== "function") return;
    // Defer revocation past the current React commit so mounted elements never read a revoked URL.
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Owns one immutable in-memory custom theme selection. Construction performs no I/O. */
export function hermitThemeStoreCreate(
    record?: HermitThemeRecordStorage,
    onThemeSync?: (theme: HermitThemeDocument | null) => void,
): HermitThemeStore {
    let snapshot: HermitThemeSnapshot = empty;
    let generation = 0;
    let writing = 0;
    const listeners = new Set<() => void>();

    const publish = (theme: HermitThemeDocument | null): void => {
        onThemeSync?.(theme);
        if (theme === null && snapshot === empty) return;
        const previousUrl = snapshot.mediaUrl;
        let mediaUrl: string | undefined;
        try {
            mediaUrl = mediaUrlFor(theme);
        } catch {
            // Corrupt media falls back to no wallpaper art rather than crashing startup.
        }
        snapshot =
            theme === null ? empty : Object.freeze({ theme, ...(mediaUrl ? { mediaUrl } : {}) });
        for (const listener of listeners) listener();
        revokeDeferred(previousUrl);
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        hydrate() {
            if (!record || writing > 0) return;
            const current = ++generation;
            void record.get().then(
                (raw) => {
                    if (current !== generation || writing > 0) return;
                    if (!raw) {
                        publish(null);
                        return;
                    }
                    try {
                        publish(parseHermitThemeDocument(raw));
                    } catch {
                        // Corrupt stored data must never break startup or leave stale prepaint colors.
                        publish(null);
                    }
                },
                () => {
                    if (current === generation && writing === 0) publish(null);
                },
            );
        },
        async themeApply(document) {
            const next = validateHermitThemeDocument(document);
            const json = JSON.stringify(next);
            const current = ++generation;
            writing += 1;
            try {
                await record?.put(json);
                if (current !== generation)
                    throw new Error("Another theme change replaced this one.");
                publish(next);
            } finally {
                writing -= 1;
            }
        },
        async themeReset() {
            const current = ++generation;
            writing += 1;
            try {
                await record?.remove();
                if (current !== generation) return;
                publish(null);
            } finally {
                writing -= 1;
            }
        },
        [Symbol.dispose]() {
            const url = snapshot.mediaUrl;
            snapshot = empty;
            listeners.clear();
            revokeDeferred(url);
        },
    };
}
