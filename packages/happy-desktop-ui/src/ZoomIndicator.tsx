import type { ReactElement } from "react";
import { Badge } from "./components/ui/badge";

/**
 * The zoom read-out, the way a browser shows one: what scale the window is now
 * at, said once at the top of the window and then gone. A stock secondary
 * Badge, held at the top centre above the window's overlays by a plain wrapper
 * that carries the fade.
 *
 * It holds no timer. The fade is a CSS animation, so a caller restarts it by
 * giving the element a `key` that changes whenever zoom is asked for — including
 * when the answer is the same number as last time, which is exactly when a
 * reader most needs to be told (⌘0 at 100%, or ⌘− against the floor).
 *
 * Hidden from assistive technology on purpose. It is a visual echo of a command
 * the reader has just issued, not a report they were waiting for; a live region
 * mounted together with its own content does not announce anyway.
 */
export function ZoomIndicator(props: { percent: number }): ReactElement {
    return (
        <div
            aria-hidden="true"
            className="happy-zoom-indicator pointer-events-none fixed top-2.5 left-1/2 z-(--happy-z-window-chrome) flex -translate-x-1/2 animate-out fill-mode-forwards delay-1100 duration-360 fade-out-0"
            data-happy-desktop-ui="zoom-indicator"
        >
            <Badge variant="secondary">{props.percent}%</Badge>
        </div>
    );
}
