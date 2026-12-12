import { mergeProps } from "@base-ui/react/merge-props";
import { useContext, type ReactNode } from "react";
import { Avatar } from "./Avatar";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "./components/ui/hover-card";
import { cn } from "./lib/utils";
import { MessageMarkdownSurfaceContext } from "./messageMarkdownStyle";
import type { MessageReferenceView } from "./messageReferences";

/** How long the pointer rests on a tag before the card behind it opens. */
const CARD_DELAY = 350;

/** How far the card sits from the line it belongs to. */
const CARD_GAP = 6;

/**
 * A teammate a message mentions: a tag on a tint in their current name,
 * stronger when it is the reader, with their photo, name, and role on a stock
 * HoverCard that opens while the pointer rests on it or the tag has focus.
 *
 * The tag is the link the message was written with, and it lays out as one:
 * the tint is a background with no padding (a 1px ring reaches past the
 * glyphs), so the words wrap and measure exactly as the row-height model reads
 * them.
 */
export function MessageMention(props: {
    children?: ReactNode;
    href: string;
    person: Extract<MessageReferenceView, { type: "person" }>;
}) {
    const surface = useContext(MessageMarkdownSurfaceContext);
    const person = props.person;
    const tint =
        surface === "primary"
            ? person.self
                ? "bg-primary-foreground/30 shadow-[0_0_0_1px_color-mix(in_oklch,var(--primary-foreground)_30%,transparent)]"
                : "bg-primary-foreground/18 shadow-[0_0_0_1px_color-mix(in_oklch,var(--primary-foreground)_18%,transparent)]"
            : person.self
              ? "bg-(--happy-mention-tint-self) text-(--happy-mention-text) shadow-[0_0_0_1px_var(--happy-mention-tint-self)]"
              : "bg-(--happy-mention-tint) text-(--happy-mention-text) shadow-[0_0_0_1px_var(--happy-mention-tint)]";
    return (
        <HoverCard>
            <HoverCardTrigger
                closeDelay={0}
                delay={CARD_DELAY}
                render={(triggerProps) => (
                    // The tag's own props merge with the trigger's (its hover and
                    // focus handlers), as an element passed to `render` would.
                    <a
                        {...mergeProps<"a">(triggerProps, {
                            className: cn(
                                "happy-message__person cursor-default rounded no-underline wrap-anywhere [box-decoration-break:clone]",
                                tint,
                            ),
                            href: props.href,
                            // A person is not somewhere to go, and `happy://`
                            // means nothing to the browser or the OS; the card is
                            // what the tag offers.
                            onAuxClick: (event) => event.preventDefault(),
                            onClick: (event) => event.preventDefault(),
                            onDragStart: (event) => event.preventDefault(),
                        })}
                        data-happy-desktop-ui="message-person"
                        data-self={person.self ? "" : undefined}
                    >
                        {triggerProps.children}
                    </a>
                )}
            >
                {props.children}
            </HoverCardTrigger>
            <HoverCardContent
                align="start"
                className="w-auto max-w-72"
                data-happy-desktop-ui="mention-card"
                side="top"
                sideOffset={CARD_GAP}
            >
                <div className="flex items-center gap-2.5">
                    <Avatar
                        imageUrl={person.imageUrl}
                        initials={person.name.slice(0, 1).toUpperCase()}
                        size="lg"
                        type="human"
                    />
                    <div className="flex min-w-0 flex-col">
                        <div className="truncate font-semibold">
                            {person.name}
                            {person.self ? (
                                <span className="font-normal text-muted-foreground"> (you)</span>
                            ) : null}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                            {person.role ?? "Teammate"}
                        </div>
                    </div>
                </div>
            </HoverCardContent>
        </HoverCard>
    );
}
