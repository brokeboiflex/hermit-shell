import { createContext } from "react";

/**
 * True inside a stock shadcn `Sidebar` that a shell has already put under a
 * `SidebarProvider` (AppShell does). The navigation column then renders only
 * its header, content and footer into it; outside one, it brings its own
 * provider and stock `Sidebar`, so a Blueprint specimen or a test can mount it
 * alone.
 */
export const SidebarRegionContext = createContext(false);
