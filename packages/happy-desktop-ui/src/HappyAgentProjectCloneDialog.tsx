import { CircleAlertIcon } from "lucide-react";
import { useId, type CSSProperties } from "react";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "./components/ui/field";
import { Input } from "./components/ui/input";
import { Spinner } from "./components/ui/spinner";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";

export type HappyAgentProjectCloneDialogProps = {
    /**
     * The GitHub repository to clone. The caller owns this draft so it remains
     * intact while its Happy Agent publishes project changes around the dialog.
     */
    repository: string;
    /** True while the Happy Agent is creating the checkout. */
    submitting?: boolean;
    /** Why the last clone attempt failed, in the Happy Agent's own words. */
    error?: string;
    /** Why this Happy Agent cannot currently accept a clone request. */
    submitDisabledReason?: string;
    onRepositoryChange: (repository: string) => void;
    onSubmit: () => void;
    onClose: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-256 HappyAgentProjectCloneDialog — clone a GitHub project onto one Happy Agent.
 *
 * This is deliberately one field: GitHub's usual `owner/repository` spelling
 * is shortest to type, while a pasted GitHub URL remains equally clear. Where
 * the checkout lands is a decision for the addressed Happy Agent, not another local
 * path form that the reader must understand. The caller owns all durable state and
 * request lifecycle, making default, offline, failure, and in-flight states
 * directly renderable without an application dependency.
 */
export function HappyAgentProjectCloneDialog(props: HappyAgentProjectCloneDialogProps) {
    const repositoryId = useId();
    const submitting = props.submitting === true;
    const submittable =
        props.repository.trim().length > 0 &&
        !submitting &&
        props.submitDisabledReason === undefined;
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!submitting) props.onClose();
            }}
        >
            <Modal
                className={props.className}
                data-testid={props["data-testid"]}
                footer={
                    <>
                        <Button disabled={submitting} onClick={props.onClose} variant="outline">
                            Cancel
                        </Button>
                        <Button
                            disabled={!submittable}
                            onClick={props.onSubmit}
                            title={props.submitDisabledReason}
                        >
                            {submitting ? <Spinner data-icon="inline-start" /> : null}
                            {submitting ? "Cloning…" : "Clone project"}
                        </Button>
                    </>
                }
                onClose={submitting ? undefined : props.onClose}
                size="medium"
                style={props.style}
                title="Clone GitHub project"
            >
                <FieldGroup data-happy-desktop-ui="happy-agent-project-clone-dialog">
                    {props.submitDisabledReason ? (
                        <Alert role="status">
                            <CircleAlertIcon />
                            <AlertTitle>Hermit Agent unavailable</AlertTitle>
                            <AlertDescription>{props.submitDisabledReason}</AlertDescription>
                        </Alert>
                    ) : null}
                    {props.error ? (
                        <Alert variant="destructive">
                            <CircleAlertIcon />
                            <AlertTitle>Couldn’t clone project</AlertTitle>
                            <AlertDescription>{props.error}</AlertDescription>
                        </Alert>
                    ) : null}
                    <Field data-disabled={submitting || undefined}>
                        <FieldLabel htmlFor={repositoryId}>GitHub repository</FieldLabel>
                        <Input
                            autoFocus
                            disabled={submitting}
                            id={repositoryId}
                            onChange={(event) =>
                                props.onRepositoryChange(event.currentTarget.value)
                            }
                            onKeyDown={(event) => {
                                if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                                event.preventDefault();
                                if (submittable) props.onSubmit();
                            }}
                            placeholder="owner/repository or https://github.com/owner/repository"
                            value={props.repository}
                        />
                        <FieldDescription data-happy-desktop-ui="happy-agent-project-clone-dialog-hint">
                            Clone a repository this Hermit Agent can access.
                        </FieldDescription>
                    </Field>
                </FieldGroup>
            </Modal>
        </ModalOverlay>
    );
}
