import { TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../../Button";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { CodeBlock, CodeBlockContent } from "../../components/ui/code-block";
import { FieldDescription } from "../../components/ui/field";
import { Spinner } from "../../components/ui/spinner";
import { CopyButton } from "../../CopyButton";
import { EmptyState } from "../../EmptyState";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl, type SegmentedControlSegment } from "../../SegmentedControl";
import { TextField } from "../../TextField";
import type { HappyAgentDeviceLinkFailure } from "./happyAgentDeviceLinkFailure";
import { HappyAgentDeviceLinkProblem } from "./HappyAgentDeviceLinkProblem";

/** The half in front: this computer shows a code, or takes one another computer shows. */
export type HappyAgentDeviceAddSide = "show" | "enter";

/** Showing a code made on this computer. */
export type HappyAgentDeviceCodeShown =
    | { readonly status: "idle" }
    | { readonly status: "creating" }
    | {
          readonly status: "open";
          /** The code exactly as the Happy Agent made it. Copy hands over this, unchanged. */
          readonly code: string;
          /** Epoch milliseconds after which the code is refused. */
          readonly expiresAt: number;
          /** The code reaches this computer alone, so another computer can't use it. */
          readonly localOnly: boolean;
          readonly cancelling: boolean;
          /** Why the code could not be cancelled. */
          readonly cancelError?: string;
      }
    /** The computers that joined while the code was on show, as the list names them. */
    | { readonly status: "joined"; readonly names: readonly string[] }
    /** The code stopped working unused: it ran out of time, or the Happy Agent no longer holds it. */
    | { readonly status: "ended"; readonly cause: "expired" | "closed" }
    | { readonly status: "failed"; readonly failure: HappyAgentDeviceLinkFailure };

/** Entering a code another computer shows. */
export type HappyAgentDeviceCodeEntered =
    | { readonly status: "idle" }
    | { readonly status: "pending" }
    /** The computer this one is now linked with, and whether its link is up yet. */
    | { readonly status: "joined"; readonly name: string; readonly online: boolean }
    | { readonly status: "failed"; readonly failure: HappyAgentDeviceLinkFailure };

/** The open Add device dialog. Each half keeps its state while the other is in front. */
export interface HappyAgentDeviceAdding {
    readonly side: HappyAgentDeviceAddSide;
    readonly shown: HappyAgentDeviceCodeShown;
    /** The code typed or pasted so far. */
    readonly code: string;
    readonly entered: HappyAgentDeviceCodeEntered;
}

export interface HappyAgentDeviceAddDialogProps {
    readonly adding: HappyAgentDeviceAdding;
    /** Why actions cannot currently reach this Happy Agent. */
    readonly unavailable?: string;
    onSideSelect(side: HappyAgentDeviceAddSide): void;
    /** Asks for a code to show, the first one or a new one. */
    onCodeShow(): void;
    /** Stops the code on show from working. */
    onCodeCancel(): void;
    onCodeChange(code: string): void;
    /** Links with the computer whose code was typed. */
    onCodeSubmit(): void;
    /** Closes the dialog. Its owner cancels a code still on show. */
    onClose(): void;
    /**
     * Hands a failure of one half to the Chief of Staff, and rejects when the
     * Chief of Staff cannot be asked. Absent where there is none to ask.
     */
    onFailureAssist?(side: HappyAgentDeviceAddSide): Promise<void>;
    readonly "data-testid"?: string;
}

const SIDES: SegmentedControlSegment[] = [
    { value: "show", label: "Show a code" },
    { value: "enter", label: "Enter a code" },
];

const WHERE = "Settings › Devices › Add device";

const INCOMING =
    "Your system may ask whether to allow incoming connections. Allow it, so the other computer can reach this one.";

/**
 * C-353 HappyAgentDeviceAddDialog — linking another computer with a one-time
 * code. A person does one half on each computer, so the dialog has both: this
 * computer shows a code, or takes the code the other one shows.
 *
 * The body is one fixed height, so the dialog is the same size in every state
 * of either half; the code itself is a stock CodeBlock that scrolls past six
 * lines. The code is shown and passed along exactly as the Happy Agent
 * made it: never checked, changed, regrouped or kept.
 */
export function HappyAgentDeviceAddDialog(props: HappyAgentDeviceAddDialogProps) {
    const { adding } = props;
    // An entered code is the Happy Agent's to finish, so the dialog stays for its answer.
    const waiting = adding.entered.status === "pending";
    // The dim only closes a dialog with nothing in it to lose to a stray click.
    const resting =
        !waiting &&
        adding.code === "" &&
        adding.shown.status !== "creating" &&
        adding.shown.status !== "open";
    return (
        <ModalOverlay
            onDismiss={resting ? props.onClose : undefined}
            onEscape={waiting ? undefined : props.onClose}
        >
            <Modal
                data-testid={props["data-testid"]}
                footer={actions(props)}
                icon="link"
                onClose={waiting ? undefined : props.onClose}
                size="medium"
                title="Add device"
            >
                {/* One height for every state: the tallest is a long code, when it stops
                    working, and three lines of note. */}
                <div
                    className="flex h-88 flex-col gap-4"
                    data-happy-desktop-ui="happy-agent-device-add-body"
                >
                    <SegmentedControl
                        aria-label="Which computer shows the code"
                        fullWidth
                        onChange={(value) =>
                            props.onSideSelect(value === "enter" ? "enter" : "show")
                        }
                        segments={SIDES}
                        size="medium"
                        value={adding.side}
                    />
                    {adding.side === "show" ? <ShowPanel {...props} /> : <EnterPanel {...props} />}
                </div>
            </Modal>
        </ModalOverlay>
    );
}

/** The footer's buttons for the half in front. A working button keeps its size. */
function actions(props: HappyAgentDeviceAddDialogProps): ReactNode {
    const { adding } = props;
    const blocked = props.unavailable !== undefined;
    const waiting = adding.entered.status === "pending";
    const close = (
        <Button disabled={waiting} onClick={props.onClose} variant="ghost">
            Close
        </Button>
    );
    const done = (
        <Button onClick={props.onClose} variant="primary">
            Done
        </Button>
    );
    if (adding.side === "enter") {
        if (adding.entered.status === "joined") return done;
        return (
            <>
                {close}
                <Button
                    disabled={blocked || adding.code.trim() === ""}
                    icon="link"
                    loading={waiting}
                    onClick={props.onCodeSubmit}
                    title={props.unavailable}
                    variant="primary"
                >
                    Link
                </Button>
            </>
        );
    }
    const { shown } = adding;
    if (shown.status === "joined") return done;
    if (shown.status === "open")
        return (
            <Button
                disabled={blocked}
                icon="close"
                loading={shown.cancelling}
                onClick={props.onCodeCancel}
                title={props.unavailable}
                variant="ghost"
            >
                Cancel code
            </Button>
        );
    return (
        <>
            {close}
            <Button
                disabled={blocked}
                icon="link"
                loading={shown.status === "creating"}
                onClick={props.onCodeShow}
                title={props.unavailable}
                variant="primary"
            >
                {shown.status === "ended"
                    ? "Show a new code"
                    : shown.status === "failed"
                      ? "Try again"
                      : "Show a code"}
            </Button>
        </>
    );
}

function ShowPanel(props: HappyAgentDeviceAddDialogProps) {
    const { shown } = props.adding;
    if (shown.status === "open") return <CodeOnShow {...shown} />;
    if (shown.status === "joined")
        return (
            <Panel outcome>
                <EmptyState
                    description={`${namesText(shown.names)} ${
                        shown.names.length > 1 ? "are" : "is"
                    } now linked with this computer, and listed under Linked computers.`}
                    icon="check-circle"
                    size="inline"
                    title="Computer linked"
                />
            </Panel>
        );
    if (shown.status === "ended")
        return (
            <Panel outcome>
                <EmptyState
                    description={
                        shown.cause === "expired"
                            ? "No computer used it in time. Show a new code to try again."
                            : "It was cancelled, or Hermit restarted on this computer. Show a new code to try again."
                    }
                    icon="clock"
                    size="inline"
                    title={
                        shown.cause === "expired"
                            ? "This code has expired"
                            : "This code no longer works"
                    }
                />
            </Panel>
        );
    if (shown.status === "failed")
        return (
            <Panel>
                <HappyAgentDeviceLinkProblem
                    failure={shown.failure}
                    step="show"
                    title="Couldn’t show a code"
                    {...(props.onFailureAssist
                        ? { onAssist: () => props.onFailureAssist?.("show") ?? Promise.resolve() }
                        : {})}
                />
            </Panel>
        );
    return (
        <Panel>
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
                <li>Show a one-time code on this computer.</li>
                <li>On the other computer, open {WHERE} and choose Enter a code.</li>
                <li>Type or paste the code there. It works once, and only for a short time.</li>
            </ol>
            <Note>{INCOMING}</Note>
            {props.unavailable ? <Note>{props.unavailable}</Note> : null}
        </Panel>
    );
}

function CodeOnShow(props: Extract<HappyAgentDeviceCodeShown, { status: "open" }>) {
    return (
        <Panel>
            {/* The code exactly as made, wrapped anywhere so a selection copies it
                whole; a longer one scrolls here. */}
            <CodeBlock data-happy-desktop-ui="happy-agent-device-code">
                <CodeBlockContent aria-label="Code" className="max-h-48 scroll-fade-y" wrap>
                    <span className="min-w-0 break-all">{props.code}</span>
                </CodeBlockContent>
            </CodeBlock>
            <div className="flex items-center justify-between gap-2">
                <FieldDescription>
                    Works until {clockTime(props.expiresAt)}, for one computer
                </FieldDescription>
                <CopyButton
                    caption="Copy code"
                    copiedCaption="Copied"
                    label="Copy code"
                    text={props.code}
                />
            </div>
            {props.cancelError ? (
                <Alert data-tone="problem" title={props.cancelError} variant="destructive">
                    <TriangleAlertIcon />
                    <AlertDescription>
                        The code couldn’t be cancelled: {props.cancelError}
                    </AlertDescription>
                </Alert>
            ) : props.localOnly ? (
                <Alert data-tone="warning">
                    <TriangleAlertIcon />
                    <AlertDescription>
                        Only this computer itself can use this code: its settings keep other
                        computers from connecting to it, so one on your network can’t link with it.
                    </AlertDescription>
                </Alert>
            ) : (
                <Note>
                    Enter it on the other computer under {WHERE}. If your system asks to allow
                    incoming connections, allow it. Keep this window open: closing it cancels the
                    code.
                </Note>
            )}
        </Panel>
    );
}

function EnterPanel(props: HappyAgentDeviceAddDialogProps) {
    const { entered } = props.adding;
    if (entered.status === "joined")
        return (
            <Panel outcome>
                <EmptyState
                    description={`This computer is now linked with ${entered.name}, which is listed under Linked computers${
                        entered.online ? "." : " and shows online once its connection is up."
                    }`}
                    icon="check-circle"
                    size="inline"
                    title="Computer linked"
                />
            </Panel>
        );
    return (
        <Panel>
            <TextField
                disabled={entered.status === "pending"}
                fullWidth
                label="Code from the other computer"
                multiline
                onValueChange={props.onCodeChange}
                placeholder="Paste or type the code"
                rows={4}
                spellCheck={false}
                value={props.adding.code}
            />
            {entered.status === "failed" ? (
                <HappyAgentDeviceLinkProblem
                    failure={entered.failure}
                    step="enter"
                    {...(props.onFailureAssist
                        ? { onAssist: () => props.onFailureAssist?.("enter") ?? Promise.resolve() }
                        : {})}
                />
            ) : entered.status === "pending" ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                    <Spinner />
                    Linking… Reaching the other computer can take a few seconds.
                </p>
            ) : (
                <Note>
                    {props.unavailable ??
                        `To get one, open ${WHERE} on the other computer and choose Show a code. Spaces, line breaks and capital letters don’t matter.`}
                </Note>
            )}
        </Panel>
    );
}

/** The half in front, filling the room under the Show | Enter control. How a half ended stands in its middle. */
function Panel(props: { readonly outcome?: boolean; readonly children: ReactNode }) {
    return (
        <div
            className={
                props.outcome
                    ? "flex min-h-0 flex-1 flex-col items-center justify-center gap-3"
                    : "flex min-h-0 flex-1 flex-col gap-3"
            }
            data-outcome={props.outcome ? "" : undefined}
        >
            {props.children}
        </div>
    );
}

function Note(props: { readonly children: ReactNode }) {
    return <FieldDescription>{props.children}</FieldDescription>;
}

function clockTime(at: number): string {
    return new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(at);
}

function namesText(names: readonly string[]): string {
    if (names.length === 0) return "A computer";
    if (names.length === 1) return names[0] ?? "";
    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
