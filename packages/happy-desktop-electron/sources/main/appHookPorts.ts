import type { DesktopAppHookEvent, DesktopAppHookEventName } from "../shared/desktopContract";

/**
 * The two sides `AppHooksRunner` works between: where the person's hooks are written down, and
 * how one is run. `main.ts` joins the adapters.
 */

export const APP_HOOK_EVENTS: readonly (DesktopAppHookEventName | "AppClosing")[] = [
    "ChatOpened",
    "AgentStarted",
    "AgentAsked",
    "AgentFinished",
    "AttentionChanged",
    "AppClosing",
];
export type AppHookEventName = (typeof APP_HOOK_EVENTS)[number];

/** What a hook is told: something the window reported, or that the app is quitting. */
export type AppHookOccurrence = DesktopAppHookEvent | { readonly event: "AppClosing" };

/** One hook as the runner knows it. How it runs is between the source and the delivery. */
export interface AppHook {
    /** The same hook written twice has the same ID, and runs once. */
    readonly id: string;
}

export interface AppHookGroup<Deliverable extends AppHook> {
    readonly matcher: string | undefined;
    readonly hooks: readonly Deliverable[];
}

/** Port: the hooks one event has right now. Adapter: `AppHookFile`. */
export interface AppHookSource<Deliverable extends AppHook> {
    groups(event: AppHookEventName): Promise<readonly AppHookGroup<Deliverable>[]>;
}

/** Port: tells one hook what happened. Adapter: `AppHookCommands`. */
export interface AppHookDelivery<Deliverable extends AppHook> {
    /** Settles when the hook has ended. Never rejects: a hook that fails is only reported. */
    deliver(hook: Deliverable, occurrence: AppHookOccurrence): Promise<void>;
    /** Tells a hook the app is quitting: it may outlive the app, and nothing waits for it. */
    deliverClosing(hook: Deliverable): void;
    /** Ends every hook still running, except ones told of the closing. */
    close(): void;
}
