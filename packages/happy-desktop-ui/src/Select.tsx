import { partitionComponentProps } from "./componentProps";
import { useId, type CSSProperties } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "./components/ui/field";
import {
    Select as SelectRoot,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "./components/ui/select";
import type { Dimension } from "./dimensions";
import { toCssDimension } from "./dimensions";
import { cn } from "./lib/utils";
/**
 * shadcn's SelectTrigger has two sizes: `small` is its `sm`, and `medium` and
 * `large` are its default.
 */
export type SelectSize = "small" | "medium" | "large";
export type SelectOption = {
    value: string;
    label: string;
    disabled?: boolean;
};
export type SelectProps = {
    /** Accessible name for the control when no visible `label` is shown. */
    "aria-label"?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    value?: string;
    onValueChange?: (value: string) => void;
    options: SelectOption[];
    label?: string;
    placeholder?: string;
    size?: SelectSize;
    disabled?: boolean;
    error?: string;
    hint?: string;
    fullWidth?: boolean;
    /* Optional, additive: give the control an explicit width or bind a form. */
    id?: string;
    name?: string;
    width?: Dimension;
};
const triggerSizes: Record<SelectSize, "sm" | "default"> = {
    small: "sm",
    medium: "default",
    large: "default",
};
/**
 * C-019 Select — stock shadcn: a Field holding an optional FieldLabel, the
 * Select (trigger, value, and a content of grouped items), and a
 * FieldDescription hint or FieldError, as in shadcn's field docs.
 *
 * Base UI's Select reads an empty string as "nothing chosen" (it shows the
 * placeholder), while a Happy option may use `""` (an "Any" choice), so each
 * item is addressed by its index and the caller only ever sees option values.
 * The root's `items` pair each index with its option's label; SelectValue
 * renders the chosen label, or the placeholder, in a truncating span, so a
 * label longer than the trigger ends in an ellipsis clear of the chevron. A
 * value that matches no option shows the placeholder, or the first option when
 * there is none, as a native select would.
 */
export function Select(props: SelectProps) {
    const [local] = partitionComponentProps(props, [
        "aria-label",
        "className",
        "data-testid",
        "style",
        "value",
        "onValueChange",
        "options",
        "label",
        "placeholder",
        "size",
        "disabled",
        "error",
        "hint",
        "fullWidth",
        "id",
        "name",
        "width",
    ]);
    const size = local.size ?? "medium";
    const generatedId = useId();
    const controlId = local.id ?? `happy-select-${generatedId}`;
    const matchedIndex = local.options.findIndex((option) => option.value === local.value);
    const placeholderVisible = matchedIndex === -1 && local.placeholder !== undefined;
    const itemValue =
        matchedIndex !== -1
            ? String(matchedIndex)
            : placeholderVisible || local.options.length === 0
              ? null
              : "0";
    const items = local.options.map((option, index) => ({
        label: option.label,
        value: String(index),
    }));
    const message = local.error || local.hint;
    const messageId = `${controlId}-message`;
    return (
        <Field
            className={cn(!local.fullWidth && "w-fit", local.className)}
            data-disabled={local.disabled ? "true" : undefined}
            data-happy-desktop-ui="select"
            data-invalid={local.error ? "true" : undefined}
            data-placeholder={placeholderVisible ? "" : undefined}
            data-testid={local["data-testid"]}
            style={
                local.fullWidth || local.width === undefined
                    ? local.style
                    : { ...local.style, width: toCssDimension(local.width) }
            }
        >
            {local.label ? (
                <FieldLabel data-happy-desktop-ui="select-label" htmlFor={controlId}>
                    {local.label}
                </FieldLabel>
            ) : null}
            <SelectRoot
                disabled={local.disabled}
                items={items}
                onValueChange={(next) => {
                    // Choosing the item that is already chosen changes nothing,
                    // so it reports nothing.
                    if (next === itemValue) return;
                    const option = next === null ? undefined : local.options[Number(next)];
                    if (option !== undefined) local.onValueChange?.(option.value);
                }}
                value={itemValue}
            >
                <SelectTrigger
                    aria-describedby={message ? messageId : undefined}
                    aria-invalid={local.error ? "true" : undefined}
                    aria-label={local["aria-label"] ?? local.label}
                    data-happy-desktop-ui="select-control"
                    id={controlId}
                    size={triggerSizes[size]}
                >
                    <SelectValue data-happy-desktop-ui="select-value">
                        {(value: string | null) => (
                            // A label longer than the trigger ends in an
                            // ellipsis before the chevron, the way shadcn's
                            // sidebar-07 truncates its trigger labels.
                            <span className="truncate">
                                {value === null
                                    ? local.placeholder
                                    : local.options[Number(value)]?.label}
                            </span>
                        )}
                    </SelectValue>
                </SelectTrigger>
                {/* The list is at least as wide as the trigger and grows to its
                    longest label, as Base UI's own select examples size the
                    popup, so a label longer than the trigger is never cut off
                    under the check mark. */}
                <SelectContent
                    className="w-auto min-w-(--anchor-width)"
                    data-happy-desktop-ui="select-content"
                >
                    <SelectGroup>
                        {local.options.map((option, index) => (
                            <SelectItem
                                data-happy-desktop-ui="select-option"
                                disabled={option.disabled}
                                key={option.value}
                                value={String(index)}
                            >
                                {option.label}
                            </SelectItem>
                        ))}
                    </SelectGroup>
                </SelectContent>
            </SelectRoot>
            {local.name ? (
                // The form carries the option's own value, never the item index.
                <input name={local.name} type="hidden" value={local.value ?? ""} />
            ) : null}
            {message ? (
                local.error ? (
                    <FieldError data-happy-desktop-ui="select-error" id={messageId}>
                        {message}
                    </FieldError>
                ) : (
                    <FieldDescription data-happy-desktop-ui="select-hint" id={messageId}>
                        {message}
                    </FieldDescription>
                )
            ) : null}
        </Field>
    );
}
