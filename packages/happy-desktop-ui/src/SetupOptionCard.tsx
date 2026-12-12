import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { CircleCheckIcon } from "lucide-react";
import type { BadgeVariant } from "./Badge";
import { Badge } from "./components/ui/badge";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import { Spinner } from "./components/ui/spinner";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";

export type SetupOptionStatus = {
    readonly label: string;
    readonly variant: BadgeVariant;
    readonly icon?: IconName;
};
export type SetupOptionHintTone = "muted" | "warning" | "danger";
export type SetupOptionCardProps = {
    className?: string;
    "data-testid"?: string;
    icon?: IconName;
    title: string;
    description?: string;
    status?: SetupOptionStatus;
    meta?: string;
    hint?: string;
    hintTone?: SetupOptionHintTone;
    selected?: boolean;
    recommended?: boolean;
    disabled?: boolean;
    pending?: boolean;
    onSelect?: () => void;
};

/** The house badge tones on the stock Badge variants. */
const statusVariant = {
    neutral: "secondary",
    accent: "default",
    success: "secondary",
    warning: "outline",
    danger: "destructive",
    info: "outline",
    outline: "outline",
} as const satisfies Record<BadgeVariant, "default" | "secondary" | "outline" | "destructive">;

/*
 * Full-width selectable onboarding option: the item example's outline Item
 * (icon media, title with its badges, description lines, a trailing mark),
 * pressed as one button rendered through Base UI's Button, the way ResultCard
 * presses its Item. Selection is entirely props-driven: the component holds no
 * state. Disabled and pending both block the press.
 */
export function SetupOptionCard(props: SetupOptionCardProps) {
    const pending = props.pending === true;
    const hintTone = props.hintTone ?? "muted";
    return (
        <Item
            aria-pressed={props.selected === true}
            className={props.className}
            data-disabled={props.disabled ? "" : undefined}
            data-happy-desktop-ui="setup-option"
            data-pending={pending ? "" : undefined}
            data-recommended={props.recommended ? "" : undefined}
            data-selected={props.selected ? "" : undefined}
            data-testid={props["data-testid"]}
            onClick={() => props.onSelect?.()}
            render={<ButtonPrimitive disabled={props.disabled === true || pending} />}
            variant="outline"
        >
            {props.icon ? (
                <ItemMedia data-happy-desktop-ui="setup-option-icon" variant="icon">
                    <Icon name={props.icon} size={16} />
                </ItemMedia>
            ) : null}
            <ItemContent data-happy-desktop-ui="setup-option-body">
                <ItemTitle data-happy-desktop-ui="setup-option-title">
                    {props.title}
                    {props.recommended ? (
                        <Badge data-happy-desktop-ui="setup-option-recommended" variant="secondary">
                            Recommended
                        </Badge>
                    ) : null}
                    {props.status ? (
                        <Badge
                            data-happy-desktop-ui="setup-option-status"
                            variant={statusVariant[props.status.variant]}
                        >
                            {props.status.icon ? (
                                <Icon data-icon="inline-start" name={props.status.icon} />
                            ) : null}
                            {props.status.label}
                        </Badge>
                    ) : null}
                </ItemTitle>
                {props.description ? (
                    <ItemDescription data-happy-desktop-ui="setup-option-description">
                        {props.description}
                    </ItemDescription>
                ) : null}
                {props.meta ? (
                    <ItemDescription data-happy-desktop-ui="setup-option-meta">
                        {props.meta}
                    </ItemDescription>
                ) : null}
                {props.hint ? (
                    <p
                        className={cn(
                            "text-left text-sm",
                            hintTone === "muted" ? "text-muted-foreground" : "text-destructive",
                        )}
                        data-happy-desktop-ui="setup-option-hint"
                        data-tone={hintTone}
                    >
                        {props.hint}
                    </p>
                ) : null}
            </ItemContent>
            <ItemActions data-happy-desktop-ui="setup-option-trailing">
                {pending ? (
                    <Spinner data-happy-desktop-ui="setup-option-spinner" />
                ) : props.selected ? (
                    <CircleCheckIcon data-happy-desktop-ui="setup-option-check" />
                ) : null}
            </ItemActions>
        </Item>
    );
}
