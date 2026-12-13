import { useState } from "react";
import { Button } from "../../src/components/ui/button";
import { Composer } from "../../src/Composer";
import { ConfirmPopover, type ConfirmPopoverProps } from "../../src/ConfirmPopover";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-310";

type Question = Omit<ConfirmPopoverProps, "children" | "onCancel" | "onConfirm" | "open">;

/** A trigger the question hangs off; pressing it asks, pressing it again puts it away. */
function AskedBeside(props: { label: string; question: Question }) {
    const [open, setOpen] = useState(false);
    return (
        <ConfirmPopover
            {...props.question}
            onCancel={() => setOpen(false)}
            onConfirm={() => setOpen(false)}
            open={open}
        >
            <Button onClick={() => setOpen(!open)} variant="outline">
                {props.label}
            </Button>
        </ConfirmPopover>
    );
}

/** With no control to hang off, the same question is a stock AlertDialog. */
function AskedAlone(props: { label: string; question: Question }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)} variant="outline">
                {props.label}
            </Button>
            {open ? (
                <ConfirmPopover
                    {...props.question}
                    onCancel={() => setOpen(false)}
                    onConfirm={() => setOpen(false)}
                />
            ) : null}
        </>
    );
}

const row = { display: "flex", flexWrap: "wrap", gap: "12px" } as const;

export function ConfirmPopoverPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A question asked in place, above the control that raised it: a stock shadcn Popover with its header (title over a muted description) and two small buttons, Cancel (outline) and the confirm action (destructive for danger, default otherwise). Focus starts on Cancel unless the host asks for the confirm action, Escape, a press outside, and Tab past the last action cancel. Without a control to hang off, it is a stock AlertDialog."
            title="Confirm popover"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="stock Popover above its trigger · destructive confirm"
                    label="Danger"
                    number="CP-01"
                    stage="app"
                >
                    <AskedBeside
                        label="Stop subagents"
                        question={{
                            confirmLabel: "Stop subagents",
                            message:
                                "Agents this chat started will stop their current work. Nothing is archived.",
                            title: "Stop all subagents?",
                            tone: "danger",
                        }}
                    />
                </Specimen>
                <Specimen
                    detail="title only · default confirm"
                    label="Default"
                    number="CP-02"
                    stage="app"
                >
                    <AskedBeside
                        label="Discard draft"
                        question={{ confirmLabel: "Discard", title: "Discard this draft?" }}
                    />
                </Specimen>
                <Specimen
                    detail="warning tone · default confirm · focus starts on confirm, so Enter answers"
                    label="Warning"
                    number="CP-03"
                    stage="app"
                >
                    <AskedBeside
                        label="Archive"
                        question={{
                            confirmLabel: "Archive",
                            initialFocus: "confirm",
                            title: "Archive?",
                            tone: "warning",
                        }}
                    />
                </Specimen>
                <Specimen
                    detail="no trigger · stock AlertDialog (size sm) · AlertDialogCancel and AlertDialogAction"
                    label="Without a trigger"
                    number="CP-04"
                    stage="app"
                >
                    <div style={row}>
                        <AskedAlone
                            label="Archive (keystroke)"
                            question={{
                                confirmLabel: "Archive",
                                initialFocus: "confirm",
                                title: "Archive?",
                                tone: "warning",
                            }}
                        />
                        <AskedAlone
                            label="Stop subagents"
                            question={{
                                confirmLabel: "Stop subagents",
                                message:
                                    "Agents this chat started will stop their current work. Nothing is archived.",
                                title: "Stop all subagents?",
                                tone: "danger",
                            }}
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="own turn idle · subagents working · Stop asks above itself when pressed"
                    label="In the composer"
                    number="CP-05"
                    stage="app"
                >
                    <div style={{ paddingTop: "140px", width: "520px" }}>
                        <Composer
                            onSend={() => {}}
                            onSubagentsStop={() => {}}
                            onValueChange={() => {}}
                            subagentsRunning
                            value=""
                        />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
