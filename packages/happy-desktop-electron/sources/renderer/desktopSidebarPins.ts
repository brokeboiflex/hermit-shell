import type {
    HappyAgentSidebarPinsDocument,
    HappyAgentSidebarPinsPersistence,
} from "happy-desktop-state";

const STORAGE_KEY = "happy.sidebar-pins.v1";

/** Confirmed per-owner pins and pending writes survive offline restarts. */
export function desktopSidebarPinsPersistence(): HappyAgentSidebarPinsPersistence {
    return {
        read() {
            try {
                const value = localStorage.getItem(STORAGE_KEY);
                return value ? (JSON.parse(value) as HappyAgentSidebarPinsDocument) : undefined;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(document));
            } catch {
                // Memory remains usable if the renderer cannot persist its queue.
            }
        },
    };
}
