import { useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "./lib/utils";

export interface ScrollingTextProps {
    readonly children: ReactNode;
    readonly className?: string;
    readonly "data-happy-desktop-ui"?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/** Ignore sub-pixel scroll/layout rounding when deciding an edge is reached. */
const EDGE_EPSILON = 1;

/**
 * ScrollingText — one line of text that scrolls sideways instead of being cut
 * off. A command, path, or failure reason longer than its row stays reachable:
 * the reader drags or wheels the line rather than losing its tail to an
 * ellipsis.
 *
 * Whichever side still hides content carries a short alpha fade, so the line
 * reads as continuing rather than as ending mid-word, and the fade disappears
 * once that side is fully scrolled. The fade is a mask, not a coloured overlay,
 * so the row works over any surface behind it.
 */
export function ScrollingText(props: ScrollingTextProps) {
    const [edges, setEdges] = useState<{ start: boolean; end: boolean }>({
        start: false,
        end: false,
    });
    const measure = (node: HTMLElement) => {
        const start = node.scrollLeft > EDGE_EPSILON;
        const end = node.scrollLeft + node.clientWidth < node.scrollWidth - EDGE_EPSILON;
        setEdges((current) =>
            current.start === start && current.end === end ? current : { start, end },
        );
    };
    return (
        <div
            className={cn(
                // The bar is hidden (the no-scrollbar utility the stock
                // CommandList uses): the line is one row of transcript type,
                // and the fade on a side that still hides text is the
                // affordance. The fades are alpha masks, so the row keeps
                // whatever surface sits behind it.
                "no-scrollbar block min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain whitespace-nowrap",
                edges.start && edges.end
                    ? "mask-[linear-gradient(to_right,transparent_0,black_24px,black_calc(100%-24px),transparent_100%)]"
                    : edges.start
                      ? "mask-[linear-gradient(to_right,transparent_0,black_24px)]"
                      : "has-data-typing:mask-[linear-gradient(to_right,black_calc(100%-24px),transparent_100%)] data-fade-end:mask-[linear-gradient(to_right,black_calc(100%-24px),transparent_100%)]",
                props.className,
            )}
            data-fade-end={edges.end ? "" : undefined}
            data-fade-start={edges.start ? "" : undefined}
            data-happy-desktop-ui={props["data-happy-desktop-ui"]}
            data-testid={props["data-testid"]}
            onScroll={(event) => measure(event.currentTarget)}
            ref={(node) => {
                if (!node) return undefined;
                measure(node);
                // Overflow depends on both the row's width and the text inside
                // it, and neither change is an event: the observer is the only
                // way to learn the fades no longer match what is hidden.
                const observer = new ResizeObserver(() => measure(node));
                observer.observe(node);
                const content = node.firstElementChild;
                if (content) observer.observe(content);
                return () => observer.disconnect();
            }}
            style={props.style}
        >
            {/* One inline run whose width is its text: a flex box would make
                each text node an item and collapse the spaces between them. */}
            <span className="inline-block whitespace-nowrap">{props.children}</span>
        </div>
    );
}
