import { type ReactNode } from "react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./components/ui/resizable";

const DEFAULT_BOTTOM_HEIGHT = 320;
const DEFAULT_MIN_HEIGHT = 120;

export interface SplitColumnProps {
    /** The upper region. It takes whatever height the lower one leaves. */
    top: ReactNode;
    /** The lower region, whose height the divider owns. */
    bottom: ReactNode;
    /** Starting height of the lower region in pixels. */
    defaultBottomHeight?: number;
    minTopHeight?: number;
    minBottomHeight?: number;
    /** Accessible name of the divider. */
    resizeLabel?: string;
}

/**
 * Two stacked regions separated by a draggable horizontal divider: shadcn's
 * Resizable as its Vertical example composes it — ResizablePanelGroup with
 * `orientation="vertical"`, two ResizablePanels, and a ResizableHandle that
 * the pointer drags and the keyboard moves (arrows, Home, End).
 *
 * The lower region's height is the boundary, in pixels, because it holds
 * fixed-cell content (a terminal grid) whose useful size a user sets
 * deliberately; the upper one is a list that reads fine at any height. Both
 * minimums hold against the live column height. The height is local UI state,
 * like the shell's own splitters, and callers stay props-only.
 */
export function SplitColumn(props: SplitColumnProps) {
    const minTop = props.minTopHeight ?? DEFAULT_MIN_HEIGHT;
    const minBottom = props.minBottomHeight ?? DEFAULT_MIN_HEIGHT;
    return (
        <ResizablePanelGroup data-happy-desktop-ui="split-column" orientation="vertical">
            <ResizablePanel data-happy-desktop-ui="split-column-top" minSize={minTop}>
                <div className="flex h-full min-h-0 flex-col overflow-hidden">{props.top}</div>
            </ResizablePanel>
            <ResizableHandle
                aria-label={props.resizeLabel ?? "Resize"}
                data-happy-desktop-ui="split-column-handle"
            />
            {/* The lower region keeps its pixel height when the column itself
                grows or shrinks; the upper one absorbs the difference. */}
            <ResizablePanel
                data-happy-desktop-ui="split-column-bottom"
                defaultSize={props.defaultBottomHeight ?? DEFAULT_BOTTOM_HEIGHT}
                groupResizeBehavior="preserve-pixel-size"
                minSize={minBottom}
            >
                <div className="flex h-full min-h-0 flex-col overflow-hidden">{props.bottom}</div>
            </ResizablePanel>
        </ResizablePanelGroup>
    );
}
