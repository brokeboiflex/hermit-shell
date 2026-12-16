import { createContext, use, type CSSProperties, type ReactNode } from "react";
import { Button } from "./components/ui/button";
import { Icon } from "./Icon";
import { cn } from "./lib/utils";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { ScrollArea } from "./Scrollbar";

/**
 * Internal Blueprint-only context that switches `HarnessDialogFrame` from a
 * portaled `ModalOverlay` + `Modal` to an in-container dialog overlay so
 * multiple light and dark full-screen specimens can coexist on one page.
 * Production callers never provide this context and always render stock modals.
 */
export const HarnessDialogContainedContext = createContext(false);

export type HarnessDialogFrameProps = {
    readonly title: string;
    readonly children: ReactNode;
    readonly footer?: ReactNode;
    readonly onClose?: () => void;
    readonly onDismiss?: () => void;
    readonly className?: string;
    readonly style?: CSSProperties;
    readonly "data-testid"?: string;
};

/**
 * Shared medium-sized modal shell for harness dialogs. Defaults to stock
 * `ModalOverlay` + `Modal`; when rendered inside `HarnessDialogContainedContext`,
 * mirrors the exact stock dialog geometry and dismissal behavior within its
 * positioned container for Blueprint captures.
 */
export function HarnessDialogFrame(props: HarnessDialogFrameProps) {
    const contained = use(HarnessDialogContainedContext);

    if (contained) {
        return (
            <div
                className="absolute inset-0 z-50 flex items-center justify-center bg-[color-mix(in_srgb,var(--overlay-backdrop)_28%,transparent)] p-4"
                data-happy-desktop-ui="harness-dialog-contained-overlay"
                onClick={(event) => {
                    if (event.target === event.currentTarget) {
                        props.onDismiss?.();
                    }
                }}
                onKeyDown={(event) => {
                    if (
                        event.key === "Escape" &&
                        !event.defaultPrevented &&
                        props.onDismiss !== undefined
                    ) {
                        event.preventDefault();
                        props.onDismiss();
                    }
                }}
            >
                <div
                    aria-label={props.title}
                    aria-modal="true"
                    className={cn(
                        "relative flex max-h-[calc(100%-2rem)] w-full max-w-lg flex-col gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10",
                        props.className,
                    )}
                    data-happy-desktop-ui="modal"
                    data-testid={props["data-testid"]}
                    role="dialog"
                    style={props.style}
                    tabIndex={-1}
                >
                    <div className="flex flex-none flex-col gap-2 pr-8">
                        <div className="font-heading text-base leading-none font-medium">
                            {props.title}
                        </div>
                    </div>
                    {props.onClose === undefined ? null : (
                        <Button
                            aria-label="Close"
                            className="absolute top-2 right-2"
                            onClick={props.onClose}
                            size="icon-sm"
                            type="button"
                            variant="ghost"
                        >
                            <Icon name="close" />
                        </Button>
                    )}
                    <ScrollArea className="-mx-4 min-h-0 max-h-[calc(100vh-12rem)] flex-[0_1_auto]">
                        <div className="px-4">{props.children}</div>
                    </ScrollArea>
                    {props.footer === undefined ? null : (
                        <div className="-mx-4 -mb-4 flex flex-none flex-col-reverse gap-2 rounded-b-xl border-t bg-muted/50 p-4 sm:flex-row sm:justify-end">
                            {props.footer}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <ModalOverlay onDismiss={props.onDismiss}>
            <Modal
                className={props.className}
                data-testid={props["data-testid"]}
                footer={props.footer}
                onClose={props.onClose}
                size="medium"
                style={props.style}
                title={props.title}
            >
                {props.children}
            </Modal>
        </ModalOverlay>
    );
}
