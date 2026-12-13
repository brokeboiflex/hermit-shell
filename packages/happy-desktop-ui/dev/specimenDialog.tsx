import { useState, type ReactNode } from "react";
import { Button } from "../src/components/ui/button";

/*
 * How a Blueprint page shows a dialog state. A stock Dialog (and AlertDialog)
 * portals into the document and covers the whole window, so a page that
 * mounted every dialog state at once stacked them all over itself, dimmed the
 * page under one overlay per state, and left each specimen frame empty. Each
 * state here opens from an outline trigger instead, as the shadcn dialog docs'
 * demo opens its dialog, one at a time and over the whole window.
 */

/** One dialog state, mounted while its outline trigger has it open. */
export function DialogTrigger(props: {
    /** The trigger's words. Defaults to "Open dialog". */
    readonly label?: string;
    /** Draws the open state; `close` is what every way of dismissing it calls. */
    readonly children: (close: () => void) => ReactNode;
}) {
    const [open, openSet] = useState(false);
    return (
        <>
            <Button onClick={() => openSet(true)} variant="outline">
                {props.label ?? "Open dialog"}
            </Button>
            {open ? props.children(() => openSet(false)) : null}
        </>
    );
}

/**
 * A screen whose state includes a dialog: the screen sits in a window-sized
 * frame with its dialog closed, and the outline trigger above the frame opens
 * the dialog over the whole window. Each opening and each closing draws the
 * screen afresh, so a screen that holds its own dialog state (an
 * `initial…Open` prop) opens again on every press.
 */
export function DialogScreen(props: {
    readonly label?: string;
    readonly window: { readonly width: number; readonly height: number };
    /** Draws the screen, with its dialog when `open`. */
    readonly children: (open: boolean, close: () => void) => ReactNode;
}) {
    const [opening, openingSet] = useState(0);
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: "16px",
            }}
        >
            <Button onClick={() => openingSet(opening + 1)} variant="outline">
                {props.label ?? "Open dialog"}
            </Button>
            {/* The full-screen specimens' own viewport, sized to the window, so
                the screen fills it as it fills theirs. */}
            <div
                className="full-screen-viewport"
                key={opening}
                style={{
                    width: `${props.window.width}px`,
                    minWidth: `${props.window.width}px`,
                    height: `${props.window.height}px`,
                    minHeight: `${props.window.height}px`,
                    background: "var(--background)",
                }}
            >
                {props.children(opening > 0, () => openingSet(0))}
            </div>
        </div>
    );
}
