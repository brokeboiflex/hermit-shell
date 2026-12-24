import type { DesktopAppHookEvent } from "../shared/desktopContract";
import type { AppHook, AppHookDelivery, AppHookEventName, AppHookSource } from "./appHookPorts";

/**
 * Runs the person's app hooks: commands in `~/.happy/desktop/hooks.json`, in the shape Claude
 * Code and Codex use for agent hooks, fired by what happens in this window — a conversation
 * opened, an agent starting, asking, or finishing on any connected computer, and the one
 * attention state a status light shows. They run on this computer, where the person sits,
 * whichever computer the agent works on.
 *
 * The window only reports events; the commands come from a file only the shell reads, so a
 * window can never choose what runs. Hooks observe and decide nothing, so nothing waits for
 * them. This class only decides which hooks an event runs and in what order.
 */
export class AppHooksRunner<Deliverable extends AppHook> {
    readonly #source: AppHookSource<Deliverable>;
    readonly #delivery: AppHookDelivery<Deliverable>;
    readonly #report: (message: string) => void;
    /**
     * Attention changes run one state at a time, and only the newest state waits behind the one
     * running: every hook of a state finishes before the next state's hooks start, so a slow
     * "asking" command can never land after the "idle" that replaced it.
     */
    #attentionRunning = false;
    #attentionNext: DesktopAppHookEvent | undefined;
    #closed = false;

    constructor(
        source: AppHookSource<Deliverable>,
        delivery: AppHookDelivery<Deliverable>,
        report: (message: string) => void,
    ) {
        this.#source = source;
        this.#delivery = delivery;
        this.#report = report;
    }

    /** Runs every hook the event matches. Returns at once; failures are only reported. */
    fire(event: DesktopAppHookEvent): void {
        void this.#fire(event).catch((error: unknown) =>
            this.#report(`App hooks for ${event.event} failed: ${String(error)}`),
        );
    }

    /**
     * Tells the hooks the window is going away, so a light set to "asking" does not outlive the
     * app. Runs detached: the shell is quitting and cannot wait for it.
     */
    async closing(): Promise<void> {
        for (const hook of await this.#matching("AppClosing", ["closed"]))
            this.#delivery.deliverClosing(hook);
    }

    /** Runs nothing more for the window, and ends every hook still running. */
    close(): void {
        this.#closed = true;
        this.#delivery.close();
    }

    async #fire(event: DesktopAppHookEvent): Promise<void> {
        if (event.event !== "AttentionChanged") {
            await this.#deliver(event, false);
            return;
        }
        this.#attentionNext = event;
        if (this.#attentionRunning) return;
        this.#attentionRunning = true;
        try {
            while (this.#attentionNext !== undefined) {
                const current: DesktopAppHookEvent = this.#attentionNext;
                this.#attentionNext = undefined;
                await this.#deliver(current, true);
            }
        } finally {
            this.#attentionRunning = false;
        }
    }

    async #deliver(event: DesktopAppHookEvent, wait: boolean): Promise<void> {
        const hooks = await this.#matching(event.event, matchValuesOf(event));
        // Closing may have come while the hooks were read; nothing would end one started now.
        if (this.#closed) return;
        const delivered = Promise.all(hooks.map((hook) => this.#delivery.deliver(hook, event)));
        if (wait) await delivered;
    }

    /** The event's hooks with a matcher any of the values satisfies, each once. */
    async #matching(
        name: AppHookEventName,
        values: readonly string[],
    ): Promise<readonly Deliverable[]> {
        const hooks = new Map<string, Deliverable>();
        for (const group of await this.#source.groups(name)) {
            if (!matcherMatches(group.matcher, values)) continue;
            for (const hook of group.hooks) if (!hooks.has(hook.id)) hooks.set(hook.id, hook);
        }
        return [...hooks.values()];
    }
}

/** What a matcher on this event tests; a hook runs when any of them matches. */
function matchValuesOf(event: DesktopAppHookEvent): readonly string[] {
    switch (event.event) {
        case "AttentionChanged":
            return [event.state];
        case "AgentAsked":
            return [event.ask];
        case "AgentFinished":
            return event.outcome === "failed" && event.failure !== undefined
                ? [event.outcome, event.failure.happy_failure_kind]
                : [event.outcome];
        default:
            return [event.conversation.computer];
    }
}

/**
 * Claude Code's and Codex's matcher rules: an exact list, or an unanchored expression. Any value
 * may match, except that an expression that starts by excluding one (`^(?!failed)`) must pass on
 * all of them: a run that failed for `usage_limit` is still a failed run.
 */
function matcherMatches(matcher: string | undefined, values: readonly string[]): boolean {
    if (matcher === undefined) return true;
    const pattern = matcher.trim();
    if (pattern === "" || pattern === "*") return true;
    if (/^[A-Za-z0-9_\- |,]+$/.test(pattern)) {
        const names = pattern.split(/[|,]/).map((name) => name.trim());
        return values.some((value) => names.includes(value));
    }
    try {
        const expression = new RegExp(pattern);
        return /^\^?\(\?!/.test(pattern)
            ? values.every((value) => expression.test(value))
            : values.some((value) => expression.test(value));
    } catch {
        return false;
    }
}
