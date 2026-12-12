import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type HTMLAttributes } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { ArrowRightIcon } from "lucide-react";
import { Badge, type BadgeVariant } from "./Badge";
import { Item, ItemActions, ItemContent, ItemMedia, ItemTitle } from "./components/ui/item";
import { Icon, type IconName } from "./Icon";
/* `ref` is omitted because the root is a <div> or a <button> depending on `onSelect`. */
export type EventCardProps = Omit<HTMLAttributes<HTMLElement>, "onSelect" | "ref" | "style"> & {
    badge?: {
        label: string;
        variant: BadgeVariant;
    };
    from?: string;
    icon?: IconName;
    meta?: string;
    onSelect?: () => void;
    style?: CSSProperties;
    time?: string;
    title: string;
    to?: string;
};
/**
 * Compact status-transition record as a stock outline Item: the kind's glyph
 * as its media, the title (and its quiet meta) as the content, then the
 * `from → to` transition or a status Badge and the time as its actions. An
 * Item that opens something renders as a real button.
 */
export function EventCard(props: EventCardProps) {
    const [local, rest] = partitionComponentProps(props, [
        "badge",
        "className",
        "from",
        "icon",
        "meta",
        "onSelect",
        "style",
        "time",
        "title",
        "to",
    ]);
    const transition = local.from && local.to ? { from: local.from, to: local.to } : undefined;
    const hasSide = Boolean(transition || local.badge || local.time);
    return (
        <Item
            {...rest}
            className={local.className}
            data-clickable={local.onSelect ? "" : undefined}
            data-happy-desktop-ui="event-card"
            onClick={local.onSelect ? () => local.onSelect?.() : undefined}
            render={local.onSelect ? <ButtonPrimitive /> : undefined}
            size="sm"
            style={local.style}
            variant="outline"
        >
            {local.icon ? (
                <ItemMedia data-happy-desktop-ui="event-card-chip" variant="icon">
                    <Icon name={local.icon} />
                </ItemMedia>
            ) : null}
            <ItemContent className="min-w-0" data-happy-desktop-ui="event-card-text">
                <ItemTitle className="max-w-full" data-happy-desktop-ui="event-card-title">
                    <span className="truncate">{local.title}</span>
                    {local.meta ? (
                        <span
                            className="shrink-0 font-normal text-muted-foreground"
                            data-happy-desktop-ui="event-card-meta"
                        >
                            {local.meta}
                        </span>
                    ) : null}
                </ItemTitle>
            </ItemContent>
            {hasSide ? (
                <ItemActions data-happy-desktop-ui="event-card-side">
                    {transition ? (
                        <span
                            className="flex items-center gap-1.5 text-muted-foreground"
                            data-happy-desktop-ui="event-card-transition"
                        >
                            <span data-happy-desktop-ui="event-card-from">{transition.from}</span>
                            <ArrowRightIcon aria-hidden="true" className="size-3" />
                            <span
                                className="font-medium text-foreground"
                                data-happy-desktop-ui="event-card-to"
                            >
                                {transition.to}
                            </span>
                        </span>
                    ) : local.badge ? (
                        <Badge label={local.badge.label} variant={local.badge.variant} />
                    ) : null}
                    {local.time ? (
                        <span
                            className="text-xs text-muted-foreground tabular-nums"
                            data-happy-desktop-ui="event-card-time"
                        >
                            {local.time}
                        </span>
                    ) : null}
                </ItemActions>
            ) : null}
        </Item>
    );
}
