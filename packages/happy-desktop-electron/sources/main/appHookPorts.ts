import type { Hook, HookGroup, HookSubject } from "@slopus/happy-agent-hooks";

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
    "UsageLimitReset",
    "AttentionChanged",
    "AppClosing",
];
export type AppHookEventName = (typeof APP_HOOK_EVENTS)[number];

/** Something that happened: the window reported it, or the app is quitting. */
export type AppHookOccurrence = DesktopAppHookEvent | { readonly event: "AppClosing" };

/** An occurrence as hooks are told of it. Nothing past `appHookNotice` asks which event it is. */
export interface AppHookNotice {
    readonly event: AppHookEventName;
    /** What a matcher on this event tests. */
    readonly subject: HookSubject;
    /** What the hook reads. */
    readonly input: Readonly<Record<string, unknown>>;
    /** The part of it a one-line command can use without reading JSON, by variable name. */
    readonly variables?: Readonly<Record<string, string>>;
    /**
     * It reports a state rather than a moment: its hooks finish before the next state's start,
     * and a state replaced while it waits is never told.
     */
    readonly latestOnly?: true;
    /** The app is going away: nothing is told after it, and its hooks may outlive the app. */
    readonly outlivesApp?: true;
}

/** Port: the hooks one event has right now. Adapter: `AppHookFile`. */
export interface AppHookSource<Deliverable extends Hook> {
    groups(event: AppHookEventName): Promise<readonly HookGroup<Deliverable>[]>;
}

/** Port: tells one hook what happened. Adapter: `AppHookCommands`. */
export interface AppHookDelivery<Deliverable extends Hook> {
    /** Settles when the hook has ended. Never rejects: a hook that fails is only reported. */
    deliver(hook: Deliverable, notice: AppHookNotice): Promise<void>;
    /** Ends every hook still running, except ones told of a notice that outlives the app. */
    close(): void;
}
