import { partitionComponentProps } from "./componentProps";
import { Avatar } from "./Avatar";
import {
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent,
    type PointerEvent as ReactPointerEvent,
} from "react";
import { CircleQuestionMarkIcon, ClockIcon, MicIcon, XIcon } from "lucide-react";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Spinner } from "./components/ui/spinner";
import { Tabs as TabsRoot, TabsList, TabsTrigger } from "./components/ui/tabs";
import { fixedBlockMeasure } from "./fixedBlock";
import { haptic } from "./haptics";
import { FileKindIcon } from "./FileKindIcon";
import { Icon, type IconName } from "./Icon";
import type { KeyboardShortcut } from "./keyboardShortcut";
import { ContextMenu } from "./ContextMenu";
import { cn } from "./lib/utils";
import { type MenuItem } from "./Menu";
import { ShimmerText } from "./ShimmerText";
import { type ImageMark } from "./imageMark";
import {
    transferFocusClaim,
    transferFocusRequest,
    transferZoneAt,
    transferZonesArm,
    transferZonesDisarm,
    type TabTransferTarget,
} from "./tabTransfer";
export type TabsSize = "small" | "medium" | "large";
export type TabItem = {
    id: string;
    label: string;
    /** Whether a busy tab shimmers its label. Defaults to true. */
    labelShimmer?: boolean;
    icon?: IconName;
    /** A file's explicit path supplies the shared file-kind mark. */
    filePath?: string;
    badge?: number;
    /** False keeps a permanent tab visible when sibling tabs can be closed. */
    closable?: boolean;
    /** An italic, replaceable document preview rather than a permanent tab. */
    preview?: boolean;
    /**
     * Whether the work behind this tab is running. It spins in the trailing
     * lane, the one the close control uses, so a busy tab reads as busy without
     * giving up the icon or generated mark the reader picks the tab out by, and
     * a band of light travels through the tab's own title for as long as the
     * work lasts — the strip is read by its titles, and a 12px spinner at the
     * far edge of a tab is easy to pass over.
     */
    busy?: boolean;
    /**
     * Whether the work behind this tab is sitting inside a scheduled wait. A
     * lower-priority sibling of `busy`: it takes the same trailing lane with a
     * highlighted clock instead of the spinner, so a tab that is deliberately
     * doing nothing reads as waiting rather than as working or stalled. `busy`
     * outranks it — real work is the thing worth showing.
     */
    waiting?: boolean;
    /**
     * Whether the work behind this tab stopped to ask the reader something. It
     * takes the same trailing lane with a highlighted question mark and outranks
     * both `busy` and `waiting`: nothing moves until the reader answers, so the
     * tab neither spins nor shimmers its title.
     */
    awaitingInput?: boolean;
    /** Unsaved file content. Drawn as the classic dot in the tab's trailing lane. */
    dirty?: boolean;
    /** Marks the tab as carrying unread activity with a dot on its leading mark. */
    unread?: boolean;
    /** Unframed artwork for an explicitly opened entity. */
    imageMark?: ImageMark;
    /**
     * A face — a bot's or a person's picture — drawn by the same Avatar a
     * sidebar row draws it with, so a tab and its row wear one shape.
     */
    imageUrl?: string;
    /**
     * The tab is what a voice call is pointing at. Its own ring and microphone,
     * never the active or unread treatment.
     */
    voiceFocus?: boolean;
};

/**
 * The tab's leading mark: what the tab *is*. An explicit picture or face
 * outranks a file kind, which outranks a glyph; a tab with none has no mark,
 * so its title starts at the tab's edge. Unread rides on top of whichever mark
 * is there as a corner dot, or stands before the title when there is none.
 *
 * What the tab is *doing* is reported at the trailing edge instead, so a busy
 * tab keeps the mark the reader picks it out by.
 */
function tabLeadingMark(tab: TabItem, iconSize: 14 | 16 | 18) {
    const mark = tab.imageMark ? (
        <img
            alt={tab.imageMark.alt ?? ""}
            className="size-4 object-contain"
            src={tab.imageMark.src}
            srcSet={tab.imageMark.srcSet}
        />
    ) : tab.imageUrl !== undefined ? (
        <Avatar imageUrl={tab.imageUrl} initials="" size="xs" type="agent" />
    ) : tab.filePath !== undefined ? (
        <FileKindIcon path={tab.filePath} size={iconSize === 14 ? 14 : 16} />
    ) : tab.icon ? (
        <Icon name={tab.icon} size={iconSize} />
    ) : null;
    const unreadDot = (corner: boolean) => (
        <span
            aria-hidden={corner ? "true" : undefined}
            className={cn(
                "size-1.5 shrink-0 rounded-full bg-destructive",
                corner && "absolute -top-0.5 -right-0.5 ring-[1.5px] ring-background",
            )}
        />
    );
    if (mark === null)
        return tab.unread ? (
            <span
                aria-label={`${tab.label} has unread activity`}
                className="flex"
                data-happy-desktop-ui="tab-unread"
                role="img"
            >
                {unreadDot(false)}
            </span>
        ) : null;
    return (
        <span
            aria-label={tab.unread ? `${tab.label} has unread activity` : undefined}
            className="relative flex shrink-0 items-center justify-center"
            data-happy-desktop-ui={tab.unread ? "tab-unread" : "tab-icon"}
        >
            {mark}
            {tab.unread ? unreadDot(true) : null}
        </span>
    );
}

/**
 * What the tab is doing, for the trailing lane. A question waiting on the
 * reader outranks everything, and running work outranks a scheduled wait: a tab
 * doing both is doing real work, and that is the thing worth showing.
 */
function tabActivityMark(tab: TabItem) {
    if (tab.awaitingInput)
        return (
            <span
                aria-label={`${tab.label} is waiting for your answer`}
                className="flex text-destructive"
                data-happy-desktop-ui="tab-awaiting-input"
                role="img"
            >
                <CircleQuestionMarkIcon className="size-3" />
            </span>
        );
    if (tab.busy)
        return <Spinner aria-label={`${tab.label} is working`} data-happy-desktop-ui="tab-busy" />;
    if (tab.waiting)
        return (
            <span
                aria-label={`${tab.label} is waiting`}
                className="flex text-muted-foreground"
                data-happy-desktop-ui="tab-waiting"
                role="img"
            >
                <ClockIcon className="size-3" />
            </span>
        );
    if (tab.dirty)
        return (
            <span
                aria-label={`${tab.label} has unsaved changes`}
                className="size-2 rounded-full bg-foreground"
                data-happy-desktop-ui="tab-dirty"
                role="img"
            />
        );
    return null;
}
export type TabsProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    activeId: string;
    onSelect: (id: string) => void;
    /**
     * The reader is likely to select this tab next: the pointer settled on it or pressed it. Only
     * a hint, for loading what the tab shows ahead of time; nothing visible should change.
     */
    onIntent?: (id: string) => void;
    /** Reports a tab activated with a double click, such as pinning a preview. */
    onDoubleClick?: (id: string) => void;
    tabs: TabItem[];
    size?: TabsSize;
    /**
     * Closes a tab. Supplying it gives every tab a trailing close control that
     * appears while the pointer is over that tab, and whenever it holds keyboard
     * focus. Omit it for a bar whose tabs are fixed sections rather than
     * documents the reader opens and closes.
     */
    onClose?: (id: string) => void;
    /** Accessible name of the close control, for example `Close session`. */
    closeLabel?: string;
    /** Non-visual shortcut announced on the active tab's close control. */
    closeShortcut?: KeyboardShortcut;
    /** Accepted for existing hosts; the close control always sits over the trailing lane. */
    closePresentation?: "trailing" | "overlay";
    /**
     * `content` (default): each tab is as wide as its title. `equal`: every tab
     * is one width (160px), and they give way together down to 88px before the
     * strip around them has to scroll, the way a browser's tabs do.
     */
    tabSizing?: "equal" | "content";
    /** Controlled reveal for a tab whose close affordance should stay discoverable. */
    closeRevealedId?: string;
    /**
     * Commits a drag with the tab ids in their new order. Supplying it makes the
     * tabs draggable; the component only reports the order it was dragged into
     * and never reorders `tabs` itself, so the owner stays the one source of
     * order.
     */
    onReorder?: (ids: readonly string[]) => void;
    /** Returns the context-menu actions available for one tab. Empty means no menu. */
    tabMenuItems?: (tab: TabItem) => MenuItem[];
    onTabMenuSelect?: (tab: TabItem, actionId: string) => void;
    /**
     * The other places in the window a tab from this strip may be moved to.
     * Supplying them is what makes a tab leave the strip at all: it can be
     * dragged into the matching `TransferZone`, sent there with alt and the
     * arrow pointing at it, or moved from its own context menu.
     */
    transferTargets?: readonly TabTransferTarget[];
    /**
     * Whether one tab may leave this strip. Some cannot — a permanent section,
     * a view the other side has no form for — and they simply stay put rather
     * than offering a move that would have to be refused. Default: all may.
     */
    transferable?: (tab: TabItem) => boolean;
    /** Reports a tab moved into one of the targets. The owner performs the move. */
    onTransfer?: (tabId: string, zone: string) => void;
};
const iconSizes: Record<TabsSize, 14 | 16 | 18> = {
    small: 14,
    medium: 16,
    large: 18,
};

/** How long the pointer rests on a tab before the tab is reported as likely to be selected. */
const TAB_INTENT_DWELL_MS = 60;

/** Pointer travel that separates a click on a tab from a drag of it. */
const DRAG_THRESHOLD = 4;

/**
 * One in-progress drag. `widths` is measured once at pointer-down so the
 * geometry the drag reasons about cannot change under it while neighbours slide
 * around; `to` is where the dragged tab would land if the pointer lifted now.
 */
interface TabDrag {
    readonly id: string;
    readonly pointerId: number;
    readonly startX: number;
    readonly from: number;
    readonly to: number;
    readonly deltaX: number;
    readonly widths: readonly number[];
    /** False until the pointer passes the threshold, so a click still selects. */
    readonly moved: boolean;
    /** Where the pointer is, for the label that follows it out of the strip. */
    readonly pointerX: number;
    readonly pointerY: number;
    /** True once the pointer has left the strip: the tab is being carried. */
    readonly carried: boolean;
    /**
     * Where the carried label's fixed offsets are counted from, measured as the
     * tab is picked up out of the strip. The pointer is reported against the
     * window; the label is laid out against whatever contains the strip.
     */
    readonly carriedOriginX?: number;
    readonly carriedOriginY?: number;
    /** The transfer zone under the pointer, if the drop would land in one. */
    readonly zone?: string;
    /**
     * The element holding the pointer capture, so a gesture that ends without a
     * pointer-up — Escape, or this strip going away — can hand it back.
     */
    readonly captured?: HTMLElement;
}

/** Action ids of the menu's own move entries, which cannot collide with the owner's. */
const TRANSFER_MENU_PREFIX = "happy-tabs-transfer:";

/** Where the dragged tab lands: each neighbour it has passed by half its width. */
function dragTargetIndex(drag: TabDrag, deltaX: number): number {
    let index = drag.from;
    let travel = deltaX;
    while (travel > 0 && index < drag.widths.length - 1) {
        const next = drag.widths[index + 1]!;
        if (travel <= next / 2) break;
        travel -= next;
        index += 1;
    }
    while (travel < 0 && index > 0) {
        const previous = drag.widths[index - 1]!;
        if (-travel <= previous / 2) break;
        travel += previous;
        index -= 1;
    }
    return index;
}

/** The dragged id moved from its old index to its new one. */
function orderAfterDrag(ids: readonly string[], from: number, to: number): readonly string[] {
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved!);
    return next;
}

/**
 * How far a tab slides while another one is dragged across it: every tab between
 * the drag's origin and its target steps aside by exactly the dragged tab's
 * width, which is what makes the gap follow the pointer.
 */
function tabShift(drag: TabDrag, index: number): number {
    if (index === drag.from) return 0;
    const width = drag.widths[drag.from] ?? 0;
    if (drag.from < drag.to && index > drag.from && index <= drag.to) return -width;
    if (drag.to < drag.from && index >= drag.to && index < drag.from) return width;
    return 0;
}
/**
 * C-025 Tabs — the workspace tab strip, on shadcn's Tabs: a TabsList in its
 * `line` variant with one TabsTrigger per tab (its mark, its title, a count
 * Badge, and a trailing lane reporting what the tab is doing). The owner keeps
 * the selection: a press on a tab reports it through `onSelect`.
 *
 * With `onClose` each tab also carries a stock ghost icon Button that closes
 * it, revealed while the pointer is over the tab or the button has focus. With
 * `onReorder` the tabs can be dragged into a different order: the dragged tab
 * follows the pointer while its neighbours slide aside, and the new order is
 * reported once on release. Dragging a tab never selects it. With
 * `tabMenuItems` a right click opens the stock context menu of the actions the
 * owner returns for it, and with `transferTargets` a tab can be dragged, sent
 * with Alt and an arrow, or moved from that menu to another strip.
 */
export type TabsStripProps = Omit<TabsProps, "className" | "data-testid" | "style">;

/**
 * The tab strip inside a stock Tabs root: a `line` TabsList with drag, close,
 * context menu, and cross-pane transfer. Used by `Tabs` (standalone) and
 * `TabbedPane` (paired with a stock `TabsContent` under one `Tabs` root).
 */
export function TabsStrip(props: TabsStripProps) {
    const local = props;
    const size = () => local.size ?? "medium";
    const equal = local.tabSizing === "equal";
    // A pointer that rests on a tab, or presses it, reports the intent; one only passing over
    // reports nothing, and neither does a tab taken off the screen while the pointer rested.
    const intentTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const intent = (tab: HTMLElement, id: string, now: boolean): void => {
        clearTimeout(intentTimer.current);
        const onIntent = local.onIntent;
        if (onIntent === undefined) return;
        if (now) onIntent(id);
        else
            intentTimer.current = setTimeout(() => {
                if (tab.isConnected) onIntent(id);
            }, TAB_INTENT_DWELL_MS);
    };
    // The context menu is local UI state: it exists between the right click
    // that opened it and the dismissal or selection that closes it, and never
    // becomes product state.
    const [tabMenu, setTabMenu] = useState<{
        tab: TabItem;
        items: MenuItem[];
        x: number;
        y: number;
    }>();
    const openTabMenu = (tab: TabItem, event: MouseEvent<HTMLButtonElement>) => {
        const owned = local.tabMenuItems?.(tab) ?? [];
        // Moving the tab is this component's own act, so it offers it itself
        // rather than making every strip in the product word it again.
        const moves: MenuItem[] = movable(tab)
            ? targets().map((target) => ({
                  icon:
                      target.side === "leading"
                          ? ("panel-collapse" as const)
                          : ("panel-expand" as const),
                  id: `${TRANSFER_MENU_PREFIX}${target.zone}`,
                  kind: "item" as const,
                  label: `Move to ${target.label}`,
              }))
            : [];
        const items: MenuItem[] =
            moves.length > 0 && owned.some((entry) => entry.kind === "item")
                ? [...owned, { kind: "separator" as const }, ...moves]
                : [...owned, ...moves];
        if (!items.some((entry) => entry.kind === "item")) {
            setTabMenu(undefined);
            return;
        }
        event.preventDefault();
        setTabMenu({
            items,
            tab,
            x: event.clientX,
            y: event.clientY,
        });
    };
    // The drag is local UI state: it exists only between pointer-down and
    // pointer-up and never becomes the order, which the owner keeps owning. The
    // ref is what the handlers read, so a pointer event that arrives before
    // React has re-rendered still sees the drag that the previous one started;
    // the state exists only to paint it.
    const dragRef = useRef<TabDrag | undefined>(undefined);
    // A drag ends in a click on the tab that was dragged. Rearranging tabs is
    // not choosing one, so that click is swallowed; the flag is cleared by the
    // click it belongs to, or by the next press if the browser fires none.
    const dragClick = useRef(false);
    const [drag, dragPaint] = useState<TabDrag | undefined>(undefined);
    const list = useRef<HTMLDivElement>(null);
    const dragSet = (next: TabDrag | undefined): void => {
        dragRef.current = next;
        dragPaint(next);
    };
    /**
     * Ends the gesture whatever ended it: the tab stops being carried, the
     * pointer goes back to the document, and every zone in the window goes dark.
     * Releasing the capture is not automatic when the drag ends by any route
     * other than the pointer coming up.
     */
    const dragRelease = (): void => {
        const current = dragRef.current;
        if (current?.captured?.hasPointerCapture(current.pointerId))
            current.captured.releasePointerCapture(current.pointerId);
        dragSet(undefined);
        transferZonesDisarm();
    };
    // What a move has just done, for a reader who cannot see the tab travel.
    // Written into two regions in turn: a region given the same words twice has
    // not changed, and a screen reader says nothing about it, so each move
    // speaks from the region the previous one left silent.
    const [announcements, setAnnouncements] = useState<readonly [string, string]>(["", ""]);
    const [announceSlot, setAnnounceSlot] = useState(0);
    const moveAnnounce = (text: string): void => {
        const slot = announceSlot === 0 ? 1 : 0;
        setAnnounceSlot(slot);
        setAnnouncements(slot === 0 ? [text, ""] : ["", text]);
    };
    const targets = (): readonly TabTransferTarget[] => local.transferTargets ?? [];
    /** Whether this tab is one the owner lets leave the strip. */
    const movable = (tab: TabItem): boolean =>
        targets().length > 0 &&
        local.onTransfer !== undefined &&
        (local.transferable?.(tab) ?? true);
    /**
     * Moves one tab to a destination. `handed` is true when the reader moved it
     * without a pointer — with the keyboard, or from the menu — which is when
     * the moved tab should be waiting for them on the other side rather than
     * leaving focus on a strip that no longer holds it.
     */
    const transferRun = (tab: TabItem, target: TabTransferTarget, handed = false): void => {
        if (handed) transferFocusRequest(tab.id);
        local.onTransfer?.(tab.id, target.zone);
        haptic("impact");
        moveAnnounce(`${tab.label} moved to ${target.label}`);
    };

    // Whether a drag is in flight, rather than which one: the drag object is
    // replaced on every pointer move, and the listener below cares only that
    // there is something to cancel.
    const dragging = drag !== undefined;
    // eslint-disable-next-line happy-react/no-layout-effect -- Escape has to reach a drag that owns the pointer capture, and only the document hears it; the listener and the capture both live for one gesture and must be released imperatively
    useLayoutEffect(() => {
        if (!dragging) return;
        // Written out here rather than called from the render body: this effect
        // runs for the whole gesture, and a helper rebuilt on every render would
        // make its cleanup run — and so end the drag — on every render too.
        const release = () => {
            const current = dragRef.current;
            if (current?.captured?.hasPointerCapture(current.pointerId))
                current.captured.releasePointerCapture(current.pointerId);
            dragRef.current = undefined;
            dragPaint(undefined);
            transferZonesDisarm();
        };
        const cancel = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            // Dropped nowhere: the strip keeps the order it had and the tab
            // stays where it was, which is what makes a drag reversible.
            dragClick.current = true;
            release();
        };
        document.addEventListener("keydown", cancel);
        return () => {
            document.removeEventListener("keydown", cancel);
            // The zones are marked in the document rather than in this tree, so
            // a strip torn down mid-gesture — the project closed, the group
            // replaced — would otherwise leave them lit with nothing to drop.
            release();
        };
    }, [dragging]);

    // A tab moved here without a pointer is one the reader is still holding, in
    // the sense that matters to a keyboard: it has to be where the next key
    // press lands. The strip that lost it cannot do this, because by the time
    // the move has happened the tab is drawn here instead.
    // eslint-disable-next-line happy-react/no-layout-effect -- focus is a property of the document, not of this tree, and must be set on the rendered element before the reader's next key press reaches it
    useLayoutEffect(() => {
        const claimed = transferFocusClaim(local.tabs.map((tab) => tab.id));
        if (claimed === undefined) return;
        const arrived = list.current?.querySelector<HTMLElement>(
            `[data-happy-desktop-ui="tab"][data-tab-id="${CSS.escape(claimed)}"]`,
        );
        arrived?.focus();
    });

    const dragStart = (event: ReactPointerEvent<HTMLButtonElement>, index: number): void => {
        dragClick.current = false;
        // A strip whose tabs can only be moved to the other side of the window
        // is still a strip whose tabs are dragged: rearranging and moving out
        // are the same gesture, and either one alone is enough to start it.
        const draggable = local.onReorder !== undefined || movable(local.tabs[index]!);
        if (!draggable || event.button !== 0) return;
        // A pointer-down on the close control is that control's, not a drag.
        if ((event.target as HTMLElement).closest('[data-happy-desktop-ui="tab-close"]')) return;
        const widths = [...(list.current?.children ?? [])].map(
            (child) => (child as HTMLElement).offsetWidth,
        );
        const captured = event.currentTarget;
        captured.setPointerCapture(event.pointerId);
        // Every place this tab could go lights up as it is picked up, so where
        // a drag is allowed to end is visible before it has gone anywhere.
        if (movable(local.tabs[index]!)) transferZonesArm(targets().map((target) => target.zone));
        dragSet({
            captured,
            carried: false,
            deltaX: 0,
            from: index,
            id: local.tabs[index]!.id,
            moved: false,
            pointerId: event.pointerId,
            pointerX: event.clientX,
            pointerY: event.clientY,
            startX: event.clientX,
            to: index,
            widths,
        });
    };

    const dragMove = (event: ReactPointerEvent<HTMLButtonElement>): void => {
        const current = dragRef.current;
        if (!current || event.pointerId !== current.pointerId) return;
        const deltaX = event.clientX - current.startX;
        const strip = list.current?.getBoundingClientRect();
        const outside =
            strip !== undefined &&
            (event.clientY < strip.top ||
                event.clientY > strip.bottom ||
                event.clientX < strip.left ||
                event.clientX > strip.right);
        const tab = local.tabs[current.from];
        const carried = outside && tab !== undefined && movable(tab);
        if (!current.moved && !carried && Math.abs(deltaX) < DRAG_THRESHOLD) return;
        const zone = carried
            ? transferZoneAt(
                  event.clientX,
                  event.clientY,
                  targets().map((target) => target.zone),
              )
            : undefined;
        if (!carried && current.carried) transferZonesArm(targets().map((target) => target.zone));
        const carriedOrigin =
            carried && !current.carried && list.current
                ? fixedBlockMeasure(list.current)
                : undefined;
        // A tick when the tab crosses into a new slot, and one when it crosses
        // into a zone: both are the moment the drop's meaning changes.
        if (zone !== current.zone) haptic("selection");
        // While the tab is being carried the strip stops rearranging itself:
        // the drag has stopped being about the order it came from.
        const to = carried ? current.to : dragTargetIndex(current, deltaX);
        if (!carried && to !== current.to) haptic("selection");
        dragSet({
            ...current,
            carried,
            deltaX,
            moved: true,
            pointerX: event.clientX,
            pointerY: event.clientY,
            to,
            ...(carriedOrigin === undefined
                ? {}
                : { carriedOriginX: carriedOrigin.left, carriedOriginY: carriedOrigin.top }),
            ...(zone === undefined ? { zone: undefined } : { zone }),
        });
    };

    const dragEnd = (event: ReactPointerEvent<HTMLButtonElement>): void => {
        const current = dragRef.current;
        if (!current || event.pointerId !== current.pointerId) return;
        dragRelease();
        if (!current.moved) return;
        dragClick.current = true;
        const tab = local.tabs[current.from];
        // Released over a zone, the tab goes there. Released anywhere else
        // outside the strip it goes nowhere: a drag that ends over the
        // transcript is a drag the reader thought better of, not a drop.
        if (current.zone !== undefined && tab) {
            const target = targets().find((candidate) => candidate.zone === current.zone);
            if (target) transferRun(tab, target);
            return;
        }
        if (current.carried) return;
        if (current.to === current.from) return;
        haptic("impact");
        local.onReorder?.(
            orderAfterDrag(
                local.tabs.map((tab) => tab.id),
                current.from,
                current.to,
            ),
        );
    };

    /**
     * Alt and the arrow pointing at the destination, which is how a row is moved
     * in the sidebar too. A strip with one destination answers both arrows that
     * name it; a tab that cannot leave answers neither.
     */
    const moveByKey = (event: ReactKeyboardEvent<HTMLButtonElement>, tab: TabItem): void => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (!movable(tab)) return;
        const side = event.key === "ArrowLeft" ? "leading" : "trailing";
        const target = targets().find((candidate) => candidate.side === side);
        if (!target) return;
        event.preventDefault();
        // A hand already holds this tab: two moves of the same tab at once would
        // each be stated against a strip the other has already changed.
        if (dragRef.current) return;
        transferRun(tab, target, true);
    };

    return (
        <>
            <TabsList
                className={equal ? "max-w-full min-w-0" : undefined}
                data-close-presentation={local.closePresentation}
                data-dragging={drag?.moved ? "" : undefined}
                data-happy-desktop-ui="tabs"
                data-size={size()}
                ref={list}
                variant="line"
            >
                {local.tabs.map((tab, index) => {
                    const active = tab.id === local.activeId;
                    const dragged = drag?.moved === true && drag.from === index;
                    const carried = dragged && drag?.carried === true;
                    const shift = drag?.moved ? tabShift(drag, index) : 0;
                    const closable = local.onClose !== undefined && tab.closable !== false;
                    const activity = tabActivityMark(tab);
                    const revealed = tab.id === local.closeRevealedId;
                    return (
                        /* One cell per tab: it carries the drag's travel and
                           holds the close control beside the trigger, since a
                           button may not sit inside the trigger's button. */
                        <div
                            className={cn(
                                "group/tab relative flex h-full min-w-0 items-start transition-transform data-[dragged]:z-10 data-[dragged]:cursor-grabbing data-[dragged]:transition-none data-[reorderable]:touch-none",
                                equal ? "w-40 min-w-22 shrink" : "shrink-0",
                                carried && "opacity-30",
                                !drag?.moved && "transition-none",
                                tab.voiceFocus && "rounded-md ring-2 ring-(--success) ring-inset",
                            )}
                            data-carried={carried ? "" : undefined}
                            data-close-revealed={revealed ? "" : undefined}
                            data-dragged={dragged ? "" : undefined}
                            data-happy-desktop-ui="tab-cell"
                            data-reorderable={local.onReorder || movable(tab) ? "" : undefined}
                            key={tab.id}
                            style={
                                dragged && !carried
                                    ? { transform: `translateX(${drag!.deltaX}px)` }
                                    : shift !== 0
                                      ? { transform: `translateX(${shift}px)` }
                                      : undefined
                            }
                        >
                            <TabsTrigger
                                className={equal ? "w-full min-w-0" : undefined}
                                data-happy-desktop-ui="tab"
                                data-preview={tab.preview ? "" : undefined}
                                data-tab-id={tab.id}
                                data-voice-focus={tab.voiceFocus ? "" : undefined}
                                onClick={() => {
                                    if (dragClick.current) {
                                        dragClick.current = false;
                                        return;
                                    }
                                    local.onSelect(tab.id);
                                }}
                                onContextMenu={(event) => openTabMenu(tab, event)}
                                onDoubleClick={() => local.onDoubleClick?.(tab.id)}
                                onKeyDown={(event) => moveByKey(event, tab)}
                                onPointerCancel={dragEnd}
                                onPointerDown={(event) => {
                                    if (event.button === 0)
                                        intent(event.currentTarget, tab.id, true);
                                    dragStart(event, index);
                                }}
                                onPointerEnter={(event) =>
                                    intent(event.currentTarget, tab.id, false)
                                }
                                onPointerLeave={() => clearTimeout(intentTimer.current)}
                                onPointerMove={dragMove}
                                onPointerUp={dragEnd}
                                value={tab.id}
                            >
                                {tabLeadingMark(tab, iconSizes[size()])}
                                <span
                                    className={cn(
                                        // A busy title is ShimmerText, an atomic box of its
                                        // own; laid out as a truncating block it ends in the
                                        // same ellipsis a resting title does.
                                        "min-w-0 truncate *:block *:truncate",
                                        equal && "flex-1 text-left",
                                        tab.preview && "italic",
                                    )}
                                    data-happy-desktop-ui="tab-label"
                                >
                                    {/* A band of light wipes through a busy
                                        tab's own title; it never restyles it. */}
                                    {tab.busy &&
                                    !tab.awaitingInput &&
                                    tab.labelShimmer !== false ? (
                                        <ShimmerText sweep="sheen" tone="inherit">
                                            {tab.label}
                                        </ShimmerText>
                                    ) : (
                                        tab.label
                                    )}
                                </span>
                                {tab.voiceFocus ? (
                                    <span
                                        aria-label="Voice focus"
                                        className="flex text-(--success)"
                                        data-happy-desktop-ui="tab-voice"
                                        role="img"
                                    >
                                        <MicIcon className="size-3" />
                                    </span>
                                ) : null}
                                {tab.badge !== undefined ? (
                                    <Badge
                                        data-happy-desktop-ui="count-badge"
                                        variant={active ? "default" : "secondary"}
                                    >
                                        {tab.badge}
                                    </Badge>
                                ) : null}
                                {local.onClose !== undefined ||
                                tab.busy !== undefined ||
                                activity ? (
                                    /* One lane at the trailing edge, for what
                                       the tab is doing; the close control is
                                       laid over it, so a tab that is merely
                                       closable keeps one lane, not two. The
                                       lane stays whenever the strip closes tabs
                                       or the tab reports work, so starting or
                                       finishing work, or losing its close,
                                       never moves the title. */
                                    <span
                                        className={cn(
                                            "flex size-4 shrink-0 items-center justify-center",
                                            closable &&
                                                "group-hover/tab:opacity-0 group-data-[close-revealed]/tab:opacity-0",
                                        )}
                                        data-happy-desktop-ui="tab-trailing"
                                    >
                                        {activity}
                                    </span>
                                ) : null}
                            </TabsTrigger>
                            {closable ? (
                                <span
                                    className="absolute top-1/2 right-0.5 flex -translate-y-1/2 opacity-0 group-hover/tab:opacity-100 group-data-[close-revealed]/tab:opacity-100 group-data-[dragged]/tab:opacity-0 focus-within:opacity-100"
                                    data-happy-desktop-ui="tab-close-lane"
                                >
                                    <Button
                                        aria-keyshortcuts={
                                            active ? local.closeShortcut?.aria : undefined
                                        }
                                        aria-label={local.closeLabel ?? "Close tab"}
                                        data-happy-desktop-ui="tab-close"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            local.onClose!(tab.id);
                                        }}
                                        size="icon-xs"
                                        variant="ghost"
                                    >
                                        <XIcon />
                                    </Button>
                                </span>
                            ) : null}
                        </div>
                    );
                })}
            </TabsList>
            {drag?.carried && local.tabs[drag.from] ? (
                /* The tab under the pointer once it has left the strip. It is
                   drawn at the pointer rather than in the bar because that is
                   where the tab now is, and it never takes the pointer: the
                   drop zone is found by hit-testing what is underneath. */
                <span
                    aria-hidden="true"
                    className="pointer-events-none fixed z-60 flex -translate-x-1/2 -translate-y-1/2"
                    data-happy-desktop-ui="tab-carried"
                    data-over={drag.zone === undefined ? undefined : ""}
                    style={{
                        left: drag.pointerX - (drag.carriedOriginX ?? 0),
                        top: drag.pointerY - (drag.carriedOriginY ?? 0),
                    }}
                >
                    <Badge variant={drag.zone === undefined ? "secondary" : "default"}>
                        {local.tabs[drag.from]!.label}
                    </Badge>
                </span>
            ) : null}
            {/* Said out loud, never drawn. Both regions stay mounted, because a
                region that arrives with its own text is one a screen reader may
                never have been watching. */}
            {announcements.map((text, slot) => (
                <span
                    aria-live="polite"
                    className="sr-only"
                    data-happy-desktop-ui="tabs-announcement"
                    key={slot === 0 ? "first" : "second"}
                    role="status"
                >
                    {text}
                </span>
            ))}
            {tabMenu ? (
                <ContextMenu
                    items={tabMenu.items}
                    onClose={() => setTabMenu(undefined)}
                    onSelect={(actionId) => {
                        const tab = tabMenu.tab;
                        setTabMenu(undefined);
                        if (actionId.startsWith(TRANSFER_MENU_PREFIX)) {
                            const zone = actionId.slice(TRANSFER_MENU_PREFIX.length);
                            const target = targets().find((candidate) => candidate.zone === zone);
                            if (target) transferRun(tab, target, true);
                            return;
                        }
                        local.onTabMenuSelect?.(tab, actionId);
                    }}
                    width={216}
                    x={tabMenu.x}
                    y={tabMenu.y}
                />
            ) : null}
        </>
    );
}

export function Tabs(props: TabsProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "closeLabel",
        "closeShortcut",
        "closePresentation",
        "closeRevealedId",
        "style",
        "activeId",
        "onClose",
        "onDoubleClick",
        "onIntent",
        "onReorder",
        "onSelect",
        "onTabMenuSelect",
        "onTransfer",
        "tabMenuItems",
        "tabs",
        "tabSizing",
        "size",
        "transferTargets",
        "transferable",
    ]);
    return (
        <TabsRoot
            {...rest}
            className={cn("w-full", local.className)}
            data-happy-desktop-ui="tabs-root"
            style={local.style}
            // The owner keeps the selection; a press reports it through
            // `onSelect` (the trigger's own click), so the stock root is only
            // told which tab is active.
            value={local.activeId}
        >
            <div className="flex w-full items-center border-b border-border">
                <TabsStrip
                    activeId={local.activeId}
                    closeLabel={local.closeLabel}
                    closePresentation={local.closePresentation}
                    closeRevealedId={local.closeRevealedId}
                    closeShortcut={local.closeShortcut}
                    onClose={local.onClose}
                    onDoubleClick={local.onDoubleClick}
                    onIntent={local.onIntent}
                    onReorder={local.onReorder}
                    onSelect={local.onSelect}
                    onTabMenuSelect={local.onTabMenuSelect}
                    onTransfer={local.onTransfer}
                    size={local.size}
                    tabMenuItems={local.tabMenuItems}
                    tabSizing={local.tabSizing}
                    tabs={local.tabs}
                    transferTargets={local.transferTargets}
                    transferable={local.transferable}
                />
            </div>
        </TabsRoot>
    );
}
