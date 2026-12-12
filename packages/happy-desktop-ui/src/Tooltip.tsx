import { useState, type CSSProperties, type ReactNode } from "react";
import { Kbd } from "./components/ui/kbd";
import { Tooltip as TooltipRoot, TooltipContent, TooltipTrigger } from "./components/ui/tooltip";
import type { KeyboardShortcut } from "./keyboardShortcut";

export type TooltipPlacement = "top" | "bottom";
export type TooltipAlign = "center" | "start" | "end";

export interface TooltipProps {
    /**
     * Where the bubble sits along the trigger: centered on it, starting at its
     * leading edge, or ending at its trailing edge, for a trigger near one of
     * the window's own edges.
     */
    readonly align?: TooltipAlign;
    /** The trigger. It keeps its own box; the bubble leaves the flow entirely. */
    readonly children: ReactNode;
    /** Placement of the trigger's wrapper in its row (flex item rules, width). */
    readonly className?: string;
    readonly "data-testid"?: string;
    /** Bubble text. With none, the trigger renders bare and nothing wraps it. */
    readonly label?: string;
    /**
     * `true` forces the bubble open regardless of pointer or focus, so the
     * revealed state is directly renderable by a blueprint fixture or test.
     * `false` keeps it shut, for a trigger whose own popup is open where the
     * bubble would rise. Absent, hover and focus decide.
     */
    readonly open?: boolean;
    readonly placement?: TooltipPlacement;
    /** The chord that does what the trigger does, shown after the text as a key cap. */
    readonly shortcut?: KeyboardShortcut;
    /** Placement only, like `className`. */
    readonly style?: CSSProperties;
}

/**
 * C-179 Tooltip — the house replacement for the native `title` attribute: a
 * stock shadcn Tooltip, with the shortcut as a stock Kbd after the text as in
 * shadcn's keyboard example.
 *
 * The trigger is an inline wrapper around the child, as in shadcn's example
 * for a trigger that is not a button of its own, so any child — a disabled
 * button included — can carry a tooltip. Hover and focus open it as Base UI
 * opens any stock Tooltip.
 */
export function Tooltip(props: TooltipProps) {
    // Hover and focus, as the stock Tooltip reports them; `open` overrides them either way.
    const [shown, setShown] = useState(false);
    // Held shut, the bubble forgets any hover or focus it saw before, so it
    // does not rise unasked the moment it is let go.
    if (props.open === false && shown) setShown(false);
    if (props.label === undefined) return <>{props.children}</>;
    return (
        <TooltipRoot
            onOpenChange={props.open === undefined ? setShown : undefined}
            open={props.open ?? shown}
        >
            <TooltipTrigger
                render={
                    <span
                        // Adds nothing to the row it sits in: it takes the child's
                        // size and passes its shrink through.
                        className={
                            props.className
                                ? `happy-tooltip inline-flex min-w-0 items-center ${props.className}`
                                : "happy-tooltip inline-flex min-w-0 items-center"
                        }
                        data-happy-desktop-ui="tooltip"
                        data-testid={props["data-testid"]}
                        style={props.style}
                    />
                }
            >
                {props.children}
            </TooltipTrigger>
            <TooltipContent
                align={props.align ?? "center"}
                data-happy-desktop-ui="tooltip-bubble"
                side={props.placement ?? "top"}
            >
                {props.label}
                {props.shortcut ? <Kbd>{props.shortcut.caps}</Kbd> : null}
            </TooltipContent>
        </TooltipRoot>
    );
}
