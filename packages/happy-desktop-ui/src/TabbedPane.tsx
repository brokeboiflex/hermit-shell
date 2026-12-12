import { partitionComponentProps } from "./componentProps";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { KeyboardShortcut } from "./keyboardShortcut";
import { type MenuItem } from "./Menu";
import { Tabs, type TabItem, type TabsSize } from "./Tabs";
import { cn } from "./lib/utils";
import type { TabTransferTarget } from "./tabTransfer";

export type TabbedPaneProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** The pane's body: the content of the active tab. */
    children: ReactNode;
    tabs: TabItem[];
    activeId: string;
    onSelect: (id: string) => void;
    /** The reader is likely to select this tab next; see `Tabs`. */
    onIntent?: (id: string) => void;
    /** Reports a tab activated with a double click, such as pinning a preview. */
    onDoubleClick?: (id: string) => void;
    /** Closes a tab; supplying it gives every tab a hover-revealed close control. */
    onClose?: (id: string) => void;
    /** Accessible name of the close control, for example `Close session`. */
    closeLabel?: string;
    /** Non-visual shortcut announced on the active tab's close control. */
    closeShortcut?: KeyboardShortcut;
    closePresentation?: "trailing" | "overlay";
    closeRevealedId?: string;
    /** Full titles scroll at their natural widths instead of sharing equal cells. */
    tabSizing?: "equal" | "content";
    /** Fade the scroller's trailing edge while more tabs remain out of view. */
    overflowFade?: boolean;
    /** Commits a drag with the tab ids in their new order; supplying it makes tabs draggable. */
    onReorder?: (ids: readonly string[]) => void;
    /** Returns the context-menu actions available for one tab. Empty means no menu. */
    tabMenuItems?: (tab: TabItem) => MenuItem[];
    onTabMenuSelect?: (tab: TabItem, actionId: string) => void;
    /** Where a tab from this pane may be moved to; see `Tabs`. */
    transferTargets?: readonly TabTransferTarget[];
    /** Whether one tab may leave this pane at all. Default: all may. */
    transferable?: (tab: TabItem) => boolean;
    /** Reports a tab moved into one of the targets. The owner performs the move. */
    onTransfer?: (tabId: string, zone: string) => void;
    size?: TabsSize;
    /**
     * Controls that ride directly after the last tab, such as an "add tab"
     * affordance. They follow the shrinkable tab scrollport so they read as the
     * next thing after a short strip and stay reachable when a long strip
     * scrolls. Living outside that clip also lets their overlays float below.
     */
    actions?: ReactNode;
    /**
     * Controls pinned to the far end of the bar, clear of the tabs. Use this for
     * an affordance that belongs to the strip as a whole rather than to the tab
     * after the last one: it holds the same trailing gutter as the header above
     * it, so the two line up in one column no matter how many tabs there are.
     */
    trailing?: ReactNode;
};

/**
 * C-160 TabbedPane — a tab bar over a body that fills the remaining height, for
 * a surface whose content region hosts several peer documents.
 *
 * The bar is the component's reason to exist: it is a fixed row that never
 * grows, so an unbounded number of tabs scrolls horizontally inside it instead
 * of wrapping into a second row that would move the body. By default every tab is the same
 * width, the way a browser's are: labels truncate inside it, a long title never
 * widens its tab, and when the bar runs short the tabs shrink together down to
 * a minimum before the strip starts to scroll. The body owns its own
 * scrollports. Trailing actions follow the shrinkable tab scrollport, staying
 * beside short strips and remaining visible while long ones scroll.
 *
 * It renders exactly one body — whatever the owner passes as `children` for the
 * active tab — so switching tabs is the owner's state change, not a hidden
 * mount of every tab at once.
 *
 * The bar is a plain row around the stock-Tabs strip (`Tabs`). Its band
 * height is `--happy-tabbed-pane-band-height`, set per size on the pane; the
 * desktop shell restates it on the bar for its integrated title band, which
 * is why the bar's hook classes stay on these plain elements.
 */
/**
 * The band each size draws. Stock tab lists are 32px tall and their line
 * variant draws the active underline 1px below that, so the smallest band
 * leaves room for it.
 */
const BAND_HEIGHT: Record<TabsSize, string> = {
    small: "[--happy-tabbed-pane-band-height:36px]",
    medium: "[--happy-tabbed-pane-band-height:40px]",
    large: "[--happy-tabbed-pane-band-height:48px]",
};

export function TabbedPane(props: TabbedPaneProps) {
    const [local, rest] = partitionComponentProps(props, [
        "actions",
        "activeId",
        "children",
        "className",
        "closeLabel",
        "closeShortcut",
        "closePresentation",
        "closeRevealedId",
        "onClose",
        "onDoubleClick",
        "onIntent",
        "onReorder",
        "onSelect",
        "onTabMenuSelect",
        "onTransfer",
        "overflowFade",
        "size",
        "style",
        "tabMenuItems",
        "tabs",
        "tabSizing",
        "trailing",
        "transferTargets",
        "transferable",
    ]);
    const contentSized = local.tabSizing === "content";
    const scroller = useRef<HTMLDivElement>(null);
    const [overflowEnd, setOverflowEnd] = useState(false);
    const measureOverflow = (viewport: HTMLElement) => {
        setOverflowEnd(viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1);
    };
    // eslint-disable-next-line happy-react/no-layout-effect -- activation must reveal the committed tab before paint by moving its horizontal browser scrollport; depending only on activeId preserves a deliberate manual scroll until another tab is activated
    useLayoutEffect(() => {
        const viewport = scroller.current;
        const active = viewport?.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="tab"][aria-selected="true"]',
        );
        if (!viewport || !active) return;
        const viewportBounds = viewport.getBoundingClientRect();
        const activeBounds = active.getBoundingClientRect();
        let left = viewport.scrollLeft;
        if (local.tabSizing === "content" && activeBounds.width > viewportBounds.width) {
            // A full title may exceed the viewport. Start at its leading edge
            // so the name remains identifiable while the reader scrolls it.
            left += activeBounds.left - viewportBounds.left;
        } else if (activeBounds.right > viewportBounds.right) {
            // A newly appended tab lands against the trailing edge, like the
            // document and terminal strips in desktop editors.
            left += activeBounds.right - viewportBounds.right;
        } else if (activeBounds.left < viewportBounds.left) {
            left -= viewportBounds.left - activeBounds.left;
        } else {
            return;
        }
        viewport.scrollTo({ behavior: "auto", left });
    }, [local.activeId, local.tabSizing]);
    return (
        <div
            {...rest}
            className={cn(
                "happy-tabbed-pane flex min-h-0 min-w-0 flex-1 flex-col",
                BAND_HEIGHT[local.size ?? "small"],
                local.className,
            )}
            data-happy-desktop-ui="tabbed-pane"
            data-size={local.size ?? "small"}
            data-tab-sizing={local.tabSizing ?? "equal"}
            style={local.style}
        >
            {/* The bar owns the hairline, as an inset shadow so it never enters
                the box and the tabs keep the bar's whole height. */}
            <div
                className="happy-tabbed-pane__bar flex h-(--happy-tabbed-pane-band-height) flex-none items-stretch shadow-[inset_0_-1px_0_var(--border)]"
                data-happy-desktop-ui="tabbed-pane-bar"
            >
                {/* The strip scrolls horizontally and never vertically, with the
                    browser's own bar (styles/scrollbar.css): the band is a fixed
                    height, so when the tabs overflow the track arrives inside
                    the band and nothing moves. The trailing edge fades out
                    while more tabs remain out of view. */}
                <div
                    className="happy-tabbed-pane__scroller flex min-w-0 flex-[0_1_auto] overflow-x-auto overflow-y-hidden data-[fade-end]:[mask-image:linear-gradient(to_right,black_calc(100%_-_36px),transparent)]"
                    data-fade-end={local.overflowFade && overflowEnd ? "" : undefined}
                    data-happy-desktop-ui="tabbed-pane-scroller"
                    onScroll={
                        local.overflowFade
                            ? (event) => measureOverflow(event.currentTarget)
                            : undefined
                    }
                    ref={(node) => {
                        scroller.current = node;
                        if (!node || !local.overflowFade) return;
                        measureOverflow(node);
                        // The viewport and natural strip widths can change
                        // independently as panes resize or tab titles arrive.
                        const observer = new ResizeObserver(() => measureOverflow(node));
                        observer.observe(node);
                        if (node.firstElementChild) observer.observe(node.firstElementChild);
                        return () => observer.disconnect();
                    }}
                >
                    {/* The strip fills the scrollport. The scrollport's own
                        basis is the tabs at their full width, so a short strip
                        keeps the following action beside its last tab; when the
                        bar is narrower the scrollport shrinks, and equal tabs
                        give way with it. Content-sized tabs keep their full
                        titles and scroll. */}
                    <div
                        className={cn(
                            "happy-tabbed-pane__strip flex min-w-0 flex-auto items-center px-1",
                            contentSized && "min-w-max flex-none",
                        )}
                        data-happy-desktop-ui="tabbed-pane-strip"
                    >
                        <Tabs
                            activeId={local.activeId}
                            className={cn(
                                // In the integrated window band the root fills the strip's height.
                                "happy-tabbed-pane__tabs min-w-0 flex-auto in-data-[navigation-chrome=integrated]:self-stretch",
                                contentSized && "min-w-max flex-none",
                            )}
                            closeLabel={local.closeLabel}
                            closeShortcut={local.closeShortcut}
                            closePresentation={local.closePresentation}
                            closeRevealedId={local.closeRevealedId}
                            onClose={local.onClose}
                            onDoubleClick={local.onDoubleClick}
                            onIntent={local.onIntent}
                            onReorder={local.onReorder}
                            onSelect={local.onSelect}
                            onTabMenuSelect={local.onTabMenuSelect}
                            onTransfer={local.onTransfer}
                            size={local.size ?? "small"}
                            tabMenuItems={local.tabMenuItems}
                            tabSizing={contentSized ? "content" : "equal"}
                            tabs={local.tabs}
                            transferTargets={local.transferTargets}
                            transferable={local.transferable}
                        />
                    </div>
                </div>
                {local.actions ? (
                    /* Outside the clipping scrollport, so a shortcut hint can
                       float below the control instead of widening the bar. */
                    <div
                        className="happy-tabbed-pane__actions flex flex-none items-center gap-1 pr-2"
                        data-happy-desktop-ui="tabbed-pane-actions"
                    >
                        {local.actions}
                    </div>
                ) : null}
                {local.trailing ? (
                    /* Held against the bar's far edge whatever the tabs do. The
                       16px gutter is the ChannelHeader's, which lines it up with
                       the header control directly above it; an editor strip uses
                       the panel inset on both sides. */
                    <div
                        className={cn(
                            "happy-tabbed-pane__trailing ml-auto flex flex-none items-center gap-1",
                            contentSized ? "px-(--happy-panel-inset)" : "pr-4 pl-2",
                        )}
                        data-happy-desktop-ui="tabbed-pane-trailing"
                    >
                        {local.trailing}
                    </div>
                ) : null}
            </div>
            {/* The body, not the pane, owns scrolling: `min-h-0` lets it shrink
                inside the column instead of pushing the bar out of view. */}
            <div
                className="happy-tabbed-pane__body relative flex min-h-0 min-w-0 flex-1 flex-col"
                data-happy-desktop-ui="tabbed-pane-body"
            >
                {local.children}
            </div>
        </div>
    );
}
