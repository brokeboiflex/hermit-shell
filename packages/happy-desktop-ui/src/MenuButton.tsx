import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "./Button";
import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import { Icon, type IconName, type IconProps } from "./Icon";
import { CLOSE_SHORTCUT, commandShortcutMatches } from "./keyboardShortcut";
import { cn } from "./lib/utils";
import { menuLabelGroups, type MenuItem } from "./Menu";

export interface MenuButtonProps {
    readonly label: string;
    readonly icon: IconName;
    /** Shown beside the glyph, for a trigger that names itself on the surface. */
    readonly text?: string;
    /** @deprecated Ignored: the stock Button sizes its icon. */
    readonly iconSize?: IconProps["size"];
    /** Static rows, or a catalog materialized only when the menu opens. */
    readonly items: readonly MenuItem[] | (() => readonly MenuItem[]);
    readonly onSelect: (id: string) => void;
    /** The popover opened or closed, for a caller that holds still while it is open. */
    readonly onOpenChange?: (open: boolean) => void;
    readonly align?: "start" | "end";
    /** Which edge of the trigger the popover opens from. */
    readonly placement?: "above" | "below";
    /** @deprecated Ignored: the stock DropdownMenu portals to the document body. */
    readonly overlay?: boolean;
    readonly disabled?: boolean;
    /**
     * @deprecated Ignored: the stock DropdownMenuContent scrolls at the height
     * the window leaves it.
     */
    readonly menuMaxHeight?: number;
    /** Heading above the menu's rows: a stock DropdownMenuLabel. */
    readonly menuLabel?: string;
    /** Keeps large catalogs in bounded DOM pages while leaving every row reachable. */
    readonly menuPageSize?: number;
    /** Width of the open menu in CSS pixels; by default it fits its rows. */
    readonly menuWidth?: number;
    readonly size?: ButtonSize;
    readonly variant?: ButtonVariant;
    /** Layout placement only (margin, alignment, position). */
    readonly className?: string;
    readonly "data-testid"?: string;
}

/**
 * C-027a MenuButton — a Button opening shadcn/ui's stock DropdownMenu of
 * `MenuItem` rows. Base UI owns the open menu's placement, focus, roving arrow
 * keys, typeahead, and dismissal; the menu returns focus to the trigger when it
 * closes. It owns only whether it is open and which page of a large catalog it
 * shows; the caller owns every item and what choosing one means.
 */
export function MenuButton(props: MenuButtonProps) {
    const [open, setOpen] = useState(false);
    const [materializedItems, setMaterializedItems] = useState<readonly MenuItem[]>([]);
    const [menuPage, setMenuPage] = useState(0);
    // The open menu's node, in the portal where a query from the root would
    // not find it.
    const content = useRef<HTMLDivElement>(null);
    const menuId = useId();
    const expanded = open && !props.disabled;
    const openChange = (next: boolean): void => {
        if (next) {
            setMaterializedItems(typeof props.items === "function" ? props.items() : props.items);
            setMenuPage(0);
        }
        setOpen(next);
        props.onOpenChange?.(next);
    };
    const firstItemFocus = (): void => {
        content.current
            ?.querySelector<HTMLElement>('[role^="menuitem"]:not([data-disabled])')
            ?.focus();
    };
    const allItems = typeof props.items === "function" ? materializedItems : props.items;
    const pageSize =
        props.menuPageSize !== undefined && props.menuPageSize > 0
            ? Math.floor(props.menuPageSize)
            : undefined;
    const pageCount =
        pageSize === undefined ? 1 : Math.max(1, Math.ceil(allItems.length / pageSize));
    const currentPage = Math.min(menuPage, pageCount - 1);
    const pageName = props.menuLabel?.toLowerCase() ?? "items";
    const pageItems =
        pageSize === undefined
            ? allItems
            : allItems.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
    const hasIcons = pageItems.some(
        (item) => item.kind === "item" && (item.icon !== undefined || item.iconUrl !== undefined),
    );
    // shadcn's `data-inset:` matches the attribute whatever its value, so a row
    // that is not inset must not carry it at all: `true` or absent, never `false`.
    const inset = (indented: boolean): true | undefined => (indented ? true : undefined);
    // A page turn keeps the menu open on the new page's first row.
    const pageTurn = (page: number): void => {
        setMenuPage(page);
        requestAnimationFrame(firstItemFocus);
    };
    const pageItem = (id: string, label: string, page: number) => (
        <DropdownMenuItem
            closeOnClick={false}
            data-happy-desktop-ui="menu-item"
            data-item-id={id}
            inset={inset(hasIcons)}
            onClick={() => pageTurn(page)}
        >
            {label}
        </DropdownMenuItem>
    );
    const rows = (
        <>
            {currentPage > 0
                ? pageItem(
                      `${menuId}-previous-page`,
                      `Previous ${pageName} (${String(currentPage)} of ${String(pageCount)})`,
                      currentPage - 1,
                  )
                : null}
            {menuLabelGroups(pageItems, (item, index) => {
                if (item.kind === "separator") {
                    return (
                        <DropdownMenuSeparator
                            data-happy-desktop-ui="menu-separator"
                            key={`separator-${index}`}
                        />
                    );
                }
                if (item.kind === "label") {
                    return (
                        <DropdownMenuLabel
                            data-happy-desktop-ui="menu-label"
                            inset={inset(hasIcons)}
                            key={`label-${item.label}-${index}`}
                        >
                            {item.label}
                        </DropdownMenuLabel>
                    );
                }
                const leading = item.iconUrl ? (
                    // An application's own artwork, sized as the stock
                    // item sizes the Lucide icon it stands in for.
                    <img
                        alt=""
                        className="size-4 shrink-0"
                        data-happy-desktop-ui="menu-item-image"
                        src={item.iconUrl}
                    />
                ) : item.icon ? (
                    <Icon name={item.icon} />
                ) : null;
                const row = (
                    <>
                        {leading}
                        {/* One line: a long label ends in an ellipsis before
                            the detail, as sidebar-07 truncates its names. */}
                        <span className="min-w-0 truncate" data-happy-desktop-ui="menu-item-label">
                            {item.label}
                        </span>
                        {item.detail ? (
                            <span
                                className="ml-auto text-xs text-muted-foreground"
                                data-happy-desktop-ui="menu-item-detail"
                            >
                                {item.detail}
                            </span>
                        ) : null}
                        {item.shortcut ? (
                            <DropdownMenuShortcut className={item.detail ? "ml-0" : undefined}>
                                {item.shortcut}
                            </DropdownMenuShortcut>
                        ) : null}
                    </>
                );
                const select = (): void => props.onSelect(item.id);
                return item.checked === undefined ? (
                    <DropdownMenuItem
                        data-happy-desktop-ui="menu-item"
                        data-item-id={item.id}
                        disabled={item.disabled}
                        inset={inset(hasIcons && leading === null)}
                        key={item.id}
                        onClick={select}
                        variant={item.danger ? "destructive" : "default"}
                    >
                        {row}
                    </DropdownMenuItem>
                ) : (
                    <DropdownMenuCheckboxItem
                        checked={item.checked}
                        // A choice closes the menu, as on every other row.
                        closeOnClick
                        data-happy-desktop-ui="menu-item"
                        data-item-id={item.id}
                        disabled={item.disabled}
                        inset={inset(hasIcons && leading === null)}
                        key={item.id}
                        onClick={select}
                    >
                        {row}
                    </DropdownMenuCheckboxItem>
                );
            })}
            {currentPage + 1 < pageCount
                ? pageItem(
                      `${menuId}-next-page`,
                      `More ${pageName} (${String(currentPage + 2)} of ${String(pageCount)})`,
                      currentPage + 1,
                  )
                : null}
        </>
    );
    return (
        <div
            className={cn("flex flex-none", props.className)}
            data-align={props.align === "end" ? "end" : undefined}
            data-happy-desktop-ui="menu-button"
            data-open={expanded ? "" : undefined}
            data-testid={props["data-testid"]}
        >
            <DropdownMenu onOpenChange={openChange} open={expanded}>
                <DropdownMenuTrigger
                    disabled={props.disabled}
                    render={
                        <Button
                            aria-label={props.label}
                            disabled={props.disabled}
                            icon={props.icon}
                            iconOnly={props.text === undefined}
                            size={props.size ?? "small"}
                            variant={props.variant ?? "ghost"}
                        >
                            {props.text}
                        </Button>
                    }
                />
                <DropdownMenuContent
                    align={props.align === "end" ? "end" : "start"}
                    className={props.menuWidth === undefined ? "w-auto" : undefined}
                    data-happy-desktop-ui="menu-button-popover"
                    // The close chord closes what is in front, and an open menu
                    // is in front of everything behind it: it answers here, as
                    // Escape does (Base UI stops Escape at the open menu), and
                    // the press goes no further.
                    onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
                        if (commandShortcutMatches(event.nativeEvent, CLOSE_SHORTCUT)) {
                            event.preventDefault();
                            event.stopPropagation();
                            openChange(false);
                        }
                    }}
                    ref={content}
                    side={props.placement === "above" ? "top" : "bottom"}
                    style={
                        props.menuWidth === undefined
                            ? undefined
                            : { width: `${String(props.menuWidth)}px` }
                    }
                >
                    {props.menuLabel ? (
                        // The heading names every row, and Base UI's label
                        // must sit inside the group it names.
                        <DropdownMenuGroup>
                            <DropdownMenuLabel data-happy-desktop-ui="menu-header">
                                {props.menuLabel}
                            </DropdownMenuLabel>
                            {rows}
                        </DropdownMenuGroup>
                    ) : (
                        rows
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
