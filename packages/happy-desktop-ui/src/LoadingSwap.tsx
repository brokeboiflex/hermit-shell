import { type ReactNode, type CSSProperties } from "react";
import { cn } from "./lib/utils";
import { Spinner, type SpinnerTone, type SpinnerVariant } from "./Spinner";

export type LoadingSwapProps = {
    /** Rendered in place of the spinner when `loading` is false — usually an icon. */
    children?: ReactNode;
    className?: string;
    /** Accessible name for the spinner while it is showing. */
    label?: string;
    loading: boolean;
    /** Edge of the square both states are laid out in. */
    size?: number;
    tone?: SpinnerTone;
    variant?: SpinnerVariant;
};

/**
 * One stacked layer of the square. The fade is a transition, not an animation:
 * a transition needs a previous value to run from, so the layer visible on the
 * first render is simply drawn, and only a later change of `loading` fades.
 * `visibility` flips at once on the way in and waits out the fade on the way
 * out, keeping the hidden layer out of hit-testing and the accessibility tree.
 */
function layer(shown: boolean): string {
    return cn(
        "absolute inset-0 flex items-center justify-center transition-[opacity,visibility] duration-160 motion-reduce:duration-1",
        shown ? "visible opacity-100" : "invisible opacity-0",
    );
}

/**
 * LoadingSwap — one fixed square that cross-fades between a Spinner and its
 * resting content. Both layers stay mounted and stacked, so the swap is a CSS
 * opacity transition in each direction with no layout shift.
 *
 * A component that mounts already loading shows the spinner immediately: a CSS
 * transition has no previous computed value to run from on the first render, so
 * the instant-on-mount behaviour falls out of the transition itself rather than
 * needing a mounted flag. Every later change of `loading` fades.
 */
export function LoadingSwap(props: LoadingSwapProps) {
    const size = props.size ?? 20;
    return (
        <span
            className={cn(
                "relative inline-flex size-(--happy-loading-swap-size) flex-none items-center justify-center align-middle",
                props.className,
            )}
            data-happy-desktop-ui="loading-swap"
            data-loading={props.loading ? "" : undefined}
            style={{ "--happy-loading-swap-size": `${size}px` } as CSSProperties}
        >
            <span
                aria-hidden={props.loading ? undefined : "true"}
                className={layer(props.loading)}
                data-happy-desktop-ui="loading-swap-spinner"
                data-layer="spinner"
            >
                <Spinner
                    label={props.label}
                    size={size}
                    tone={props.tone}
                    variant={props.variant}
                />
            </span>
            <span
                aria-hidden={props.loading ? "true" : undefined}
                className={layer(!props.loading)}
                data-happy-desktop-ui="loading-swap-content"
                data-layer="content"
            >
                {props.children}
            </span>
        </span>
    );
}
