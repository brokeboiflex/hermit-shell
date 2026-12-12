import {
    createContext,
    use,
    useEffectEvent,
    useLayoutEffect,
    useState,
    type ComponentProps,
    type CSSProperties,
    type ReactNode,
} from "react";
import { CommandDialog } from "./components/ui/command";
import type { Dialog } from "./components/ui/dialog";
export type ModalOverlayProps = {
    /** Not applied: the overlay is the stock dialog's own layer. Kept so existing hosts type-check. */
    className?: string;
    /** Not applied: the overlay is the stock dialog's own layer. Kept so existing hosts type-check. */
    "data-testid"?: string;
    /** Not applied: the overlay is the stock dialog's own layer. Kept so existing hosts type-check. */
    style?: CSSProperties;
    children: ReactNode;
    /**
     * Called when a press lands outside the hosted dialog. Wiring it makes the
     * backdrop dismissable; omit it for surfaces that must not be closed by
     * clicking away — e.g. an editor holding unsaved work.
     */
    onDismiss?: () => void;
    /**
     * Called on Escape inside the dialog; defaults to `onDismiss`. A surface
     * that must not be lost to a stray click outside, but that the reader may
     * still close from the keyboard, wires only this.
     */
    onEscape?: () => void;
    /**
     * `center` (default) and `fill` host a Modal or Lightbox, which is a stock
     * shadcn dialog centred in the window. `top` hosts a type-ahead such as
     * the ⌘K palette in shadcn's stock CommandDialog, which hangs from the top
     * third of the window.
     */
    placement?: "center" | "top" | "fill";
    /**
     * Accepted for existing hosts; every backdrop is shadcn's stock dialog
     * overlay, which dims and blurs the window and takes the press that
     * dismisses.
     */
    backdrop?: "dim" | "soft" | "clear";
};
/**
 * What a ModalOverlayPresence tells the overlay and the card it hosts: whether
 * the surface is leaving, and how to say that it has finished leaving.
 */
export type ModalOverlayPresenceState = {
    readonly closing: boolean;
    readonly exited: () => void;
};
const ModalOverlayPresenceContext = createContext<ModalOverlayPresenceState | null>(null);
/**
 * The presence an enclosing ModalOverlayPresence gives, or null outside one. A
 * hosted card reads it to hand focus back the moment its surface starts
 * leaving rather than when the leaving is over.
 */
export function useModalOverlayPresence(): ModalOverlayPresenceState | null {
    return use(ModalOverlayPresenceContext);
}
export type ModalOverlayPresenceProps = {
    /** Whether the surface should be on screen. */
    open: boolean;
    /** The ModalOverlay, mounted while open and through its exit. */
    children: ReactNode;
};
/**
 * Keeps one ModalOverlay mounted through its exit, so the stock dialog it
 * hosts plays shadcn's own closing animation before the surface goes. While
 * `open` it renders its overlay; when `open` turns false the overlay closes its
 * dialog, and once the dialog has unmounted its content the whole surface
 * goes. Opening it again while it is still leaving reopens the very same
 * dialog.
 */
export function ModalOverlayPresence(props: ModalOverlayPresenceProps) {
    const [mounted, setMounted] = useState(props.open);
    // An opening is known during render, so the overlay mounts in the same
    // commit that opened it: its input can take focus before the first frame.
    if (props.open && !mounted) setMounted(true);
    if (!mounted) return null;
    return (
        <ModalOverlayPresenceContext
            value={{ closing: !props.open, exited: () => setMounted(false) }}
        >
            {props.children}
        </ModalOverlayPresenceContext>
    );
}

/**
 * Rendered inside a hosted dialog's content: the stock dialog unmounts its
 * content only after its closing animation, so this unmounting is the moment a
 * leaving surface is gone.
 */
function ModalOverlayExit(props: { readonly presence: ModalOverlayPresenceState }) {
    const exited = useEffectEvent(() => {
        if (props.presence.closing) props.presence.exited();
    });
    // eslint-disable-next-line happy-react/no-layout-effect -- the stock dialog unmounts its content when its exit animation ends, and that unmount is the only signal that a leaving surface is gone
    useLayoutEffect(() => () => exited(), []);
    return null;
}

/** What the stock dialog says happened when it asks to open or close. */
export type ModalOpenChangeDetails = Parameters<
    NonNullable<ComponentProps<typeof Dialog>["onOpenChange"]>
>[1];

/** How a hosted dialog answers each way it can be asked to close. */
export type ModalAnswers = {
    /** The dialog's own close button. */
    readonly close: (() => void) | undefined;
    /** A press on the backdrop, outside the dialog. */
    readonly dismiss: (() => void) | undefined;
    /** Escape. */
    readonly escape: (() => void) | undefined;
};

/**
 * A hosted dialog's `onOpenChange`. The stock dialog only reports what
 * happened and the host answers: the dialog stays open for as long as its host
 * renders it open. Escape reaches the dialog after the controls inside it have
 * seen the press, so it goes unanswered when one of them — a video's speed
 * list — kept the press for itself; a menu or a dialog above this one answers
 * its own Escape and stops it there. A press on the backdrop dismisses; a
 * right-click never does, and neither does a Control-click, the Mac's
 * right-click. The close button closes.
 */
export function modalOpenChange(answers: ModalAnswers) {
    return (open: boolean, details: ModalOpenChangeDetails): void => {
        if (open) return;
        details.cancel();
        if (details.reason === "close-press") answers.close?.();
        else if (details.reason === "outside-press") {
            if (!details.event.ctrlKey) answers.dismiss?.();
        } else if (details.reason === "escape-key") {
            const press = details.event;
            if (press.defaultPrevented || !answers.escape) return;
            // Claimed, so the window behind never closes for it too.
            press.preventDefault();
            answers.escape();
        }
    };
}

/**
 * Answers a hosted popup's `finalFocus` as it closes. Focus the host has
 * already put somewhere stays there; focus left with nowhere to be goes back
 * to `fallback`. The stock popup asks while its content is still in the
 * document, before the host has moved focus on, so the answer waits until the
 * content has gone, and the popup itself moves nothing.
 */
export function popupFinalFocus(fallback: HTMLElement | null): false {
    setTimeout(() => {
        const focused = document.activeElement;
        if (focused !== null && focused !== document.body) return;
        if (fallback?.isConnected) fallback.focus();
    }, 0);
    return false;
}

/** What a ModalOverlay hands the Modal or Lightbox it hosts. */
export type ModalOverlayHost = {
    /** Answers a press outside the dialog; undefined leaves the dialog up. */
    readonly dismiss: (() => void) | undefined;
    /** Answers Escape and the close chord; undefined leaves the dialog up. */
    readonly escape: (() => void) | undefined;
    /** False while an enclosing ModalOverlayPresence is leaving. */
    readonly open: boolean;
    /** Rendered inside the dialog's content, so a leaving surface ends with it. */
    readonly exit: ReactNode;
};
const ModalOverlayHostContext = createContext<ModalOverlayHost | null>(null);
/** The enclosing ModalOverlay's dismissal contract, or null outside one. */
export function useModalOverlayHost(): ModalOverlayHost | null {
    return use(ModalOverlayHostContext);
}

/**
 * C-058 ModalOverlay — says how the stock shadcn dialog it hosts may be
 * dismissed. It draws nothing of its own: the hosted Modal or Lightbox is a
 * stock Dialog (or AlertDialog), with shadcn's own overlay, portal, focus trap,
 * and animations; the overlay only tells it what a press outside and Escape
 * do. `top` hosts a type-ahead in shadcn's stock CommandDialog instead.
 */
export function ModalOverlay(props: ModalOverlayProps) {
    const presence = use(ModalOverlayPresenceContext);
    const open = presence?.closing !== true;
    const exit = presence ? <ModalOverlayExit presence={presence} /> : null;
    if (props.placement === "top") {
        return (
            <CommandDialog
                onOpenChange={modalOpenChange({
                    close: undefined,
                    dismiss: props.onDismiss,
                    escape: props.onEscape ?? props.onDismiss,
                })}
                open={open}
            >
                {props.children}
                {exit}
            </CommandDialog>
        );
    }
    return (
        <ModalOverlayHostContext
            value={{
                dismiss: props.onDismiss,
                escape: props.onEscape ?? props.onDismiss,
                open,
                exit,
            }}
        >
            {props.children}
        </ModalOverlayHostContext>
    );
}
