import { HappyAgentProjectCloneDialog } from "../../src/HappyAgentProjectCloneDialog";
import { ComponentPage, Specimen } from "../kit";
import { DialogTrigger } from "../specimenDialog";

export const componentNumber = "C-256";

/** Cancel, the close button, Escape and a press outside all close the open state. */
function handlers(close: () => void) {
    return { onClose: close, onRepositoryChange: () => undefined, onSubmit: close };
}

export function HappyAgentProjectCloneDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Cloning a GitHub repository onto one Hermit Agent: paste a GitHub URL or write owner/repository, then let that Hermit Agent create the checkout. Each trigger opens one state of the stock dialog, which shadcn draws over the whole window."
            title="HappyAgentProjectCloneDialog"
        >
            <Specimen
                detail="480px · blank GitHub repository · Clone project disabled"
                label="Default"
                number="01"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => <HappyAgentProjectCloneDialog {...handlers(close)} repository="" />}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · request in flight · controls inert"
                label="Cloning"
                number="02"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <HappyAgentProjectCloneDialog
                            {...handlers(close)}
                            repository="anthropics/claude-code"
                            submitting
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · clone error remains beside the retained repository"
                label="Error"
                number="03"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <HappyAgentProjectCloneDialog
                            {...handlers(close)}
                            error="GitHub could not find a repository at that address."
                            repository="octo-org/missing-project"
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · Hermit Agent offline · clear reason shown and submission unavailable"
                label="Unavailable"
                number="04"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <HappyAgentProjectCloneDialog
                            {...handlers(close)}
                            repository="owner/project"
                            submitDisabledReason="This Hermit Agent is reconnecting. Try again when it is online."
                        />
                    )}
                </DialogTrigger>
            </Specimen>
        </ComponentPage>
    );
}
