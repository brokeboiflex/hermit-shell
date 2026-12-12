import { useState } from "react";
import { Button } from "../../src/components/ui/button";
import {
    ClaudeSetupTokenDialog,
    type ClaudeSetupTokenDialogProps,
} from "../../src/ClaudeSetupTokenDialog";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-341";

const SPECIMENS: readonly {
    readonly label: string;
    readonly detail: string;
    readonly props: Pick<ClaudeSetupTokenDialogProps, "error" | "installCommand" | "phase">;
}[] = [
    {
        label: "Claude Code missing",
        detail: "the steps start with installing Claude Code",
        props: { installCommand: "npm install -g @anthropic-ai/claude-code", phase: "idle" },
    },
    {
        label: "Claude Code installed",
        detail: "the steps start at making the token",
        props: { phase: "idle" },
    },
    {
        label: "Saving",
        detail: "the token is on its way to Hermit Agent",
        props: { phase: "saving" },
    },
    {
        label: "Refused",
        detail: "Hermit Agent refused the token and says why",
        props: {
            error: "That token was not accepted. Make a new one with claude setup-token and paste it again.",
            phase: "failed",
        },
    },
];

/**
 * One state of the dialog behind an outline trigger, as the dialog docs' demo
 * opens it: the stock Dialog portals into the document and covers the whole
 * window, so the states open one at a time instead of stacking over the page.
 */
function DialogTrigger(props: { specimen: (typeof SPECIMENS)[number] }) {
    const [open, openSet] = useState(false);
    const close = () => openSet(false);
    return (
        <>
            <Button onClick={() => openSet(true)} variant="outline">
                {props.specimen.label}
            </Button>
            {open ? (
                <ClaudeSetupTokenDialog
                    {...props.specimen.props}
                    onClose={close}
                    onTokenSubmit={close}
                />
            ) : null}
        </>
    );
}

export function ClaudeSetupTokenDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="How Claude reaches Hermit: a setup token Claude Code makes for the person's own account, pasted here. Each trigger opens one state of the medium dialog, which shadcn draws over the whole window."
            title="ClaudeSetupTokenDialog"
        >
            <Specimen
                detail={SPECIMENS.map((specimen) => specimen.detail).join(" · ")}
                label="States"
                number="01"
                stage="app"
            >
                <div className="flex flex-wrap gap-3">
                    {SPECIMENS.map((specimen) => (
                        <DialogTrigger key={specimen.label} specimen={specimen} />
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
