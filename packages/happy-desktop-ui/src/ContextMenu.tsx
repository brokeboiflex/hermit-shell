import { use, useRef, useState } from "react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuPortal,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import { MenuItems, type MenuItem } from "./Menu";
import {
    WindowOverlay,
    WindowOverlayHostContext,
    WindowOverlayRetainedContext,
} from "./WindowOverlay";

export interface ContextMenuProps {
    /** Where the pointer was when the menu was asked for, in viewport pixels. */
    readonly x: number;
    readonly y: number;
    readonly items: readonly MenuItem[];
    /** A row was chosen. The owner closes the menu; the choice does not close it by itself. */
    readonly onSelect: (id: string) => void;
    /** The menu was dismissed without a choice: a click elsewhere, Escape, or Tab. */
    readonly onClose: () => void;
    readonly width?: number;
    /**
     * The menu has closed, for an owner that puts the focus somewhere: a menu
     * opened from a row can put it back on that row. The menu itself never
     * moves focus when it closes, as the point it hangs from cannot hold it.
     */
    readonly onCloseAutoFocus?: (event: Event) => void;
    readonly "data-testid"?: string;
}

/**
 * A menu opened at the pointer rather than off a control: shadcn's
 * DropdownMenu, held open by its owner and anchored to a zero-size point where
 * the pointer was. It is controlled: the owner decides that it is open and
 * where, and takes it down on a choice or a dismissal, so the same menu serves
 * a link in a message and a row in a list without either owning a copy of the
 * open/close logic. (Base UI's ContextMenu opens itself from a right-click on
 * its own trigger area, so the dropdown is the primitive here, placed the way
 * a context menu sits: to the right of the point, 2px off, aligned to its
 * start.)
 *
 * Base UI places the card beside the point, flips and shifts it to stay inside
 * the window, moves focus into it, and runs the keyboard: arrows (wrapping),
 * Home and End, typeahead, Enter and Space. Escape, Tab, or a click anywhere
 * else dismiss it; Base UI stops Escape at the menu, so it does not also close
 * a dialog beneath. The menu is modal, as shadcn's are by default, so the
 * click that dismisses it does not also press whatever was underneath.
 *
 * Opened from inside a retained view, the menu hangs off a layer in the
 * window's overlay lane that the view takes away with it when it hides, and
 * brings back when it is shown again: a hidden view's menu is neither seen
 * nor focusable. Elsewhere it hangs off the document body.
 */
export function ContextMenu(props: ContextMenuProps) {
    const select = (event: Event, id: string): void => {
        // The owner closes the menu, so a choice that fails (a refused
        // clipboard write) can leave it open to try again.
        event.preventDefault();
        props.onSelect(id);
    };
    const onCloseAutoFocus = props.onCloseAutoFocus;
    const popup = useRef<HTMLDivElement>(null);
    const retained = use(WindowOverlayRetainedContext) && use(WindowOverlayHostContext) !== null;
    // The retained view's overlay layer; the menu waits for it to be in the
    // document (a null container) rather than open in the body first.
    const [layer, setLayer] = useState<HTMLDivElement | null>(null);
    const menu = (
        <DropdownMenu
            onOpenChange={(open, details) => {
                if (open) return;
                // A choice is the owner's to close on, never the menu's.
                if (details.reason === "item-press") {
                    details.cancel();
                    return;
                }
                props.onClose();
            }}
            open
        >
            {/* The point the menu hangs from, portalled beside the menu, so
                no transformed ancestor of the owner moves it; the menu's own
                portal nests inside this one. It is never focused: out of the
                tab order and hidden from assistive technology. */}
            <DropdownMenuPortal container={retained ? layer : undefined}>
                <DropdownMenuTrigger
                    nativeButton={false}
                    render={
                        <span
                            aria-hidden="true"
                            className="pointer-events-none fixed size-0"
                            data-happy-desktop-ui="context-menu-anchor"
                            style={{ left: props.x, top: props.y }}
                            tabIndex={-1}
                        />
                    }
                />
                <DropdownMenuContent
                    align="start"
                    // `w-auto`: the anchor has no width for the stock anchor-width
                    // to follow.
                    className="w-auto"
                    data-happy-desktop-ui="context-menu"
                    data-testid={props["data-testid"]}
                    // Base UI never moves focus when the menu goes: the owner takes
                    // it down after a choice that may itself move focus (a rename
                    // field), and the point the menu hangs from cannot hold focus.
                    // Base UI also asks this while the menu is still up, whenever
                    // its focus bookkeeping restarts, so the owner hears of a
                    // close only once the menu has left the document.
                    finalFocus={() => {
                        const node = popup.current;
                        if (onCloseAutoFocus !== undefined)
                            queueMicrotask(() => {
                                if (node?.isConnected) return;
                                onCloseAutoFocus(new Event("closeautofocus", { cancelable: true }));
                            });
                        return false;
                    }}
                    onClick={(event) => event.stopPropagation()}
                    onContextMenu={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                    }}
                    onKeyDown={(event) => {
                        // Tab dismisses the menu where focus is, rather than
                        // carrying focus on past the hidden point it hangs from.
                        if (event.key !== "Tab") return;
                        event.preventDefault();
                        props.onClose();
                    }}
                    ref={popup}
                    side="right"
                    sideOffset={2}
                    style={props.width === undefined ? undefined : { width: props.width }}
                >
                    <MenuItems items={props.items} onSelect={select} />
                </DropdownMenuContent>
            </DropdownMenuPortal>
        </DropdownMenu>
    );
    if (!retained) return menu;
    return (
        <>
            <WindowOverlay>
                <div
                    className="contents"
                    data-happy-desktop-ui="context-menu-layer"
                    ref={setLayer}
                />
            </WindowOverlay>
            {menu}
        </>
    );
}
