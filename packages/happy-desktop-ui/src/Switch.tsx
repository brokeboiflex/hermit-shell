import { useId, type CSSProperties } from "react";
import { Field, FieldContent, FieldDescription, FieldLabel } from "./components/ui/field";
import { Switch as SwitchControl } from "./components/ui/switch";
import { cn } from "./lib/utils";
export type SwitchSize = "small" | "medium";
export type SwitchProps = {
    "aria-label"?: string;
    checked: boolean;
    className?: string;
    "data-testid"?: string;
    description?: string;
    disabled?: boolean;
    id?: string;
    label?: string;
    onChange?: (checked: boolean) => void;
    size?: SwitchSize;
    style?: CSSProperties;
};
/** Happy's two switch sizes are shadcn's two. */
const controlSizes: Record<SwitchSize, "sm" | "default"> = {
    small: "sm",
    medium: "default",
};
/**
 * C-020 Switch — stock shadcn: a horizontal Field holding the Switch and its
 * FieldLabel, or a FieldContent with the label and a FieldDescription, as in
 * shadcn's field docs. The label is the switch's own `<label>`, so clicking the
 * words toggles it too, and the description describes it.
 */
export function Switch(props: SwitchProps) {
    const size = props.size ?? "medium";
    const generatedId = useId();
    const controlId = props.id ?? `happy-switch-${generatedId}`;
    const descriptionId = `${controlId}-description`;
    const described = props.label !== undefined && props.label !== "" && Boolean(props.description);
    const label = props.label ? (
        <FieldLabel data-happy-desktop-ui="switch-label" htmlFor={controlId}>
            {props.label}
        </FieldLabel>
    ) : null;
    return (
        <Field
            className={cn("w-fit", props.className)}
            data-disabled={props.disabled ? "true" : undefined}
            data-happy-desktop-ui="switch"
            data-testid={props["data-testid"]}
            orientation="horizontal"
            style={props.style}
        >
            <SwitchControl
                aria-describedby={described ? descriptionId : undefined}
                aria-label={props["aria-label"]}
                checked={props.checked}
                data-happy-desktop-ui="switch-track"
                disabled={props.disabled}
                id={controlId}
                onCheckedChange={(checked) => props.onChange?.(checked)}
                size={controlSizes[size]}
            />
            {described ? (
                <FieldContent data-happy-desktop-ui="switch-text">
                    {label}
                    <FieldDescription data-happy-desktop-ui="switch-description" id={descriptionId}>
                        {props.description}
                    </FieldDescription>
                </FieldContent>
            ) : (
                label
            )}
        </Field>
    );
}
