import { type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { MoonIcon, PlusIcon, SunIcon } from "lucide-react";
import { happyLogoBlackUrl } from "./assets";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import {
    Sidebar as StockSidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuBadge,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
} from "./components/ui/sidebar";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
import { MenuItems, type MenuItem } from "./Menu";
export type RailItem = {
    badge?: number;
    icon: IconName;
    id: string;
    label: string;
    /** Marks the destination as having unread activity when no count badge is supplied. */
    unread?: boolean;
};
export type RailPrimaryAction =
    | {
          icon?: IconName;
          label: string;
          onSelect: () => void;
          menuItems?: never;
          onMenuSelect?: never;
      }
    | {
          icon?: IconName;
          label: string;
          menuItems: MenuItem[];
          onMenuSelect: (id: string) => void;
          onSelect?: never;
      };
export type RailAppearance = "dark" | "light";
export type RailProps = Omit<HTMLAttributes<HTMLElement>, "style"> & {
    activeItemId: string;
    /** Current explicit appearance; renders a compact toggle when paired with its handler. */
    appearance?: RailAppearance;
    brand?: ReactNode;
    footer?: ReactNode;
    footerLabel?: string;
    items: RailItem[];
    onFooterSelect?: () => void;
    onItemSelect: (id: string) => void;
    onAppearanceToggle?: () => void;
    /** Create action pinned above the footer profile. */
    primaryAction?: RailPrimaryAction;
    style?: CSSProperties;
};
/** A rail row's tooltip, shown beside the icon whatever the provider's state. */
function railTooltip(label: string) {
    return { children: label, hidden: false };
}
/**
 * The 64px feature rail: an icon column of destinations as sidebar-09 draws
 * its first, nested sidebar — a stock Sidebar with `collapsible="none"`, a
 * SidebarHeader for the brand, one SidebarGroup of SidebarMenuButtons (each
 * named by its tooltip and `isActive`, counts as SidebarMenuBadge beside the
 * icon) and a SidebarFooter for the appearance toggle, the create action and
 * the profile. The column is 16px wider than sidebar-09's icon width so a
 * count badge stands beside its icon rather than over it.
 * Navigation only — the app shell composes it next to the main content panel.
 *
 * It brings its own SidebarProvider, as a stock Sidebar needs one, and fills
 * the frame it is given with placement only.
 */
export function Rail(props: RailProps) {
    const {
        activeItemId,
        appearance,
        brand,
        className,
        footer,
        footerLabel,
        items,
        onFooterSelect,
        onItemSelect,
        onAppearanceToggle,
        primaryAction,
        style,
        ...rest
    } = props;
    const appearanceLabel = appearance === "dark" ? "Use light appearance" : "Use dark appearance";
    return (
        <nav
            {...rest}
            className={cn("relative h-full w-16 shrink-0 overflow-hidden", className)}
            data-happy-desktop-ui="rail"
            style={style}
        >
            <SidebarProvider>
                <StockSidebar className="absolute inset-0 w-full" collapsible="none">
                    <SidebarHeader data-happy-desktop-ui="rail-brand">
                        {/* The mark is not a destination, so it is not a menu
                            button: it stands centred in the header. */}
                        <div className="flex h-8 items-center justify-center">
                            {brand ?? (
                                <img
                                    alt=""
                                    aria-hidden="true"
                                    className="happy-brand-logo size-8 object-contain select-none [content:var(--happy-brand-logo-source)]"
                                    data-happy-desktop-ui="rail-brand-image"
                                    draggable={false}
                                    src={happyLogoBlackUrl}
                                />
                            )}
                        </div>
                    </SidebarHeader>
                    <SidebarContent>
                        <SidebarGroup>
                            <SidebarGroupContent>
                                <SidebarMenu data-happy-desktop-ui="rail-items">
                                    {items.map((item) => (
                                        <SidebarMenuItem key={item.id}>
                                            <SidebarMenuButton
                                                aria-current={
                                                    item.id === activeItemId ? "page" : undefined
                                                }
                                                aria-label={
                                                    item.unread && !item.badge
                                                        ? `${item.label}, unread activity`
                                                        : item.label
                                                }
                                                data-item-id={item.id}
                                                data-happy-desktop-ui="rail-item"
                                                data-unread={item.unread ? "" : undefined}
                                                isActive={item.id === activeItemId}
                                                onClick={() => onItemSelect(item.id)}
                                                tooltip={railTooltip(item.label)}
                                            >
                                                <Icon name={item.icon} />
                                                <span
                                                    className="sr-only"
                                                    data-happy-desktop-ui="rail-item-label"
                                                >
                                                    {item.label}
                                                </span>
                                            </SidebarMenuButton>
                                            {item.badge ? (
                                                <SidebarMenuBadge data-happy-desktop-ui="rail-item-badge">
                                                    {item.badge > 99 ? "99+" : item.badge}
                                                </SidebarMenuBadge>
                                            ) : item.unread ? (
                                                <SidebarMenuBadge
                                                    aria-hidden="true"
                                                    data-happy-desktop-ui="rail-item-unread"
                                                >
                                                    •
                                                </SidebarMenuBadge>
                                            ) : null}
                                        </SidebarMenuItem>
                                    ))}
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    </SidebarContent>
                    {primaryAction || footer || (appearance && onAppearanceToggle) ? (
                        <SidebarFooter data-happy-desktop-ui="rail-footer">
                            <SidebarMenu>
                                {appearance && onAppearanceToggle ? (
                                    <SidebarMenuItem data-happy-desktop-ui="rail-appearance">
                                        <SidebarMenuButton
                                            aria-label={appearanceLabel}
                                            aria-pressed={appearance === "dark"}
                                            data-happy-desktop-ui="rail-appearance-toggle"
                                            onClick={onAppearanceToggle}
                                            tooltip={railTooltip(appearanceLabel)}
                                        >
                                            {appearance === "dark" ? <SunIcon /> : <MoonIcon />}
                                            <span className="sr-only">{appearanceLabel}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ) : null}
                                {primaryAction ? (
                                    <SidebarMenuItem data-happy-desktop-ui="rail-primary-wrap">
                                        {primaryAction.menuItems ? (
                                            <DropdownMenu>
                                                <DropdownMenuTrigger
                                                    render={
                                                        <SidebarMenuButton
                                                            aria-label={primaryAction.label}
                                                            data-happy-desktop-ui="rail-primary"
                                                            tooltip={railTooltip(
                                                                primaryAction.label,
                                                            )}
                                                        />
                                                    }
                                                >
                                                    <RailGlyph icon={primaryAction.icon} />
                                                    <span className="sr-only">
                                                        {primaryAction.label}
                                                    </span>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent
                                                    align="end"
                                                    className="w-48"
                                                    data-happy-desktop-ui="rail-primary-menu"
                                                    side="right"
                                                >
                                                    <MenuItems
                                                        items={primaryAction.menuItems}
                                                        onSelect={(_event, id) =>
                                                            primaryAction.onMenuSelect(id)
                                                        }
                                                    />
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        ) : (
                                            <SidebarMenuButton
                                                aria-label={primaryAction.label}
                                                data-happy-desktop-ui="rail-primary"
                                                onClick={() => primaryAction.onSelect?.()}
                                                tooltip={railTooltip(primaryAction.label)}
                                            >
                                                <RailGlyph icon={primaryAction.icon} />
                                                <span className="sr-only">
                                                    {primaryAction.label}
                                                </span>
                                            </SidebarMenuButton>
                                        )}
                                    </SidebarMenuItem>
                                ) : null}
                                {footer ? (
                                    <SidebarMenuItem>
                                        {onFooterSelect ? (
                                            <SidebarMenuButton
                                                aria-label={footerLabel}
                                                data-happy-desktop-ui="rail-footer-action"
                                                onClick={onFooterSelect}
                                                size="lg"
                                                tooltip={
                                                    footerLabel
                                                        ? railTooltip(footerLabel)
                                                        : undefined
                                                }
                                            >
                                                {footer}
                                            </SidebarMenuButton>
                                        ) : (
                                            footer
                                        )}
                                    </SidebarMenuItem>
                                ) : null}
                            </SidebarMenu>
                        </SidebarFooter>
                    ) : null}
                </StockSidebar>
            </SidebarProvider>
        </nav>
    );
}
/** The create action's glyph: the caller's, or a plus. */
function RailGlyph(props: { icon: IconName | undefined }) {
    return props.icon ? <Icon name={props.icon} /> : <PlusIcon />;
}
