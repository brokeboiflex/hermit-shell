import { Fragment, useState, type CSSProperties, type ReactNode } from "react";
import { HouseIcon, MicIcon } from "lucide-react";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Avatar as ShadcnAvatar, AvatarFallback, AvatarImage } from "./components/ui/avatar";
import { Button } from "./components/ui/button";
import { Separator } from "./components/ui/separator";
import { Avatar } from "./Avatar";
import { ContextMenu } from "./ContextMenu";
import { cn } from "./lib/utils";
import type { MenuItem } from "./Menu";
import { ScrollArea } from "./Scrollbar";
import { thumbhashDataUrl } from "./thumbhashDataUrl";
import { useConnectionReorder } from "./useConnectionReorder";
import { WindowCoverHostContext } from "./WindowOverlay";

export interface ConnectionShellItem {
    readonly id: string;
    readonly label: string;
    readonly local: boolean;
    readonly status: "connecting" | "connected" | "disconnected" | "error";
    /** Unread conversations on this connection, independent of selection and connectivity. */
    readonly unread?: boolean;
    /** At least one conversation on this connection is running. */
    readonly working?: boolean;
    /** A voice call is pointing at something on this connection while another is shown. */
    readonly voiceFocus?: boolean;
    /**
     * The picture the Happy Agent itself wears. It outranks the home glyph and
     * the generated tile alike; the thumbhash stands in until the bytes arrive.
     */
    readonly avatar?: { readonly url: string; readonly thumbhash: string };
}

function ConnectionShellTile(props: { readonly item: ConnectionShellItem }) {
    const { item } = props;
    const initial = item.label.replace(/^@/, "").slice(0, 1).toUpperCase();
    if (item.avatar) {
        const placeholder = thumbhashDataUrl(item.avatar.thumbhash);
        return (
            <span
                className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-cover bg-center"
                style={
                    placeholder
                        ? {
                              backgroundImage: `url(${placeholder})`,
                          }
                        : undefined
                }
            >
                <ShadcnAvatar>
                    <AvatarImage
                        // A new picture is a new element, so the browser fetches it
                        // rather than keeping the old bytes under an unchanged address.
                        key={item.avatar.thumbhash}
                        alt=""
                        draggable={false}
                        src={item.avatar.url}
                    />
                    <AvatarFallback>{initial}</AvatarFallback>
                </ShadcnAvatar>
            </span>
        );
    }
    if (item.local) return <HouseIcon />;
    return (
        <Avatar
            // A handle such as `@acme` takes its initial from the name.
            initials={initial}
            size="md"
            type="agent"
        />
    );
}

/** The connection switcher stays outside every connection's workspace and setup. */
export function ConnectionShell(props: {
    readonly items: readonly ConnectionShellItem[];
    readonly selectedId: string;
    readonly onSelect: (id: string) => void;
    /** Reorder remote items only; null places an item immediately below Home. */
    readonly onReorder?: (id: string, afterId: string | null) => void;
    readonly reordering?: boolean;
    readonly reorderError?: string;
    readonly children: ReactNode;
    /**
     * The rail heads a desktop window and keeps its 40px title band, in full
     * screen as well as windowed, so Home never moves to the window's top edge.
     */
    readonly windowControls?: boolean;
    /** Relinquishes the native safe area when full screen has no traffic lights. */
    readonly windowFullScreen?: boolean;
    /** Freeze the working shimmer at a loop fraction for deterministic previews. */
    readonly workingShimmerPhase?: number;
    /**
     * The window's left side is folded away. The rail stands beside the
     * sidebar and goes with it, so the active connection takes the whole
     * width and its own reveal control brings both back.
     */
    readonly collapsed?: boolean;
    readonly error?: string;
    /** The context menu one entry offers. Empty, or absent, means no menu. */
    readonly itemMenuItems?: (item: ConnectionShellItem) => MenuItem[];
    /** A row was chosen from an entry's context menu. */
    readonly onItemMenuSelect?: (id: string, actionId: string) => void;
}) {
    // Which entry's menu is open and where the pointer asked for it. The menu
    // is this rail's own passing state; what it offers belongs to the caller.
    const [menu, setMenu] = useState<{
        readonly id: string;
        readonly items: readonly MenuItem[];
        readonly x: number;
        readonly y: number;
    }>();
    // The lane a surface covering the whole window hangs from, rail and all.
    // State, not a ref: the surfaces that portal into it must be told once it exists.
    const [cover, coverSet] = useState<HTMLDivElement | null>(null);
    const local = props.items.filter((item) => item.local);
    const remotes = props.items.filter((item) => !item.local);
    const items = [...local, ...remotes];
    const reorderable = props.onReorder !== undefined && !props.reordering;
    const {
        railRef,
        dragging,
        heldId,
        shift,
        clickAllowed,
        start,
        move,
        end,
        cancel,
        keyboardMove,
    } = useConnectionReorder(
        remotes.map((item) => item.id),
        reorderable ? props.onReorder : undefined,
    );
    const working = (item: ConnectionShellItem) =>
        item.working === true && item.status === "connected";
    // The rail's own title band: under the traffic lights while windowed, gone
    // in full screen unless the integrated chrome keeps a 40px band there.
    const band = props.windowControls
        ? props.windowFullScreen
            ? "full-screen"
            : "windowed"
        : "none";
    return (
        <div
            className="group/connections flex size-full min-h-0 min-w-0 flex-auto overflow-hidden bg-background [--happy-connections-rail-width:56px]"
            data-happy-desktop-ui="connection-shell"
        >
            {props.items.length > 1 && !props.collapsed ? (
                /* The rail is window chrome, the sidebar region: it paints the
                   sidebar tokens, as the sidebar beside it does. */
                <nav
                    aria-label="Connections"
                    className={cn(
                        "group/rail relative box-border flex min-h-0 flex-[0_0_var(--happy-connections-rail-width)] flex-col bg-sidebar text-sidebar-foreground",
                        band === "windowed" && "pt-(--happy-window-controls-height)",
                        band === "full-screen" &&
                            "group-has-[[data-navigation-chrome=integrated]]/connections:pt-10",
                    )}
                    data-shimmer-paused={props.workingShimmerPhase !== undefined || undefined}
                    data-window-controls={props.windowControls || undefined}
                    data-window-full-screen={props.windowFullScreen || undefined}
                    style={
                        props.workingShimmerPhase === undefined
                            ? undefined
                            : ({
                                  "--happy-connections-shimmer-offset": props.workingShimmerPhase,
                              } as CSSProperties)
                    }
                >
                    {/* The rail's edge, from below its title band, so the band
                        the traffic lights sit in reads as one strip across
                        rail and sidebar. */}
                    <div
                        aria-hidden="true"
                        className={cn(
                            "pointer-events-none absolute right-0 bottom-0 z-1 flex",
                            band === "windowed" ? "top-(--happy-window-controls-height)" : "top-0",
                            band === "full-screen" &&
                                "group-has-[[data-navigation-chrome=integrated]]/connections:top-10",
                        )}
                    >
                        <Separator orientation="vertical" />
                    </div>
                    <ScrollArea className="min-h-0 flex-auto">
                        <div
                            className={cn(
                                "flex flex-col items-start gap-2 pr-1.5 pb-2 pl-3.5",
                                props.windowControls ? "pt-2" : "pt-3",
                            )}
                            data-reordering={dragging || undefined}
                            ref={railRef}
                        >
                            {items.map((item) => (
                                <Fragment key={item.id}>
                                    {/* The tile's cell carries the reorder's
                                        travel and the marks around the stock
                                        Button; it stays out of the window's
                                        drag region. */}
                                    <div
                                        className={cn(
                                            "relative flex flex-none [-webkit-app-region:no-drag] [app-region:no-drag]",
                                            item.voiceFocus && "rounded-lg ring-2 ring-(--success)",
                                            dragging &&
                                                heldId === item.id &&
                                                "z-3 cursor-grabbing rounded-lg shadow-md",
                                        )}
                                        // The reorder measures and glides the
                                        // whole cell, marks and all.
                                        data-connection-id={item.id}
                                        style={
                                            dragging
                                                ? { transform: `translateY(${shift(item.id)}px)` }
                                                : undefined
                                        }
                                    >
                                        {props.selectedId === item.id ? (
                                            <span
                                                aria-hidden="true"
                                                className="absolute top-1/2 -left-2.5 size-1.5 -translate-y-1/2 rounded-full bg-sidebar-foreground"
                                                data-happy-desktop-ui="connection-current"
                                            />
                                        ) : null}
                                        <Button
                                            aria-current={
                                                props.selectedId === item.id ? "page" : undefined
                                            }
                                            aria-description={
                                                !item.local && reorderable
                                                    ? "Drag or use Alt+Arrow Up or Alt+Arrow Down to reorder."
                                                    : undefined
                                            }
                                            aria-label={`${item.label}, ${item.status}${working(item) ? ", agents working" : ""}${item.unread ? ", unread activity" : ""}`}
                                            data-dragging={heldId === item.id || undefined}
                                            data-local={item.local || undefined}
                                            data-status={item.status}
                                            data-voice-focus={item.voiceFocus || undefined}
                                            data-working={working(item) || undefined}
                                            draggable={false}
                                            onClick={() => {
                                                if (clickAllowed()) props.onSelect(item.id);
                                            }}
                                            onContextMenu={(event) => {
                                                const entries = props.itemMenuItems?.(item) ?? [];
                                                if (!entries.some((entry) => entry.kind === "item"))
                                                    return;
                                                event.preventDefault();
                                                setMenu({
                                                    id: item.id,
                                                    items: entries,
                                                    x: event.clientX,
                                                    y: event.clientY,
                                                });
                                            }}
                                            onDragStart={(event) => event.preventDefault()}
                                            onKeyDown={(event) => {
                                                if (
                                                    item.local ||
                                                    !reorderable ||
                                                    !event.altKey ||
                                                    event.ctrlKey ||
                                                    event.metaKey ||
                                                    event.shiftKey ||
                                                    (event.key !== "ArrowUp" &&
                                                        event.key !== "ArrowDown")
                                                )
                                                    return;
                                                event.preventDefault();
                                                keyboardMove(
                                                    item.id,
                                                    event.key === "ArrowUp" ? -1 : 1,
                                                );
                                            }}
                                            onLostPointerCapture={cancel}
                                            onPointerCancel={cancel}
                                            onPointerDown={(event) => start(event, item.id)}
                                            onPointerMove={move}
                                            onPointerUp={end}
                                            size="icon-lg"
                                            title={`${item.label} · ${item.status}${working(item) ? " · Agents working" : ""}${!item.local && reorderable ? " · Drag or use Alt+↑/↓ to reorder" : ""}`}
                                            variant={item.local ? "outline" : "ghost"}
                                        >
                                            <ConnectionShellTile item={item} />
                                        </Button>
                                        {working(item) ? (
                                            /* A subtle pulse over the tile
                                               while its agents work. */
                                            <span
                                                aria-hidden="true"
                                                className="pointer-events-none absolute inset-0 z-1 animate-pulse rounded-lg bg-sidebar-foreground/15 [animation-delay:calc(-2000ms*var(--happy-connections-shimmer-offset,0))] group-data-[shimmer-paused]/rail:paused motion-reduce:animate-none motion-reduce:bg-transparent motion-reduce:ring-1 motion-reduce:ring-muted-foreground motion-reduce:ring-inset"
                                            />
                                        ) : null}
                                        {item.unread ? (
                                            <span
                                                aria-hidden="true"
                                                className="pointer-events-none absolute -top-0.5 -right-0.5 z-2 size-2 rounded-full bg-destructive ring-2 ring-sidebar"
                                                data-happy-desktop-ui="connection-unread"
                                            />
                                        ) : null}
                                        {item.voiceFocus ? (
                                            <span
                                                aria-label="Voice focus on this connection"
                                                className="pointer-events-none absolute -right-1 -bottom-1 z-2 flex size-4 items-center justify-center rounded-full bg-(--success) text-primary-foreground ring-2 ring-sidebar"
                                                data-happy-desktop-ui="connection-voice"
                                                role="img"
                                            >
                                                <MicIcon className="size-3" />
                                            </span>
                                        ) : null}
                                    </div>
                                    {item === local.at(-1) && remotes.length > 0 ? (
                                        <Separator className="w-9" />
                                    ) : null}
                                </Fragment>
                            ))}
                        </div>
                    </ScrollArea>
                    {/* Holds the sidebar footer's line; the hairline is the
                        sidebar's and stops at the rail's edge. */}
                    <div aria-hidden="true" className="h-10 flex-none" />
                </nav>
            ) : null}
            <div className="relative flex min-h-0 min-w-0 flex-auto flex-col">
                {props.error ? (
                    <Alert className="mx-3 mt-2 w-auto" role="status">
                        <AlertDescription>
                            Connection list unavailable. Keeping known connections.
                        </AlertDescription>
                    </Alert>
                ) : null}
                {props.reorderError ? (
                    <Alert className="mx-3 mt-2 w-auto" variant="destructive">
                        <AlertDescription>{props.reorderError}</AlertDescription>
                    </Alert>
                ) : null}
                <WindowCoverHostContext.Provider value={cover}>
                    {props.children}
                </WindowCoverHostContext.Provider>
            </div>
            {/* What covers the whole window, rail and all, hangs here, past
                every connection's containment; it lays nothing out. */}
            <div
                className="contents"
                data-happy-desktop-ui="connection-shell-cover"
                ref={coverSet}
            />
            {menu ? (
                <ContextMenu
                    data-testid="connection-menu"
                    items={menu.items}
                    onClose={() => setMenu(undefined)}
                    onSelect={(actionId) => {
                        setMenu(undefined);
                        props.onItemMenuSelect?.(menu.id, actionId);
                    }}
                    width={216}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null}
        </div>
    );
}
