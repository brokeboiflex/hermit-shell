import { useState, type CSSProperties } from "react";

export interface TypedTextProps {
    readonly value: string;
    /**
     * Types the first value too, not only the ones that replace it.
     *
     * A live tool row is why this exists. Whether its subject ever changes is an
     * accident of the wire: a command whose arguments streamed in arrives as a
     * series of values and types itself, while the identical command delivered
     * whole arrives once and does not — so the same act animates or not
     * depending on how the provider chunked it. A row that opts in types
     * whenever it appears, and the effect stops depending on the transport.
     *
     * Only for text appearing while the reader watches. On a surface that mounts
     * settled rows this would set every one of them typing at once.
     */
    readonly typeInitial?: boolean;
    readonly "data-happy-desktop-ui"?: string;
    readonly "data-testid"?: string;
}

/**
 * The typing reveal, in stock utilities: the run masks itself to its own
 * glyphs and paints none of its own ink, and a box of its colour slides in
 * behind them from the left, one character step at a time (tw-animate-css's
 * `animate-in` + `slide-in-from-left`, timed by `steps()`). The label keeps
 * its natural box for the whole animation, so nothing around it lays out
 * again while it types, and at rest the box covers the whole run.
 */
const TYPING_CLASS =
    "relative [-webkit-text-fill-color:transparent] [mask-image:linear-gradient(black,black)] [-webkit-mask-clip:text] [mask-clip:text] before:pointer-events-none before:absolute before:inset-0 before:bg-current before:content-[''] before:animate-in before:slide-in-from-left before:animation-duration-[calc(var(--happy-typed-chars)*18ms)] before:ease-[steps(var(--happy-typed-chars),end)] motion-reduce:before:animate-none";

/**
 * TypedText — a live label that retypes itself whenever its text changes: the
 * replacement is written out character by character in monospace, the way the
 * line it describes would have been typed by the terminal it came from. Every
 * glyph is the same width, so an even split of the label into one step per
 * character lands each step on a glyph boundary.
 *
 * The text a label arrives with is never typed, unless `typeInitial` asks for
 * it. Only text that replaced earlier text animates, so opening or reloading a
 * surface does not set every settled label typing at once. The `key` remounts
 * the span for each new value, which restarts the animation, and the last
 * rendered value is compared during render so a label returning to an earlier
 * word still types.
 */
export function TypedText(props: TypedTextProps) {
    const [shown, setShown] = useState({
        value: props.value,
        typed: props.typeInitial ?? false,
    });
    if (shown.value !== props.value) setShown({ value: props.value, typed: true });
    return (
        <span
            key={props.value}
            className={[
                "happy-typed-text inline-block overflow-hidden align-bottom font-mono whitespace-nowrap",
                shown.typed ? TYPING_CLASS : undefined,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui={props["data-happy-desktop-ui"]}
            data-testid={props["data-testid"]}
            data-typing={shown.typed ? "" : undefined}
            style={
                {
                    // A label is never typed out in less than one step.
                    "--happy-typed-chars": Math.max(1, props.value.length),
                } as CSSProperties
            }
        >
            {props.value}
        </span>
    );
}
