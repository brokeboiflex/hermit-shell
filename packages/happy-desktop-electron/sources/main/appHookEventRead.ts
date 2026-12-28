import { hookFailureFieldsRead } from "@slopus/happy-agent-hooks";

import type {
    DesktopAppHookConversation,
    DesktopAppHookEvent,
    DesktopAttentionState,
} from "../shared/desktopContract";

const MAX_TEXT = 4_096;

/**
 * Reads an event off the one-way IPC message that carries it. The window is less trusted than
 * the shell, so anything that is not exactly an event is dropped; nothing in it chooses a
 * command, and its text reaches hooks only as JSON on stdin.
 */
export function appHookEventRead(raw: unknown): DesktopAppHookEvent | undefined {
    if (!isRecord(raw) || typeof raw.event !== "string") return undefined;
    switch (raw.event) {
        case "AttentionChanged": {
            const state = raw.state;
            if (state !== "asking" && state !== "unread" && state !== "working" && state !== "idle")
                return undefined;
            const asking = count(raw.asking);
            const unread = count(raw.unread);
            const working = count(raw.working);
            if (asking === undefined || unread === undefined || working === undefined)
                return undefined;
            return {
                event: "AttentionChanged",
                state: state satisfies DesktopAttentionState,
                asking,
                unread,
                working,
            };
        }
        case "ChatOpened":
        case "AgentStarted": {
            const conversation = conversationRead(raw.conversation);
            return conversation === undefined ? undefined : { event: raw.event, conversation };
        }
        case "AgentAsked": {
            const conversation = conversationRead(raw.conversation);
            const askingAgentId = bounded(raw.askingAgentId);
            const question =
                typeof raw.question === "string" ? raw.question.slice(0, MAX_TEXT) : undefined;
            if (
                conversation === undefined ||
                askingAgentId === undefined ||
                question === undefined ||
                (raw.ask !== "question" && raw.ask !== "permission")
            )
                return undefined;
            const header = bounded(raw.header);
            return {
                event: "AgentAsked",
                conversation,
                ask: raw.ask,
                askingAgentId,
                question,
                ...(header === undefined ? {} : { header }),
            };
        }
        case "AgentFinished": {
            const conversation = conversationRead(raw.conversation);
            const outcome = raw.outcome;
            if (
                conversation === undefined ||
                (outcome !== "completed" && outcome !== "failed" && outcome !== "stopped")
            )
                return undefined;
            if (outcome !== "failed") return { event: "AgentFinished", conversation, outcome };
            // A malformed failure costs only the reason, never the event itself.
            const failure = hookFailureFieldsRead(raw.failure);
            return {
                event: "AgentFinished",
                conversation,
                outcome,
                ...(failure === undefined ? {} : { failure }),
            };
        }
        case "UsageLimitReset": {
            const happyAgentId = bounded(raw.happyAgentId);
            const computer = bounded(raw.computer);
            const providerId = bounded(raw.providerId);
            const limit = bounded(raw.limit);
            if (
                happyAgentId === undefined ||
                computer === undefined ||
                providerId === undefined ||
                limit === undefined
            )
                return undefined;
            return { event: "UsageLimitReset", happyAgentId, computer, providerId, limit };
        }
        default:
            return undefined;
    }
}

function conversationRead(raw: unknown): DesktopAppHookConversation | undefined {
    if (!isRecord(raw)) return undefined;
    const happyAgentId = bounded(raw.happyAgentId);
    const computer = bounded(raw.computer);
    const sessionId = bounded(raw.sessionId);
    if (happyAgentId === undefined || computer === undefined || sessionId === undefined)
        return undefined;
    const title = bounded(raw.title);
    const cwd = bounded(raw.cwd);
    return {
        happyAgentId,
        computer,
        sessionId,
        ...(title === undefined ? {} : { title }),
        ...(cwd === undefined ? {} : { cwd }),
    };
}

function bounded(value: unknown): string | undefined {
    return typeof value === "string" && value.length > 0 && value.length <= MAX_TEXT
        ? value
        : undefined;
}

function count(value: unknown): number | undefined {
    return Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}
