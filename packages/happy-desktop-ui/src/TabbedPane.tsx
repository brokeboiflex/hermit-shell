import { partitionComponentProps } from "./componentProps";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Tabs as TabsRoot, TabsContent } from "./components/ui/tabs";
import type { KeyboardShortcut } from "./keyboardShortcut";
import { type MenuItem } from "./Menu";
import { TabsStrip, type TabItem, type TabsSize } from "./Tabs";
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
     * What heads the bar before any tab: the name of the one document a pane
     * shows when it is not a strip of peers, such as a `PaneTitle`. It keeps
     * its natural width and gives way only when the bar is too narrow.
     */
    leading?: ReactNode;
    /**
     * Controls pinned to the far end of the bar, clear of the tabs. Use this for
     * an affordance that belongs to the strip as a whole rather than to the tab
     * after the last one: it holds the same trailing gutter as the header above
     * it, so the two line up in one column no matter how many tabs there are.
     */
    trailing?: ReactNode;
};

/**
 * C-160 TabbedPane — stock shadcn Tabs (`Tabs` root, `line` `TabsList` band,
 * and `TabsContent` body) for a surface whose content region hosts several peer
 * documents.
 *
 * The band takes the stock `TabsList` height and owns a single bottom border on
 * the panel's own surface (no separate chrome fill or second hairline). An
 * unbounded number of tabs scrolls horizontally inside the band without
 * wrapping, while `actions` follow the scrollport and `trailing` anchors to the
 * far edge; `leading` heads the bar before the tabs. It renders one active
 * `TabsContent` body for `activeId`.
 */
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
        "leading",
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
        <TabsRoot
            {...rest}
            className={cn("min-w-0 flex-1", local.className)}
            data-happy-desktop-ui="tabbed-pane"
            data-size={local.size ?? "small"}
            data-tab-sizing={local.tabSizing ?? "equal"}
            style={local.style}
            value={local.activeId}
        >
            {/* Stock line TabsList owns the band height and sits directly on a
                single bottom border in the panel's own surface tone. */}
            <div
                className="flex flex-none items-center border-b border-border"
                data-happy-desktop-ui="tabbed-pane-bar"
            >
                {local.leading ? (
                    <div
                        className="flex min-w-0 flex-[0_1_auto] items-center pl-1"
                        data-happy-desktop-ui="tabbed-pane-leading"
                    >
                        {local.leading}
                    </div>
                ) : null}
                {/* The strip scrolls horizontally and never vertically, without
                    a bar under the tabs. The trailing edge fades out while more
                    tabs remain out of view. */}
                <div
                    className="no-scrollbar flex min-w-0 flex-[0_1_auto] overflow-x-auto overflow-y-hidden data-[fade-end]:[mask-image:linear-gradient(to_right,black_calc(100%_-_36px),transparent)]"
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
                    <div
                        className={cn(
                            "flex min-w-0 flex-auto items-center px-1",
                            contentSized && "min-w-max flex-none",
                        )}
                        data-happy-desktop-ui="tabbed-pane-strip"
                    >
                        <TabsStrip
                            activeId={local.activeId}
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
                        className="flex flex-none items-center gap-1 pr-2"
                        data-happy-desktop-ui="tabbed-pane-actions"
                    >
                        {local.actions}
                    </div>
                ) : null}
                {local.trailing ? (
                    /* Held against the bar's far edge whatever the tabs do. */
                    <div
                        className={cn(
                            "ml-auto flex flex-none items-center gap-1",
                            contentSized ? "px-1.5" : "pr-4 pl-2",
                        )}
                        data-happy-desktop-ui="tabbed-pane-trailing"
                    >
                        {local.trailing}
                    </div>
                ) : null}
            </div>
            {/* The body, not the pane, owns scrolling: the inner flex column
                fills the panel box via absolute inset-0 so it never refuses to
                shrink and stays flush under the tab bar border. */}
            <TabsContent
                className="relative -mt-2 min-w-0 flex-1"
                data-happy-desktop-ui="tabbed-pane-body"
                value={local.activeId}
            >
                <div className="absolute inset-0 flex min-h-0 min-w-0 flex-col">
                    {local.children}
                </div>
            </TabsContent>
        </TabsRoot>
    );
}
