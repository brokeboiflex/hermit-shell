import { Box } from "../../Box";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import type { HappyAgentDeviceLinkFailure } from "./happyAgentDeviceLinkFailure";
import { HappyAgentDeviceLinkProblem } from "./HappyAgentDeviceLinkProblem";

/**
 * Why a removed computer may still list this one: `unreachable`, it could not
 * be asked; `kept`, its own settings file names this computer; `other`, a
 * reason this build does not know.
 */
export type HappyAgentDeviceUntold = "unreachable" | "kept" | "other";

/** The open Remove dialog for one linked computer. */
export interface HappyAgentDeviceRemoval {
    /** The computer, as its row names it. */
    readonly name: string;
    readonly state:
        | { readonly status: "confirming" }
        | { readonly status: "pending" }
        | { readonly status: "failed"; readonly failure: HappyAgentDeviceLinkFailure }
        /** Removed here, but the other computer was not brought to forget this one. */
        | { readonly status: "untold"; readonly outcome: HappyAgentDeviceUntold };
}

export interface HappyAgentDeviceRemoveDialogProps {
    readonly removal: HappyAgentDeviceRemoval;
    /** Why actions cannot currently reach this Happy Agent. */
    readonly unavailable?: string;
    /** The person confirms, or tries again after a refusal. */
    onConfirm(): void;
    onClose(): void;
    /**
     * Hands a refused removal to the Chief of Staff, and rejects when the Chief
     * of Staff cannot be asked. Absent where there is none to ask.
     */
    onFailureAssist?(): Promise<void>;
    readonly "data-testid"?: string;
}

const UNTOLD: Record<HappyAgentDeviceUntold, string> = {
    unreachable:
        "It couldn’t be reached to be told. If it still lists this computer, remove this computer there too, under Settings › Devices on that computer.",
    kept: "It still lists this computer, because its own settings file (happy.toml) names it. Remove this computer from that file there.",
    other: "It may still list this computer. If it does, remove this computer there too, under Settings › Devices on that computer.",
};

/**
 * C-354 HappyAgentDeviceRemoveDialog — removing one linked computer: what
 * stops, what stays, and, once it is removed, whether the other computer has to
 * be told by hand.
 *
 * The body is one fixed height, so confirming, removing, a refusal and the note
 * afterwards are all the same size. The dim cancels unless a request is on its
 * way.
 */
export function HappyAgentDeviceRemoveDialog(props: HappyAgentDeviceRemoveDialogProps) {
    const { removal } = props;
    const { state } = removal;
    const pending = state.status === "pending";
    const removed = state.status === "untold";
    const close = pending ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                className="happy-agent-device-remove"
                data-testid={props["data-testid"]}
                footer={
                    <Box className="happy-agent-device-remove__actions">
                        {removed ? (
                            <Button onClick={props.onClose} variant="primary">
                                Done
                            </Button>
                        ) : (
                            <>
                                <Button disabled={pending} onClick={props.onClose} variant="ghost">
                                    Cancel
                                </Button>
                                <Button
                                    disabled={props.unavailable !== undefined}
                                    icon="trash"
                                    loading={pending}
                                    onClick={props.onConfirm}
                                    title={props.unavailable}
                                    variant="danger"
                                >
                                    Remove
                                </Button>
                            </>
                        )}
                    </Box>
                }
                icon="unlink"
                onClose={close}
                size="small"
                title={removed ? `Removed “${removal.name}”` : `Remove “${removal.name}”?`}
                tone={removed ? "default" : "danger"}
            >
                <Box
                    className="happy-agent-device-remove__body"
                    data-happy-desktop-ui="happy-agent-device-remove-body"
                >
                    {removed ? (
                        <>
                            <p className="happy-agent-device-remove__lead">
                                It is no longer linked with this computer. Nothing on either
                                computer was deleted.
                            </p>
                            <p className="happy-agent-device-remove__note" role="status">
                                {UNTOLD[state.outcome]}
                            </p>
                        </>
                    ) : (
                        <>
                            <p className="happy-agent-device-remove__lead">
                                This computer and that one stop sharing work and files. Nothing on
                                either computer is deleted. To link them again, add the device
                                again.
                            </p>
                            {state.status === "failed" ? (
                                <HappyAgentDeviceLinkProblem
                                    failure={state.failure}
                                    step="remove"
                                    {...(props.onFailureAssist
                                        ? { onAssist: props.onFailureAssist }
                                        : {})}
                                />
                            ) : null}
                        </>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
