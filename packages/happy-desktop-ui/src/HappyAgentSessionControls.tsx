import { useState, type CSSProperties } from "react";
import type {
    HappyAgentMenusSnapshot,
    HappyAgentModelSelection,
    HappyAgentPermissionMode,
    HappyAgentServiceTier,
    HappyAgentThinkingLevel,
} from "happy-desktop-state";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import { ButtonGroup } from "./components/ui/button-group";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import { MenuItems, type MenuItem } from "./Menu";

/**
 * Separator between provider and model in a menu option id. A space is safe: it is
 * a valid DOM attribute/CSS-selector character (unlike U+0000, which browsers
 * mangle) and neither provider nor model identifiers contain spaces.
 */
const MODEL_ID_SEP = " ";

export type HappyAgentControlMenuProps = {
    /**
     * Short field caption (e.g. "Model"). Omitted where the value already names
     * its own field — "Read only" needs no word in front of it — so the caption
     * is not spent repeating what the reader can see.
     */
    label?: string;
    /**
     * An image shown before the label — an installed application's own icon,
     * where the control stands for something that brings its own artwork.
     */
    leadingIconUrl?: string;
    /**
     * Current value shown on the trigger. A control with no value is an action
     * rather than a picker — its label alone names what the menu does — and the
     * trigger renders as one.
     */
    value?: string;
    items: MenuItem[];
    onSelect: (id: string) => void;
    /**
     * Splits the trigger in two: the labelled side performs this action outright
     * and only the chevron opens the menu. A control whose current value is the
     * answer nearly every time — "Open in", wearing the application it was last
     * handed to — should not charge a menu for repeating it.
     */
    onPrimary?: () => void;
    /**
     * Accessible name for the action side of a split trigger, which otherwise
     * reads only as its field caption ("Open in Zed", not "Open in").
     */
    primaryLabel?: string;
    menuWidth?: number;
    /** Direction the popover opens from its trigger. Defaults to below. */
    menuPlacement?: "above" | "below";
    /** Edge of the trigger the popover aligns to. Defaults to its start edge. */
    menuAlign?: "start" | "end";
    /**
     * How loudly the trigger sits on the surface. `outlined` is the chrome
     * control with a hairline and a fill. `ghost` is the quiet composer-footer
     * form: dimmed text with no box at all.
     */
    variant?: "outlined" | "ghost";
    disabled?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** Menu widths the session controls ask for, as width utilities. */
const MENU_WIDTH: Readonly<Record<number, string>> = {
    200: "w-50",
    240: "w-60",
    280: "w-70",
};

/**
 * HappyAgentControlMenu — a labeled stock Button that opens a stock
 * DropdownMenu of `MenuItem` rows, as input-group-demo's "Auto" menu does: an
 * outline Button in chrome, a quiet ghost xs Button in the composer footer.
 * Split, it is button-group-example's split button: a ButtonGroup of the action
 * Button and an icon Button that opens the menu. Base UI owns the open menu:
 * its placement, focus, arrow keys, typeahead and dismissal. The open flag is
 * the only local state.
 */
export function HappyAgentControlMenu(props: HappyAgentControlMenuProps) {
    const [open, setOpen] = useState(false);
    const expanded = open && !props.disabled;
    const ghost = props.variant === "ghost";
    const split = props.onPrimary !== undefined;
    const variant = ghost ? "ghost" : "outline";
    const size = ghost ? "xs" : "sm";
    const face = (
        <>
            {props.leadingIconUrl === undefined ? null : (
                <img
                    alt=""
                    className="size-4 flex-none rounded-sm object-contain"
                    data-happy-desktop-ui="happy-agent-control-leading"
                    src={props.leadingIconUrl}
                />
            )}
            {props.label === undefined ? null : (
                <span
                    className="text-muted-foreground"
                    data-happy-desktop-ui="happy-agent-control-label"
                >
                    {props.label}
                </span>
            )}
            {props.value === undefined ? null : (
                <span className="truncate" data-happy-desktop-ui="happy-agent-control-value">
                    {props.value}
                </span>
            )}
        </>
    );
    const menu = (
        <DropdownMenuContent
            align={props.menuAlign === "end" ? "end" : "start"}
            className={
                (props.menuWidth === undefined ? undefined : MENU_WIDTH[props.menuWidth]) ??
                "w-auto"
            }
            data-happy-desktop-ui="happy-agent-control-menu"
            side={props.menuPlacement === "above" ? "top" : "bottom"}
        >
            <MenuItems items={props.items} onSelect={(_event, id) => props.onSelect(id)} />
        </DropdownMenuContent>
    );

    return (
        <div
            className={["flex min-w-0", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-control"
            data-open={expanded ? "" : undefined}
            data-split={split ? "" : undefined}
            data-testid={props["data-testid"]}
            data-variant={ghost ? "ghost" : undefined}
            style={props.style}
        >
            <DropdownMenu onOpenChange={setOpen} open={expanded}>
                {split ? (
                    <ButtonGroup>
                        <Button
                            {...(props.primaryLabel === undefined
                                ? {}
                                : { "aria-label": props.primaryLabel })}
                            data-happy-desktop-ui="happy-agent-control-trigger"
                            disabled={props.disabled}
                            onClick={props.onPrimary}
                            size={size}
                            variant={variant}
                        >
                            {face}
                        </Button>
                        <DropdownMenuTrigger
                            disabled={props.disabled}
                            // The quiet footer control opens when pointed at, as
                            // it did before; Base UI's own hover opening.
                            openOnHover={ghost}
                            render={
                                <Button
                                    aria-label={
                                        props.label === undefined
                                            ? "More options"
                                            : `${props.label}…`
                                    }
                                    data-happy-desktop-ui="happy-agent-control-menu-trigger"
                                    size={ghost ? "icon-xs" : "icon-sm"}
                                    variant={variant}
                                />
                            }
                        >
                            <ChevronDownIcon />
                        </DropdownMenuTrigger>
                    </ButtonGroup>
                ) : (
                    <DropdownMenuTrigger
                        disabled={props.disabled}
                        openOnHover={ghost}
                        render={
                            <Button
                                // A flex item that may shrink, so its value truncates.
                                className="min-w-0 shrink"
                                data-happy-desktop-ui="happy-agent-control-trigger"
                                size={size}
                                variant={variant}
                            />
                        }
                    >
                        {face}
                        <ChevronDownIcon data-icon="inline-end" />
                    </DropdownMenuTrigger>
                )}
                {menu}
            </DropdownMenu>
        </div>
    );
}

/** One control in the session bar; `fields` selects which of them render. */
export type HappyAgentSessionControlField = "model" | "effort" | "permission" | "tier";

const ALL_FIELDS: readonly HappyAgentSessionControlField[] = [
    "model",
    "effort",
    "permission",
    "tier",
];

export type HappyAgentSessionControlsProps = {
    /** Absent while a session is loading; controls remain mounted but inert. */
    menus?: HappyAgentMenusSnapshot;
    /** Shows the current session configuration without allowing it to change. */
    disabled?: boolean;
    /**
     * Which controls to render, in this order. Defaults to all four. A surface
     * that has already placed the model picker elsewhere (the composer toolbar)
     * asks for only the controls it still owns, instead of rendering a second
     * copy of one it already shows.
     */
    fields?: readonly HappyAgentSessionControlField[];
    /** Direction each selected control's menu opens. Defaults to below. */
    menuPlacement?: "above" | "below";
    /**
     * How loudly the controls sit on the surface. The composer footer asks for
     * `ghost`: these are settings you glance at, not chrome that competes with
     * the message you are writing.
     */
    variant?: "outlined" | "ghost";
    onModelChange: (selection: HappyAgentModelSelection) => void;
    onEffortChange: (effort?: HappyAgentThinkingLevel) => void;
    onPermissionModeChange: (mode: HappyAgentPermissionMode) => void;
    onServiceTierChange: (tier?: HappyAgentServiceTier) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const PERMISSION_LABELS: Record<HappyAgentPermissionMode, string> = {
    auto: "Auto",
    workspace_write: "Workspace write",
    read_only: "Read only",
    full_access: "Full access",
};

function currentModelName(menus: HappyAgentMenusSnapshot): string {
    return menus.currentOption?.name ?? menus.currentModelId;
}

function currentEffortLabel(menus: HappyAgentMenusSnapshot): string {
    const current = menus.effortOptions.find((option) => option.current);
    return current?.label ?? menus.currentEffort ?? "Default";
}

/**
 * HappyAgentSessionControls — the model / effort / permission / service-tier control bar
 * for a Happy Agent session, driven entirely by a `HappyAgentMenusSnapshot`. Each control is a
 * `HappyAgentControlMenu` whose current option carries a check mark; selecting an option
 * calls the matching handler. Pure props + handlers, so the app layer supplies one
 * derived snapshot and the store mutation callbacks.
 */
export function HappyAgentSessionControls(props: HappyAgentSessionControlsProps) {
    const { menus } = props;

    const modelItems: MenuItem[] = (menus?.modelOptions ?? []).map((option) => ({
        kind: "item",
        id: `${option.providerId}${MODEL_ID_SEP}${option.modelId}`,
        label: option.name,
        disabled: option.disabled,
        icon: option.current ? "check" : undefined,
    }));

    const effortItems: MenuItem[] = (menus?.effortOptions ?? []).map((option) => ({
        kind: "item",
        id: option.level,
        label: option.isDefault ? `${option.label} (default)` : option.label,
        icon: option.current ? "check" : undefined,
    }));

    const permissionItems: MenuItem[] = (menus?.permissionModeOptions ?? []).map((option) => ({
        kind: "item",
        id: option.mode,
        label: option.label,
        icon: option.current ? "check" : undefined,
    }));

    const serviceTierItems: MenuItem[] = (menus?.serviceTierOptions ?? []).map((option) => ({
        kind: "item",
        id: JSON.stringify(option.tier),
        label: option.label,
        icon: option.current ? "check" : undefined,
    }));

    const currentTierLabel =
        menus?.serviceTierOptions.find((option) => option.current)?.label ??
        (menus ? "Unavailable" : "…");

    const control = (field: HappyAgentSessionControlField) => {
        if (field === "model")
            return (
                <HappyAgentControlMenu
                    data-testid="happy-agent-control-model"
                    disabled={props.disabled || !menus}
                    items={modelItems}
                    key={field}
                    label="Model"
                    menuPlacement={props.menuPlacement}
                    variant={props.variant}
                    menuWidth={240}
                    onSelect={(id) => {
                        const [providerId, modelId] = id.split(MODEL_ID_SEP);
                        if (modelId) props.onModelChange({ providerId, modelId });
                    }}
                    value={menus ? currentModelName(menus) : "…"}
                />
            );
        if (field === "effort") {
            if (menus !== undefined && effortItems.length === 0) return null;
            return (
                <HappyAgentControlMenu
                    data-testid="happy-agent-control-effort"
                    disabled={props.disabled || !menus}
                    items={effortItems}
                    key={field}
                    label="Effort"
                    menuPlacement={props.menuPlacement}
                    variant={props.variant}
                    onSelect={(id) => props.onEffortChange(id as HappyAgentThinkingLevel)}
                    value={menus ? currentEffortLabel(menus) : "…"}
                />
            );
        }
        if (field === "permission")
            return (
                <HappyAgentControlMenu
                    data-testid="happy-agent-control-permission"
                    disabled={props.disabled || !menus}
                    items={permissionItems}
                    key={field}
                    menuPlacement={props.menuPlacement}
                    variant={props.variant}
                    menuWidth={200}
                    onSelect={(id) => props.onPermissionModeChange(id as HappyAgentPermissionMode)}
                    value={menus ? PERMISSION_LABELS[menus.currentPermissionMode] : "…"}
                />
            );
        // Only show a choice when the agent supplies more than the default option.
        if (serviceTierItems.length < 2) return null;
        return (
            <HappyAgentControlMenu
                data-testid="happy-agent-control-tier"
                disabled={props.disabled || !menus}
                items={serviceTierItems}
                key={field}
                label={props.variant === "ghost" ? undefined : "Speed"}
                menuPlacement={props.menuPlacement}
                variant={props.variant}
                onSelect={(id) => {
                    const option = menus?.serviceTierOptions.find(
                        (candidate) => JSON.stringify(candidate.tier) === id,
                    );
                    if (option) props.onServiceTierChange(option.tier ?? undefined);
                }}
                value={currentTierLabel}
            />
        );
    };

    const renderedControls = (props.fields ?? ALL_FIELDS)
        .map(control)
        .filter((item) => item !== null);
    if (renderedControls.length === 0) return null;

    return (
        <div
            className={[
                // The composer footer is one line: there the ghost controls
                // shrink and truncate their values rather than wrap below it.
                "flex min-w-0 items-center gap-1",
                props.variant === "ghost" ? "" : "flex-wrap",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-session-controls"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {renderedControls}
        </div>
    );
}
