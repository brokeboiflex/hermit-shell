import { MobileAccessConfirmation } from "../../src/MobileAccessConfirmation";
import { ComponentPage, Specimen } from "../kit";
import { DialogTrigger } from "../specimenDialog";

export const componentNumber = "C-285";

export function MobileAccessConfirmationPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The destructive confirmation of Mobile Access. It names what changes and what stays in terms of what the operation actually does, and never claims to revoke a phone or delete a computer it cannot name. Each trigger opens one state in the stock dialog, which shadcn draws over the whole window."
            title="MobileAccessConfirmation"
        >
            <Specimen
                detail="480px · Hermit Agent before 0.4.84 · removes only this Hermit Agent's pairing · phones stay"
                label="Disconnect"
                number="01"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <MobileAccessConfirmation
                            confirmation={{ kind: "disconnect", pending: false }}
                            onCancel={close}
                            onConfirm={close}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · request in flight · dim and Cancel inert"
                label="Disconnecting"
                number="02"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <MobileAccessConfirmation
                            confirmation={{ kind: "disconnect", pending: true }}
                            onCancel={close}
                            onConfirm={close}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · refused disconnect keeps the dialog open with the reason"
                label="Disconnect failed"
                number="03"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <MobileAccessConfirmation
                            confirmation={{
                                kind: "disconnect",
                                pending: false,
                                error: "Hermit Agent did not answer within 10 seconds.",
                            }}
                            onCancel={close}
                            onConfirm={close}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · Hermit Agent 0.4.84+ · removes this computer and its published chats"
                label="Remove this computer"
                number="03a"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <MobileAccessConfirmation
                            confirmation={{ kind: "disconnect", pending: false }}
                            removesComputer
                            onCancel={close}
                            onConfirm={close}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · removal in flight · Removing…"
                label="Removing this computer"
                number="03b"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <MobileAccessConfirmation
                            confirmation={{ kind: "disconnect", pending: true }}
                            removesComputer
                            onCancel={close}
                            onConfirm={close}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · Hermit could not confirm the removal · confirm retries"
                label="Removal refused"
                number="03c"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <MobileAccessConfirmation
                            confirmation={{
                                kind: "disconnect",
                                pending: false,
                                error: "Hermit Agent couldn't remove this computer from Happy Mobile. Check your internet connection and try again. This computer stays linked until it is removed.",
                            }}
                            removesComputer
                            onCancel={close}
                            onConfirm={close}
                        />
                    )}
                </DialogTrigger>
            </Specimen>
        </ComponentPage>
    );
}
