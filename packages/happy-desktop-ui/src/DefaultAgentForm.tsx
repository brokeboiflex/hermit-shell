import { type CSSProperties } from "react";
import { SparklesIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "./components/ui/field";
import { Input } from "./components/ui/input";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
} from "./components/ui/input-group";
import { partitionComponentProps } from "./componentProps";

/**
 * The exact label of the preset ("feeling lucky") button. The button asks the
 * host to fill the fields from a predefined client-side identity list; the
 * component itself owns neither the list nor the randomness.
 */
export const DEFAULT_AGENT_LUCKY_LABEL = "Hermit, I’m feeling lucky";

export type DefaultAgentFormProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** Stable DOM id used by a submit button rendered outside the form. */
    formId: string;
    /** Current display-name field value (controlled). */
    name: string;
    /** Current username field value (controlled). */
    username: string;
    onNameChange: (value: string) => void;
    onUsernameChange: (value: string) => void;
    /** Fill both fields from a predefined preset identity. */
    onLucky: () => void;
    /** Commit the current name/username as the server default agent. */
    onSubmit: () => void;
    nameError?: string;
    usernameError?: string;
    /** A whole-form failure (e.g. a server conflict) shown after the actions. */
    formError?: string;
    /** True while the create request is in flight: every form control locks. */
    submitting?: boolean;
    /** Locks every form control for a host-owned unavailable state. */
    disabled?: boolean;
    /** Prevents both linked-button and Enter-key submission while invalid. */
    submitDisabled?: boolean;
    description?: string;
    nameLabel?: string;
    usernameLabel?: string;
    namePlaceholder?: string;
    usernamePlaceholder?: string;
    usernameHint?: string;
};

/**
 * C-064 DefaultAgentForm — the modality-neutral controlled form that names the
 * built-in default agent, composed as shadcn's signup-01 form: a FieldGroup of
 * Fields (FieldLabel, Input or an InputGroup with an "@" InputGroupText,
 * FieldDescription, FieldError) and an outline Button for the preset. It owns only field, hint, preset-action, and
 * whole-form error presentation; the host chooses where the form lives and may
 * link a pinned submit button through `formId`. Native Enter submission and an
 * external submit button share the same guarded `onSubmit` path.
 */
export function DefaultAgentForm(props: DefaultAgentFormProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "formId",
        "name",
        "username",
        "onNameChange",
        "onUsernameChange",
        "onLucky",
        "onSubmit",
        "nameError",
        "usernameError",
        "formError",
        "submitting",
        "disabled",
        "submitDisabled",
        "description",
        "nameLabel",
        "usernameLabel",
        "namePlaceholder",
        "usernamePlaceholder",
        "usernameHint",
    ]);
    const controlsDisabled = () => local.submitting === true || local.disabled === true;
    const submissionDisabled = () => controlsDisabled() || local.submitDisabled === true;
    const nameId = `${local.formId}-name`;
    const usernameId = `${local.formId}-username`;
    return (
        <form
            aria-busy={local.submitting === true ? "true" : undefined}
            className={["w-full", local.className].filter(Boolean).join(" ")}
            data-disabled={local.disabled ? "" : undefined}
            data-happy-desktop-ui="default-agent-form"
            data-submitting={local.submitting ? "" : undefined}
            data-testid={local["data-testid"]}
            id={local.formId}
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                if (submissionDisabled()) return;
                local.onSubmit();
            }}
            style={local.style}
        >
            <FieldGroup>
                <FieldDescription data-happy-desktop-ui="default-agent-description">
                    {local.description ??
                        "This agent is the built-in identity that runs your workspace and posts every automated update. Pick a name and handle you’ll recognize."}
                </FieldDescription>
                <Field
                    data-disabled={controlsDisabled() ? "true" : undefined}
                    data-invalid={local.nameError ? "true" : undefined}
                    data-testid="default-agent-name"
                >
                    <FieldLabel htmlFor={nameId}>{local.nameLabel ?? "Display name"}</FieldLabel>
                    <Input
                        aria-invalid={local.nameError ? true : undefined}
                        autoComplete="name"
                        disabled={controlsDisabled()}
                        id={nameId}
                        name="default-agent-name"
                        onChange={(event) => local.onNameChange(event.currentTarget.value)}
                        placeholder={local.namePlaceholder ?? "Hermit"}
                        required
                        value={local.name}
                    />
                    {local.nameError ? (
                        <FieldError data-happy-desktop-ui="text-field-error">
                            {local.nameError}
                        </FieldError>
                    ) : null}
                </Field>
                <Field
                    data-disabled={controlsDisabled() ? "true" : undefined}
                    data-invalid={local.usernameError ? "true" : undefined}
                    data-testid="default-agent-username"
                >
                    <FieldLabel htmlFor={usernameId}>
                        {local.usernameLabel ?? "Username"}
                    </FieldLabel>
                    <InputGroup>
                        <InputGroupInput
                            aria-invalid={local.usernameError ? true : undefined}
                            autoComplete="username"
                            disabled={controlsDisabled()}
                            id={usernameId}
                            name="default-agent-username"
                            onChange={(event) => local.onUsernameChange(event.currentTarget.value)}
                            placeholder={local.usernamePlaceholder ?? "happy"}
                            required
                            value={local.username}
                        />
                        <InputGroupAddon>
                            <InputGroupText>@</InputGroupText>
                        </InputGroupAddon>
                    </InputGroup>
                    {local.usernameError ? (
                        <FieldError data-happy-desktop-ui="text-field-error">
                            {local.usernameError}
                        </FieldError>
                    ) : (
                        <FieldDescription>
                            {local.usernameHint ??
                                "3–32 characters: lowercase letters, digits, underscores, or hyphens."}
                        </FieldDescription>
                    )}
                </Field>
                <Field orientation="horizontal" data-happy-desktop-ui="default-agent-preset">
                    <Button
                        data-testid="default-agent-lucky"
                        disabled={controlsDisabled()}
                        onClick={() => local.onLucky()}
                        type="button"
                        variant="outline"
                    >
                        <SparklesIcon data-icon="inline-start" />
                        {DEFAULT_AGENT_LUCKY_LABEL}
                    </Button>
                </Field>
                {local.formError ? (
                    <FieldError data-happy-desktop-ui="default-agent-error" role="alert">
                        {local.formError}
                    </FieldError>
                ) : null}
            </FieldGroup>
        </form>
    );
}
