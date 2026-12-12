import { partitionComponentProps } from "./componentProps";
import { useId, type CSSProperties } from "react";
import { Card, CardContent } from "./components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "./components/ui/field";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from "./components/ui/input-group";
import { ToggleGroup, ToggleGroupItem } from "./components/ui/toggle-group";
import { Icon } from "./Icon";
import { cn } from "./lib/utils";
export type Availability = "automatic" | "online" | "away" | "dnd";
export type StatusPickerProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    availability: Availability;
    onAvailabilityChange?: (value: Availability) => void;
    statusEmoji?: string;
    statusText?: string;
    onStatusTextChange?: (value: string) => void;
    expiresLabel?: string;
    onClearStatus?: () => void;
};
/**
 * The four availability states in presentation order. Each carries a status
 * dot from Tailwind's palette, as shadcn's examples colour theirs: muted for
 * auto, green online, amber away, red busy.
 */
const AVAILABILITY: {
    value: Availability;
    label: string;
    dot: string;
}[] = [
    { value: "automatic", label: "Auto", dot: "bg-muted-foreground" },
    { value: "online", label: "Online", dot: "bg-green-500" },
    { value: "away", label: "Away", dot: "bg-amber-500" },
    { value: "dnd", label: "Busy", dot: "bg-red-500" },
];
const isAvailability = (value: string): value is Availability =>
    AVAILABILITY.some((option) => option.value === value);
/**
 * C-034 StatusPicker — availability chooser and custom status editor, stock
 * shadcn: a Card whose FieldGroup holds two Fields. Availability is a labelled
 * single, outline ToggleGroup of four segments, each with its status dot. The
 * custom status is an InputGroup — the emoji (or a smile placeholder), the
 * text, and a clear InputGroupButton — with the expiry as its
 * FieldDescription. Props-only and fully controlled.
 */
export function StatusPicker(props: StatusPickerProps) {
    const [local] = partitionComponentProps(props, [
        "availability",
        "className",
        "data-testid",
        "expiresLabel",
        "onAvailabilityChange",
        "onClearStatus",
        "onStatusTextChange",
        "statusEmoji",
        "statusText",
        "style",
    ]);
    const id = useId();
    const availabilityLabelId = `happy-status-picker-${id}-availability`;
    const statusInputId = `happy-status-picker-${id}-status`;
    const hasStatus =
        (local.statusText !== undefined && local.statusText !== "") ||
        (local.statusEmoji !== undefined && local.statusEmoji !== "");
    return (
        <Card
            className={cn("w-95", local.className)}
            data-happy-desktop-ui="status-picker"
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <CardContent>
                <FieldGroup>
                    <Field data-happy-desktop-ui="status-picker-availability">
                        <FieldLabel
                            data-happy-desktop-ui="status-picker-availability-label"
                            id={availabilityLabelId}
                        >
                            Availability
                        </FieldLabel>
                        <ToggleGroup
                            aria-labelledby={availabilityLabelId}
                            data-happy-desktop-ui="status-picker-segmented"
                            onValueChange={(next) => {
                                // Pressing the chosen state again would clear it;
                                // there is always an availability.
                                const chosen = next.length > 0 ? next[0] : undefined;
                                if (
                                    chosen !== undefined &&
                                    isAvailability(chosen) &&
                                    chosen !== local.availability
                                ) {
                                    local.onAvailabilityChange?.(chosen);
                                }
                            }}
                            value={[local.availability]}
                            variant="outline"
                        >
                            {AVAILABILITY.map((option) => (
                                <ToggleGroupItem
                                    className="flex-1"
                                    data-availability={option.value}
                                    data-happy-desktop-ui="status-picker-segment"
                                    key={option.value}
                                    value={option.value}
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn("size-2 rounded-full", option.dot)}
                                        data-availability={option.value}
                                        data-happy-desktop-ui="status-picker-dot"
                                    />
                                    <span data-happy-desktop-ui="status-picker-segment-label">
                                        {option.label}
                                    </span>
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                    </Field>

                    <Field data-happy-desktop-ui="status-picker-status">
                        <FieldLabel
                            data-happy-desktop-ui="status-picker-status-label"
                            htmlFor={statusInputId}
                        >
                            Status
                        </FieldLabel>
                        <InputGroup data-happy-desktop-ui="status-picker-field">
                            <InputGroupInput
                                data-happy-desktop-ui="status-picker-input"
                                id={statusInputId}
                                onChange={(event) =>
                                    local.onStatusTextChange?.(event.currentTarget.value)
                                }
                                placeholder="What's your status?"
                                type="text"
                                value={local.statusText ?? ""}
                            />
                            <InputGroupAddon
                                aria-hidden="true"
                                data-happy-desktop-ui="status-picker-emoji"
                            >
                                {local.statusEmoji ? local.statusEmoji : <Icon name="smile" />}
                            </InputGroupAddon>
                            {hasStatus && local.onClearStatus ? (
                                <InputGroupAddon align="inline-end">
                                    <InputGroupButton
                                        aria-label="Clear status"
                                        onClick={() => local.onClearStatus?.()}
                                        size="icon-xs"
                                    >
                                        <Icon name="close" />
                                    </InputGroupButton>
                                </InputGroupAddon>
                            ) : null}
                        </InputGroup>
                        {local.expiresLabel ? (
                            <FieldDescription data-happy-desktop-ui="status-picker-meta">
                                {local.expiresLabel}
                            </FieldDescription>
                        ) : null}
                    </Field>
                </FieldGroup>
            </CardContent>
        </Card>
    );
}
