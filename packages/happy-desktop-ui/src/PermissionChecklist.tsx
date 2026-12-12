import { partitionComponentProps } from "./componentProps";
import { useId, type CSSProperties } from "react";
import { Checkbox } from "./components/ui/checkbox";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldGroup,
    FieldLabel,
} from "./components/ui/field";
export type PermissionChecklistOption = {
    id: string;
    /** Short human name of the capability, e.g. "Write files". */
    label: string;
    /** One-line explanation of what the capability allows. */
    description?: string;
};
export type PermissionChecklistProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    options: readonly PermissionChecklistOption[];
    /** Ids of the currently allowed options. */
    selected: readonly string[];
    onToggle?: (id: string, checked: boolean) => void;
    disabled?: boolean;
};
/**
 * C-067 PermissionChecklist — a closed allow-list editor, as the field example's
 * checkbox fields: one stock Checkbox per capability beside its FieldLabel and
 * a muted FieldDescription. Fully controlled —
 * the selection and every toggle flow through props, so the same checklist edits
 * a role's grants, a member's direct grants, or renders read-only when disabled.
 * Rows keep stable DOM identity per option id so focus survives store updates.
 */
export function PermissionChecklist(props: PermissionChecklistProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "style",
        "options",
        "selected",
        "onToggle",
        "disabled",
    ]);
    const prefix = useId();
    const checked = (id: string) => local.selected.includes(id);
    return (
        <FieldGroup
            {...rest}
            className={local.className}
            data-happy-desktop-ui="permission-checklist"
            style={local.style}
        >
            {local.options.map((option) => (
                <Field
                    data-checked={checked(option.id) ? "" : undefined}
                    data-disabled={local.disabled ? true : undefined}
                    data-happy-desktop-ui="permission-row"
                    data-permission-id={option.id}
                    key={option.id}
                    orientation="horizontal"
                >
                    <Checkbox
                        checked={checked(option.id)}
                        disabled={local.disabled}
                        id={`${prefix}-${option.id}`}
                        onCheckedChange={(value) => local.onToggle?.(option.id, value)}
                    />
                    <FieldContent data-happy-desktop-ui="permission-text">
                        <FieldLabel
                            data-happy-desktop-ui="permission-label"
                            htmlFor={`${prefix}-${option.id}`}
                        >
                            {option.label}
                        </FieldLabel>
                        {option.description ? (
                            <FieldDescription data-happy-desktop-ui="permission-description">
                                {option.description}
                            </FieldDescription>
                        ) : null}
                    </FieldContent>
                </Field>
            ))}
        </FieldGroup>
    );
}
