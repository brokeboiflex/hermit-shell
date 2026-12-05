import {
    HappyAgentDeviceAddDialog,
    type HappyAgentDeviceAdding,
    type HappyAgentDeviceCodeEntered,
    type HappyAgentDeviceCodeShown,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import { deviceCodeFixture } from "./happyAgentDeviceFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-353";

const noop = () => undefined;
const asked = () => Promise.resolve();

/** A fixed moment, so "Works until" photographs the same. */
const EXPIRES_AT = 1_795_000_600_000;

const LONG_NAME =
    "Render farm workstation in the basement rack, second shelf from the top, the loud one";

/** A reason no build knows yet: the Happy Agent's own sentence is all there is. */
const UNKNOWN_REASON =
    "The other device answered with a pairing step this version does not know, at 100.72.10.5:24780, 192.168.1.20:24780 and fd7a:115c:a1e0::5:24780. Update both devices to the same version of Hermit Agent, create a new code on the device that invites, and try again from the device that joins.";

function show(shown: HappyAgentDeviceCodeShown): HappyAgentDeviceAdding {
    return { side: "show", shown, code: "", entered: { status: "idle" } };
}

function enter(code: string, entered: HappyAgentDeviceCodeEntered): HappyAgentDeviceAdding {
    return { side: "enter", shown: { status: "idle" }, code, entered };
}

const open = {
    status: "open",
    code: deviceCodeFixture(139),
    expiresAt: EXPIRES_AT,
    localOnly: false,
    cancelling: false,
} as const;

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly adding: HappyAgentDeviceAdding;
    readonly unavailable?: string;
    /** Without a Chief of Staff to ask. */
    readonly unassisted?: boolean;
}

const screens: readonly Screen[] = [
    {
        name: "show-idle",
        label: "Show a code, before one is asked for",
        detail: "Opening the dialog asks nothing of the Hermit Agent; the system prompt is announced first",
        adding: show({ status: "idle" }),
    },
    {
        name: "show-creating",
        label: "Show a code, on its way",
        detail: "The button works and keeps its width",
        adding: show({ status: "creating" }),
    },
    {
        name: "show-code",
        label: "Code on show",
        detail: "139 characters in groups of four; Copy hands over the code itself",
        adding: show(open),
    },
    {
        name: "show-code-short",
        label: "A shorter code",
        detail: "115 characters, as a computer with one address makes",
        adding: show({ ...open, code: deviceCodeFixture(115) }),
    },
    {
        name: "show-code-long",
        label: "A longer code",
        detail: "300 characters: past six lines it scrolls inside its box",
        adding: show({ ...open, code: deviceCodeFixture(300) }),
    },
    {
        name: "show-code-local-only",
        label: "A code only this computer can use",
        detail: "Its settings keep other computers out, and the dialog says so",
        adding: show({ ...open, localOnly: true }),
    },
    {
        name: "show-code-cancelling",
        label: "Cancelling the code",
        detail: "The button works and keeps its width",
        adding: show({ ...open, cancelling: true }),
    },
    {
        name: "show-code-cancel-failed",
        label: "The code could not be cancelled",
        detail: "It stays on show, with why",
        adding: show({
            ...open,
            cancelError: "The Hermit Agent did not answer within 10 seconds.",
        }),
    },
    {
        name: "show-joined",
        label: "The other computer joined",
        detail: "Named from the live list",
        adding: show({ status: "joined", names: ["Gaming PC"] }),
    },
    {
        name: "show-joined-long-name",
        label: "A computer with a long name joined",
        detail: "The name wraps inside the card",
        adding: show({ status: "joined", names: [LONG_NAME] }),
    },
    {
        name: "show-expired",
        label: "The code ran out of time",
        detail: "Ten minutes passed unused",
        adding: show({ status: "ended", cause: "expired" }),
    },
    {
        name: "show-closed",
        label: "The code stopped working",
        detail: "The Hermit Agent no longer holds it",
        adding: show({ status: "ended", cause: "closed" }),
    },
    {
        name: "show-failed",
        label: "No code could be made",
        detail: "The reason in plain words, the Chief of Staff, and Try again",
        adding: show({
            status: "failed",
            failure: {
                reason: "no_address",
                message:
                    "This computer has no network address another device could reach. Connect it to a network or to Tailscale and try again.",
            },
        }),
    },
    {
        name: "show-failed-unknown",
        label: "No code, for a reason this build does not know",
        detail: "The Hermit Agent's own sentence, cut at four lines",
        adding: show({ status: "failed", failure: { reason: "other", message: UNKNOWN_REASON } }),
    },
    {
        name: "show-unavailable",
        label: "Hermit Agent unreachable",
        detail: "The action waits for the connection, and says why",
        adding: show({ status: "idle" }),
        unavailable: "This computer’s Hermit Agent is reconnecting.",
    },
    {
        name: "enter-idle",
        label: "Enter a code, empty",
        detail: "Link waits for something to be typed",
        adding: enter("", { status: "idle" }),
    },
    {
        name: "enter-typed",
        label: "A code pasted",
        detail: "Shown in the code face, as it was pasted",
        adding: enter(deviceCodeFixture(139), { status: "idle" }),
    },
    {
        name: "enter-pending",
        label: "Linking",
        detail: "The button works and keeps its width; the dialog waits for the answer",
        adding: enter(deviceCodeFixture(139), { status: "pending" }),
    },
    {
        name: "enter-failed-invalid",
        label: "A wrong or mistyped code",
        detail: "invalid_code",
        adding: enter("HPAIR1 THIS IS NOT A CODE", {
            status: "failed",
            failure: { reason: "invalid_code", message: "That is not a pairing code." },
        }),
    },
    {
        name: "enter-failed-expired",
        label: "An expired code",
        detail: "expired",
        adding: enter(deviceCodeFixture(139), {
            status: "failed",
            failure: {
                reason: "expired",
                message: "This pairing code has expired. Create a new one on the other device.",
            },
        }),
    },
    {
        name: "enter-failed-closed",
        label: "A code already used or cancelled",
        detail: "closed",
        adding: enter(deviceCodeFixture(139), {
            status: "failed",
            failure: {
                reason: "closed",
                message: "The other device is not waiting for this pairing code.",
            },
        }),
    },
    {
        name: "enter-failed-unreachable",
        label: "The other computer could not be reached",
        detail: "unreachable: the longest of our own sentences, and what to check",
        adding: enter(deviceCodeFixture(139), {
            status: "failed",
            failure: {
                reason: "unreachable",
                message:
                    "The other device could not be reached at 100.72.10.5:24780. Check that both devices are on the same network or on Tailscale, and that a firewall is not blocking it.",
            },
        }),
    },
    {
        name: "enter-failed-unknown",
        label: "Refused for a reason this build does not know",
        detail: "The Hermit Agent's own sentence, cut at four lines",
        adding: enter(deviceCodeFixture(139), {
            status: "failed",
            failure: { reason: "other", message: UNKNOWN_REASON },
        }),
    },
    {
        name: "enter-failed-unassisted",
        label: "Refused, with no Chief of Staff to ask",
        detail: "The reason alone",
        adding: enter(deviceCodeFixture(139), {
            status: "failed",
            failure: { reason: "same_node", message: "This pairing code was created here." },
        }),
        unassisted: true,
    },
    {
        name: "enter-joined",
        label: "Linked",
        detail: "The computer the Hermit Agent answered with, already online",
        adding: enter("", { status: "joined", name: "Steve’s Mac", online: true }),
    },
    {
        name: "enter-joined-offline",
        label: "Linked, connection still coming up",
        detail: "Not a failure: it shows online when the list says so",
        adding: enter("", { status: "joined", name: "Steve’s Mac", online: false }),
    },
    {
        name: "enter-joined-long-name",
        label: "Linked with a computer with a long name",
        detail: "The name wraps inside the card",
        adding: enter("", { status: "joined", name: LONG_NAME, online: false }),
    },
];

/** The Electron minimum window: the least room the dialog is ever given. */
const SCREEN = { width: 720, height: 640 } as const;

export function HappyAgentDeviceAddDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Linking another computer with a one-time code. The person does one half on each computer: this one shows a code, or takes the code the other one shows. The card is the same size in every state of both halves."
            title="HappyAgentDeviceAddDialog"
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
                            <HappyAgentDeviceAddDialog
                                adding={screen.adding}
                                onClose={noop}
                                onCodeCancel={noop}
                                onCodeChange={noop}
                                onCodeShow={noop}
                                onCodeSubmit={noop}
                                onSideSelect={noop}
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
