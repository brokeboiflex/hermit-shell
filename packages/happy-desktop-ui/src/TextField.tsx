import { partitionComponentProps } from "./componentProps";
import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "./components/ui/field";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
    InputGroupTextarea,
} from "./components/ui/input-group";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
import { useFocusOnType } from "./useFocusOnType";
export type TextFieldType = "text" | "email" | "password" | "search";
/**
 * Kept for callers. shadcn's Input has one height, so every size renders the
 * stock 32px control.
 */
export type TextFieldSize = "small" | "medium" | "large";
export type TextFieldProps = {
    "aria-label"?: string;
    /**
     * Takes the focus as the field mounts. It exists so a surface whose whole
     * purpose is this one field — a dialog asking for a folder — puts the caret
     * where a reader is about to type instead of on the control that closes it.
     * Declared rather than done through a handle, so the field exposes no element.
     */
    autoFocus?: boolean;
    className?: string;
    "data-testid"?: string;
    /**
     * Makes this field the surface's last resort for typing, as the chat's
     * composer is: a character typed while no control that wants it has focus
     * lands here. Turn it on for at most one field on screen.
     */
    focusOnType?: boolean;
    /** Puts the caret here whenever it changes; see `useFocusOnType`. */
    focusKey?: string;
    style?: CSSProperties;
    value?: string;
    onValueChange?: (value: string) => void;
    /** Fires when the field loses focus, for commit-on-blur controls. */
    onBlur?: () => void;
    /** Fires on Enter in a single-line field, for commit-on-submit controls. */
    onSubmit?: () => void;
    label?: string;
    placeholder?: string;
    type?: TextFieldType;
    multiline?: boolean;
    rows?: number;
    size?: TextFieldSize;
    hint?: string;
    error?: string;
    disabled?: boolean;
    /** Shows a value to select and copy, such as a link, without letting it be edited. */
    readOnly?: boolean;
    required?: boolean;
    leadingIcon?: IconName;
    /** Fixed text before the value, such as `@` before a handle; not part of the value. */
    leadingText?: string;
    /**
     * A small control inside the field's box after the value, such as the
     * show/hide toggle of `SecretValueField`: an `InputGroupButton`.
     */
    trailing?: ReactNode;
    fullWidth?: boolean;
    id?: string;
    name?: string;
    autoComplete?: string;
    /** The on-screen keyboard and input hint, such as `numeric` for a code. */
    inputMode?: "text" | "email" | "numeric";
    /** Off for a value that is not prose, such as a code, which a spell checker would underline whole. */
    spellCheck?: boolean;
};
/**
 * C-018 TextField — stock shadcn: a Field holding an optional FieldLabel (with
 * the docs' required marker), an InputGroup around an InputGroupInput or
 * InputGroupTextarea with optional addons, and a FieldDescription hint or
 * FieldError below. A multiline field puts its addons in the group's block
 * rows, as shadcn's textarea examples do. Props-only and fully controlled.
 */
export function TextField(props: TextFieldProps) {
    const controlEl = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
    const [local] = partitionComponentProps(props, [
        "aria-label",
        "autoComplete",
        "inputMode",
        "autoFocus",
        "className",
        "data-testid",
        "disabled",
        "error",
        "focusKey",
        "focusOnType",
        "fullWidth",
        "hint",
        "id",
        "label",
        "leadingIcon",
        "leadingText",
        "multiline",
        "name",
        "onBlur",
        "onSubmit",
        "onValueChange",
        "placeholder",
        "readOnly",
        "required",
        "rows",
        "size",
        "spellCheck",
        "style",
        "trailing",
        "type",
        "value",
    ]);
    const invalid = local.error !== undefined && local.error !== "";
    const message = invalid ? local.error : local.hint;
    const generatedId = useId();
    const fieldId = local.id ?? `happy-text-field-${generatedId}`;
    const messageId = `${fieldId}-message`;
    const describedBy = message ? messageId : undefined;
    const leadingAlign = local.multiline ? "block-start" : "inline-start";
    const trailingAlign = local.multiline ? "block-end" : "inline-end";
    useFocusOnType(
        controlEl,
        local.focusOnType === true && !local.disabled,
        local.disabled ? undefined : local.focusKey,
    );
    return (
        <Field
            className={cn(!local.fullWidth && "w-60", local.className)}
            data-disabled={local.disabled ? "true" : undefined}
            data-happy-desktop-ui="text-field"
            data-invalid={invalid ? "true" : undefined}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            {local.label ? (
                <FieldLabel data-happy-desktop-ui="text-field-label" htmlFor={fieldId}>
                    {local.label}
                    {local.required ? (
                        <span
                            aria-hidden="true"
                            className="text-destructive"
                            data-happy-desktop-ui="text-field-required"
                        >
                            *
                        </span>
                    ) : null}
                </FieldLabel>
            ) : null}

            <InputGroup data-happy-desktop-ui="text-field-control">
                {local.multiline ? (
                    <InputGroupTextarea
                        aria-describedby={describedBy}
                        aria-invalid={invalid ? "true" : undefined}
                        aria-label={local["aria-label"]}
                        data-happy-desktop-ui="text-field-input"
                        disabled={local.disabled}
                        id={fieldId}
                        name={local.name}
                        onBlur={() => local.onBlur?.()}
                        onChange={(event) => local.onValueChange?.(event.currentTarget.value)}
                        placeholder={local.placeholder}
                        readOnly={local.readOnly}
                        ref={(element) => {
                            controlEl.current = element;
                        }}
                        required={local.required}
                        rows={local.rows ?? 3}
                        spellCheck={local.spellCheck}
                        value={local.value ?? ""}
                    />
                ) : (
                    <InputGroupInput
                        aria-describedby={describedBy}
                        aria-invalid={invalid ? "true" : undefined}
                        aria-label={local["aria-label"]}
                        autoComplete={local.autoComplete}
                        autoFocus={local.autoFocus}
                        data-happy-desktop-ui="text-field-input"
                        disabled={local.disabled}
                        id={fieldId}
                        inputMode={local.inputMode}
                        name={local.name}
                        onBlur={() => local.onBlur?.()}
                        onChange={(event) => local.onValueChange?.(event.currentTarget.value)}
                        onKeyDown={(event) => {
                            if (event.key !== "Enter" || local.onSubmit === undefined) return;
                            // The Enter is the submit's. Left to the browser, it
                            // would also reach whatever the submit puts focus in —
                            // a new document's text, opened to be written in.
                            event.preventDefault();
                            local.onSubmit();
                        }}
                        placeholder={local.placeholder}
                        readOnly={local.readOnly}
                        ref={(element) => {
                            controlEl.current = element;
                        }}
                        required={local.required}
                        spellCheck={local.spellCheck}
                        type={local.type ?? "text"}
                        value={local.value ?? ""}
                    />
                )}
                {local.leadingIcon ? (
                    <InputGroupAddon
                        align={leadingAlign}
                        aria-hidden="true"
                        data-happy-desktop-ui="text-field-icon"
                    >
                        <Icon name={local.leadingIcon} />
                    </InputGroupAddon>
                ) : null}
                {local.leadingText ? (
                    <InputGroupAddon align={leadingAlign} aria-hidden="true">
                        <InputGroupText data-happy-desktop-ui="text-field-leading-text">
                            {local.leadingText}
                        </InputGroupText>
                    </InputGroupAddon>
                ) : null}
                {local.trailing ? (
                    <InputGroupAddon
                        align={trailingAlign}
                        data-happy-desktop-ui="text-field-trailing"
                    >
                        {local.trailing}
                    </InputGroupAddon>
                ) : null}
            </InputGroup>

            {message ? (
                invalid ? (
                    <FieldError data-happy-desktop-ui="text-field-error" id={messageId}>
                        {message}
                    </FieldError>
                ) : (
                    <FieldDescription data-happy-desktop-ui="text-field-hint" id={messageId}>
                        {message}
                    </FieldDescription>
                )
            ) : null}
        </Field>
    );
}
