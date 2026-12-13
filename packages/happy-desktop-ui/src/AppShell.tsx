import { partitionComponentProps } from "./componentProps";
import {
    useCallback,
    useContext,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
} from "react";
import { PanelLeftIcon, PanelRightIcon, SquarePenIcon } from "lucide-react";
import {
    useGroupRef,
    usePanelRef,
    type GroupImperativeHandle,
    type Layout,
} from "react-resizable-panels";
import { Button } from "./components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "./components/ui/resizable";
import { Sidebar as StockSidebar, SidebarInset, SidebarProvider } from "./components/ui/sidebar";
import { LinkContextMenu } from "./LinkContextMenu";
import { cn } from "./lib/utils";
import { ShortcutTooltip } from "./ShortcutTooltip";
import {
    commandShortcut,
    commandShortcutMatches,
    windowShortcutBlocked,
    type KeyboardShortcut,
} from "./keyboardShortcut";
import { SidebarRegionContext } from "./sidebarRegion";
import { Tooltip } from "./Tooltip";
import { WindowOverlayHostContext } from "./WindowOverlay";

export type AppShellProps = Omit<HTMLAttributes<HTMLDivElement>, "style"> & {
    children: ReactNode;
    /**
     * Fills a region owned by another AppShell instead of imposing the desktop
     * window's minimum size. This lets a product surface own its workspace and
     * inspector while the outer window keeps navigation chrome mounted.
     */
    embedded?: boolean;
    panel?: ReactNode;
    panelWidth?: number;
    /** One persistent header control at the window's right edge. */
    panelToggleAction?: { open: boolean; onClick: () => void; shortcut?: KeyboardShortcut };
    /** Optional 64px feature rail. When omitted the content spans the full body. */
    rail?: ReactNode;
    sidebar?: ReactNode;
    style?: CSSProperties;
    titleBar?: ReactNode;
    /** Enables native macOS traffic-light spacing and draggable desktop header chrome. */
    windowControls?: boolean;
    /**
     * The window is in macOS full screen, where the traffic lights are gone. The
     * chrome inset closes with them — the sidebar toggle returns to the window's
     * left edge and the headings beside it follow — while the drag lanes stay put.
     * No CSS media query reports this, so the desktop shell supplies it.
     */
    windowFullScreen?: boolean;
    /**
     * The host draws macOS traffic lights over the window's top-left corner.
     * Only then is a lane held for them; full screen hides them regardless.
     * Defaults to true; a host on Windows or Linux passes false, so the
     * sidebar toggle and headings sit at the window's ordinary 12px inset.
     */
    windowTrafficLights?: boolean;
    /** Compact, shared title/tab band, with sidebar controls at its leading edge. */
    navigationChrome?: "integrated";
    /** Create control beside the sidebar toggle in the integrated header. */
    sidebarCollapsedAction?: { label: string; onClick: () => void; shortcut?: KeyboardShortcut };
    /**
     * The open sidebar draws its own Create row, so the header keeps its create
     * control only while the sidebar is hidden: one Create on screen, never two.
     */
    sidebarOwnsCreate?: boolean;
    /** Integrated controls occupy the header only when navigation is collapsed. */
    sidebarCollapsedLayout?: "lane" | "overlay";
    /**
     * A connection rail stands between the window's left edge and this shell,
     * holding most of the traffic lights' lane itself. The chrome inset closes
     * as in full screen, but in a window the lights still reach past the rail,
     * so the sidebar heading starts where their safe area ends.
     */
    connectionRail?: boolean;
    /**
     * Enables the left sidebar show/hide toggle and pointer/keyboard resize. When
     * omitted the sidebar keeps its fixed `clamp(250px, 30%, 360px)` contract and
     * renders no interaction chrome, so existing callers are unaffected.
     */
    sidebarCollapsible?: boolean;
    /**
     * Initial sidebar width (clamped). A fixed sidebar given one keeps that
     * width instead of the standalone clamp.
     */
    sidebarDefaultWidth?: number;
    /** Reports each resize of a collapsible sidebar. */
    onSidebarWidthChange?: (width: number) => void;
    sidebarMinWidth?: number;
    sidebarMaxWidth?: number;
    /** Start collapsed. The sidebar DOM stays mounted; only its box is hidden. */
    sidebarDefaultCollapsed?: boolean;
    /**
     * Controlled collapse: the caller owns whether the sidebar is folded away
     * and hears every request to change it — the toggle, the reveal control,
     * and Command-S all go through `onSidebarCollapsedChange`. Omit it and
     * AppShell keeps the fold itself, seeded by `sidebarDefaultCollapsed`.
     */
    sidebarCollapsed?: boolean;
    onSidebarCollapsedChange?: (collapsed: boolean) => void;
    /**
     * The narrowest the workspace may be beside the panel, in CSS pixels, so
     * after zoom. Where the window cannot hold both at their minimums the
     * panel takes the workspace's width, laid over it rather than squeezing
     * it: the workspace keeps its layout, draft, and scroll underneath, and
     * closing the panel brings it back as it was.
     */
    workspaceReadableWidth?: number;
    sidebarCollapseLabel?: string;
    sidebarExpandLabel?: string;
    sidebarResizeLabel?: string;
    /** Bind Command-S to toggle the sidebar unless a focused control handles it. */
    sidebarShortcut?: boolean;
    /**
     * Enables pointer/keyboard resize of the right inspector panel. When omitted the
     * panel keeps its existing `panelWidth`/clamp contract and renders no handle.
     */
    panelResizable?: boolean;
    /** Initial panel width (clamped) once `panelResizable` is set; falls back to `panelWidth`. */
    panelDefaultWidth?: number;
    /**
     * Reports the settled width after a pointer drag or keyboard resize step.
     *
     * Supplying `panelWidth` alongside `panelResizable` hands the width to the
     * caller: the shell stops tracking it and only reports intent here. That is
     * what lets a host keep a width per checkout, because a width the shell
     * owned could only ever be seeded once and would then follow the reader
     * from project to project. Without `panelWidth` the shell keeps owning it
     * and this is simply a notification.
     */
    onPanelWidthChange?: (width: number) => void;
    panelMinWidth?: number;
    panelMaxWidth?: number;
    /**
     * Optional content pinned to the bottom of the panel column, below the panel
     * body. Used to keep a composer/input usable while the panel body (e.g. a live
     * trace) fills the column. Rendering it does not affect the panel body's
     * identity, so the body stays mounted as the footer mounts/unmounts.
     */
    panelFooter?: ReactNode;
    /**
     * Lifts `panelFooter` out of the panel column's flow and floats it over the
     * bottom of the panel body. The body then keeps its full height as the footer
     * appears and disappears, so a scrolled position, a terminal's last lines, and
     * any measurement underneath survive it. The footer content owns its own
     * gradient and pointer-transparent regions.
     */
    panelFooterFloating?: boolean;
    panelResizeLabel?: string;
    /** Reports pointer or DOM-focus ownership for this exact shell instance. */
    onFocusedPaneChange?: (pane: AppShellFocusedPane) => void;
};

export type AppShellFocusedPane = "workspace" | "panel";

const SIDEBAR_DEFAULT_WIDTH = 288;
export const APP_SHELL_SIDEBAR_DEFAULT_WIDTH = SIDEBAR_DEFAULT_WIDTH;
const SIDEBAR_MIN_WIDTH = 220;
const SIDEBAR_MAX_WIDTH = 480;
const PANEL_DEFAULT_WIDTH = 340;
/**
 * The panel's width where nobody has chosen one. Exported so a host that
 * remembers the width per checkout can offer this for a checkout that has never
 * been sized, instead of restating the number and drifting from it.
 */
export const APP_SHELL_PANEL_DEFAULT_WIDTH = PANEL_DEFAULT_WIDTH;
const PANEL_MIN_WIDTH = 280;
const PANEL_MAX_FRACTION = 0.7;
const PANEL_MAX_WIDTH = 560;
const FIXED_SIDEBAR_MIN_WIDTH = 250;
const FIXED_LANE_MAX_WIDTH = 360;
const REVEAL_WIDTH = 48;
/** The workspace remaining at Happy's 720px desktop minimum after the 64px rail and two 250px side lanes. */
const WORKSPACE_MIN_WIDTH = 140;
/** Stock TabsList (`h-8` = 32px) plus its 1px bottom border. */
const TAB_BAND_HEIGHT = 33;

const SIDEBAR_SHORTCUT = commandShortcut("s");
/**
 * The chord this shell folds its sidebar on. Exported so a surface that offers
 * the same fold elsewhere — the command palette's row — shows the cap the shell
 * actually answers to rather than a copy of it.
 */
export const APP_SHELL_SIDEBAR_SHORTCUT = SIDEBAR_SHORTCUT;
export const APP_SHELL_RESIZE_LAYOUT_EVENT = "happy-app-shell-resize-layout";

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function groupLayoutRead(group: GroupImperativeHandle | null): Layout | undefined {
    if (!group) return undefined;
    try {
        return group.getLayout();
    } catch {
        return undefined;
    }
}

function panelShareCap(): number {
    const viewport = typeof window === "undefined" ? 0 : window.innerWidth;
    if (!(viewport > 0)) return PANEL_MAX_WIDTH;
    return Math.max(PANEL_MIN_WIDTH, Math.round(viewport * PANEL_MAX_FRACTION));
}

/*
 * Window composition for the Happy desktop app, built from stock shadcn
 * ResizablePanelGroup / ResizablePanel / ResizableHandle alongside stock
 * SidebarProvider / Sidebar / SidebarInset. An optional title bar row sits
 * above the body, which pairs an optional feature rail with the three-pane
 * resizable group (sidebar | workspace | inspector).
 *
 * Sidebar collapse and panel resize are narrowly scoped local UI interactions
 * owned here so application code stays props-only. Every region keeps stable
 * identity across collapse and resize so focus, scroll, and in-flight content
 * survive.
 */
export function AppShell(props: AppShellProps) {
    const shell = useRef<HTMLDivElement>(null);
    const [linkMenu, setLinkMenu] = useState<{ x: number; y: number; href: string }>();
    const lastFocus = useRef<HTMLElement | null>(null);
    const takeoverFocus = useRef<{ element: HTMLElement | null } | undefined>(undefined);
    const [panelNode, setPanelNode] = useState<HTMLElement | null>(null);
    const [focusedPaneOwner, setFocusedPaneOwner] = useState<HTMLElement | null>(null);
    // The overlay lane below, held as state rather than in a ref because the
    // surfaces that portal into it render from this shell's own subtree and
    // must be told once the node they hang from exists.
    const [overlayHost, setOverlayHost] = useState<HTMLDivElement | null>(null);
    // A surface that covers the window belongs to the window. An embedded shell
    // owns only a workspace inside another one, so it hands the lane it was
    // given straight on rather than opening one of its own.
    const outerOverlayHost = useContext(WindowOverlayHostContext);
    const [local, rest] = partitionComponentProps(props, [
        "children",
        "className",
        "embedded",
        "panel",
        "panelWidth",
        "panelToggleAction",
        "rail",
        "sidebar",
        "style",
        "titleBar",
        "windowControls",
        "windowFullScreen",
        "windowTrafficLights",
        "navigationChrome",
        "sidebarCollapsedAction",
        "sidebarOwnsCreate",
        "sidebarCollapsedLayout",
        "connectionRail",
        "sidebarCollapsible",
        "sidebarDefaultWidth",
        "onSidebarWidthChange",
        "sidebarMinWidth",
        "sidebarMaxWidth",
        "sidebarDefaultCollapsed",
        "sidebarCollapsed",
        "onSidebarCollapsedChange",
        "sidebarCollapseLabel",
        "workspaceReadableWidth",
        "sidebarExpandLabel",
        "sidebarResizeLabel",
        "sidebarShortcut",
        "panelResizable",
        "onPanelWidthChange",
        "panelDefaultWidth",
        "panelMinWidth",
        "panelMaxWidth",
        "panelFooter",
        "panelFooterFloating",
        "panelResizeLabel",
        "onFocusedPaneChange",
    ]);

    const onFocusedPaneChange = props.onFocusedPaneChange;
    const workspaceReadableWidth = local.workspaceReadableWidth;
    // Ref identity is a measured lifetime contract: a changed callback ref is
    // cleared on every render, while this reset must mean the panel itself left.
    const panelRef = useCallback(
        (node: HTMLElement | null): void => {
            setPanelNode(node);
            if (node === null) onFocusedPaneChange?.("workspace");
        },
        [onFocusedPaneChange],
    );

    const [contentWidth, setContentWidth] = useState(0);
    // The region the panels share, measured so takeover knows when the
    // workspace and panel no longer fit side by side.
    const contentRef = (node: HTMLDivElement | null) => {
        if (node === null) return;
        const observer = new ResizeObserver(([entry]) => {
            if (entry) setContentWidth(Math.round(entry.contentRect.width));
        });
        observer.observe(node);
        return () => observer.disconnect();
    };

    const sidebarMin = local.sidebarMinWidth ?? SIDEBAR_MIN_WIDTH;
    const sidebarCap = local.sidebarMaxWidth ?? SIDEBAR_MAX_WIDTH;
    const panelMin = local.panelMinWidth ?? PANEL_MIN_WIDTH;
    const panelCap = local.panelMaxWidth ?? panelShareCap();

    const [sidebarCollapsedLocal, setSidebarCollapsedLocal] = useState(
        local.sidebarDefaultCollapsed ?? false,
    );
    const sidebarCollapsedControlled = local.sidebarCollapsed !== undefined;
    const sidebarCollapsed = local.sidebarCollapsed ?? sidebarCollapsedLocal;
    const onSidebarCollapsedChange = local.onSidebarCollapsedChange;
    const setSidebarCollapsed = (collapsed: boolean) => {
        if (!sidebarCollapsedControlled) setSidebarCollapsedLocal(collapsed);
        onSidebarCollapsedChange?.(collapsed);
    };

    const sidebarInteractive = local.sidebarCollapsible === true;
    const sidebarSized = sidebarInteractive || local.sidebarDefaultWidth !== undefined;
    const sidebarHidden = sidebarInteractive && sidebarCollapsed;
    const sidebarShortcut = local.sidebarShortcut === true && sidebarInteractive;

    const initialSidebarWidth = clamp(
        local.sidebarDefaultWidth ?? SIDEBAR_DEFAULT_WIDTH,
        sidebarMin,
        sidebarCap,
    );
    // Keep interactive `defaultSize` stable across drags so reporting width back
    // to a controlled caller does not re-register the panel and rebuild the group.
    const [sidebarMountWidth] = useState(initialSidebarWidth);
    const [sidebarWidth, setSidebarWidth] = useState(initialSidebarWidth);
    const lastSidebarWidthRef = useRef(initialSidebarWidth);
    const sidebarElementRef = useRef<HTMLDivElement>(null);
    const sidebarRef = (node: HTMLDivElement | null) => {
        sidebarElementRef.current = node;
        if (node === null) return;
        const sync = () => {
            if (sidebarHidden) return;
            const exact = node.getBoundingClientRect().width;
            if (exact > 0) {
                lastSidebarWidthRef.current = exact;
                setSidebarWidth((current) => (current === exact ? current : exact));
            }
        };
        sync();
        const observer = new ResizeObserver(sync);
        observer.observe(node);
        return () => observer.disconnect();
    };
    const groupRef = useGroupRef();
    const sidebarPanelRef = usePanelRef();
    const panelPanelRef = usePanelRef();

    // eslint-disable-next-line happy-react/no-layout-effect -- the window-wide sidebar chord works regardless of which descendant control owns focus
    useLayoutEffect(() => {
        if (!sidebarShortcut) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (!commandShortcutMatches(event, SIDEBAR_SHORTCUT) || windowShortcutBlocked()) return;
            event.preventDefault();
            if (!sidebarCollapsedControlled) setSidebarCollapsedLocal(!sidebarCollapsed);
            onSidebarCollapsedChange?.(!sidebarCollapsed);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onSidebarCollapsedChange, sidebarShortcut, sidebarCollapsed, sidebarCollapsedControlled]);

    const panelResizable = local.panelResizable === true;
    const panelPresent = local.panel !== undefined && local.panel !== null;
    const panelWidthControlled = panelResizable && local.panelWidth !== undefined;
    const initialPanelWidth = clamp(
        local.panelDefaultWidth ?? local.panelWidth ?? PANEL_DEFAULT_WIDTH,
        panelMin,
        panelCap,
    );
    const [panelMountWidth] = useState(initialPanelWidth);

    const sidebarOccupied = !local.sidebar
        ? 0
        : sidebarHidden
          ? local.sidebarCollapsedLayout === "overlay" ||
            (local.windowControls === true && local.navigationChrome !== "integrated")
              ? 0
              : REVEAL_WIDTH
          : sidebarWidth;

    // Nothing in the shell animates: a panel is there or it is not.
    const panelTakeover =
        panelPresent &&
        workspaceReadableWidth !== undefined &&
        contentWidth > 0 &&
        contentWidth < sidebarOccupied + panelMin + workspaceReadableWidth;

    // Sync sidebar collapse/expand to the stock ResizablePanel imperative handle
    // once the group has registered the sidebar panel in its layout.
    // eslint-disable-next-line happy-react/no-layout-effect -- imperative panel collapse/expand must commit before paint so no frame flashes the wrong width
    useLayoutEffect(() => {
        const panel = sidebarPanelRef.current;
        if (!panel || !sidebarInteractive) return;
        const layout = groupLayoutRead(groupRef.current);
        if (!layout || !("sidebar" in layout)) return;
        if (sidebarHidden) {
            if (!panel.isCollapsed()) panel.collapse();
        } else if (panel.isCollapsed()) {
            panel.expand();
            panel.resize(lastSidebarWidthRef.current);
        }
    }, [groupRef, sidebarHidden, sidebarInteractive, sidebarPanelRef]);

    // Sync controlled panelWidth changes (e.g., switching checkouts) to the
    // ResizablePanel once the group has registered it in its layout. When the
    // panel mounts or re-mounts dynamically, the group registers it in its own
    // follow-up render and `onLayoutChanged` applies the controlled width there.
    // eslint-disable-next-line happy-react/no-layout-effect -- controlled panel width updates must apply before paint
    useLayoutEffect(() => {
        if (!panelWidthControlled || !panelPresent || panelTakeover) return;
        const panel = panelPanelRef.current;
        if (!panel) return;
        const layout = groupLayoutRead(groupRef.current);
        if (!layout || !("panel" in layout)) return;
        const target = clamp(local.panelWidth!, panelMin, panelCap);
        const current = Math.round(panel.getSize().inPixels);
        if (Math.abs(current - target) > 1) panel.resize(target);
    }, [
        groupRef,
        local.panelWidth,
        panelCap,
        panelMin,
        panelPanelRef,
        panelPresent,
        panelTakeover,
        panelWidthControlled,
    ]);

    // eslint-disable-next-line happy-react/no-layout-effect -- takeover changes real browser focus after inert commits; the prior focused node is recorded by focus events before that commit so the mounted draft and selection can be restored
    useLayoutEffect(() => {
        if (panelTakeover) {
            takeoverFocus.current ??= { element: lastFocus.current };
            if (panelNode && !panelNode.contains(document.activeElement)) {
                const control = Array.from(
                    panelNode.querySelectorAll<HTMLElement>(
                        'button:not([disabled]), input:not([disabled], [type="hidden"]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
                    ),
                ).find((element) => element.checkVisibility() && !element.closest("[inert]"));
                (control ?? panelNode).focus({ preventScroll: true });
            }
            return;
        }
        const restore = takeoverFocus.current?.element;
        takeoverFocus.current = undefined;
        if (restore?.isConnected && !restore.closest("[inert]"))
            restore.focus({ preventScroll: true });
    }, [panelTakeover, panelNode]);

    const focusedPane: AppShellFocusedPane =
        panelPresent && panelNode !== null && focusedPaneOwner === panelNode
            ? "panel"
            : "workspace";

    const paneFocusRead = (current: HTMLElement, target: EventTarget | null): void => {
        if (!(target instanceof Element)) return;
        // Resizing the boundary changes geometry, not keyboard ownership.
        if (target.closest('[data-happy-desktop-ui="app-shell-resize-handle"]')) return;
        const pane = target.closest<HTMLElement>("[data-app-shell-pane]");
        if (pane?.closest('[data-happy-desktop-ui="app-shell"]') !== current) return;
        if (pane.dataset.appShellPane === "panel") {
            setFocusedPaneOwner(pane);
            onFocusedPaneChange?.("panel");
        } else if (pane.dataset.appShellPane === "workspace") {
            setFocusedPaneOwner(null);
            onFocusedPaneChange?.("workspace");
        }
    };

    const emitResizeLayout = useCallback(() => {
        shell.current?.dispatchEvent(new Event(APP_SHELL_RESIZE_LAYOUT_EVENT, { bubbles: true }));
    }, []);

    // eslint-disable-next-line happy-react/no-layout-effect -- live splitter geometry commits before paint; descendants use this scoped event to keep their own visual anchors in the same frame
    useLayoutEffect(() => {
        emitResizeLayout();
    }, [emitResizeLayout, panelPresent, sidebarCollapsed, sidebarWidth]);

    const hasTrafficLights =
        local.windowControls === true &&
        !local.windowFullScreen &&
        local.windowTrafficLights !== false;

    const sidebarTravel =
        local.navigationChrome === "integrated" &&
        sidebarInteractive &&
        local.sidebarCollapsedLayout === "overlay";

    // Under native window controls a collapsed sidebar leaves no lane behind: the
    // reveal control floats beside the traffic lights, exactly where the collapse
    // control sat, and the workspace takes the whole width.
    const revealFloating =
        sidebarHidden && local.windowControls === true && local.navigationChrome !== "integrated";

    const integratedLeadingInset =
        hasTrafficLights && local.connectionRail
            ? "max(var(--happy-panel-inset), calc(var(--happy-window-controls-width) - var(--happy-connections-rail-width, 56px)))"
            : hasTrafficLights
              ? "var(--happy-window-controls-width)"
              : local.windowControls
                ? "12px"
                : "var(--happy-panel-inset)";

    const chromeInset =
        hasTrafficLights && local.connectionRail
            ? "calc(var(--happy-window-controls-width) - var(--happy-connections-rail-width, 56px))"
            : hasTrafficLights
              ? "var(--happy-window-controls-width)"
              : "12px";

    const sidebarHeaderLeadingInset =
        hasTrafficLights && local.connectionRail
            ? "calc(var(--happy-window-controls-width) - var(--happy-connections-rail-width, 56px))"
            : hasTrafficLights
              ? "var(--happy-window-controls-width)"
              : "16px";

    const reachesOverRail =
        local.navigationChrome === "integrated" &&
        local.windowControls === true &&
        !hasTrafficLights &&
        local.connectionRail === true;

    const revealButton = sidebarHidden ? (
        <ShortcutTooltip keys={sidebarShortcut ? SIDEBAR_SHORTCUT.caps : undefined}>
            <Button
                aria-label={local.sidebarExpandLabel ?? "Show sidebar"}
                aria-keyshortcuts={sidebarShortcut ? SIDEBAR_SHORTCUT.aria : undefined}
                data-floating={revealFloating ? "" : undefined}
                data-happy-desktop-ui="app-shell-reveal-button"
                onClick={() => setSidebarCollapsed(false)}
                size="icon-sm"
                type="button"
                variant="ghost"
            >
                <PanelLeftIcon />
            </Button>
        </ShortcutTooltip>
    ) : null;

    const reveal = revealFloating ? (
        <span
            className="absolute top-1.5 z-4 flex [-webkit-app-region:no-drag] [app-region:no-drag]"
            style={{ left: chromeInset }}
        >
            {revealButton}
        </span>
    ) : sidebarHidden ? (
        <div
            className={cn(
                "box-border flex min-h-0 flex-none items-start justify-center border-r border-border bg-sidebar",
                local.navigationChrome === "integrated" ? "items-stretch p-0" : "w-12 pt-3.5",
                local.navigationChrome === "integrated" &&
                    local.sidebarCollapsedLayout === "overlay" &&
                    "absolute top-0 left-0 z-4 border-r-0 bg-background",
                local.windowControls && "[-webkit-app-region:drag] [app-region:drag]",
            )}
            data-happy-desktop-ui="app-shell-reveal"
            data-window-controls={local.windowControls ? "" : undefined}
            style={
                local.navigationChrome === "integrated"
                    ? {
                          height: `${String(TAB_BAND_HEIGHT)}px`,
                          width: `calc(${integratedLeadingInset} + 64px + var(--happy-panel-inset))`,
                      }
                    : undefined
            }
        >
            {local.navigationChrome === "integrated" ? (
                <div
                    className="flex items-center self-start gap-1"
                    style={{
                        height: `${String(TAB_BAND_HEIGHT)}px`,
                        paddingLeft: integratedLeadingInset,
                    }}
                >
                    {revealButton}
                    {local.sidebarCollapsedAction ? (
                        <Tooltip
                            align="start"
                            label={local.sidebarCollapsedAction.label}
                            placement="bottom"
                            shortcut={local.sidebarCollapsedAction.shortcut}
                        >
                            <Button
                                aria-label={local.sidebarCollapsedAction.label}
                                aria-keyshortcuts={local.sidebarCollapsedAction.shortcut?.aria}
                                data-happy-desktop-ui="app-shell-collapsed-action"
                                onClick={local.sidebarCollapsedAction.onClick}
                                size="icon-sm"
                                type="button"
                                variant="ghost"
                            >
                                <SquarePenIcon />
                            </Button>
                        </Tooltip>
                    ) : null}
                </div>
            ) : (
                revealButton
            )}
        </div>
    ) : null;

    const sidebarToggleLabel = sidebarHidden
        ? (local.sidebarExpandLabel ?? "Show sidebar")
        : (local.sidebarCollapseLabel ?? "Hide sidebar");

    const sidebarEdge = sidebarHidden ? 0 : clamp(sidebarWidth, sidebarMin, sidebarCap);

    const sidebarControls = sidebarTravel ? (
        <div
            className={cn(
                "pointer-events-none z-4 top-0 box-border flex items-center gap-1 [&>*]:pointer-events-auto",
                reachesOverRail ? "fixed" : "absolute",
                sidebarHidden ? "border-b border-border bg-background" : "bg-sidebar",
            )}
            data-collapsed={sidebarHidden ? "" : undefined}
            data-happy-desktop-ui="app-shell-sidebar-controls"
            style={{
                height: `${String(TAB_BAND_HEIGHT)}px`,
                left: reachesOverRail ? "calc(-1 * var(--happy-connections-rail-width, 56px))" : 0,
                paddingLeft: integratedLeadingInset,
                width: sidebarHidden
                    ? `calc(${integratedLeadingInset} + 116px)`
                    : reachesOverRail
                      ? `calc(${String(sidebarEdge)}px + var(--happy-connections-rail-width, 56px))`
                      : `${String(sidebarEdge)}px`,
            }}
        >
            <Tooltip
                align="start"
                label={sidebarToggleLabel}
                placement="bottom"
                shortcut={sidebarShortcut ? SIDEBAR_SHORTCUT : undefined}
            >
                <Button
                    aria-label={sidebarToggleLabel}
                    aria-keyshortcuts={sidebarShortcut ? SIDEBAR_SHORTCUT.aria : undefined}
                    aria-pressed={!sidebarHidden}
                    data-happy-desktop-ui={
                        sidebarHidden ? "app-shell-reveal-button" : "app-shell-sidebar-collapse"
                    }
                    onClick={() => setSidebarCollapsed(!sidebarHidden)}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                >
                    <PanelLeftIcon />
                </Button>
            </Tooltip>
            {local.sidebarCollapsedAction && (sidebarHidden || !local.sidebarOwnsCreate) ? (
                <Tooltip
                    align="start"
                    label={local.sidebarCollapsedAction.label}
                    placement="bottom"
                    shortcut={local.sidebarCollapsedAction.shortcut}
                >
                    <Button
                        aria-label={local.sidebarCollapsedAction.label}
                        aria-keyshortcuts={local.sidebarCollapsedAction.shortcut?.aria}
                        data-happy-desktop-ui="app-shell-collapsed-action"
                        onClick={local.sidebarCollapsedAction.onClick}
                        size="icon-sm"
                        type="button"
                        variant="ghost"
                    >
                        <SquarePenIcon />
                    </Button>
                </Tooltip>
            ) : null}
            <span
                aria-hidden="true"
                className="absolute w-px bg-border"
                data-happy-desktop-ui="app-shell-sidebar-controls-rule"
                style={
                    sidebarHidden
                        ? {
                              height: `${String(TAB_BAND_HEIGHT * 0.6)}px`,
                              left: `calc(${integratedLeadingInset} + 116px)`,
                              top: `${String(TAB_BAND_HEIGHT * 0.2)}px`,
                          }
                        : {
                              height: `${String(TAB_BAND_HEIGHT)}px`,
                              left: reachesOverRail
                                  ? `calc(${String(sidebarEdge)}px + var(--happy-connections-rail-width, 56px))`
                                  : `${String(sidebarEdge)}px`,
                              top: 0,
                          }
                }
            />
        </div>
    ) : null;

    const sidebarProviderStyle = {
        "--sidebar-width":
            sidebarTravel && sidebarHidden
                ? `${String(clamp(sidebarWidth, sidebarMin, sidebarCap))}px`
                : "100%",
    } as CSSProperties;

    const shellCssVars = {
        ...(local.windowControls
            ? {
                  "--happy-desktop-app-shell-caption-inset": "var(--happy-window-caption-right)",
                  "--happy-desktop-app-shell-chrome-inset": chromeInset,
                  "--happy-desktop-app-shell-sidebar-header-inset": sidebarHeaderLeadingInset,
              }
            : {}),
        ...(local.navigationChrome === "integrated"
            ? {
                  "--happy-integrated-leading-inset": integratedLeadingInset,
              }
            : {}),
        ...local.style,
    } as CSSProperties;

    const panelContentEl = (
        <aside
            className={cn(
                "relative flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden bg-background text-foreground",
                !panelResizable && !panelTakeover && "border-l border-border",
                panelTakeover && "absolute inset-y-0 right-0 z-2 w-auto border-l border-border",
                // Panel toggle leading hairline when panel is open:
                local.panelToggleAction &&
                    panelPresent &&
                    "before:absolute before:top-0 before:left-0 before:z-3 before:h-[33px] before:w-px before:bg-border before:content-['']",
                // Trailing inset for panel toggle action or native Windows caption buttons:
                local.panelToggleAction &&
                    "[&_[data-happy-desktop-ui=tabbed-pane-bar]]:pr-[calc(44px+var(--happy-desktop-app-shell-caption-inset,0px))]",
                local.windowControls &&
                    "[&_[data-happy-desktop-ui=app-shell-panel-content]>[data-happy-desktop-ui=panel-header]:first-child]:pr-[calc(16px+var(--happy-window-caption-right,0px))] [&_[data-happy-desktop-ui=app-shell-panel-content]>[data-happy-desktop-ui=panel-header][data-edge-control]:first-child]:pr-[calc(12px+var(--happy-window-caption-right,0px))]",
            )}
            data-app-shell-pane="panel"
            data-happy-desktop-ui="app-shell-panel"
            data-resizable={panelResizable ? "" : undefined}
            ref={panelRef}
            style={panelTakeover ? { left: `${String(sidebarOccupied)}px` } : undefined}
            tabIndex={-1}
        >
            <div
                className={cn(
                    "flex min-h-0 flex-1 flex-col",
                    !local.panelFooter && "[--happy-scrollbar-end-inset:16px]",
                )}
                data-happy-desktop-ui="app-shell-panel-content"
            >
                {local.panel}
            </div>
            {local.panelFooter ? (
                <div
                    className={cn(
                        "flex min-h-0 flex-none flex-col",
                        local.panelFooterFloating && "absolute inset-x-0 bottom-0 z-2",
                    )}
                    data-floating={local.panelFooterFloating ? "" : undefined}
                    data-happy-desktop-ui="app-shell-panel-footer"
                >
                    {local.panelFooter}
                </div>
            ) : null}
        </aside>
    );

    const workspaceMin =
        panelPresent && !panelTakeover && workspaceReadableWidth !== undefined
            ? Math.max(WORKSPACE_MIN_WIDTH, workspaceReadableWidth)
            : WORKSPACE_MIN_WIDTH;

    return (
        <WindowOverlayHostContext.Provider value={local.embedded ? outerOverlayHost : overlayHost}>
            <div
                {...rest}
                className={cn(
                    "relative isolate box-border flex size-full flex-col overflow-hidden bg-sidebar text-sidebar-foreground",
                    local.embedded
                        ? "min-h-0 min-w-0"
                        : local.navigationChrome === "integrated"
                          ? "min-h-[min(640px,100%)] min-w-[min(720px,100%)]"
                          : "min-h-[640px] min-w-[720px]",
                    // Electron native window drag regions and interactive opt-outs:
                    local.windowControls &&
                        "[&_[data-happy-desktop-ui=sidebar-header]]:[-webkit-app-region:drag] [&_[data-happy-desktop-ui=sidebar-header]]:[app-region:drag] [&_[data-happy-desktop-ui=channel-header]]:[-webkit-app-region:drag] [&_[data-happy-desktop-ui=channel-header]]:[app-region:drag] [&_[data-happy-desktop-ui=panel-header]]:[-webkit-app-region:drag] [&_[data-happy-desktop-ui=panel-header]]:[app-region:drag] [&_[data-happy-desktop-ui=channel-header]]:h-(--happy-window-controls-height) [&_[data-happy-desktop-ui=panel-header]]:h-(--happy-window-controls-height) [&_[data-happy-desktop-ui=app-shell-workspace]>[data-happy-desktop-ui=tabbed-pane]:not(:is([data-happy-desktop-ui=channel-header],[data-happy-desktop-ui=panel-header])~*)>[data-happy-desktop-ui=tabbed-pane-bar]]:[-webkit-app-region:drag] [&_[data-happy-desktop-ui=app-shell-workspace]>[data-happy-desktop-ui=tabbed-pane]:not(:is([data-happy-desktop-ui=channel-header],[data-happy-desktop-ui=panel-header])~*)>[data-happy-desktop-ui=tabbed-pane-bar]]:[app-region:drag] [&_[data-happy-desktop-ui=app-shell-panel-content]>[data-happy-desktop-ui=tabbed-pane]>[data-happy-desktop-ui=tabbed-pane-bar]]:[-webkit-app-region:drag] [&_[data-happy-desktop-ui=app-shell-panel-content]>[data-happy-desktop-ui=tabbed-pane]>[data-happy-desktop-ui=tabbed-pane-bar]]:[app-region:drag] [&_[data-happy-desktop-ui=app-shell-panel-content]>.happy-transfer-zone>[data-happy-desktop-ui=tabbed-pane]>[data-happy-desktop-ui=tabbed-pane-bar]]:[-webkit-app-region:drag] [&_[data-happy-desktop-ui=app-shell-panel-content]>.happy-transfer-zone>[data-happy-desktop-ui=tabbed-pane]>[data-happy-desktop-ui=tabbed-pane-bar]]:[app-region:drag] [&_button]:[-webkit-app-region:no-drag] [&_button]:[app-region:no-drag] [&_a]:[-webkit-app-region:no-drag] [&_a]:[app-region:no-drag] [&_input]:[-webkit-app-region:no-drag] [&_input]:[app-region:no-drag] [&_select]:[-webkit-app-region:no-drag] [&_select]:[app-region:no-drag] [&_textarea]:[-webkit-app-region:no-drag] [&_textarea]:[app-region:no-drag] [&_[contenteditable='true']]:[-webkit-app-region:no-drag] [&_[contenteditable='true']]:[app-region:no-drag] [&_[data-happy-desktop-ui=tabbed-pane-actions]]:[-webkit-app-region:no-drag] [&_[data-happy-desktop-ui=tabbed-pane-actions]]:[app-region:no-drag]",
                    local.className,
                )}
                data-connection-rail={local.connectionRail ? "" : undefined}
                data-embedded={local.embedded ? "" : undefined}
                data-focused-pane={focusedPane}
                data-happy-desktop-ui="app-shell"
                data-navigation-chrome={local.navigationChrome}
                data-panel-open={panelPresent ? "" : undefined}
                data-panel-toggle={local.panelToggleAction ? "" : undefined}
                data-sidebar-collapsed={sidebarHidden ? "" : undefined}
                data-sidebar-collapsed-layout={local.sidebarCollapsedLayout}
                data-sidebar-travel={sidebarTravel ? "" : undefined}
                data-window-controls={local.windowControls ? "" : undefined}
                data-window-full-screen={local.windowFullScreen ? "" : undefined}
                data-window-traffic-lights={hasTrafficLights ? "" : undefined}
                onContextMenu={(event) => {
                    rest.onContextMenu?.(event);
                    if (event.defaultPrevented || !(event.target instanceof Element)) return;
                    const link = event.target.closest("a[href]");
                    const href = link?.getAttribute("href");
                    if (!href) return;
                    event.preventDefault();
                    event.stopPropagation();
                    // Keep the link's own destination: resolving a workspace-relative
                    // file against the renderer URL would invent a different target.
                    setLinkMenu({ x: event.clientX, y: event.clientY, href });
                }}
                onFocusCapture={(event) => {
                    if (!panelTakeover && event.target instanceof HTMLElement)
                        lastFocus.current = event.target;
                    rest.onFocusCapture?.(event);
                    paneFocusRead(event.currentTarget, event.target);
                }}
                onPointerDownCapture={(event) => {
                    rest.onPointerDownCapture?.(event);
                    paneFocusRead(event.currentTarget, event.target);
                }}
                ref={shell}
                style={shellCssVars}
            >
                {local.windowControls ? (
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 left-0 z-3 h-(--happy-window-controls-height) w-(--happy-window-controls-width)"
                        data-happy-desktop-ui="app-shell-window-controls"
                    >
                        <span
                            className="block h-(--happy-window-controls-height) w-(--happy-window-controls-width)"
                            data-happy-desktop-ui="title-bar-controls"
                        />
                    </div>
                ) : null}
                {local.windowControls && !local.sidebar && !local.titleBar ? (
                    <div
                        aria-hidden="true"
                        className="block h-14 w-full flex-none [-webkit-app-region:drag] [app-region:drag]"
                        data-happy-desktop-ui="app-shell-standalone-title-bar"
                    />
                ) : null}
                {local.titleBar ? (
                    <div className="min-w-0 flex-none" data-happy-desktop-ui="app-shell-title-bar">
                        {local.titleBar}
                    </div>
                ) : null}
                <div
                    className="relative flex min-h-0 flex-1"
                    data-happy-desktop-ui="app-shell-body"
                >
                    {local.rail ? (
                        <div
                            className="flex min-h-0 flex-none items-stretch"
                            data-happy-desktop-ui="app-shell-rail"
                        >
                            {local.rail}
                        </div>
                    ) : null}
                    {revealFloating || sidebarTravel ? null : reveal}
                    <div
                        className="relative flex min-h-0 min-w-0 flex-1"
                        data-happy-desktop-ui="app-shell-content"
                        data-panel-takeover={panelTakeover ? "" : undefined}
                        ref={contentRef}
                    >
                        <ResizablePanelGroup
                            className="min-w-0 flex-1"
                            groupRef={groupRef}
                            onLayoutChange={() => {
                                emitResizeLayout();
                            }}
                            onLayoutChanged={(layout, meta) => {
                                emitResizeLayout();
                                if (!meta.isUserInteraction) {
                                    if (sidebarInteractive && "sidebar" in layout) {
                                        const sidebarPanel = sidebarPanelRef.current;
                                        if (sidebarPanel) {
                                            if (sidebarHidden) {
                                                if (!sidebarPanel.isCollapsed())
                                                    sidebarPanel.collapse();
                                            } else if (sidebarPanel.isCollapsed()) {
                                                sidebarPanel.expand();
                                                sidebarPanel.resize(lastSidebarWidthRef.current);
                                            }
                                        }
                                    }
                                    if (
                                        panelWidthControlled &&
                                        panelPresent &&
                                        !panelTakeover &&
                                        "panel" in layout
                                    ) {
                                        const panel = panelPanelRef.current;
                                        if (panel) {
                                            const target = clamp(
                                                local.panelWidth!,
                                                panelMin,
                                                panelCap,
                                            );
                                            const current = Math.round(panel.getSize().inPixels);
                                            if (Math.abs(current - target) > 1)
                                                panel.resize(target);
                                        }
                                    }
                                    return;
                                }
                                if (sidebarInteractive && !sidebarHidden && "sidebar" in layout) {
                                    const px = sidebarPanelRef.current?.getSize().inPixels;
                                    if (px !== undefined && px > 0) {
                                        const rounded = Math.round(px);
                                        lastSidebarWidthRef.current = rounded;
                                        setSidebarWidth(rounded);
                                        local.onSidebarWidthChange?.(rounded);
                                    }
                                }
                                if (
                                    panelResizable &&
                                    panelPresent &&
                                    !panelTakeover &&
                                    "panel" in layout
                                ) {
                                    const px = panelPanelRef.current?.getSize().inPixels;
                                    if (px !== undefined && px > 0) {
                                        local.onPanelWidthChange?.(Math.round(px));
                                    }
                                }
                            }}
                            orientation="horizontal"
                        >
                            {local.sidebar ? (
                                <ResizablePanel
                                    collapsedSize={0}
                                    collapsible={sidebarHidden}
                                    defaultSize={
                                        sidebarHidden
                                            ? 0
                                            : sidebarSized
                                              ? sidebarInteractive
                                                  ? sidebarMountWidth
                                                  : initialSidebarWidth
                                              : "30%"
                                    }
                                    disabled={!sidebarInteractive || sidebarHidden}
                                    groupResizeBehavior="preserve-pixel-size"
                                    id="sidebar"
                                    key="sidebar"
                                    maxSize={
                                        sidebarHidden
                                            ? 0
                                            : sidebarSized
                                              ? sidebarCap
                                              : FIXED_LANE_MAX_WIDTH
                                    }
                                    minSize={
                                        sidebarHidden
                                            ? 0
                                            : sidebarSized
                                              ? sidebarMin
                                              : FIXED_SIDEBAR_MIN_WIDTH
                                    }
                                    onResize={(size) => {
                                        if (sidebarHidden || !(size.inPixels > 0)) return;
                                        const exact =
                                            sidebarElementRef.current?.getBoundingClientRect()
                                                .width ?? size.inPixels;
                                        lastSidebarWidthRef.current = exact;
                                        if (exact !== sidebarWidth) setSidebarWidth(exact);
                                    }}
                                    panelRef={sidebarPanelRef}
                                >
                                    <div
                                        className={cn(
                                            "relative flex h-full min-h-0 w-full flex-col",
                                            !sidebarInteractive && "border-r border-border",
                                            sidebarHidden &&
                                                (sidebarTravel
                                                    ? "invisible overflow-hidden"
                                                    : "hidden"),
                                            local.navigationChrome === "integrated" &&
                                                "[&_[data-happy-desktop-ui=sidebar-header]]:h-[33px]",
                                            local.windowControls &&
                                                "[&_[data-happy-desktop-ui=sidebar-header]]:h-(--happy-window-controls-height) [&_[data-happy-desktop-ui=sidebar-header]]:pl-(--happy-desktop-app-shell-sidebar-header-inset)",
                                            sidebarInteractive &&
                                                !sidebarTravel &&
                                                "[&_[data-happy-desktop-ui=sidebar-header]]:pr-14",
                                        )}
                                        data-collapsed={sidebarHidden ? "" : undefined}
                                        data-happy-desktop-ui="app-shell-sidebar"
                                        data-resizable={sidebarInteractive ? "" : undefined}
                                        data-travel={sidebarTravel ? "" : undefined}
                                        ref={sidebarRef}
                                    >
                                        <div className="absolute inset-0 overflow-hidden">
                                            <SidebarProvider
                                                open={!sidebarHidden}
                                                style={sidebarProviderStyle}
                                            >
                                                <StockSidebar
                                                    className="absolute inset-y-0 left-0"
                                                    collapsible="none"
                                                    data-happy-desktop-ui="app-shell-stock-sidebar"
                                                >
                                                    <SidebarRegionContext value>
                                                        {local.sidebar}
                                                    </SidebarRegionContext>
                                                </StockSidebar>
                                            </SidebarProvider>
                                        </div>
                                        {sidebarInteractive && !sidebarTravel ? (
                                            <span
                                                className={cn(
                                                    "absolute right-2 z-2 flex",
                                                    local.windowControls ? "top-1.5" : "top-3.5",
                                                )}
                                            >
                                                <ShortcutTooltip
                                                    keys={
                                                        sidebarShortcut
                                                            ? SIDEBAR_SHORTCUT.caps
                                                            : undefined
                                                    }
                                                >
                                                    <Button
                                                        aria-label={
                                                            local.sidebarCollapseLabel ??
                                                            "Hide sidebar"
                                                        }
                                                        aria-keyshortcuts={
                                                            sidebarShortcut
                                                                ? SIDEBAR_SHORTCUT.aria
                                                                : undefined
                                                        }
                                                        data-happy-desktop-ui="app-shell-sidebar-collapse"
                                                        onClick={() => setSidebarCollapsed(true)}
                                                        size="icon-sm"
                                                        type="button"
                                                        variant="ghost"
                                                    >
                                                        <PanelLeftIcon />
                                                    </Button>
                                                </ShortcutTooltip>
                                            </span>
                                        ) : null}
                                    </div>
                                </ResizablePanel>
                            ) : null}
                            {local.sidebar && sidebarInteractive && !sidebarHidden ? (
                                <ResizableHandle
                                    aria-label={local.sidebarResizeLabel ?? "Resize sidebar"}
                                    data-edge="right"
                                    data-happy-desktop-ui="app-shell-resize-handle"
                                />
                            ) : null}
                            <ResizablePanel
                                id="workspace"
                                key="workspace"
                                minSize={panelTakeover ? 0 : workspaceMin}
                            >
                                <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                                    <SidebarInset
                                        className="absolute inset-0 min-w-0"
                                        data-happy-desktop-ui="app-shell-main"
                                    >
                                        <div
                                            className={cn(
                                                "relative flex min-h-0 min-w-0 flex-1 flex-col bg-background text-foreground",
                                                panelTakeover && "isolate",
                                                // Window-controls leading inset when sidebar is hidden (floating reveal):
                                                local.windowControls &&
                                                    sidebarHidden &&
                                                    !sidebarTravel &&
                                                    "[&_[data-happy-desktop-ui=channel-header]]:pl-[calc(var(--happy-desktop-app-shell-chrome-inset)+44px)] [&>[data-happy-desktop-ui=tabbed-pane]:first-child_[data-happy-desktop-ui=tabbed-pane-bar]]:pl-[calc(var(--happy-desktop-app-shell-chrome-inset)+44px)] [&_.happy-agent-artifacts__header]:pl-[max(calc(var(--happy-desktop-app-shell-chrome-inset)+44px),var(--happy-content-inline))] [&_.happy-agent-plugins__header]:pl-[max(calc(var(--happy-desktop-app-shell-chrome-inset)+44px),var(--happy-content-inline))] [&_.happy-agent-feed__header]:pl-[max(calc(var(--happy-desktop-app-shell-chrome-inset)+44px),var(--happy-content-inline))] [&_.happy-agent-surface-header]:pl-[max(calc(var(--happy-desktop-app-shell-chrome-inset)+44px),var(--happy-agent-surface-header-inline))] [&_.happy-panel-header.happy-agent-artifact-viewer__header]:pl-[max(calc(var(--happy-desktop-app-shell-chrome-inset)+44px),16px)] [&_.happy-panel-header.happy-agent-artifact-viewer__header[data-edge-control]]:pl-[max(calc(var(--happy-desktop-app-shell-chrome-inset)+44px),12px)]",
                                                // Integrated travel collapsed leading inset (including inside an embedded shell):
                                                ((sidebarTravel && sidebarHidden) ||
                                                    local.embedded) &&
                                                    "in-data-[sidebar-travel]:in-data-[sidebar-collapsed]:[&>[data-happy-desktop-ui=tabbed-pane]>[data-happy-desktop-ui=tabbed-pane-bar]]:pl-[calc(var(--happy-integrated-leading-inset)+116px)]",
                                                // Right panel-toggle / caption inset when panel is closed:
                                                !panelPresent &&
                                                    local.panelToggleAction &&
                                                    "[&>[data-happy-desktop-ui=tabbed-pane]>[data-happy-desktop-ui=tabbed-pane-bar]]:pr-[calc(44px+var(--happy-desktop-app-shell-caption-inset,0px))]",
                                                !panelPresent &&
                                                    local.windowControls &&
                                                    !local.panelToggleAction &&
                                                    "[&>[data-happy-desktop-ui=tabbed-pane]:first-child>[data-happy-desktop-ui=tabbed-pane-bar]]:pr-(--happy-desktop-app-shell-caption-inset,0px) [&>[data-happy-desktop-ui=channel-header]:first-child]:pr-[calc(16px+var(--happy-desktop-app-shell-caption-inset,0px))]",
                                            )}
                                            data-app-shell-pane="workspace"
                                            data-happy-desktop-ui="app-shell-workspace"
                                            inert={panelTakeover}
                                        >
                                            {local.children}
                                        </div>
                                    </SidebarInset>
                                </div>
                            </ResizablePanel>
                            {panelPresent && !panelTakeover && panelResizable ? (
                                <ResizableHandle
                                    aria-label={local.panelResizeLabel ?? "Resize panel"}
                                    data-edge="left"
                                    data-happy-desktop-ui="app-shell-resize-handle"
                                />
                            ) : null}
                            {panelPresent && !panelTakeover ? (
                                <ResizablePanel
                                    defaultSize={
                                        panelResizable
                                            ? panelMountWidth
                                            : (local.panelWidth ?? "30%")
                                    }
                                    disabled={!panelResizable}
                                    groupResizeBehavior="preserve-pixel-size"
                                    id="panel"
                                    key="panel"
                                    maxSize={
                                        panelResizable
                                            ? (local.panelMaxWidth ??
                                              `${String(PANEL_MAX_FRACTION * 100)}%`)
                                            : (local.panelWidth ?? FIXED_LANE_MAX_WIDTH)
                                    }
                                    minSize={
                                        panelResizable
                                            ? panelMin
                                            : (local.panelWidth ?? FIXED_SIDEBAR_MIN_WIDTH)
                                    }
                                    panelRef={panelPanelRef}
                                >
                                    {panelContentEl}
                                </ResizablePanel>
                            ) : null}
                        </ResizablePanelGroup>
                        {panelPresent && panelTakeover ? panelContentEl : null}
                        {/* After the workspace: its tab band is a drag lane,
                            and a later rectangle wins. */}
                        {sidebarControls}
                    </div>
                </div>
                {local.panelToggleAction ? (
                    <div
                        className={cn(
                            "absolute top-0 z-5 box-border flex w-11 items-center justify-center border-b border-border bg-background",
                            !panelPresent &&
                                "before:absolute before:top-[calc(33px*0.2)] before:left-0 before:z-3 before:h-[calc(33px*0.6)] before:w-px before:bg-border before:content-['']",
                            local.windowControls && "[-webkit-app-region:drag] [app-region:drag]",
                        )}
                        data-happy-desktop-ui="app-shell-panel-controls"
                        style={{
                            height: `${String(TAB_BAND_HEIGHT)}px`,
                            right: "var(--happy-desktop-app-shell-caption-inset, 0px)",
                        }}
                    >
                        <Tooltip
                            align="end"
                            label={
                                local.panelToggleAction.open
                                    ? "Hide secondary pane"
                                    : "Show secondary pane"
                            }
                            placement="bottom"
                            shortcut={local.panelToggleAction.shortcut}
                        >
                            <Button
                                aria-label={
                                    local.panelToggleAction.open
                                        ? "Hide secondary pane"
                                        : "Show secondary pane"
                                }
                                aria-keyshortcuts={local.panelToggleAction.shortcut?.aria}
                                aria-pressed={local.panelToggleAction.open}
                                data-happy-desktop-ui="app-shell-panel-toggle"
                                onClick={local.panelToggleAction.onClick}
                                size="icon-sm"
                                type="button"
                                variant="ghost"
                            >
                                <PanelRightIcon />
                            </Button>
                        </Tooltip>
                    </div>
                ) : null}
                {/* Last, after every drag surface in the body. Native draggable
                    regions are collected in tree order and later rectangles win. */}
                {revealFloating ? reveal : null}
                {/* The window's overlay lane: a place in the shell's own stacking
                    context for a surface that covers the window. */}
                {local.embedded ? null : (
                    <div
                        className="contents"
                        data-happy-desktop-ui="app-shell-overlays"
                        ref={setOverlayHost}
                    />
                )}
                {linkMenu ? (
                    <LinkContextMenu
                        href={linkMenu.href}
                        onClose={() => setLinkMenu(undefined)}
                        x={linkMenu.x}
                        y={linkMenu.y}
                    />
                ) : null}
            </div>
        </WindowOverlayHostContext.Provider>
    );
}
