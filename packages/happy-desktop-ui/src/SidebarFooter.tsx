import { type CSSProperties, type ReactNode } from "react";
import { CircleAlertIcon, MoonIcon, SettingsIcon, SunIcon } from "lucide-react";
import { Avatar } from "./Avatar";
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
import { Spinner } from "./components/ui/spinner";
import { cn } from "./lib/utils";
import { SidebarKeepAwakeMenu, type SidebarKeepAwakeMode } from "./SidebarKeepAwakeMenu";
import type { ThemeMode } from "./themes";

export type SidebarFooterProps = {
    /**
     * Display name beside the avatar; the identity this surface is rendered for.
     * Omit it on a machine-owned surface that has no identity to show — the row
     * then carries only its controls.
     */
    name?: string;
    /** Avatar initials fallback when no image is available. */
    initials?: string;
    /** Durable avatar image, when the identity has one. */
    imageUrl?: string;
    /** Shows the presence dot on the avatar. */
    online?: boolean;
    /**
     * Opens the identity's profile. Omit it on a surface with no profile to
     * open — the identity then renders as a plain, non-interactive row rather
     * than a button wired to nothing.
     */
    onProfileOpen?: () => void;
    /**
     * Opens administration. Omit it wherever no administration exists or is
     * reachable; the control is then genuinely absent, not disabled.
     */
    onAdminOpen?: () => void;
    /** Overrides the administration control's label. */
    adminLabel?: string;
    /** Opens this surface's settings. Omit it when the surface has none. */
    onSettingsOpen?: () => void;
    /** Overrides the settings control's label. */
    settingsLabel?: string;
    /**
     * The machine behind this surface is out of reach. It is stated here, in
     * the footer's leading slot, rather than in a band that would move the
     * whole window. Absent while the machine is connected.
     */
    connection?: SidebarFooterConnection;
    /** Development-only branch and Blueprint control, pinned beside the footer actions. */
    devMenu?: ReactNode;
    /** The bug report control, just before the theme menu. */
    bugReport?: ReactNode;
    /** The theme menu; omit it to leave the control out of the status bar. */
    theme?: {
        /** The ThemeProvider's mode. */
        readonly mode: SidebarThemeMode;
        /** The appearance on screen; picks the sun or moon glyph. */
        readonly appearance: "dark" | "light";
        readonly onModeSelect: (mode: SidebarThemeMode) => void;
    };
    /** The keep-awake menu; omit it where hidden or where the host cannot hold the machine awake. */
    keepAwake?: {
        readonly mode: SidebarKeepAwakeMode;
        readonly active: boolean;
        readonly onModeSelect: (mode: SidebarKeepAwakeMode) => void;
    };
    /** The update offer, first in the status bar. */
    actions?: ReactNode;
    /** Window voice control, after the update offer. */
    voice?: ReactNode;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** The modes shadcn-theme-provider's ThemeProvider has. */
export type SidebarThemeMode = ThemeMode;

/** Mode choices, in the order the status bar menu and Settings both show them. */
export const SIDEBAR_THEME_OPTIONS: readonly { mode: SidebarThemeMode; label: string }[] = [
    { mode: "light", label: "Light" },
    { mode: "dark", label: "Dark" },
    { mode: "system", label: "System" },
];

export type SidebarFooterConnection = {
    /** What is wrong, in full; the row shows it truncated. */
    message: string;
    /** Whether Happy is still trying. A settled failure gets no spinner. */
    retrying: boolean;
};

/**
 * SidebarFooter — the identity strip pinned to the bottom of a navigation
 * column: who the surface is rendered for, then the status bar in a fixed
 * order — update, call, bug report, theme, keep awake, Settings (always last).
 *
 * Every affordance is optional, because the surfaces that use this differ in
 * what genuinely exists. A workspace with an account has a profile to open and may
 * have administration; a local machine-owned workspace has no account at all, so
 * it shows no identity either and its controls sit alone on the row. An absent
 * handler removes its control entirely instead of rendering a disabled one, so
 * there is no mode flag here and no control wired to nothing.
 *
 * The row sits in the stock SidebarFooter. The person is sidebar-07's nav-user
 * (an Avatar beside a truncating name in a ghost row); the controls are stock
 * ghost icon Buttons and DropdownMenus, the theme menu the ModeToggle's three
 * modes as a DropdownMenuRadioGroup. The row is positioned, so a card one of
 * its controls keeps open above it (the Hermit Agent update) measures itself
 * against the whole row rather than against a 28px glyph.
 */
export function SidebarFooter(props: SidebarFooterProps) {
    const name = props.name;
    const avatar =
        name === undefined ? undefined : (
            <Avatar
                aria-label={props.online ? `${name} — online` : name}
                imageUrl={props.imageUrl}
                initials={props.initials ?? ""}
                online={props.online}
                size="sm"
                tone="brand"
            />
        );
    return (
        <div
            className={cn("relative flex w-full min-w-0 items-center gap-1", props.className)}
            data-happy-desktop-ui="sidebar-footer"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {name === undefined ? null : props.onProfileOpen ? (
                /* A stock ghost Button holding the Avatar and a name that fills
                   the rest of the row and truncates, the way sidebar-07's
                   nav-user lays out the person in a sidebar footer. */
                <Button
                    aria-label="Open profile"
                    className="min-w-0 flex-1"
                    data-happy-desktop-ui="sidebar-profile"
                    onClick={props.onProfileOpen}
                    variant="ghost"
                >
                    {avatar}
                    <span className="flex-1 truncate text-left">{name}</span>
                </Button>
            ) : (
                <span
                    className="flex min-w-0 flex-1 items-center gap-2 px-2.5 text-sm font-medium"
                    data-happy-desktop-ui="sidebar-profile"
                >
                    {avatar}
                    <span className="flex-1 truncate">{name}</span>
                </span>
            )}
            {props.connection !== undefined ? (
                /* The machine being out of reach takes the row's free space
                   and truncates inside it, so the trailing controls never move. */
                <span
                    aria-live="polite"
                    className="flex h-7 min-w-0 flex-1 items-center gap-1.5 px-1 text-xs text-sidebar-foreground/70"
                    data-happy-desktop-ui="sidebar-connection"
                    data-retrying={props.connection.retrying ? "" : undefined}
                    role="status"
                    title={props.connection.message}
                >
                    {props.connection.retrying ? (
                        <Spinner aria-hidden="true" />
                    ) : (
                        <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
                    )}
                    <span className="min-w-0 truncate">{props.connection.message}</span>
                </span>
            ) : null}
            {name === undefined && props.devMenu === undefined && props.connection === undefined ? (
                // No identity to show: the controls keep their trailing position
                // rather than sliding to the left of an empty row.
                <span className="flex-1" />
            ) : null}
            {props.devMenu !== undefined ? (
                <span className="flex shrink-0" data-happy-desktop-ui="sidebar-dev-build">
                    {props.devMenu}
                </span>
            ) : null}
            {props.actions}
            {props.voice}
            {props.bugReport}
            {props.theme ? (
                <span className="flex shrink-0" data-happy-desktop-ui="sidebar-theme-menu">
                    <SidebarThemeMenu theme={props.theme} />
                </span>
            ) : null}
            {props.keepAwake ? (
                <SidebarKeepAwakeMenu
                    active={props.keepAwake.active}
                    mode={props.keepAwake.mode}
                    onModeSelect={props.keepAwake.onModeSelect}
                />
            ) : null}
            {props.onAdminOpen ? (
                <Button
                    aria-label={props.adminLabel ?? "Administration"}
                    onClick={props.onAdminOpen}
                    size="icon-sm"
                    title={props.adminLabel ?? "Administration"}
                    variant="ghost"
                >
                    <SettingsIcon />
                </Button>
            ) : null}
            {props.onSettingsOpen ? (
                <Button
                    aria-label={props.settingsLabel ?? "Settings"}
                    onClick={props.onSettingsOpen}
                    size="icon-sm"
                    title={props.settingsLabel ?? "Settings"}
                    variant="ghost"
                >
                    <SettingsIcon />
                </Button>
            ) : null}
        </div>
    );
}

/**
 * The theme menu: the ThemeProvider's three modes as the dropdown-menu docs'
 * "Radio Group" example, behind a ghost icon Button showing the sun or the
 * moon of the appearance on screen.
 */
function SidebarThemeMenu(props: { theme: NonNullable<SidebarFooterProps["theme"]> }) {
    const { theme } = props;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={<Button aria-label="Mode" size="icon-sm" title="Mode" variant="ghost" />}
            >
                {theme.appearance === "dark" ? <MoonIcon /> : <SunIcon />}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40" side="top">
                <DropdownMenuGroup>
                    <DropdownMenuLabel>Mode</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                        onValueChange={(value: unknown) => {
                            const option = SIDEBAR_THEME_OPTIONS.find(
                                (entry) => entry.mode === value,
                            );
                            if (option) theme.onModeSelect(option.mode);
                        }}
                        value={theme.mode}
                    >
                        {SIDEBAR_THEME_OPTIONS.map((option) => (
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
