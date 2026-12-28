import type { UsageDisplayPersistence } from "happy-desktop-state";

const USAGE_DISPLAY_KEY = "happy.usage-display.v1";

/** How usage is shown, kept in this window's own storage. */
export function desktopUsageDisplayPersistence(): UsageDisplayPersistence {
    return {
        read() {
            try {
                return JSON.parse(localStorage.getItem(USAGE_DISPLAY_KEY) ?? "null") as unknown;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(USAGE_DISPLAY_KEY, JSON.stringify(document));
            } catch {
                // A storage-denied renderer keeps the choice for this window's lifetime.
            }
        },
    };
}
