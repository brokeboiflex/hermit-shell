import type { DesktopAppHookConversation } from "../shared/desktopContract";
import type { AppHookNotice, AppHookOccurrence } from "./appHookPorts";

/** What hooks are told of each event: the only place that knows one event from another. */
export function appHookNotice(occurrence: AppHookOccurrence): AppHookNotice {
    const { event } = occurrence;
    switch (event) {
        case "ChatOpened":
        case "AgentStarted":
            return {
                event,
                subject: { aliases: [occurrence.conversation.computer] },
                input: conversationInput(occurrence.conversation),
            };
        case "AgentAsked":
            return {
                event,
                subject: { aliases: [occurrence.ask] },
                input: {
                    ...conversationInput(occurrence.conversation),
                    ask: occurrence.ask,
                    asking_agent_id: occurrence.askingAgentId,
                    question: occurrence.question,
                    header: occurrence.header,
                },
            };
        case "AgentFinished": {
            const { conversation, outcome } = occurrence;
            const failure = outcome === "failed" ? occurrence.failure : undefined;
            return {
                event,
                subject: {
                    facets:
                        failure === undefined ? [outcome] : [outcome, failure.happy_failure_kind],
                },
                input: { ...conversationInput(conversation), outcome, ...failure },
            };
        }
        case "UsageLimitReset": {
            const { happyAgentId, computer, providerId, limit } = occurrence;
            return {
                event,
                subject: { facets: [providerId, limit] },
                input: {
                    computer,
                    happy_agent_id: happyAgentId,
                    happy_provider_id: providerId,
                    limit,
                },
            };
        }
        case "AttentionChanged": {
            const { state, asking, unread, working } = occurrence;
            return {
                event,
                subject: { aliases: [state] },
                input: { state, asking, unread, working },
                variables: { HAPPY_ATTENTION: state },
                latestOnly: true,
            };
        }
        case "AppClosing":
            return {
                event,
                subject: { aliases: ["closed"] },
                input: { state: "closed" },
                variables: { HAPPY_ATTENTION: "closed" },
                outlivesApp: true,
            };
    }
}

/** A conversation as hooks read it; what is unknown is left out of the JSON. */
function conversationInput(conversation: DesktopAppHookConversation) {
    return {
        computer: conversation.computer,
        happy_agent_id: conversation.happyAgentId,
        session_id: conversation.sessionId,
        title: conversation.title,
        cwd: conversation.cwd,
    };
}
