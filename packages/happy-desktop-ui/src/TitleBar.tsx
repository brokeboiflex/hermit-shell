import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { SearchIcon } from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./components/ui/input-group";
import { Kbd } from "./components/ui/kbd";
import type { Dimension } from "./dimensions";
import { toCssDimension } from "./dimensions";
import { commandShortcut } from "./keyboardShortcut";
import { cn } from "./lib/utils";
type SearchFieldSharedProps = {
    placeholder?: string;
    /**
     * The key that reaches this field, shown as a cap at its trailing edge.
     * `false` is for a field with no shortcut behind it — a filter that lives
     * inside the surface it filters — where a cap would promise a key that does
     * nothing.
     */
    shortcutHint?: string | false;
    value: string;
    width?: Dimension;
};
/** Editable well: reports typing through `onChange` and Enter through `onSubmit`. */
export type SearchFieldEditableProps = SearchFieldSharedProps & {
    onChange: (value: string) => void;
    onSubmit?: (value: string) => void;
    onOpen?: never;
};
/**
 * Opener well: read-only chrome that opens a palette. A click or Enter/Space
 * invokes `onOpen` instead of editing in place; it never reports typing.
 */
export type SearchFieldOpenerProps = SearchFieldSharedProps & {
    onOpen: () => void;
    onChange?: never;
    onSubmit?: never;
};
/**
 * The well is either editable (`onChange`, no `onOpen`) or an opener (`onOpen`,
 * no `onChange`). The two modes are mutually exclusive at the type level.
 */
export type SearchFieldProps = SearchFieldEditableProps | SearchFieldOpenerProps;
export type WindowDragRegionProps = Omit<HTMLAttributes<HTMLDivElement>, "children" | "style"> & {
    height?: Dimension;
    style?: CSSProperties;
};
/**
 * Transparent window-drag overlay for full-window states without a TitleBar.
 * It is the header's hit target, so it takes the pointer; a screen whose top
 * lane holds controls uses TitleBar instead. It sits one layer above the
 * screen it heads (z-1), so a full-window backdrop never covers it.
 */
export function WindowDragRegion(props: WindowDragRegionProps) {
    const [local, rest] = partitionComponentProps(props, ["className", "height", "style"]);
    return (
        <div
            {...rest}
            aria-hidden="true"
            className={cn(
                "absolute top-0 left-0 z-1 w-full select-none [-webkit-app-region:drag] [app-region:drag]",
                local.className,
            )}
            data-happy-desktop-ui="window-drag-region"
            style={{ height: toCssDimension(local.height ?? 56), ...local.style }}
        />
    );
}
/**
 * Global search field: shadcn's InputGroup as its Kbd example composes it, a
 * search icon addon, the input, and the shortcut's Kbd at the trailing edge.
 * Fills its container unless `width` is given. As an opener it is read-only
 * and a click, Enter or Space opens the palette instead of editing in place.
 */
export function SearchField(props: SearchFieldProps) {
    return (
        <div
            className="flex min-w-0 flex-auto [-webkit-app-region:no-drag] [app-region:no-drag]"
            data-happy-desktop-ui="search-field"
            style={props.width === undefined ? undefined : { width: toCssDimension(props.width) }}
        >
            <InputGroup>
                <InputGroupInput
                    aria-label={props.placeholder ?? "Search"}
                    data-happy-desktop-ui="search-field-input"
                    onClick={() => props.onOpen?.()}
                    onInput={(event) => {
                        if (!props.onOpen) props.onChange?.(event.currentTarget.value);
                    }}
                    onKeyDown={(event) => {
                        if (props.onOpen) {
                            if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                props.onOpen();
                            }
                            return;
                        }
                        if (event.key === "Enter") props.onSubmit?.(event.currentTarget.value);
                    }}
                    placeholder={props.placeholder ?? "Search"}
                    readOnly={props.onOpen !== undefined}
                    type="text"
                    value={props.value}
                />
                <InputGroupAddon data-happy-desktop-ui="search-field-icon">
                    <SearchIcon />
                </InputGroupAddon>
                {props.shortcutHint === false ? null : (
                    <InputGroupAddon align="inline-end">
                        <Kbd data-happy-desktop-ui="key-cap">
                            {props.shortcutHint ?? commandShortcut("k").caps}
                        </Kbd>
                    </InputGroupAddon>
                )}
            </InputGroup>
        </div>
    );
}
type TitleBarBaseProps = {
    /** Left slot, e.g. a workspace crumb. */
    leading?: ReactNode;
    /** Reserve 78px at the left edge for native macOS traffic lights. */
    showWindowControls?: boolean;
    /** Right slot for actions. */
    trailing?: ReactNode;
};
/** Editable search well that reports typing through `onSearchChange`. */
export type TitleBarEditableProps = TitleBarBaseProps & {
    onSearchChange: (value: string) => void;
    onSearchOpen?: never;
    searchPlaceholder?: string;
    searchValue: string;
};
/** Opener search well (read-only) that invokes `onSearchOpen` on click/Enter. */
export type TitleBarOpenerProps = TitleBarBaseProps & {
    onSearchOpen: () => void;
    onSearchChange?: never;
    searchPlaceholder?: string;
    searchValue: string;
};
/** Title bar without a centered search well. */
export type TitleBarPlainProps = TitleBarBaseProps & {
    onSearchChange?: never;
    onSearchOpen?: never;
    searchPlaceholder?: never;
    searchValue?: never;
};
/** The search well is editable, a palette opener, or omitted entirely. */
export type TitleBarProps = TitleBarEditableProps | TitleBarOpenerProps | TitleBarPlainProps;
/**
 * 56px window title bar, laid out as shadcn's site-header rows are: a plain
 * draggable header with a leading slot, an optional centred SearchField (at
 * most 420px) between two equal side lanes, and a trailing slot. With window
 * controls it reserves the macOS traffic lights' lane at its leading edge and
 * the caption buttons' inset at its trailing one.
 */
export function TitleBar(props: TitleBarProps) {
    const searchOpen = "onSearchOpen" in props ? props.onSearchOpen : undefined;
    const searchChange = "onSearchChange" in props ? props.onSearchChange : undefined;
    const searchValue = ("searchValue" in props ? props.searchValue : "") ?? "";
    const hasSearch = searchOpen !== undefined || searchChange !== undefined;
    return (
        <header
            className={cn(
                "flex h-(--header-height) w-full items-center gap-x-3 text-sm select-none [--header-height:calc(--spacing(14))] [-webkit-app-region:drag] [app-region:drag]",
                props.showWindowControls
                    ? "pr-[calc(12px+var(--happy-window-caption-right,0px))]"
                    : "px-3",
            )}
            data-happy-desktop-ui="title-bar"
            data-window-controls={props.showWindowControls ? "" : undefined}
        >
            <div
                className="flex h-full min-w-0 flex-1 basis-0 items-center gap-2 *:not-data-[happy-desktop-ui=title-bar-controls]:[-webkit-app-region:no-drag] *:not-data-[happy-desktop-ui=title-bar-controls]:[app-region:no-drag]"
                data-happy-desktop-ui="title-bar-leading"
            >
                {props.showWindowControls ? (
                    <span
                        aria-hidden="true"
                        className="block h-full w-[env(titlebar-area-x,78px)] flex-none"
                        data-happy-desktop-ui="title-bar-controls"
                    />
                ) : null}
                {props.leading}
            </div>
            {hasSearch ? (
                <div
                    className="flex max-w-105 min-w-0 flex-[0_1_420px] items-center"
                    data-happy-desktop-ui="title-bar-center"
                >
                    {searchOpen ? (
                        <SearchField
                            onOpen={searchOpen}
                            placeholder={props.searchPlaceholder}
                            value={searchValue}
                        />
                    ) : (
                        <SearchField
                            onChange={searchChange!}
                            placeholder={props.searchPlaceholder}
                            value={searchValue}
                        />
                    )}
                </div>
            ) : null}
            <div
                className="flex h-full min-w-0 flex-1 basis-0 items-center justify-end gap-2 *:[-webkit-app-region:no-drag] *:[app-region:no-drag]"
                data-happy-desktop-ui="title-bar-trailing"
            >
                {props.trailing}
            </div>
        </header>
    );
}
