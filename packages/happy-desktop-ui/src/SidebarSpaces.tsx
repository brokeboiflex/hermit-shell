import { partitionComponentProps } from "./componentProps";
import {
    useLayoutEffect,
    useRef,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
    type UIEvent as ReactUIEvent,
} from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "./components/ui/tabs";
import { haptic } from "./haptics";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";

/**
 * One space: a separate list of work the reader keeps apart from the others,
 * with its own mark in the switcher and its own body in the column.
 */
export type SidebarSpace = {
    /** The space's body, kept mounted while another space is showing. */
    content?: ReactNode;
    /**
     * A single emoji as the space's mark instead of a house glyph, for a space
     * whose mark the reader chose themselves. It is content rather than an icon,
     * so it is stated apart from `icon`, and a space carrying both shows the
     * emoji — the mark the reader picked outranks the fallback.
     */
    emoji?: string;
    /** The space's mark in the switcher. Defaults to a plain dot. */
    icon?: IconName;
    id: string;
    /** What the space is called, read by its control and by assistive software. */
    label: string;
};

/** Height of the switcher strip pinned under the spaces. */
export const SIDEBAR_SPACES_BAR_HEIGHT = 40;
/** Edge length of one space control in the switcher strip. */
export const SIDEBAR_SPACES_DOT_SIZE = 28;

export type SidebarSpacesProps = Omit<HTMLAttributes<HTMLDivElement>, "style" | "onSelect"> & {
    activeSpaceId: string;
    className?: string;
    /**
     * A control at the leading edge of the switcher strip, opposite the add
     * control, for an act that belongs to the column rather than to any one
     * space. The strip keeps the marks centred whether or not it is there.
     */
    leading?: ReactNode;
    /**
     * Makes a new space, from the trailing control in the strip. Without it the
     * set of spaces is fixed and no control is offered, rather than one wired to
     * nothing.
     */
    onSpaceCreate?: () => void;
    onSpaceSelect: (id: string) => void;
    spaces: readonly SidebarSpace[];
    style?: CSSProperties;
};

function SpaceMark(props: { space: SidebarSpace }) {
    if (props.space.emoji !== undefined)
        return (
            /* A fixed square the size of the glyph lane beside it, so a wide or
               tall emoji still occupies exactly one lane and the strip never
               shifts around it. */
            <span
                aria-hidden="true"
                className="flex size-4 items-center justify-center overflow-hidden text-sm leading-4"
                data-happy-desktop-ui="sidebar-space-emoji"
            >
                {props.space.emoji}
            </span>
        );
    return <Icon name={props.space.icon ?? "dot"} />;
}

/**
 * C-261 SidebarSpaces — the spaces a navigation column is divided into, one
 * showing at a time, with the switcher strip pinned beneath them.
 *
 * The spaces sit side by side in a horizontal scrollport that snaps to one
 * space at a time, so a two-finger swipe is carried by the platform's own
 * scrolling rather than by anything reimplemented here. That is what makes it
 * feel native: the rubber-band at the ends, the momentum, the way a space
 * follows the fingers and then anchors, and the way a swipe can be caught
 * mid-flight all belong to the compositor, and none of them survive being
 * approximated with a transform driven from wheel deltas.
 *
 * Every space stays mounted while another is showing, so scroll position,
 * selection, focus, and any open panel inside a space survive being switched
 * away from and back.
 *
 * The switcher strip is a stock TabsList of icon-only TabsTriggers (arrow keys
 * move between the spaces and choose them), with a stock ghost icon Button to
 * add a space, on the sidebar's own border.
 *
 * Which space is current still belongs to the caller. The scrollport reports
 * the space it has settled nearest as the gesture crosses into it, and the
 * caller says it back through `activeSpaceId`; pressing a mark scrolls the
 * scrollport to that space, so both routes end in the same place.
 */
export function SidebarSpaces(props: SidebarSpacesProps) {
    const [local, rest] = partitionComponentProps(props, [
        "activeSpaceId",
        "className",
        "leading",
        "onSpaceCreate",
        "onSpaceSelect",
        "spaces",
        "style",
    ]);
    const viewport = useRef<HTMLDivElement>(null);
    /*
     * The space a scroll of our own is travelling to, while it is travelling.
     *
     * Pressing a mark two spaces away scrolls across the space in between, and
     * that space is momentarily the nearest one. Reporting it would change the
     * current space mid-flight, and the effect below — seeing the scrollport
     * already holding the space it had just been asked for — would let the
     * journey end there. So a scroll we started reports nothing until it
     * arrives; a gesture, which sets nothing here, reports as it goes.
     */
    const settling = useRef<number | undefined>(undefined);
    const hasBodies = () => local.spaces.some((space) => space.content !== undefined);
    const select = (id: string) => {
        if (id === local.activeSpaceId) return;
        haptic("selection");
        local.onSpaceSelect(id);
    };
    /** The space a given scroll offset is nearest, which is the one it will snap to. */
    const nearest = (node: HTMLDivElement) =>
        node.clientWidth === 0 ? 0 : Math.round(node.scrollLeft / node.clientWidth);
    /*
     * Keeping the scrollport on the space the caller says is current. This is
     * the one genuinely imperative edge of the component: scroll offset lives in
     * the DOM rather than in the render tree, so an `activeSpaceId` that changed
     * for a reason other than the gesture — a mark pressed, a space opened from
     * elsewhere — can only be applied by scrolling.
     *
     * It is deliberately inert while the scrollport already holds that space,
     * which is exactly the case during a swipe: the gesture reports the space it
     * is crossing into and the prop comes back matching, so this never
     * interrupts the platform's own momentum with a scroll of its own.
     */
    const activeSpaceId = local.activeSpaceId;
    const spaceIds = local.spaces.map((space) => space.id).join("\u0000");
    // eslint-disable-next-line happy-react/no-layout-effect -- scroll offset is DOM state, so a controlled active space can only be applied imperatively; the guard above keeps it from interrupting a live gesture
    useLayoutEffect(() => {
        const node = viewport.current;
        if (node === null || node.clientWidth === 0) return;
        const found = spaceIds.split("\u0000").indexOf(activeSpaceId);
        const target = found < 0 ? 0 : found;
        if (Math.round(node.scrollLeft / node.clientWidth) === target) return;
        settling.current = target;
        node.scrollTo({
            behavior: node.scrollLeft === 0 && target === 0 ? "auto" : "smooth",
            left: target * node.clientWidth,
        });
    }, [activeSpaceId, spaceIds]);
    return (
        <div
            {...rest}
            className={cn(
                "flex h-full w-full min-h-0 min-w-0 flex-auto flex-col select-none",
                local.className,
            )}
            data-happy-desktop-ui="sidebar-spaces"
            style={local.style}
        >
            {hasBodies() ? (
                /* The spaces side by side in a horizontal scrollport that snaps
                   to one space at a time. The swipe is the platform's own
                   scrolling, and the strip below already says which space is
                   showing, so the scrollport shows no bar of its own. */
                <div
                    className="flex min-h-0 w-full min-w-0 flex-auto snap-x snap-mandatory touch-pan-x touch-pan-y overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    data-happy-desktop-ui="sidebar-spaces-viewport"
                    /* The space being crossed into is reported as it is crossed,
                       rather than once the scrolling stops, so the marks below
                       keep up with the fingers the way a native pager's do. */
                    onScroll={(event: ReactUIEvent<HTMLDivElement>) => {
                        const at = nearest(event.currentTarget);
                        if (settling.current !== undefined) {
                            if (settling.current !== at) return;
                            settling.current = undefined;
                            return;
                        }
                        const space = local.spaces[at];
                        if (space) select(space.id);
                    }}
                    ref={viewport}
                >
                    {local.spaces.map((space) => (
                        <div
                            className="flex h-full w-full min-w-0 min-h-0 flex-none snap-start snap-always flex-col"
                            data-active={space.id === local.activeSpaceId ? "" : undefined}
                            data-happy-desktop-ui="sidebar-spaces-pane"
                            data-space-id={space.id}
                            key={space.id}
                        >
                            {space.content}
                        </div>
                    ))}
                </div>
            ) : null}
            {/* Two equal lanes either side keep the marks on the column's
                centre whether one lane, both, or neither carries a control. */}
            <div
                className="flex h-10 shrink-0 items-center gap-2 border-t border-sidebar-border px-2"
                data-happy-desktop-ui="sidebar-spaces-bar"
            >
                <div className="flex min-w-0 flex-1 basis-0 items-center gap-1">
                    {local.leading}
                </div>
                <Tabs
                    onValueChange={(value: unknown) => {
                        if (typeof value === "string") select(value);
                    }}
                    value={local.activeSpaceId}
                >
                    <TabsList
                        activateOnFocus
                        aria-label="Spaces"
                        data-happy-desktop-ui="sidebar-spaces-dots"
                    >
                        {local.spaces.map((space) => (
                            <TabsTrigger
                                aria-label={space.label}
                                data-happy-desktop-ui="sidebar-space-dot"
                                data-space-id={space.id}
                                key={space.id}
                                title={space.label}
                                value={space.id}
                            >
                                <SpaceMark space={space} />
                            </TabsTrigger>
                        ))}
                    </TabsList>
                </Tabs>
                <div className="flex min-w-0 flex-1 basis-0 items-center justify-end gap-1">
                    {local.onSpaceCreate ? (
                        <Button
                            aria-label="New space"
                            data-happy-desktop-ui="sidebar-spaces-add"
                            onClick={local.onSpaceCreate}
                            size="icon-sm"
                            title="New space"
                            variant="ghost"
                        >
                            <PlusIcon />
                        </Button>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
