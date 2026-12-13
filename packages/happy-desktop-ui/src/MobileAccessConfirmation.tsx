import { CheckIcon, CircleAlertIcon, MinusIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./components/ui/card";
import { FieldDescription } from "./components/ui/field";
import { Item, ItemContent, ItemGroup, ItemMedia } from "./components/ui/item";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";

export interface MobileAccessConfirmationState {
    readonly kind: "disconnect";
    readonly pending: boolean;
    readonly error?: string;
}

export interface MobileAccessConfirmationProps {
    readonly confirmation: MobileAccessConfirmationState;
    readonly "data-testid"?: string;
    /**
     * Whether Disconnect deletes this computer, and the chats it published,
     * from the Happy account. Older Happy Agents only forget their pairing, and
     * the dialog describes whichever of the two will actually happen.
     */
    readonly removesComputer?: boolean;
    onCancel(): void;
    onConfirm(): void;
}

/**
 * C-285 MobileAccessConfirmation — the destructive confirmation of Mobile
 * Access. It names what changes and what stays, in terms of what the operation
 * actually does: disconnecting removes this computer and the chats it published
 * from the Happy account, and nothing else (an older Happy Agent only forgets
 * its pairing, and says so). It never claims to revoke a phone. Presentational
 * and fully controlled; the dim cancels unless a request is in flight.
 */
export function MobileAccessConfirmation(props: MobileAccessConfirmationProps) {
    const { confirmation } = props;
    const cancel = confirmation.pending ? undefined : props.onCancel;
    const removes = props.removesComputer === true;
    return (
        <ModalOverlay onDismiss={cancel}>
            <Modal
                data-testid={props["data-testid"]}
                footer={
                    <>
                        <Button
                            disabled={confirmation.pending}
                            onClick={props.onCancel}
                            variant="ghost"
                        >
                            Cancel
                        </Button>
                        <Button
                            data-testid="mobile-access-confirm"
                            disabled={confirmation.pending}
                            onClick={props.onConfirm}
                            variant="destructive"
                        >
                            {confirmation.pending
                                ? removes
                                    ? "Removing…"
                                    : "Disconnecting…"
                                : "Disconnect"}
                        </Button>
                    </>
                }
                icon="unlink"
                onClose={cancel}
                size="medium"
                title="Disconnect this computer?"
                tone="danger"
            >
                <div className="flex flex-col gap-3">
                    {confirmation.error ? (
                        <Alert variant="destructive">
                            <CircleAlertIcon />
                            <AlertTitle>
                                {removes ? "Couldn't remove this computer" : "Could not disconnect"}
                            </AlertTitle>
                            <AlertDescription>{confirmation.error}</AlertDescription>
                        </Alert>
                    ) : null}
                    {removes ? <RemoveComputerBody /> : <DisconnectBody />}
                </div>
            </Modal>
        </ModalOverlay>
    );
}

function DisconnectBody() {
    return (
        <>
            <p className="text-sm">
                This removes this Hermit Agent&apos;s saved pairing with Happy Mobile. Phones can no
                longer start or steer its sessions until you connect again.
            </p>
            <Group
                items={[
                    "Your Happy account and every phone signed in to it",
                    "Session history already on your phones",
                    "Sessions running on this computer",
                ]}
                kind="kept"
                title="Stays as it is"
            />
            <FieldDescription>
                This does not sign out or remove any phone. To remove one phone, log out of Happy on
                that phone.
            </FieldDescription>
        </>
    );
}

function RemoveComputerBody() {
    return (
        <>
            <p className="text-sm">
                This removes this computer from your Happy account. Your phones stop showing it and
                the chats it published, and they can no longer start or steer its sessions. To use
                it from your phone again, connect this computer again.
            </p>
            <Group
                items={[
                    "This computer, on every phone signed in to your Happy account",
                    "Chats this computer published to Happy",
                ]}
                kind="removed"
                title="Removed"
            />
            <Group
                items={[
                    "Your Happy account and every phone signed in to it",
                    "Sessions and history on this computer",
                    "Other computers on your account",
                ]}
                kind="kept"
                title="Stays as it is"
            />
            <FieldDescription>
                This does not sign out or remove any phone. If this computer can&apos;t reach Happy,
                it stays linked and you can try again.
            </FieldDescription>
        </>
    );
}

/** One group of what happens: a stock Card holding an ItemGroup of consequences. */
function Group(props: {
    readonly title: string;
    readonly kind: "removed" | "kept";
    readonly items: readonly string[];
}) {
    return (
        <Card size="sm">
            <CardHeader>
                <CardTitle>{props.title}</CardTitle>
            </CardHeader>
            <CardContent>
                <ItemGroup>
                    {props.items.map((entry) => (
                        <Item key={entry} role="listitem" size="xs">
                            <ItemMedia className="mt-0.5 self-start" variant="icon">
                                {props.kind === "removed" ? <MinusIcon /> : <CheckIcon />}
                            </ItemMedia>
                            <ItemContent className="min-w-0">
                                <FieldDescription>{entry}</FieldDescription>
                            </ItemContent>
                        </Item>
                    ))}
                </ItemGroup>
            </CardContent>
        </Card>
    );
}
