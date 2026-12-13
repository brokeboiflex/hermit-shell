import { XIcon } from "lucide-react";
import { AttachmentAction, AttachmentActions } from "./components/ui/attachment";

export type ComposerAttachmentRemoveButtonProps = {
    name: string;
    onRemove: () => void;
};

/**
 * The remove action of one composer attachment: the stock AttachmentAction (a
 * ghost icon button) in its AttachmentActions slot, as shadcn's attachment
 * example removes a file.
 */
export function ComposerAttachmentRemoveButton(props: ComposerAttachmentRemoveButtonProps) {
    return (
        <AttachmentActions>
            <AttachmentAction
                aria-label={`Remove ${props.name}`}
                data-happy-desktop-ui="composer-attachment-remove"
                onClick={props.onRemove}
            >
                <XIcon />
            </AttachmentAction>
        </AttachmentActions>
    );
}
