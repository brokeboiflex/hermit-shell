import { useRef, useState, type ReactElement } from "react";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "./components/ui/alert-dialog";
import { Button } from "./components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "./components/ui/dialog";
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "./components/ui/popover";
import { modalOpenChange, popupFinalFocus, useModalOverlayHost } from "./ModalOverlay";

export type ConfirmPopoverTone = "default" | "danger" | "warning";

export type ConfirmPopoverProps = {
    /**
     * The control the question is asked beside, a native button: it becomes
     * the popover's trigger. Without one, the question is asked as a dialog in
     * the middle of the window instead.
     */
    children?: ReactElement;
    "data-testid"?: string;
    /**
     * Whether the question is being asked. Defaults to true, for a host that
     * mounts the popover only while it asks.
     */
    open?: boolean;
    /** The question, in a few words. */
    title: string;
    /** What confirming does, when the title alone does not say it. */
    message?: string;
    /** Names the act itself, such as "Stop subagents", never a bare "OK". */
    confirmLabel: string;
    cancelLabel?: string;
    /**
     * `danger` gives the confirming action shadcn's destructive button; the
     * other tones its default button.
     */
    tone?: ConfirmPopoverTone;
    /**
     * Which action takes focus when the question opens. `cancel` (the default)
     * keeps a stray Enter harmless; `confirm` makes Enter the answer, for a
     * question the person asked for with a keystroke and expects to say yes to.
     */
    initialFocus?: "cancel" | "confirm";
    /**
     * Cancel, Escape, or a press outside the popover. An alert dialog ignores a
     * press outside; a hosting ModalOverlay's `onDismiss` answers it instead.
     */
    onCancel: () => void;
    onConfirm: () => void;
};

/**
 * C-310 ConfirmPopover — a small question asked in place, beside the control
 * that raised it, instead of over the whole window: a stock shadcn Popover
 * anchored to its child, with the popover header (title over a muted
 * description) and two small buttons. A question with no control to hang off
 * is a stock shadcn AlertDialog; inside a ModalOverlay whose `onDismiss` lets
 * a press outside put it away, it is a stock Dialog instead, because Base UI's
 * AlertDialog never closes for a press outside.
 *
 * The child is the popover's trigger, so pressing it again while the question
 * is up does not count as a press outside. Escape, a press anywhere else, or
 * focus moving out of the popover cancel, as any stock Popover dismisses. The
 * host moves focus on after an answer; focus it leaves with nowhere to be goes
 * back to the trigger (or, for a dialog, to what had it when the question was
 * asked).
 */
export function ConfirmPopover(props: ConfirmPopoverProps) {
    // The control that had focus when the question was first asked.
    const [invoker] = useState(() =>
        document.activeElement instanceof HTMLElement ? document.activeElement : null,
    );
    const triggerRef = useRef<HTMLButtonElement>(null);
    const cancelRef = useRef<HTMLButtonElement>(null);
    const confirmRef = useRef<HTMLButtonElement>(null);
    // A ModalOverlay hosting the question says whether a press outside puts it
    // away, and closes it while a ModalOverlayPresence around it is leaving.
    const overlay = useModalOverlayHost();
    const open = (props.open ?? true) && overlay?.open !== false;
    const initialFocus = props.initialFocus === "confirm" ? confirmRef : cancelRef;
    const cancelLabel = props.cancelLabel ?? "Cancel";
    const confirmVariant = props.tone === "danger" ? "destructive" : "default";
    /*
     * Set while an action reports its answer: the host answers by moving focus
     * on (to the draft, say), which the popover hears as focus leaving it a
     * moment later, once the press is over; that dismissal is the answer just
     * given, not a second one.
     */
    const answering = useRef(false);
    const answer = (report: () => void): void => {
        answering.current = true;
        try {
            report();
        } finally {
            queueMicrotask(() => {
                answering.current = false;
            });
        }
    };
    // A question already put away has nothing left to cancel.
    const openChange = (next: boolean): void => {
        if (!next && open && !answering.current) props.onCancel();
    };
    if (props.children === undefined && overlay?.dismiss !== undefined) {
        return (
            <Dialog
                onOpenChange={modalOpenChange({
                    close: props.onCancel,
                    dismiss: overlay.dismiss,
                    escape: props.onCancel,
                })}
                open={open}
            >
                <DialogContent
                    data-happy-desktop-ui="confirm-popover"
                    data-testid={props["data-testid"]}
                    // As for the alert dialog below.
                    finalFocus={() => popupFinalFocus(invoker)}
                    initialFocus={initialFocus}
                    showCloseButton={false}
                >
                    <DialogHeader>
                        <DialogTitle>{props.title}</DialogTitle>
                        {props.message === undefined ? null : (
                            <DialogDescription>{props.message}</DialogDescription>
                        )}
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose
                            data-action="cancel"
                            ref={cancelRef}
                            render={<Button variant="outline" />}
                        >
                            {cancelLabel}
                        </DialogClose>
                        {/* The host answers by closing the question. */}
                        <Button
                            data-action="confirm"
                            onClick={() => props.onConfirm()}
                            ref={confirmRef}
                            variant={confirmVariant}
                        >
                            {props.confirmLabel}
                        </Button>
                    </DialogFooter>
                    {overlay.exit}
                </DialogContent>
            </Dialog>
        );
    }
    if (props.children === undefined) {
        return (
            <AlertDialog onOpenChange={openChange} open={open}>
                <AlertDialogContent
                    data-happy-desktop-ui="confirm-popover"
                    data-testid={props["data-testid"]}
                    // The host answers by moving focus where the person is
                    // going; only focus left with nowhere to be goes back to
                    // what had it when the question was asked.
                    finalFocus={() => popupFinalFocus(invoker)}
                    initialFocus={initialFocus}
                    size="sm"
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle>{props.title}</AlertDialogTitle>
                        {props.message === undefined ? null : (
                            <AlertDialogDescription>{props.message}</AlertDialogDescription>
                        )}
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel data-action="cancel" ref={cancelRef}>
                            {cancelLabel}
                        </AlertDialogCancel>
                        {/* The host answers by closing the question. */}
                        <AlertDialogAction
                            data-action="confirm"
                            onClick={() => props.onConfirm()}
                            ref={confirmRef}
                            variant={confirmVariant}
                        >
                            {props.confirmLabel}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                    {overlay?.exit}
                </AlertDialogContent>
            </AlertDialog>
        );
    }
    return (
        // Focus stays in the question while it is open; a press outside still
        // answers it, as Cancel.
        <Popover modal="trap-focus" onOpenChange={openChange} open={open}>
            <PopoverTrigger ref={triggerRef} render={props.children} />
            <PopoverContent
                align="end"
                data-happy-desktop-ui="confirm-popover"
                data-testid={props["data-testid"]}
                // With focus still unclaimed, it goes back to the trigger.
                finalFocus={() => popupFinalFocus(triggerRef.current)}
                initialFocus={initialFocus}
                onKeyDown={(event) => {
                    if (event.key !== "Tab") return;
                    event.preventDefault();
                    const target =
                        document.activeElement === cancelRef.current
                            ? confirmRef.current
                            : cancelRef.current;
                    target?.focus();
                }}
                side="top"
            >
                <PopoverHeader>
                    <PopoverTitle>{props.title}</PopoverTitle>
                    {props.message === undefined ? null : (
                        <PopoverDescription>{props.message}</PopoverDescription>
                    )}
                </PopoverHeader>
                <div className="flex justify-end gap-2">
                    <Button
                        data-action="cancel"
                        onClick={() => answer(props.onCancel)}
                        ref={cancelRef}
                        size="sm"
                        variant="outline"
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        data-action="confirm"
                        onClick={() => answer(props.onConfirm)}
                        ref={confirmRef}
                        size="sm"
                        variant={confirmVariant}
                    >
                        {props.confirmLabel}
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    );
}
