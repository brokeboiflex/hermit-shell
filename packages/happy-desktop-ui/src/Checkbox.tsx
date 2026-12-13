import { partitionComponentProps } from "./componentProps";
import { useId, type CSSProperties } from "react";
import { Checkbox as CheckboxControl } from "./components/ui/checkbox";
import { Field, FieldLabel } from "./components/ui/field";
import { cn } from "./lib/utils";
export type CheckboxProps = {
    "aria-describedby"?: string;
    "aria-label"?: string;
    checked: boolean;
    className?: string;
    "data-testid"?: string;
    disabled?: boolean;
    id?: string;
    /**
     * Base UI's mixed state, drawn the way stock shadcn draws it. It wins over
     * `checked`, and a press from it reports `true`.
     */
    indeterminate?: boolean;
    label?: string;
    name?: string;
    onChange?: (checked: boolean) => void;
    style?: CSSProperties;
};
/**
 * C-021 Checkbox — stock shadcn: a horizontal Field holding the Checkbox and,
 * when there is one, its FieldLabel, as in shadcn's field docs. Checked,
 * unchecked, indeterminate, and disabled are prop-driven.
 */
export function Checkbox(props: CheckboxProps) {
    const [local] = partitionComponentProps(props, [
        "aria-describedby",
        "aria-label",
        "checked",
        "className",
        "data-testid",
        "disabled",
        "id",
        "indeterminate",
        "label",
        "name",
        "onChange",
        "style",
    ]);
    const generatedId = useId();
    const controlId = local.id ?? `happy-checkbox-${generatedId}`;
    return (
        <Field
            className={cn("w-fit", local.className)}
            data-disabled={local.disabled ? "true" : undefined}
            data-happy-desktop-ui="checkbox"
            data-testid={local["data-testid"]}
            orientation="horizontal"
            style={local.style}
        >
            <CheckboxControl
                aria-describedby={local["aria-describedby"]}
                aria-label={local["aria-label"]}
                checked={local.indeterminate ? false : local.checked}
                data-happy-desktop-ui="checkbox-control"
                disabled={local.disabled}
                id={controlId}
                indeterminate={local.indeterminate === true}
                name={local.name}
                onCheckedChange={(checked) => local.onChange?.(checked)}
            />
            {local.label !== undefined ? (
                <FieldLabel data-happy-desktop-ui="checkbox-label" htmlFor={controlId}>
                    {local.label}
                </FieldLabel>
            ) : null}
        </Field>
    );
}
