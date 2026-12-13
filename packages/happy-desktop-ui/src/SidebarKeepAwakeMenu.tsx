import { CoffeeIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import type { MenuItem } from "./Menu";

/** When the computer is held out of system sleep. */
export type SidebarKeepAwakeMode = "on" | "agent" | "off";

export interface SidebarKeepAwakeMenuProps {
    /** The reader's selection. */
    mode: SidebarKeepAwakeMode;
    /** Whether the computer is being held awake right now, after resolving `agent`. */
    active: boolean;
    onModeSelect: (mode: SidebarKeepAwakeMode) => void;
    /** Opens the menu on the first render, for Blueprint fixtures. */
    defaultOpen?: boolean;
}

interface KeepAwakeOption {
    readonly mode: SidebarKeepAwakeMode;
    readonly label: string;
}

/** Shared with the Keep awake row in Settings. */
export const SIDEBAR_KEEP_AWAKE_OPTIONS: readonly KeepAwakeOption[] = [
    { mode: "on", label: "Always" },
    { mode: "agent", label: "While an agent is working" },
    { mode: "off", label: "Never" },
];

function isMode(value: unknown): value is SidebarKeepAwakeMode {
    return SIDEBAR_KEEP_AWAKE_OPTIONS.some((option) => option.mode === value);
}

/**
 * What the control is doing, in the few words a heading has room for. `Off`
 * needs no second word; the other modes say whether the machine is being held
 * right now, which for `agent` is the whole question.
 */
export function sidebarKeepAwakeState(mode: SidebarKeepAwakeMode, active: boolean): string {
    if (mode === "off") return "Off";
    return `${mode === "on" ? "On" : "Agent"} · ${active ? "Active" : "Idle"}`;
}

/** The menu's heading: short enough to fit, since the checked row already names the mode. */
export function sidebarKeepAwakeLabel(mode: SidebarKeepAwakeMode, active: boolean): string {
    return `Keep awake · ${active ? "Active" : mode === "off" ? "Off" : "Idle"}`;
}

/**
 * The three ways the computer can be kept from sleeping, as `MenuItem` rows,
 * the chosen one checked, for a host that lists them in a menu of its own.
 */
export function sidebarKeepAwakeItems(mode: SidebarKeepAwakeMode): MenuItem[] {
    return SIDEBAR_KEEP_AWAKE_OPTIONS.map((option) => ({
        kind: "item",
        id: option.mode,
        label: option.label,
        ...(option.mode === mode ? { icon: "check" as const } : {}),
    }));
}

/**
 * C-285 SidebarKeepAwakeMenu — the footer's keep-awake control: a stock ghost
 * icon Button opening a stock DropdownMenu above the footer, whose labelled
 * DropdownMenuRadioGroup holds the three ways the computer can be kept from
 * sleeping (the dropdown-menu docs' "Radio Group" example). The label says
 * which is chosen and whether the machine is being held right now.
 *
 * The trigger carries the live state as the stock Button variants do: the
 * filled `secondary` look while the machine is held, the quiet `ghost` look
 * otherwise, so a reader who never opens the menu still sees whether it is
 * doing anything. The menu portals into the document, so a sidebar narrower
 * than the menu cannot clip it.
 */
export function SidebarKeepAwakeMenu(props: SidebarKeepAwakeMenuProps) {
    const state = sidebarKeepAwakeState(props.mode, props.active);
    return (
        <DropdownMenu defaultOpen={props.defaultOpen}>
            <DropdownMenuTrigger
                render={
                    <Button
                        aria-label={`Keep computer awake: ${state}`}
                        data-active={props.active ? "" : undefined}
                        data-happy-desktop-ui="sidebar-keep-awake-menu"
                        data-mode={props.mode}
                        data-testid="sidebar-keep-awake-menu"
                        size="icon-sm"
                        variant={props.active ? "secondary" : "ghost"}
                    />
                }
            >
                <CoffeeIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60" side="top">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>
                        {sidebarKeepAwakeLabel(props.mode, props.active)}
                    </DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                        onValueChange={(value: unknown) => {
                            if (isMode(value)) props.onModeSelect(value);
                        }}
                        value={props.mode}
                    >
                        {SIDEBAR_KEEP_AWAKE_OPTIONS.map((option) => (
                            <DropdownMenuRadioItem
                                closeOnClick
                                data-item-id={option.mode}
                                key={option.mode}
                                value={option.mode}
                            >
                                {option.label}
                            </DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
