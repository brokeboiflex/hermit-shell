import { Badge as ShadcnBadge } from "./components/ui/badge";
import { Kbd } from "./components/ui/kbd";
import { Toggle } from "./components/ui/toggle";
import { Icon, type IconName } from "./Icon";

export type BadgeVariant =
    | "neutral"
    | "accent"
    | "success"
    | "warning"
    | "danger"
    | "info"
    | "outline";
export type BadgeProps = {
    /** Layout placement only (margin, alignment, position). */
    className?: string;
    icon?: IconName;
    label: string;
    variant?: BadgeVariant;
};

/**
 * Happy's variant names on shadcn's stock Badge variants. Success, warning and
 * info have no stock variant and draw as the neutral secondary badge.
 */
const stockBadgeVariant = {
    neutral: "secondary",
    accent: "default",
    success: "secondary",
    warning: "secondary",
    danger: "destructive",
    info: "secondary",
    outline: "outline",
} as const;

/** C-005 Badge — a status pill (needs review, agent, in progress…): shadcn/ui's stock Badge. */
export function Badge(props: BadgeProps) {
    return (
        <ShadcnBadge
            className={props.className}
            data-happy-desktop-ui="badge"
            variant={stockBadgeVariant[props.variant ?? "neutral"]}
        >
            {props.icon ? <Icon data-icon="inline-start" name={props.icon} /> : null}
            {props.label}
        </ShadcnBadge>
    );
}
export type CountBadgeProps = {
    /** Layout placement only (margin, alignment, position). */
    className?: string;
    count: number;
    tone?: "accent" | "neutral";
};
/**
 * Unread-count pill: shadcn/ui's stock Badge, `default` for the accent tone
 * and `secondary` for the neutral one.
 */
export function CountBadge(props: CountBadgeProps) {
    return (
        <ShadcnBadge
            className={props.className}
            data-happy-desktop-ui="count-badge"
            variant={props.tone === "neutral" ? "secondary" : "default"}
        >
            {props.count}
        </ShadcnBadge>
    );
}
export type ReactionChipProps = {
    active?: boolean;
    /** Layout placement only (margin, alignment, position). */
    className?: string;
    count: number;
    emoji: string;
    onSelect?: () => void;
};
/**
 * Emoji reaction under a message: shadcn/ui's stock outline Toggle at `sm`,
 * pressed while the reaction is the reader's own.
 */
export function ReactionChip(props: ReactionChipProps) {
    return (
        <Toggle
            aria-label={`${props.emoji} ${props.count}`}
            className={props.className}
            data-happy-desktop-ui="reaction-chip"
            onPressedChange={() => props.onSelect?.()}
            pressed={props.active === true}
            size="sm"
            variant="outline"
        >
            <span data-happy-desktop-ui="reaction-chip-emoji">{props.emoji}</span>
            <span data-happy-desktop-ui="reaction-chip-count">{props.count}</span>
        </Toggle>
    );
}
export type KeyCapProps = {
    /** Layout placement only (margin, alignment, position). */
    className?: string;
    /** Removes the cap from the accessibility tree when its owner announces the shortcut. */
    decorative?: boolean;
    keys: string;
};
/**
 * Keyboard shortcut hint, e.g. ⌘K in the title-bar search field: shadcn/ui's
 * stock Kbd holding the whole chord, as shadcn's examples write `<Kbd>⌘K</Kbd>`.
 */
export function KeyCap(props: KeyCapProps) {
    return (
        <Kbd
            aria-hidden={props.decorative ? "true" : undefined}
            aria-label={props.decorative ? undefined : props.keys}
            className={props.className}
            data-happy-desktop-ui="key-cap"
        >
            {props.keys}
        </Kbd>
    );
}
