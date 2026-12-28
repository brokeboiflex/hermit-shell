import { hookFailureFields } from "@slopus/happy-agent-hooks";
import {
    happyAgentBotSubtasks,
    type ConversationSummary,
    type HappyAgentActivity,
    type HappyAgentAttentionStore,
    type HappyAgentQuestionCreated,
    type HappyAgentRunOutcome,
    type HappyAgentSidebarPinsStore,
    type ProjectsVisibilityStore,
    type MessageFailure,
} from "happy-desktop-state";

import type {
    DesktopAppHookConversation,
    DesktopAppHookEvent,
    DesktopAttentionState,
} from "../shared/desktopContract";
import type {
    HappyAgentDirectoryEntry,
    HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";
import { happyAgentNotifyingConversations } from "./happyAgentListed";
import type { UsageLimitReset } from "./usageLimitResets";

/**
 * How long the attention state must hold before it is reported. Connections come up one by
 * one and a run's first events arrive together, so a light set on every intermediate state
 * would flicker; a state that lasts this long is the one the person would see.
 */
const ATTENTION_SETTLE_MS = 300;

export interface AppHooksSources {
    readonly directory: HappyAgentDirectoryStore;
    readonly projectsVisibility: ProjectsVisibilityStore;
    readonly attention: HappyAgentAttentionStore;
    readonly sidebarPins: HappyAgentSidebarPinsStore;
    readonly fire: (event: DesktopAppHookEvent) => void;
}

/**
 * Turns what the window already learns — a run starting or finishing, a question arriving, the
 * person opening a conversation, a spent usage limit starting over, and the activity of everything
 * listed — into the events the person's app hooks react to. It speaks for the same conversations
 * the Dock badge and the completion chime do, so a muted or hidden bot never lights anything; a
 * conversation the sidebar does not know yet, such as one created a moment ago, still counts.
 */
export interface AppHooksPublisher {
    readonly sessionStarted: (happyAgentId: string, sessionId: string) => void;
    readonly sessionFinished: (
        happyAgentId: string,
        sessionId: string,
        outcome: HappyAgentRunOutcome,
        failure: MessageFailure | undefined,
    ) => void;
    readonly questionAsked: (happyAgentId: string, question: HappyAgentQuestionCreated) => void;
    readonly usageLimitReset: (happyAgentId: string, reset: UsageLimitReset) => void;
    readonly activity: (happyAgentId: string, activity: HappyAgentActivity) => void;
    readonly dispose: () => void;
}

export function appHooksPublish(sources: AppHooksSources): AppHooksPublisher {
    const conversationOf = (
        happyAgentId: string,
        sessionId: string,
        quietAllowed: boolean,
    ): DesktopAppHookConversation | undefined => {
        const entry = sources.directory
            .get()
            .happyAgents.find((candidate) => candidate.id === happyAgentId);
        if (entry === undefined) return undefined;
        const known = entryConversation(entry, sessionId);
        if (!quietAllowed && known !== undefined) {
            const notifying = happyAgentNotifyingConversations(
                entry,
                sources.projectsVisibility.get(),
                sources.attention.get(),
                sources.sidebarPins.get(),
            ).some((conversation) => conversation.id === sessionId);
            if (!notifying) return undefined;
        }
        return {
            happyAgentId,
            computer: entry.label,
            sessionId,
            ...(known?.title === undefined || known.title === "" ? {} : { title: known.title }),
            ...(known?.subtitle === undefined ? {} : { cwd: known.subtitle }),
        };
    };

    let published: DesktopAttentionState | undefined;
    let candidate: DesktopAttentionState | undefined;
    let settle: ReturnType<typeof setTimeout> | undefined;
    // The directory notifies on every streamed token while an agent works, so the clock
    // restarts only when the state itself changes; a busy stream never holds a report back.
    const attentionCheck = (): void => {
        const state = attentionCount(sources).state;
        if (state === candidate) return;
        candidate = state;
        clearTimeout(settle);
        settle = undefined;
        if (state === published) return;
        settle = setTimeout(() => {
            settle = undefined;
            const counts = attentionCount(sources);
            if (counts.state !== candidate || counts.state === published) return;
            published = counts.state;
            sources.fire({ event: "AttentionChanged", ...counts });
        }, ATTENTION_SETTLE_MS);
    };
    const unsubscribers = [
        sources.directory.subscribe(attentionCheck),
        sources.projectsVisibility.subscribe(attentionCheck),
        sources.attention.subscribe(attentionCheck),
        sources.sidebarPins.subscribe(attentionCheck),
    ];
    attentionCheck();

    return {
        sessionStarted: (happyAgentId, sessionId) => {
            const conversation = conversationOf(happyAgentId, sessionId, false);
            if (conversation) sources.fire({ event: "AgentStarted", conversation });
        },
        sessionFinished: (happyAgentId, sessionId, outcome, failure) => {
            const conversation = conversationOf(happyAgentId, sessionId, false);
            if (!conversation) return;
            sources.fire(
                outcome === "failed"
                    ? {
                          event: "AgentFinished",
                          conversation,
                          outcome,
                          ...(failure === undefined ? {} : { failure: hookFailureFields(failure) }),
                      }
                    : { event: "AgentFinished", conversation, outcome },
            );
        },
        questionAsked: (happyAgentId, question) => {
            const conversation = conversationOf(happyAgentId, question.sessionId, false);
            if (!conversation) return;
            sources.fire({
                event: "AgentAsked",
                conversation,
                ask: question.permission ? "permission" : "question",
                askingAgentId: question.agentId,
                question: question.question,
                ...(question.header === undefined ? {} : { header: question.header }),
            });
        },
        usageLimitReset: (happyAgentId, reset) => {
            const entry = sources.directory
                .get()
                .happyAgents.find((candidate) => candidate.id === happyAgentId);
            if (!entry) return;
            sources.fire({
                event: "UsageLimitReset",
                happyAgentId,
                computer: entry.label,
                ...reset,
            });
        },
        activity: (happyAgentId, activity) => {
            if (activity.kind !== "conversationOpened") return;
            // The person opened it, so it counts whether or not its bot is muted.
            const conversation = conversationOf(happyAgentId, activity.conversationId, true);
            if (conversation) sources.fire({ event: "ChatOpened", conversation });
        },
        dispose: () => {
            clearTimeout(settle);
            for (const unsubscribe of unsubscribers) unsubscribe();
        },
    };
}

/** Every conversation of one Happy Agent the window holds, listed or not, by its ID. */
function entryConversation(
    entry: HappyAgentDirectoryEntry,
    sessionId: string,
): ConversationSummary | undefined {
    for (const bot of entry.bots) if (bot.conversation.id === sessionId) return bot.conversation;
    for (const subtask of happyAgentBotSubtasks(entry.bots))
        if (subtask.conversation.id === sessionId) return subtask.conversation;
    for (const project of entry.projects) {
        for (const conversation of project.conversations)
            if (conversation.id === sessionId) return conversation;
        for (const worktree of project.worktrees)
            for (const conversation of worktree.conversations)
                if (conversation.id === sessionId) return conversation;
    }
    return undefined;
}

/** The most urgent state across everything that notifies, and how many are in each. */
function attentionCount(sources: AppHooksSources): {
    readonly state: DesktopAttentionState;
    readonly asking: number;
    readonly unread: number;
    readonly working: number;
} {
    const visibility = sources.projectsVisibility.get();
    const attention = sources.attention.get();
    const pins = sources.sidebarPins.get();
    let asking = 0;
    let unread = 0;
    let working = 0;
    for (const entry of sources.directory.get().happyAgents) {
        for (const conversation of happyAgentNotifyingConversations(
            entry,
            visibility,
            attention,
            pins,
        )) {
            if (conversation.activity === "awaitingInput") asking += 1;
            else if (conversation.activity === "running" || conversation.activity === "waiting")
                working += 1;
            else if (conversation.unread === true) unread += 1;
        }
    }
    // Unread stays until the person opens the conversation, so it ranks below working: a light
    // that showed old unseen work would never show an agent working again.
    const state: DesktopAttentionState =
        asking > 0 ? "asking" : working > 0 ? "working" : unread > 0 ? "unread" : "idle";
    return { state, asking, unread, working };
}
