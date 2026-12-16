import { use, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from "react";
import {
    ScrollAreaContent,
    ScrollAreaCorner,
    ScrollAreaRoot,
    ScrollAreaViewport,
    ScrollBar,
} from "./components/ui/scroll-area";
import { cn } from "./lib/utils";
import { ScrollbarVisibilityContext } from "./ThemeScope";

export { ScrollBar };
export type ScrollbarAxis = "horizontal" | "vertical";
export type ScrollbarAxes = ScrollbarAxis | "both";

export type ScrollAreaProps = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
    axes?: ScrollbarAxes;
    children: ReactNode;
    viewportClassName?: string;
    viewportProps?: Omit<HTMLAttributes<HTMLDivElement>, "children" | "className" | "style">;
    viewportRef?: Ref<HTMLDivElement>;
    viewportStyle?: CSSProperties;
    /** Drawn over the scrollport, fixed while its content scrolls. */
    overlay?: ReactNode;
};

const SCROLLBAR_CLASS =
    "z-10 opacity-(--happy-scrollbar-rest-opacity,0) transition-[color,opacity] duration-150 hover:opacity-100 data-[hovering]:opacity-100 data-[scrolling]:opacity-100 peer-focus-visible/scroll-viewport:opacity-100 data-vertical:h-auto data-vertical:pb-[calc(1px+var(--happy-scrollbar-end-inset,0px))]";

/**
 * Out-of-flow probe rendered via Base UI's `ScrollArea.Content` inside the
 * viewport. Keeping it `position: fixed` and zero-sized keeps caller children
 * as direct flex/DOM children of the viewport without contributing to scroll
 * extents, while giving us a hook into Base UI's internal `computeThumbPosition`
 * whenever child content grows or shrinks asynchronously.
 */
const CONTENT_PROBE_STYLE: CSSProperties = {
    position: "fixed",
    top: 0,
    left: 0,
    width: 0,
    height: 0,
    minWidth: 0,
    pointerEvents: "none",
    visibility: "hidden",
    overflow: "hidden",
};

/**
 * Maps each `ScrollAreaRoot` host element to a coalesced probe-nudge callback
 * so dynamically mounted `<ScrollBar>` elements (e.g., an axis flipping from
 * `overflow: hidden` to scrollable) trigger Base UI's `computeThumbPosition`
 * even when `scrollWidth`/`scrollHeight` did not change.
 */
const probeSyncByHost = new WeakMap<Element, () => void>();

function scrollbarMountSyncRef(scrollbar: HTMLDivElement | null): (() => void) | void {
    const host = scrollbar?.parentElement;
    if (!scrollbar || !host) return;
    const sync = probeSyncByHost.get(host);
    if (sync) {
        sync();
        return;
    }
    let rafId: number | undefined = requestAnimationFrame(() => {
        rafId = undefined;
        probeSyncByHost.get(host)?.();
    });
    return () => {
        if (rafId !== undefined) cancelAnimationFrame(rafId);
    };
}

/**
 * Base UI's `ScrollArea.Viewport` only observes its own box, not its children.
 * Async renderers (Pierre diffs, streaming messages, expanding tree/sidebar
 * sections, nested fixed-width/height wrappers, or growing text nodes) change
 * `scrollHeight`/`scrollWidth` without resizing the viewport. Observing direct
 * children with `ResizeObserver` plus subtree mutations (ignoring attribute
 * updates on `viewport` and `probe` to prevent scroll-frame churn and feedback
 * loops) and nudging the zero-footprint `ScrollArea.Content` probe on the next
 * animation frame triggers Base UI's own thumb recomputation without wrapping
 * children, dispatching synthetic `scroll` events, or causing ResizeObserver
 * loop notifications.
 */
function scrollContentProbeRef(probe: HTMLDivElement | null): (() => void) | void {
    const viewport = probe?.parentElement;
    if (!probe || !viewport || typeof ResizeObserver === "undefined") return;
    const host = viewport.parentElement;
    let lastScrollWidth = viewport.scrollWidth;
    let lastScrollHeight = viewport.scrollHeight;
    let toggle = false;
    let forceNext = false;
    let rafId: number | undefined;
    const flush = () => {
        rafId = undefined;
        const nextScrollWidth = viewport.scrollWidth;
        const nextScrollHeight = viewport.scrollHeight;
        if (
            !forceNext &&
            nextScrollWidth === lastScrollWidth &&
            nextScrollHeight === lastScrollHeight
        )
            return;
        forceNext = false;
        lastScrollWidth = nextScrollWidth;
        lastScrollHeight = nextScrollHeight;
        toggle = !toggle;
        probe.style.width = toggle ? "1px" : "0px";
    };
    const schedule = () => {
        if (rafId !== undefined) return;
        rafId = requestAnimationFrame(flush);
    };
    const scheduleForce = () => {
        forceNext = true;
        schedule();
    };
    if (host) probeSyncByHost.set(host, scheduleForce);
    const observed = new Set<Element>();
    const resizeObserver = new ResizeObserver(schedule);
    const syncObservedChildren = () => {
        const next = new Set<Element>();
        for (const child of viewport.children) {
            if (child !== probe) next.add(child);
        }
        for (const element of observed) {
            if (!next.has(element)) {
                resizeObserver.unobserve(element);
                observed.delete(element);
            }
        }
        for (const element of next) {
            if (!observed.has(element)) {
                resizeObserver.observe(element);
                observed.add(element);
            }
        }
        schedule();
    };
    syncObservedChildren();
    const mutationObserver = new MutationObserver((records) => {
        let shouldSyncChildren = false;
        let shouldSchedule = false;
        for (const record of records) {
            if (record.target === probe) continue;
            if (record.target === viewport) {
                if (record.type === "childList") {
                    shouldSyncChildren = true;
                    shouldSchedule = true;
                }
                continue;
            }
            shouldSchedule = true;
        }
        if (shouldSyncChildren) {
            syncObservedChildren();
        } else if (shouldSchedule) {
            schedule();
        }
    });
    mutationObserver.observe(viewport, {
        attributes: true,
        characterData: true,
        childList: true,
        subtree: true,
    });
    viewport.addEventListener("load", schedule, { capture: true });
    return () => {
        if (rafId !== undefined) cancelAnimationFrame(rafId);
        if (host && probeSyncByHost.get(host) === scheduleForce) probeSyncByHost.delete(host);
        viewport.removeEventListener("load", schedule, { capture: true });
        mutationObserver.disconnect();
        resizeObserver.disconnect();
    };
}

function overflowDisabled(value: unknown): boolean {
    return value === "hidden" || value === "clip";
}

function viewportOverflowResolve(
    axes: ScrollbarAxes,
    viewportStyle: CSSProperties | undefined,
): { style: CSSProperties; allowX: boolean; allowY: boolean } {
    const defaultX = axes === "vertical" ? "hidden" : "auto";
    const defaultY = axes === "horizontal" ? "hidden" : "auto";
    const defaultOverflow = defaultX === defaultY ? defaultX : `${defaultX} ${defaultY}`;
    if (!viewportStyle) {
        return {
            style: { overflow: defaultOverflow },
            allowX: axes !== "vertical",
            allowY: axes !== "horizontal",
        };
    }
    let resolvedX: unknown = defaultX;
    let resolvedY: unknown = defaultY;
    if (typeof viewportStyle.overflow === "string") {
        const parts = viewportStyle.overflow.trim().split(/\s+/u);
        resolvedX = parts[0] || defaultX;
        resolvedY = parts[1] ?? resolvedX;
    }
    if (viewportStyle.overflowX !== undefined) resolvedX = viewportStyle.overflowX;
    if (viewportStyle.overflowY !== undefined) resolvedY = viewportStyle.overflowY;
    const allowX = axes !== "vertical" && !overflowDisabled(resolvedX);
    const allowY = axes !== "horizontal" && !overflowDisabled(resolvedY);
    if (
        viewportStyle.overflow === undefined &&
        (viewportStyle.overflowX !== undefined || viewportStyle.overflowY !== undefined)
    ) {
        const { overflowX, overflowY, ...restStyle } = viewportStyle;
        const x = overflowX ?? defaultX;
        const y = overflowY ?? defaultY;
        return {
            style: {
                ...restStyle,
                overflow: x === y ? x : `${x} ${y}`,
            },
            allowX,
            allowY,
        };
    }
    return { style: { overflow: defaultOverflow, ...viewportStyle }, allowX, allowY };
}

/**
 * Scrollport backed by stock shadcn/ui `ScrollArea` (`@base-ui/react/scroll-area`).
 * Native scrollbars are suppressed on the viewport and replaced with overlay
 * shadcn `ScrollBar` tracks whose resting visibility follows `ThemeScope`'s
 * `data-scrollbar-visibility` (`automatic` vs `always`) or `[data-scrollbar-always]`.
 */
export function ScrollArea(props: ScrollAreaProps) {
    const {
        axes = "vertical",
        children,
        className,
        viewportClassName,
        viewportProps,
        viewportRef,
        viewportStyle,
        overlay,
        ...hostProps
    } = props;
    const inheritedVisibility = use(ScrollbarVisibilityContext);
    const horizontalOnly = axes === "horizontal";
    const {
        style: resolvedViewportStyle,
        allowX,
        allowY,
    } = viewportOverflowResolve(axes, viewportStyle);
    return (
        <ScrollAreaRoot
            data-scrollbar-visibility-fallback={
                inheritedVisibility === "always" ? "always" : undefined
            }
            {...hostProps}
            className={cn(
                "min-h-0 min-w-0",
                horizontalOnly ? "block overflow-visible" : "flex flex-col overflow-hidden",
                className,
            )}
            data-scrollbar-axes={axes}
            data-scrollbar-host=""
        >
            <ScrollAreaViewport
                {...viewportProps}
                className={cn(
                    "peer/scroll-viewport min-w-0",
                    horizontalOnly ? "min-h-auto flex-none" : "min-h-0 flex-auto",
                    viewportClassName,
                )}
                data-scrollbar-axes={axes}
                data-scrollbar-viewport=""
                ref={viewportRef}
                style={resolvedViewportStyle}
            >
                {children}
                <ScrollAreaContent
                    aria-hidden="true"
                    ref={scrollContentProbeRef}
                    style={CONTENT_PROBE_STYLE}
                />
            </ScrollAreaViewport>
            {overlay}
            {allowY ? (
                <ScrollBar
                    className={SCROLLBAR_CLASS}
                    orientation="vertical"
                    ref={scrollbarMountSyncRef}
                />
            ) : null}
            {allowX ? (
                <ScrollBar
                    className={SCROLLBAR_CLASS}
                    orientation="horizontal"
                    ref={scrollbarMountSyncRef}
                />
            ) : null}
            {allowX && allowY ? <ScrollAreaCorner /> : null}
        </ScrollAreaRoot>
    );
}
