import type { CSSProperties } from "react";
import { toast } from "sonner";
import { Toaster } from "./components/ui/sonner";
import { useThemeScheme } from "./ThemeScope";

export interface ToastsProps {
    /**
     * Names this region, so only toasts shown with the same `toasterId` land in
     * it, as a Blueprint specimen's do. A window's one region has none.
     */
    readonly id?: string;
}

/**
 * C-359 Toasts — where a window's toasts appear: shadcn's stock Sonner
 * `Toaster`, mounted once at the window's root inside its ThemeScope.
 *
 * The stock Toaster asks next-themes for the mode, which this app does not
 * use, so it would follow the system rather than the window. The scheme the
 * nearest ThemeScope resolved is passed instead, and the toasts' surface is
 * the theme's popover tokens, as the stock Toaster sets them. Toasts lie over
 * the window at its bottom right and move nothing beneath them.
 */
export function Toasts(props: ToastsProps) {
    const scheme = useThemeScheme();
    return <Toaster theme={scheme} {...(props.id === undefined ? {} : { id: props.id })} />;
}

/** The one thing a toast offers to do about what it says. */
export interface ToastAction {
    readonly label: string;
    onClick(): void;
}

export interface ToastErrorInput {
    /** What failed, in sentence case. */
    readonly title: string;
    /** Why, in a sentence. */
    readonly description: string;
    /** The way out, such as opening the page where it is fixed. Taking it closes the toast. */
    readonly action?: ToastAction;
    /**
     * Names the toast: another shown with the same id takes its place rather
     * than stacking beside it, and `toastDismiss` takes it away.
     */
    readonly id?: string;
    /** The `Toasts` region it appears in; the window's one region when absent. */
    readonly toasterId?: string;
}

/**
 * Sonner draws toasts in the system font and its own red; these are the
 * theme's font and the destructive Alert's colours: the destructive colour on
 * the popover surface, inside the theme's border.
 */
const ERROR_STYLE = {
    fontFamily: 'var(--font-sans, "Geist Variable", sans-serif)',
    "--error-bg": "var(--popover)",
    "--error-border": "var(--border)",
    "--error-text": "var(--destructive)",
} as CSSProperties;

/**
 * Shows an error toast. It stays until the person closes it or takes its
 * action, or its owner dismisses it, because an error is there to be acted on
 * and a timer would take it away unread.
 */
export function toastErrorShow(input: ToastErrorInput): void {
    const action = input.action;
    toast.error(input.title, {
        description: input.description,
        richColors: true,
        closeButton: true,
        duration: Number.POSITIVE_INFINITY,
        style: ERROR_STYLE,
        ...(action ? { action: { label: action.label, onClick: () => action.onClick() } } : {}),
        ...(input.id === undefined ? {} : { id: input.id }),
        ...(input.toasterId === undefined ? {} : { toasterId: input.toasterId }),
    });
}

/** Takes away the toast shown with `id`, if it is still showing. */
export function toastDismiss(id: string): void {
    toast.dismiss(id);
}
