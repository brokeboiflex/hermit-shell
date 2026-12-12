import { partitionComponentProps } from "./componentProps";
import { type CSSProperties } from "react";
import { Badge } from "./components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "./components/ui/toggle-group";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
/**
 * shadcn's Toggle has three sizes: `compact` and `small` are its `sm`, `medium`
 * its default, and `large` its `lg`.
 */
export type SegmentedControlSize = "compact" | "small" | "medium" | "large";
/** A second short badge after a segment's label, such as "New". */
export type SegmentedControlTag = {
    label: string;
};
export type SegmentedControlSegment = {
    value: string;
    label: string;
    icon?: IconName;
    /** A short badge after the label, such as "Experimental". */
    badge?: string;
    /** A short badge after the label, such as "New". */
    tag?: SegmentedControlTag;
    disabled?: boolean;
    title?: string;
};
export type SegmentedControlProps = {
    /** What the segments choose between, for anyone who cannot see the group. */
    "aria-label"?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    value: string;
    onChange?: (value: string) => void;
    segments: SegmentedControlSegment[];
    size?: SegmentedControlSize;
    fullWidth?: boolean;
    disabled?: boolean;
};
const toggleSizes: Record<SegmentedControlSize, "sm" | "default" | "lg"> = {
    compact: "sm",
    small: "sm",
    medium: "default",
    large: "lg",
};
/**
 * C-022 SegmentedControl — an exclusive choice group (2–5 segments): stock
 * shadcn's single ToggleGroup with its default variant, as in its toggle-group docs. Each
 * segment is a ToggleGroupItem with an optional leading icon and trailing
 * outline Badges. A full-width group shares its width among the segments.
 */
export function SegmentedControl(props: SegmentedControlProps) {
    const [local] = partitionComponentProps(props, [
        "aria-label",
        "className",
        "data-testid",
        "disabled",
        "fullWidth",
        "onChange",
        "segments",
        "size",
        "style",
        "value",
    ]);
    const size = local.size ?? "medium";
    return (
        <ToggleGroup
            aria-label={local["aria-label"]}
            className={cn(local.fullWidth && "w-full", local.className)}
            data-happy-desktop-ui="segmented-control"
            data-testid={local["data-testid"]}
            disabled={local.disabled}
            onValueChange={(next) => {
                // Pressing the chosen segment again would clear the choice;
                // an exclusive choice always has one.
                if (next.length > 0 && next[0] !== local.value) local.onChange?.(next[0]);
            }}
            size={toggleSizes[size]}
            // Passed only when given: the stock ToggleGroup carries its own
            // `--gap` style, which an undefined `style` would overwrite.
            {...(local.style === undefined ? {} : { style: local.style })}
            value={[local.value]}
        >
            {local.segments.map((segment) => (
                <ToggleGroupItem
                    className={local.fullWidth ? "flex-1" : undefined}
                    // An unstyled hook: the gym waits for the chosen segment by it.
                    data-active={segment.value === local.value ? "" : undefined}
                    data-happy-desktop-ui="segmented-control-segment"
                    data-value={segment.value}
                    disabled={segment.disabled}
                    key={segment.value}
                    title={segment.title}
                    value={segment.value}
                >
                    {segment.icon ? <Icon data-icon="inline-start" name={segment.icon} /> : null}
                    <span data-happy-desktop-ui="segmented-control-label">{segment.label}</span>
                    {segment.badge ? <Badge variant="outline">{segment.badge}</Badge> : null}
                    {segment.tag ? (
                        <Badge data-happy-desktop-ui="segmented-control-tag" variant="outline">
                            {segment.tag.label}
                        </Badge>
                    ) : null}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
