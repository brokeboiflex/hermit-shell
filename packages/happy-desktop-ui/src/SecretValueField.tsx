import { useState } from "react";
import { InputGroupButton } from "./components/ui/input-group";
import { Icon } from "./Icon";
import { cn } from "./lib/utils";
import { TextField, type TextFieldProps } from "./TextField";

export type SecretValueFieldProps = Omit<TextFieldProps, "type" | "trailing"> & {
    /** Starts with the value shown, for fixtures; a person always starts with it hidden. */
    readonly initialShown?: boolean;
};

/**
 * A write-only value being typed, hidden until the person shows it with the
 * stock InputGroupButton at the end of the field. A single line hides as a
 * password; several lines stay a textarea whose glyphs are masked, so a pasted
 * key or certificate keeps its line breaks. Showing or hiding never touches the
 * value.
 */
export function SecretValueField(props: SecretValueFieldProps) {
    const { initialShown, ...field } = props;
    const [shown, setShown] = useState(initialShown ?? false);
    return (
        <div
            className={cn(
                "happy-secret-value-field flex min-w-0",
                // A textarea has no password type. Masking its glyphs is what
                // `type="password"` does for the single line; it keeps the line
                // breaks a password input drops. A deliberate, functional
                // exception to the layout-only rule for shadcn components: it
                // hides a secret, the one thing a password input's own
                // rendering does too.
                !shown && field.multiline && "[&_textarea]:[-webkit-text-security:disc]",
            )}
            data-happy-desktop-ui="secret-value-field"
            data-shown={shown ? "" : undefined}
        >
            <TextField
                {...field}
                className={cn("min-w-0 flex-1", field.className)}
                trailing={
                    <InputGroupButton
                        aria-label={shown ? "Hide value" : "Show value"}
                        aria-pressed={shown}
                        disabled={field.disabled}
                        onClick={() => setShown(!shown)}
                        size="icon-xs"
                    >
                        <Icon name={shown ? "eye-off" : "eye"} />
                    </InputGroupButton>
                }
                type={field.multiline || shown ? "text" : "password"}
            />
        </div>
    );
}
