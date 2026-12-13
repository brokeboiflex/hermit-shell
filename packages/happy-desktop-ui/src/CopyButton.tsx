import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "./components/ui/button";
import { Icon } from "./Icon";

export interface CopyButtonProps {
    /** Layout placement only (margin, alignment, position). */
    readonly className?: string;
    readonly "data-happy-desktop-ui"?: string;
    readonly "data-testid"?: string;
    /** What the button offers to copy, for example "Copy command". */
    readonly label: string;
    /**
     * Written beside the glyph, for a copy action that is the whole control
     * rather than a quiet affordance on a row that already says what it holds.
     */
    readonly caption?: string;
    /** Said instead of the caption for the moment after a copy lands. */
    readonly copiedCaption?: string;
    /** Layout placement only (margin, position). */
    readonly style?: CSSProperties;
    /**
     * Exact text handed to the clipboard, read lazily when deriving it is
     * expensive, or awaited when it has to be produced first, such as the path
     * of a file written on the click.
     */
    readonly text: string | (() => string | Promise<string>);
    /** Told once the clipboard has taken the text; never told what the text was. */
    readonly onCopy?: () => void;
    /** Draws the glyph instead of the house copy and check icons, for a surface with its own set. */
    readonly glyph?: (copied: boolean) => ReactNode;
}

/** How long the copied check stays before the button offers the copy again. */
const COPIED_MS = 1_600;

/**
 * CopyButton — a clipboard action on shadcn/ui's stock ghost Button: `icon-xs`
 * for the bare glyph, `sm` with a leading glyph when it names itself. It
 * confirms itself with a check for a moment, so a reader knows the copy landed
 * without a toast interrupting the surface.
 */
export function CopyButton(props: CopyButtonProps) {
    const [copied, setCopied] = useState(false);
    const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const copy = async () => {
        try {
            const text = typeof props.text === "function" ? await props.text() : props.text;
            await navigator.clipboard.writeText(text);
            setCopied(true);
            props.onCopy?.();
            if (copiedTimer.current !== undefined) clearTimeout(copiedTimer.current);
            copiedTimer.current = setTimeout(() => {
                copiedTimer.current = undefined;
                setCopied(false);
            }, COPIED_MS);
        } catch {
            // The browser owns clipboard permission; keep the action retryable.
        }
    };
    const captioned = props.caption !== undefined;
    return (
        <Button
            aria-label={copied ? "Copied" : props.label}
            className={props.className}
            data-captioned={captioned ? "" : undefined}
            data-copied={copied ? "" : undefined}
            data-happy-desktop-ui={props["data-happy-desktop-ui"] ?? "copy-button"}
            data-testid={props["data-testid"]}
            onClick={(event) => {
                // The line often sits inside a row that opens a detail surface.
                event.stopPropagation();
                void copy();
            }}
            size={captioned ? "sm" : "icon-xs"}
            style={props.style}
            title={copied ? "Copied" : props.label}
            type="button"
            variant="ghost"
        >
            {props.glyph ? (
                props.glyph(copied)
            ) : (
                <Icon
                    data-icon={captioned ? "inline-start" : undefined}
                    name={copied ? "check" : "copy"}
                />
            )}
            {captioned ? (
                <span aria-atomic="true" aria-live="polite">
                    {copied ? (props.copiedCaption ?? props.caption) : props.caption}
                </span>
            ) : null}
        </Button>
    );
}
