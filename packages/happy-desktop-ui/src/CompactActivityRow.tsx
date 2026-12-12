import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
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

export type CompactActivityRowProps = {
    readonly icon: IconName;
    readonly verb: string;
    readonly arguments: readonly ReactNode[];
    readonly meta: readonly ReactNode[];
    readonly accessibleLabel: string;
    readonly preparing?: boolean;
    readonly preparingLabel?: string;
    /** @deprecated The stock Spinner has no parked frames; kept so fixtures compile. */
    readonly spinnerFrame?: number;
    readonly trailing?: ReactNode;
    readonly onClick?: () => void;
    readonly placement?: "transcript" | "panel";
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
};

/** Items of one line, read as one phrase: each set apart by a middle dot. */
function dotted(parts: readonly ReactNode[]): ReactNode {
    return parts.map((part, index) => (
        <Fragment key={index}>
            {index > 0 ? <span aria-hidden="true"> · </span> : null}
            {part}
        </Fragment>
    ));
}

/**
 * The compact two-line activity grammar of the activity panel, as a stock Item:
 * the kind's glyph (a spinner while the work is still being prepared), the verb
 * and its arguments as the title, and the facts beneath as the description.
 * Product-specific rows provide only their verb, arguments, and facts.
 */
export function CompactActivityRow(props: CompactActivityRowProps) {
    const content = (
        <>
            <ItemMedia data-happy-desktop-ui="compact-activity-glyph" variant="icon">
                {props.preparing ? (
                    <Spinner aria-label={props.preparingLabel ?? `${props.verb} is preparing`} />
                ) : (
                    <Icon name={props.icon} />
                )}
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="max-w-full" data-happy-desktop-ui="compact-activity-title">
                    <span className="shrink-0">{props.verb}</span>
                    <span
                        className="min-w-0 truncate font-normal text-muted-foreground"
                        data-happy-desktop-ui="compact-activity-arguments"
                    >
                        {dotted(props.arguments)}
                    </span>
                </ItemTitle>
                <ItemDescription data-happy-desktop-ui="compact-activity-meta">
                    <span className="block truncate">{dotted(props.meta)}</span>
                </ItemDescription>
            </ItemContent>
        </>
    );
    return (
        <div
            className={cn(
                "flex w-full min-w-0 items-center gap-2",
                // In a transcript the glyph keeps the 30px text column: the
                // row's 20px plus the Item's own inset.
                props.placement === "panel" ? undefined : "pr-5 pl-5",
                props.className,
            )}
            data-happy-desktop-ui="compact-activity-row"
            data-placement={props.placement ?? "transcript"}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.onClick ? (
                <Item
                    aria-label={props.accessibleLabel}
                    className="min-w-0 flex-1"
                    onClick={props.onClick}
                    render={<ButtonPrimitive />}
                    size="xs"
                >
                    {content}
                </Item>
            ) : (
                <Item
                    aria-label={props.accessibleLabel}
                    className="min-w-0 flex-1"
                    role="group"
                    size="xs"
                >
                    {content}
                    {props.trailing ? <ItemActions>{props.trailing}</ItemActions> : null}
                </Item>
            )}
            {props.onClick && props.trailing ? (
                <span className="flex shrink-0 items-center">{props.trailing}</span>
            ) : null}
        </div>
    );
}
