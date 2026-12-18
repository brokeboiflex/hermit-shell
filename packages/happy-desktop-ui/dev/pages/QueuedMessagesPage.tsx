import {
    agentAuthor,
    happyAgentOwnerAuthor,
    type ComposerSnapshot,
    type ConversationAuthor,
    type ConversationEntry,
} from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-047";

/*
 * A message written while the agent works waits for it: queued behind the
 * running turn (Return) or steered into it (Command-Return). Each specimen is
 * the props the app hands the view in one of those moments. Hover the reader's
 * queued message to reveal its early-send action; hover the send control while
 * the agent works for the two shortcuts.
 */

const ASK = "Find why the parser drops escaped quotes and fix it.";
const QUEUED = "Also drop the mentions button from the composer.";
const REPLY = "Reading `src/parse.js` and the failing tests first.";

function message(
    id: string,
    sender: ConversationAuthor,
    text: string,
    delivery: "sent" | "pending_steering",
    pendingDelivery?: "queue" | "steer",
): ConversationEntry {
    return {
        kind: "message",
        source: "server",
        delivery,
        ...(pendingDelivery === undefined ? {} : { pendingDelivery }),
        ...(sender.kind === "agent" ? {} : { sentHere: true }),
        message: {
            id,
            chatId: "queued-messages",
            sequence: id,
            changePts: id,
            sender,
            text,
            ...(sender.kind === "agent" ? { generationStatus: "complete" as const } : {}),
            attachments: [],
            reactions: [],
            createdAt: "2026-12-17T21:47:00.000Z",
        },
    };
}

const asked = message("u1", happyAgentOwnerAuthor, ASK, "sent");
const replied = message("a1", agentAuthor, REPLY, "sent");

function composer(text: string): ComposerSnapshot {
    return {
        scopeId: "queued-messages",
        agentUserIds: [],
        attachments: [],
        capabilities: { commands: [], mentions: false, shellMode: false },
        focused: false,
        mentionCandidates: [],
        revision: 0,
        submission: { status: "idle" },
        text,
    };
}

const noop = () => undefined;

function Conversation(props: {
    readonly entries: readonly ConversationEntry[];
    readonly running: boolean;
    readonly queueHeld?: boolean;
    readonly draft?: string;
}) {
    return (
        <div className="flex h-full min-h-0 w-full">
            <ConversationView
                agentAuthor={agentAuthor}
                conversationId={`queued-messages-${String(props.running)}`}
                dock={
                    <ConversationDock
                        composer={composer(props.draft ?? "")}
                        composerPlaceholder="Message Hermit…"
                        onComposerSend={noop}
                        onComposerValueChange={noop}
                        onAbort={noop}
                        running={props.running}
                    />
                }
                elapsedMs={props.running ? 41_000 : undefined}
                entries={props.entries}
                onQueuedMessageSteer={noop}
                queueHeld={props.queueHeld === true}
                running={props.running}
                style={{ flex: "1 1 auto", minWidth: 0 }}
                viewerId={happyAgentOwnerAuthor.id}
                {...(props.running ? { workingPhase: "thinking" as const } : {})}
            />
        </div>
    );
}

const WINDOW = { width: 760, height: 440 } as const;

export function QueuedMessagesPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Messages written while the agent works: queued behind the running turn by default, steered into it on request, and held without a waiting line when nothing will take them up."
            title="Queued messages"
        >
            <FullScreenSpecimen
                detail="Return queued it behind the running turn. Hover it for Steer; hover the send control for the shortcuts."
                label="Queued while running"
                number={`${componentNumber}.1`}
                screen="01-queued-running-760x440"
                window={WINDOW}
            >
                <Conversation
                    draft="One more thing"
                    entries={[
                        asked,
                        replied,
                        message("u2", happyAgentOwnerAuthor, QUEUED, "pending_steering", "queue"),
                    ]}
                    running
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Command-Return steered it: it joins the running turn at its next boundary, so it offers no early send."
                label="Steering while running"
                number={`${componentNumber}.2`}
                screen="02-steering-running-760x440"
                window={WINDOW}
            >
                <Conversation
                    entries={[
                        asked,
                        replied,
                        message("u2", happyAgentOwnerAuthor, QUEUED, "pending_steering", "steer"),
                    ]}
                    running
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Stop ended the turn and the agent is taking the queue up: the next reply's line waits under it."
                label="Stopped, queue taken up"
                number={`${componentNumber}.3`}
                screen="03-stopped-dequeuing-760x440"
                window={WINDOW}
            >
                <Conversation
                    entries={[
                        asked,
                        replied,
                        message("u2", happyAgentOwnerAuthor, QUEUED, "pending_steering", "queue"),
                    ]}
                    running={false}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A failure left the message held: nothing is answering it, so no waiting line. Hover it for Send now."
                label="Held after a failure"
                number={`${componentNumber}.4`}
                screen="04-held-760x440"
                window={WINDOW}
            >
                <Conversation
                    entries={[
                        asked,
                        replied,
                        message("u2", happyAgentOwnerAuthor, QUEUED, "pending_steering", "queue"),
                    ]}
                    queueHeld
                    running={false}
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
