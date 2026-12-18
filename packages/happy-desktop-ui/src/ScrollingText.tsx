import type { CSSProperties, ReactNode } from "react";
import { cn } from "./lib/utils";

export interface ScrollingTextProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly "data-happy-desktop-ui"?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * ScrollingText — one line of text that scrolls sideways instead of being cut
 * off. A command, path, or failure reason longer than its row stays reachable:
 * the reader drags or wheels the line rather than losing its tail to an
 * ellipsis.
 *
 * Uses shadcn's stock `scroll-fade-x` and `no-scrollbar` utilities
 * (`shadcn/tailwind.css`): scroll-driven alpha masks fade whichever edge still
 * hides content and disappear when nothing overflows or when that edge is
 * reached, with no JS measurement loop. Renders a `<span>` so it stays valid
 * phrasing content inside `<TraceLine>` / `<button>` triggers.
 */
export function ScrollingText(props: ScrollingTextProps) {
    return (
        <span
            className={cn(
                "no-scrollbar scroll-fade-x scroll-fade-[min(12%,1.5rem)] block min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain whitespace-nowrap",
                props.className,
            )}
            data-happy-desktop-ui={props["data-happy-desktop-ui"]}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {/* `block w-max` gives the scrollport its exact text width and one
                clean line box with no inline-block baseline strut. */}
            <span className="block w-max whitespace-nowrap">{props.children}</span>
        </span>
    );
}
