import { useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { partitionComponentProps } from "./componentProps";
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
} from "./components/ui/alert-dialog";
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "./components/ui/dialog";
import { Icon, type IconName } from "./Icon";
import { CLOSE_SHORTCUT, commandShortcutMatches } from "./keyboardShortcut";
import { modalOpenChange, popupFinalFocus, useModalOverlayHost } from "./ModalOverlay";
import { ScrollArea } from "./Scrollbar";
export type ModalSize = "small" | "medium" | "large";
export type ModalTone = "default" | "danger";
export type ModalProps = {
    /** Placement only (margins, self-alignment); the dialog keeps shadcn's look. */
    className?: string;
    /** Not shown: the stock close button reads "Close". */
    closeLabel?: string;
    "data-testid"?: string;
    /** Placement only, like `className`. */
    style?: CSSProperties;
    title: string;
    children: ReactNode;
    footer?: ReactNode;
    onClose?: () => void;
    /** The dialog's maximum width. A `danger` dialog keeps the alert dialog's own width. */
    size?: ModalSize;
    /**
     * `danger` asks for a confirmation of something destructive, as shadcn's
     * AlertDialog: no close button, and a press outside never dismisses it.
     */
    tone?: ModalTone;
    /** Shown in the alert dialog's media slot; a `default` dialog has none. */
    icon?: IconName;
};

/*
 * shadcn's dialog is `sm:max-w-sm` by default; the larger sizes widen it the
 * way shadcn's own examples do.
 */
const DIALOG_WIDTH: Record<ModalSize, string | undefined> = {
    small: undefined,
    medium: "sm:max-w-lg",
    large: "sm:max-w-2xl",
};

/** The control that had focus when a dialog opened, to hand focus back to. */
function focusedElement(): HTMLElement | null {
    return document.activeElement instanceof HTMLElement ? document.activeElement : null;
}

/**
 * C-028 Modal — a stock shadcn Dialog: header with the title, a body that
 * scrolls once it is taller than the window allows, and the footer's actions
 * on the dialog footer. A `danger` modal is a stock AlertDialog, with the icon
 * in its media slot.
 *
 * It is open while it is mounted. Inside a ModalOverlay, the overlay says what
 * a press outside and Escape do; on its own, both close it as `onClose` does.
 * Escape is answered after the controls inside have seen it, so one that keeps
 * Escape for itself still can. The close chord (⌘W) closes it as Escape does,
 * so the window behind never sees that press. When it closes, focus goes back
 * to the control that had it when the dialog opened.
 */
export function Modal(props: ModalProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "closeLabel",
        "style",
        "title",
        "children",
        "footer",
        "onClose",
        "size",
        "tone",
        "icon",
    ]);
    const overlay = useModalOverlayHost();
    const [invoker] = useState(focusedElement);
    const escape = overlay ? overlay.escape : local.onClose;
    const open = overlay?.open ?? true;
    const openChange = modalOpenChange({
        close: local.onClose,
        // A press outside dismisses only where the host says so.
        dismiss: overlay ? overlay.dismiss : local.onClose,
        escape,
    });
    const contentProps = {
        ...rest,
        className: local.className,
        "data-happy-desktop-ui": "modal",
        // Focus the host has already put somewhere stays there; focus left
        // with nowhere to be goes back to the control that opened the dialog.
        finalFocus: () => popupFinalFocus(invoker),
        onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
            if (!escape || !commandShortcutMatches(event.nativeEvent, CLOSE_SHORTCUT)) return;
            event.preventDefault();
            escape();
        },
        style: local.style,
    };
    const body = (
        <ScrollArea className="-mx-4 max-h-[calc(100vh-12rem)]">
            <div className="px-4">{local.children}</div>
        </ScrollArea>
    );
    if (local.tone === "danger") {
        return (
            <AlertDialog onOpenChange={openChange} open={open}>
                {/* Focus starts on the first control, as it does in a Dialog. */}
                <AlertDialogContent {...contentProps}>
                    <AlertDialogHeader>
                        {local.icon ? (
                            <AlertDialogMedia>
                                <Icon name={local.icon} />
                            </AlertDialogMedia>
                        ) : null}
                        <AlertDialogTitle>{local.title}</AlertDialogTitle>
                    </AlertDialogHeader>
                    {body}
                    {local.footer ? <AlertDialogFooter>{local.footer}</AlertDialogFooter> : null}
                    {overlay?.exit}
                </AlertDialogContent>
            </AlertDialog>
        );
    }
    return (
        <Dialog onOpenChange={openChange} open={open}>
            <DialogContent
                {...contentProps}
                className={[DIALOG_WIDTH[local.size ?? "medium"], local.className]
                    .filter(Boolean)
                    .join(" ")}
                showCloseButton={local.onClose !== undefined}
            >
                <DialogHeader>
                    <DialogTitle>{local.title}</DialogTitle>
                </DialogHeader>
                {body}
                {local.footer ? <DialogFooter>{local.footer}</DialogFooter> : null}
                {overlay?.exit}
            </DialogContent>
        </Dialog>
    );
}
