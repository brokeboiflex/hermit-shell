import type { ReactNode } from "react";
import {
    DropdownMenuCheckboxItem,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
} from "./components/ui/dropdown-menu";
import { Icon, type IconName } from "./Icon";
export type MenuItem =
    | {
          kind: "item";
          id: string;
          label: string;
          icon?: IconName;
          /**
           * An image to show instead of a house glyph, for a row that stands for
           * something outside our vocabulary — an installed application, for
           * instance, which brings its own artwork.
           */
          iconUrl?: string;
          danger?: boolean;
          disabled?: boolean;
          checked?: boolean;
          shortcut?: string;
          /**
           * A quiet word after the label that says something about the row
           * without being part of its name, such as when it was last used. It
           * keeps its whole width; a long label gives way to it.
           */
          detail?: string;
      }
    | {
          kind: "separator";
      }
    | {
          kind: "label";
          label: string;
      };

/** One choosable row of a menu. */
type MenuRow = Extract<MenuItem, { kind: "item" }>;

/** Whether any row of a menu brings a glyph or an image. */
export function menuHasIcons(items: readonly MenuItem[]): boolean {
    return items.some(
        (item) => item.kind === "item" && (item.icon !== undefined || item.iconUrl !== undefined),
    );
}

/**
 * Whether a row takes shadcn's `inset`: when other rows of its menu bring an
 * icon and it does not, so every label starts together. `undefined` rather
 * than `false`, because a `data-inset="false"` attribute would still match.
 */
export function menuRowInset(item: MenuRow, hasIcons: boolean): true | undefined {
    return hasIcons && item.icon === undefined && item.iconUrl === undefined ? true : undefined;
}

/**
 * Rows drawn in the groups their labels head. Base UI names a group by the
 * label inside it, and a label outside a group throws, so a label and the rows
 * that follow it, up to the next separator or label, render inside one stock
 * DropdownMenuGroup, as shadcn's examples group a label with its rows. Rows
 * before any label, and separators, render where they are.
 */
export function menuLabelGroups(
    items: readonly MenuItem[],
    row: (item: MenuItem, index: number) => ReactNode,
): ReactNode[] {
    const nodes: ReactNode[] = [];
    for (let index = 0; index < items.length; index += 1) {
        const item = items[index]!;
        if (item.kind !== "label") {
            nodes.push(row(item, index));
            continue;
        }
        const start = index;
        const members = [row(item, index)];
        while (items[index + 1]?.kind === "item") {
            index += 1;
            members.push(row(items[index]!, index));
        }
        nodes.push(
            <DropdownMenuGroup key={`group-${item.label}-${start}`}>{members}</DropdownMenuGroup>,
        );
    }
    return nodes;
}

/**
 * A row's choice, from Base UI's item click, which a pointer, Enter and Space
 * all raise. The handler gets a cancelable `select` event; calling its
 * `preventDefault()` skips Base UI's own click handler, the one that closes
 * the menu, so the menu stays open.
 */
function menuRowSelect(
    event: { preventBaseUIHandler: () => void },
    id: string,
    onSelect: MenuItemsProps["onSelect"],
): void {
    const select = new Event("select", { cancelable: true });
    onSelect(select, id);
    if (select.defaultPrevented) event.preventBaseUIHandler();
}

/**
 * What a row shows, the way shadcn's menu examples fill an item: the icon, the
 * label, a quiet detail and the shortcut. The label gives way with an
 * ellipsis; the detail and the shortcut stay whole.
 */
export function MenuRowContent(props: { item: MenuRow }) {
    const { item } = props;
    return (
        <>
            {item.iconUrl ? (
                <img
                    alt=""
                    className="size-4 shrink-0"
                    data-happy-desktop-ui="menu-item-image"
                    src={item.iconUrl}
                />
            ) : item.icon ? (
                <Icon name={item.icon} />
            ) : null}
            <span className="flex-1 truncate text-left" data-happy-desktop-ui="menu-item-label">
                {item.label}
            </span>
            {item.detail ? (
                <span
                    className="text-xs text-muted-foreground"
                    data-happy-desktop-ui="menu-item-detail"
                >
                    {item.detail}
                </span>
            ) : null}
            {item.shortcut ? <DropdownMenuShortcut>{item.shortcut}</DropdownMenuShortcut> : null}
        </>
    );
}

export interface MenuItemsProps {
    readonly items: readonly MenuItem[];
    /**
     * A row was chosen. The menu closes after this returns unless the handler
     * calls `event.preventDefault()`.
     */
    readonly onSelect: (event: Event, id: string) => void;
}

/**
 * C-027 Menu — `MenuItem` rows as the children of a stock shadcn
 * DropdownMenuContent: items, checkbox items with the trailing check, labels,
 * separators and shortcuts. Base UI owns the open menu (placement, focus,
 * arrow keys, typeahead, dismissal); the owner supplies the DropdownMenu, its
 * trigger and its content. When any row carries an icon, the rows without one
 * take shadcn's `inset`, so every label starts together.
 */
export function MenuItems(props: MenuItemsProps) {
    const hasIcons = menuHasIcons(props.items);
    return menuLabelGroups(props.items, (item, index) => {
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
                    key={`label-${item.label}-${index}`}
                >
                    {item.label}
                </DropdownMenuLabel>
            );
        }
        const select = (event: { preventBaseUIHandler: () => void }): void =>
            menuRowSelect(event, item.id, props.onSelect);
        if (item.checked !== undefined) {
            return (
                <DropdownMenuCheckboxItem
                    checked={item.checked}
                    // A choice closes the menu, as on every other row.
                    closeOnClick
                    data-item-id={item.id}
                    data-happy-desktop-ui="menu-item"
                    disabled={item.disabled}
                    inset={menuRowInset(item, hasIcons)}
                    key={item.id}
                    onClick={select}
                >
                    <MenuRowContent item={item} />
                </DropdownMenuCheckboxItem>
            );
        }
        return (
            <DropdownMenuItem
                data-danger={item.danger ? "" : undefined}
                data-item-id={item.id}
                data-happy-desktop-ui="menu-item"
                disabled={item.disabled}
                inset={menuRowInset(item, hasIcons)}
                key={item.id}
                onClick={select}
                variant={item.danger ? "destructive" : "default"}
            >
                <MenuRowContent item={item} />
            </DropdownMenuItem>
        );
    });
}
