import { HappyAgentDeviceRemoveDialog, type HappyAgentDeviceRemoval } from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-354";

const noop = () => undefined;
const asked = () => Promise.resolve();

const LONG_NAME =
    "Render farm workstation in the basement rack, second shelf from the top, the loud one";

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly removal: HappyAgentDeviceRemoval;
    readonly unavailable?: string;
    /** Without a Chief of Staff to ask. */
    readonly unassisted?: boolean;
}

const screens: readonly Screen[] = [
    {
        name: "confirming",
        label: "Asking",
        detail: "What stops, what stays, and how to undo it",
        removal: { name: "Gaming PC", state: { status: "confirming" } },
    },
    {
        name: "pending",
        label: "Removing",
        detail: "The button works and keeps its width; the dim and Cancel are inert",
        removal: { name: "Gaming PC", state: { status: "pending" } },
    },
    {
        name: "failed",
        label: "Removal refused",
        detail: "failed: the computer stays linked, and Remove tries again",
        removal: {
            name: "Gaming PC",
            state: {
                status: "failed",
                failure: { reason: "failed", message: "Node pc could not be removed." },
            },
        },
    },
    {
        name: "failed-settings-file",
        label: "Refused: it comes from the settings file",
        detail: "configured: the row offers no Remove for one of these, so this is the late answer",
        removal: {
            name: "NAS",
            state: {
                status: "failed",
                failure: {
                    reason: "configured",
                    message:
                        "Node nas is set up in happy.toml on this computer. Remove it from that file; the daemon does not rewrite it.",
                },
            },
        },
    },
    {
        name: "failed-unknown",
        label: "Refused for a reason this build does not know",
        detail: "The Hermit Agent's own sentence, cut at four lines",
        removal: {
            name: "Gaming PC",
            state: {
                status: "failed",
                failure: {
                    reason: "other",
                    message:
                        "Only the owner of this Hermit Agent may remove a computer. Ask them to do it, or to make you an owner. Until then the computer stays linked with this one, shares its work and files with it, and can still be woken from this page by anyone who is allowed to.",
                },
            },
        },
    },
    {
        name: "failed-unassisted",
        label: "Refused, with no Chief of Staff to ask",
        detail: "The reason alone",
        removal: {
            name: "Gaming PC",
            state: {
                status: "failed",
                failure: { reason: "not_found", message: "No peer with the node ID pc is here." },
            },
        },
        unassisted: true,
    },
    {
        name: "unavailable",
        label: "Hermit Agent unreachable",
        detail: "Remove waits for the connection",
        removal: { name: "Gaming PC", state: { status: "confirming" } },
        unavailable: "This computer’s Hermit Agent is reconnecting.",
    },
    {
        name: "untold-unreachable",
        label: "Removed; the other computer could not be told",
        detail: "peerForgot false, unreachable: remove it there too",
        removal: { name: "Gaming PC", state: { status: "untold", outcome: "unreachable" } },
    },
    {
        name: "untold-kept",
        label: "Removed; the other computer keeps it in its settings file",
        detail: "peerForgot false, kept",
        removal: { name: "Gaming PC", state: { status: "untold", outcome: "kept" } },
    },
    {
        name: "untold-other",
        label: "Removed; not told, for an outcome this build does not know",
        detail: "peerForgot false",
        removal: { name: "Gaming PC", state: { status: "untold", outcome: "other" } },
    },
    {
        name: "long-name",
        label: "A long name",
        detail: "It ends in an ellipsis in the title; the row behind holds it whole",
        removal: { name: LONG_NAME, state: { status: "confirming" } },
    },
    {
        name: "untold-long-name",
        label: "A long name, removed and not told",
        detail: "The same card",
        removal: { name: LONG_NAME, state: { status: "untold", outcome: "unreachable" } },
    },
];

/** The Electron minimum window: the least room the dialog is ever given. */
const SCREEN = { width: 720, height: 640 } as const;

export function HappyAgentDeviceRemoveDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Removing one linked computer: what stops and what stays, a refusal with its reason, and, once it is removed, whether the other computer still has to be told by hand. The card is the same size in every state."
            title="HappyAgentDeviceRemoveDialog"
        >
            {screens.map((screen, index) => {
                const number = String(index + 1).padStart(2, "0");
                return (
                    <FullScreenSpecimen
                        detail={screen.detail}
                        key={screen.name}
                        label={`${screen.label} ${SCREEN.width} × ${SCREEN.height}`}
                        number={number}
                        screen={`${number}-${screen.name}-${SCREEN.width}x${SCREEN.height}`}
                        window={SCREEN}
                    >
                        {/* The transform makes the dialog's fixed dim cover this viewport, not the page. */}
                        <div
                            style={{
                                background: "var(--groupped-background)",
                                transform: "translateZ(0)",
                            }}
                        >
                            <HappyAgentDeviceRemoveDialog
                                onClose={noop}
                                onConfirm={noop}
                                removal={screen.removal}
                                {...(screen.unassisted ? {} : { onFailureAssist: asked })}
                                {...(screen.unavailable === undefined
                                    ? {}
                                    : { unavailable: screen.unavailable })}
                            />
                        </div>
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
