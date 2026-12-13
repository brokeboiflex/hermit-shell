import { type ButtonHTMLAttributes, type CSSProperties, type Ref } from "react";
import { KeyCap } from "./Badge";
import { partitionComponentProps } from "./componentProps";
import { Button as ShadcnButton } from "./components/ui/button";
import { Spinner } from "./components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "./components/ui/tooltip";
import type { Dimension } from "./dimensions";
import { toCssDimension } from "./dimensions";
import { Icon, type IconName } from "./Icon";
import type { KeyboardShortcut } from "./keyboardShortcut";
import { cn } from "./lib/utils";

export type ButtonSize = "small" | "medium" | "large";
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success";
export type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "style"> & {
    fullWidth?: boolean;
    icon?: IconName;
    iconOnly?: boolean;
    /**
     * The button's own work is running: a spinner takes the icon's place and the
     * button stops accepting presses, while the label stays put.
     */
    loading?: boolean;
    /**
     * Work the button leads to is running somewhere else: a spinner takes the
     * icon's place, but unlike `loading` the button still presses.
     */
    working?: boolean;
    /** The native button, for a Base UI trigger (`render`) that anchors to it. */
    ref?: Ref<HTMLButtonElement>;
    /** Command-key hint, shown as a stock Kbd in a stock Tooltip on hover and focus. */
    shortcut?: KeyboardShortcut;
    size?: ButtonSize;
    /** Layout placement only (margin, position). */
    style?: CSSProperties;
    variant?: ButtonVariant;
    width?: Dimension;
};

/** Happy's variant names on shadcn's stock variants. Success has no stock variant. */
const stockVariant = {
    primary: "default",
    secondary: "outline",
    ghost: "ghost",
    danger: "destructive",
    success: "default",
} as const;

/** Happy's size names on shadcn's stock sizes. Large has no stock size. */
const stockSize = {
    small: "sm",
    medium: "default",
    large: "lg",
} as const;

const stockIconSize = {
    small: "icon-sm",
    medium: "icon",
    large: "icon-lg",
} as const;

/**
 * C-003 Button — shadcn/ui's stock Button under Happy's API. Every Happy
 * variant and size maps onto a stock one; a leading icon or the spinner is a
 * child marked `data-icon="inline-start"`, as shadcn's examples mark it, and a
 * shortcut is a stock Kbd in a stock Tooltip.
 */
export function Button(props: ButtonProps) {
    const [local, rest] = partitionComponentProps(props, [
        "children",
        "className",
        "fullWidth",
        "icon",
        "iconOnly",
        "loading",
        "shortcut",
        "size",
        "style",
        "type",
        "variant",
        "width",
        "working",
    ]);
    const size = local.size ?? "medium";
    const variant = local.variant ?? "primary";
    const iconOnly = local.iconOnly === true;
    const busy = local.loading === true || local.working === true;
    const iconPosition = iconOnly ? undefined : "inline-start";
    const leading = busy ? (
        <Spinner data-icon={iconPosition} />
    ) : local.icon ? (
        <Icon data-icon={iconPosition} name={local.icon} />
    ) : iconOnly ? (
        local.children
    ) : null;
    const button = (
        <ShadcnButton
            {...rest}
            aria-keyshortcuts={local.shortcut?.aria ?? rest["aria-keyshortcuts"]}
            className={cn(local.fullWidth ? "w-full" : undefined, local.className)}
            data-happy-desktop-ui="button"
            data-loading={local.loading ? "" : undefined}
            data-working={local.working && !local.loading ? "" : undefined}
            disabled={rest.disabled === true || local.loading === true}
            size={iconOnly ? stockIconSize[size] : stockSize[size]}
            style={
                local.fullWidth || local.width === undefined
                    ? local.style
                    : { ...local.style, width: toCssDimension(local.width) }
            }
            type={local.type ?? "button"}
            variant={stockVariant[variant]}
        >
            {leading}
            {iconOnly ? null : local.children}
        </ShadcnButton>
    );
    if (!local.shortcut) return button;
    return (
        <Tooltip>
            <TooltipTrigger render={button} />
            <TooltipContent>
                <KeyCap decorative keys={local.shortcut.caps} />
            </TooltipContent>
        </Tooltip>
    );
}
