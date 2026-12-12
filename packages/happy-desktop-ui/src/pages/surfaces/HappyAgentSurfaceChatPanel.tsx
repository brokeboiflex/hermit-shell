import { MessageCircleIcon, XIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Button } from "../../components/ui/button";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import { Spinner } from "../../components/ui/spinner";
import { PanelHeader } from "../../PanelHeader";

/** Where a Surface's shared chat is, as the panel beside the Surface shows it. */
export type HappyAgentSurfaceChatPanelState =
    /** The daemon is making the chat, or finding the one somebody already made. */
    | { readonly phase: "opening" }
    /** It could not be opened, in the daemon's or the store's words. */
    | { readonly phase: "failed"; readonly message: string }
    /** The conversation is the panel's content. */
    | { readonly phase: "open" };

export interface HappyAgentSurfaceChatPanelProps {
    /** The Surface's name, which the panel says the chat is shared within. */
    surfaceName: string;
    state: HappyAgentSurfaceChatPanelState;
    onClose: () => void;
    /** The conversation itself — transcript and composer — while the chat is open. */
    children?: ReactNode;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentSurfaceChatPanel — the one shared chat of a Surface, in the panel
 * column beside it. Everybody in the Surface reads and writes the same
 * conversation, and its agent works on the Surface for whoever wrote last.
 *
 * The panel only frames the chat: a header band level with the Surface's own,
 * saying whose chat this is, with a close control; under it the ordinary
 * conversation the application composes, or, while the chat is being made or
 * when it could not be, a quiet state in its place.
 */
export function HappyAgentSurfaceChatPanel(props: HappyAgentSurfaceChatPanelProps) {
    const body = () => {
        switch (props.state.phase) {
            case "opening":
                return (
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <Spinner />
                            </EmptyMedia>
                            <EmptyTitle>Opening the chat…</EmptyTitle>
                            <EmptyDescription>Everyone here shares one chat.</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                );
            case "failed":
                return (
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <MessageCircleIcon />
                            </EmptyMedia>
                            <EmptyTitle>The chat couldn’t be opened</EmptyTitle>
                            <EmptyDescription>{props.state.message}</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                );
            case "open":
                return props.children;
        }
    };
    return (
        <section
            aria-label={`Chat in ${props.surfaceName}`}
            className={[
                "flex h-full min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-surface-chat"
            data-phase={props.state.phase}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <PanelHeader edgeControl>
                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                    <h2 className="m-0 flex-none text-base font-semibold">Chat</h2>
                    <span className="min-w-0 truncate text-xs text-muted-foreground">
                        Shared with everyone in {props.surfaceName}
                    </span>
                </div>
                <Button
                    aria-label="Close the chat"
                    onClick={props.onClose}
                    size="icon-sm"
                    variant="ghost"
                >
                    <XIcon />
                </Button>
            </PanelHeader>
            <div
                className={[
                    "flex min-h-0 flex-auto flex-col items-stretch",
                    props.state.phase === "open" ? "justify-start" : "justify-center",
                ].join(" ")}
            >
                {body()}
            </div>
        </section>
    );
}
