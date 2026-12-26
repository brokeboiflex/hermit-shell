import { hooksSelect, type Hook } from "@slopus/happy-agent-hooks";

import { appHookNotice } from "./appHookNotice";
import type {
    AppHookDelivery,
    AppHookEventName,
    AppHookNotice,
    AppHookOccurrence,
    AppHookSource,
} from "./appHookPorts";

/** Hooks running at once; a burst beyond this is dropped rather than queued forever. */
const MAX_RUNNING = 16;

/** How long a quitting app waits for its last hooks: Windows ends them with the app. */
const LAST_WORD_MS = 2_000;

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
export class AppHooksRunner<Deliverable extends Hook> {
    readonly #source: AppHookSource<Deliverable>;
    readonly #delivery: AppHookDelivery<Deliverable>;
    readonly #report: (message: string) => void;
    /** For each `latestOnly` event being told now, the newest notice waiting behind it. */
    readonly #waiting = new Map<AppHookEventName, AppHookNotice | undefined>();
    #running = 0;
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

    /**
     * Runs every hook the event matches; failures are only reported. A quitting app can wait for
     * this: it settles once the hooks of its last event are done, or have had their moment.
     */
    async fire(occurrence: AppHookOccurrence): Promise<void> {
        const notice = appHookNotice(occurrence);
        // A slow command of an earlier event must not land after the app's last word.
        if (notice.outlivesApp === true) this.close();
        try {
            if (notice.latestOnly === true) await this.#tellLatest(notice);
            else {
                const { ended } = await this.#start(notice);
                if (notice.outlivesApp === true)
                    await Promise.race([
                        ended,
                        new Promise((resolve) => setTimeout(resolve, LAST_WORD_MS)),
                    ]);
            }
        } catch (error) {
            this.#report(`App hooks for ${notice.event} failed: ${String(error)}`);
        }
    }

    /** Runs nothing more, and ends every hook still running that may not outlive the app. */
    close(): void {
        this.#closed = true;
        this.#delivery.close();
    }

    /**
     * A slow command of one state can never land after the state that replaced it, unless it put
     * itself in the background, where nothing waits for it.
     */
    async #tellLatest(notice: AppHookNotice): Promise<void> {
        const telling = this.#waiting.has(notice.event);
        this.#waiting.set(notice.event, notice);
        if (telling) return;
        try {
            for (;;) {
                const next = this.#waiting.get(notice.event);
                if (next === undefined) return;
                this.#waiting.set(notice.event, undefined);
                const { ended } = await this.#start(next);
                await ended;
            }
        } finally {
            this.#waiting.delete(notice.event);
        }
    }

    /** Starts the notice's hooks. `ended` settles when they are done. */
    async #start(notice: AppHookNotice): Promise<{ readonly ended: Promise<unknown> }> {
        const hooks = hooksSelect(await this.#source.groups(notice.event), notice.subject);
        // Closing may have come while the hooks were read; nothing would end one started now.
        if (this.#closed && notice.outlivesApp !== true) return { ended: Promise.resolve() };
        return {
            ended: Promise.all(hooks.map((hook) => this.#deliver(hook, notice))),
        };
    }

    async #deliver(hook: Deliverable, notice: AppHookNotice): Promise<void> {
        if (this.#running >= MAX_RUNNING && notice.outlivesApp !== true) {
            this.#report(
                `A hook for ${notice.event} was skipped: ${String(MAX_RUNNING)} are still running.`,
            );
            return;
        }
        this.#running += 1;
        try {
            await this.#delivery.deliver(hook, notice);
        } finally {
            this.#running -= 1;
        }
    }
}
