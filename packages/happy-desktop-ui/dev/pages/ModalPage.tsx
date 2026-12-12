import { useState, type ReactNode } from "react";
import { Button } from "../../src/components/ui/button";
import { Modal } from "../../src/Modal";
import { ModalOverlay } from "../../src/ModalOverlay";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-028";

function ConfirmFooter(props: { confirmLabel: string; danger?: boolean; onClose: () => void }) {
    return (
        <>
            <Button onClick={props.onClose} variant="outline">
                Cancel
            </Button>
            <Button onClick={props.onClose} variant={props.danger ? "destructive" : "default"}>
                {props.confirmLabel}
            </Button>
        </>
    );
}

/** A trigger that opens one state of the dialog, as shadcn's own examples do. */
function ModalTrigger(props: { label: string; children: (close: () => void) => ReactNode }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)} variant="outline">
                {props.label}
            </Button>
            {open ? props.children(() => setOpen(false)) : null}
        </>
    );
}

const row = { display: "flex", flexWrap: "wrap", gap: "12px" } as const;

export function ModalPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A stock shadcn Dialog: title in the dialog header, a body that scrolls once it outgrows the window, the actions on the dialog footer, and the stock close button. A danger modal is a stock AlertDialog with its icon in the media slot. Each specimen opens the dialog, which shadcn draws over the whole window."
            title="Modal"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="small · stock sm:max-w-sm · medium sm:max-w-lg · large sm:max-w-2xl"
                    label="Sizes"
                    number="M-01"
                    stage="app"
                >
                    <div style={row}>
                        <ModalTrigger label="Small">
                            {(close) => (
                                <Modal onClose={close} size="small" title="Copy invite link">
                                    Anyone with this link can join #launch-week as a guest until it
                                    is revoked.
                                </Modal>
                            )}
                        </ModalTrigger>
                        <ModalTrigger label="Medium">
                            {(close) => (
                                <Modal
                                    footer={
                                        <ConfirmFooter
                                            confirmLabel="Create channel"
                                            onClose={close}
                                        />
                                    }
                                    onClose={close}
                                    size="medium"
                                    title="Create a channel"
                                >
                                    Channels organize conversation around a topic. People can join
                                    or leave them at any time.
                                </Modal>
                            )}
                        </ModalTrigger>
                        <ModalTrigger label="Large">
                            {(close) => (
                                <Modal
                                    footer={
                                        <>
                                            <Button onClick={close} variant="outline">
                                                Back
                                            </Button>
                                            <Button onClick={close}>Save changes</Button>
                                        </>
                                    }
                                    onClose={close}
                                    size="large"
                                    title="Channel settings"
                                >
                                    Update the channel name, topic, retention policy, and
                                    membership. Changes apply immediately for everyone in the
                                    channel.
                                </Modal>
                            )}
                        </ModalTrigger>
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="default · stock Dialog · danger · stock AlertDialog with the icon in its media slot, no close button, no dismiss on a press outside"
                    label="Tone"
                    number="M-02"
                    stage="app"
                >
                    <div style={row}>
                        <ModalTrigger label="Default">
                            {(close) => (
                                <Modal
                                    footer={<ConfirmFooter confirmLabel="Save" onClose={close} />}
                                    icon="bell"
                                    onClose={close}
                                    size="small"
                                    title="Notification defaults"
                                >
                                    Choose how you are notified about activity in this workspace.
                                </Modal>
                            )}
                        </ModalTrigger>
                        <ModalTrigger label="Danger">
                            {(close) => (
                                <Modal
                                    footer={
                                        <ConfirmFooter
                                            confirmLabel="Delete run"
                                            danger
                                            onClose={close}
                                        />
                                    }
                                    icon="trash"
                                    onClose={close}
                                    size="small"
                                    title="Delete agent run"
                                    tone="danger"
                                >
                                    This permanently deletes the run and its transcript. This action
                                    cannot be undone.
                                </Modal>
                            )}
                        </ModalTrigger>
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="a body taller than the window scrolls between the pinned header and footer"
                    label="Scrolling body"
                    number="M-03"
                    stage="app"
                >
                    <ModalTrigger label="Long body">
                        {(close) => (
                            <Modal
                                footer={<ConfirmFooter confirmLabel="Accept" onClose={close} />}
                                onClose={close}
                                size="medium"
                                title="Terms of use"
                            >
                                {Array.from({ length: 12 }, (_, index) => (
                                    <p className="mb-4 leading-normal" key={index}>
                                        Section {index + 1}. The workspace keeps every message,
                                        file, and run until an owner deletes it, and an export
                                        includes everything a member can see.
                                    </p>
                                ))}
                            </Modal>
                        )}
                    </ModalTrigger>
                </Specimen>
                <Specimen
                    detail="no footer · no close button — title + body only; a press outside closes it through its ModalOverlay"
                    label="Minimal"
                    number="M-04"
                    stage="app"
                >
                    <ModalTrigger label="Minimal">
                        {(close) => (
                            <ModalOverlay onDismiss={close}>
                                <Modal size="small" title="Saving changes">
                                    Your changes are being applied. This dialog closes automatically
                                    when the update completes.
                                </Modal>
                            </ModalOverlay>
                        )}
                    </ModalTrigger>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
