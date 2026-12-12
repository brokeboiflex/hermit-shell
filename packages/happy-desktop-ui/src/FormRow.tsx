import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";
import { Field, FieldContent, FieldDescription, FieldLabel } from "./components/ui/field";
import { cn } from "./lib/utils";
export type FormRowLayout = "inline" | "stacked";
export type FormRowAlign = "start" | "center";
/**
 * Kept for callers. A stock Field has one density, so both render the same
 * row.
 */
export type FormRowDensity = "regular" | "compact";
export type FormRowProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    label: string;
    description?: string;
    /** A mark before the words, such as an `IconTile`, centred on them. */
    icon?: ReactNode;
    htmlFor?: string;
    control: ReactNode;
    layout?: FormRowLayout;
    align?: FormRowAlign;
    density?: FormRowDensity;
};
/**
 * C-029 FormRow — a settings row, stock shadcn: a Field holding the
 * FieldLabel (inside a FieldContent with the FieldDescription when there is
 * one), followed by the control, as in shadcn's horizontal field docs. `inline` is the horizontal
 * Field, the control after the words; `stacked` is the vertical one, the
 * control below them. An optional leading mark sits before the words.
 * `align` places an inline row's control on the words' first line or their
 * middle. Rows carry no divider or padding of their own: they stack in
 * whatever group holds them.
 */
export function FormRow(props: FormRowProps) {
    const [local, rest] = partitionComponentProps(props, [
        "align",
        "className",
        "control",
        "density",
        "description",
        "htmlFor",
        "icon",
        "label",
        "layout",
        "style",
    ]);
    const layout = local.layout ?? "inline";
    const align = local.align ?? "center";
    const label = (
        <FieldLabel data-happy-desktop-ui="form-row-label" htmlFor={local.htmlFor}>
            {local.label}
        </FieldLabel>
    );
    /* A label alone is a bare FieldLabel, so the horizontal Field centres it on
       the control; a label with a description is a FieldContent, which the
       Field tops-aligns, as in shadcn's field docs. */
    const text = local.description ? (
        <FieldContent data-happy-desktop-ui="form-row-text">
            {label}
            <FieldDescription data-happy-desktop-ui="form-row-description">
                {local.description}
            </FieldDescription>
        </FieldContent>
    ) : (
        label
    );
    return (
        <Field
            {...rest}
            className={local.className}
            data-happy-desktop-ui="form-row"
            orientation={layout === "inline" ? "horizontal" : "vertical"}
            style={local.style}
        >
            {local.icon === undefined ? (
                text
            ) : (
                <div
                    className="flex min-w-0 flex-1 items-center gap-3"
                    data-happy-desktop-ui="form-row-lead"
                >
                    <div className="flex shrink-0" data-happy-desktop-ui="form-row-icon">
                        {local.icon}
                    </div>
                    {text}
                </div>
            )}
            <div
                className={cn(
                    "flex items-center",
                    layout === "stacked"
                        ? "min-w-0 *:min-w-0 *:flex-1"
                        : cn("shrink-0", align === "center" ? "self-center" : "self-start"),
                )}
                data-happy-desktop-ui="form-row-control"
            >
                {local.control}
            </div>
        </Field>
    );
}
