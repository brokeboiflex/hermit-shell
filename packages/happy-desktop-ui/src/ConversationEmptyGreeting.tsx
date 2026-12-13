import { useState } from "react";
import hermitLogo from "./assets/brand/hermit-logo.png?url";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "./components/ui/empty";

const greetings = [
    "What should we build today?",
    "What are we making?",
    "Where should we start?",
    "What's on your mind?",
    "Ready when you are.",
    "What shall we work on?",
    "What's the plan?",
    "Got something to ship?",
] as const;

/**
 * The resting face of a conversation with nothing in it: shadcn's stock Empty,
 * the logo as its media above one line picked at random as its title. The pick
 * is made once per mount, so the line never changes under someone who is
 * reading it.
 */
export function ConversationEmptyGreeting() {
    const [greeting] = useState(() => greetings[Math.floor(Math.random() * greetings.length)]);
    return (
        <Empty data-happy-desktop-ui="conversation-empty-greeting">
            <EmptyHeader>
                <EmptyMedia>
                    <img
                        alt=""
                        className="size-16 object-contain select-none"
                        draggable={false}
                        src={hermitLogo}
                    />
                </EmptyMedia>
                <EmptyTitle>{greeting}</EmptyTitle>
            </EmptyHeader>
        </Empty>
    );
}
