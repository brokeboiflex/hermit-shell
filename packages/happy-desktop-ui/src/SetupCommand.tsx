import { CheckIcon, CopyIcon } from "lucide-react";
import { useRef, useState } from "react";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
    InputGroupText,
} from "./components/ui/input-group";

export interface SetupCommandProps {
    /** Exactly what the reader is meant to run, copied verbatim. */
    readonly command: string;
    /** Names this particular command for assistive technology. */
    readonly label: string;
    readonly "data-testid"?: string;
    /** Told when the command has been copied. */
    readonly onCopy?: () => void;
}

/** How long the copied check stays before the button offers the copy again. */
const COPIED_MS = 1_600;

/**
 * Copies `text` and holds a "copied" flag for a moment, so the button can
 * confirm the copy landed without a toast. Told `onCopy` once the clipboard
 * has taken it; a refused clipboard leaves the action retryable.
 */
function useSetupCopy(text: string, onCopy?: () => void) {
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const copy = () => {
        navigator.clipboard.writeText(text).then(
            () => {
                setCopied(true);
                onCopy?.();
                if (timer.current !== undefined) clearTimeout(timer.current);
                timer.current = setTimeout(() => {
                    timer.current = undefined;
                    setCopied(false);
                }, COPIED_MS);
            },
            () => undefined,
        );
    };
    return { copied, copy };
}

/**
 * C-284 SetupCommand — one shell command to run, as the input group's
 * read-only copy field: a `$` prompt, the command in the monospace face, and
 * the copy button at the end.
 *
 * The command never wraps: a shell line broken across two rows reads as two
 * commands, so a long one scrolls inside the field. It stays focusable and
 * selectable, because a command nobody can take is worse than no command.
 *
 * Props only: which command belongs on a screen is the flow's business.
 */
export function SetupCommand(props: SetupCommandProps) {
    const { copied, copy } = useSetupCopy(props.command, props.onCopy);
    return (
        <InputGroup data-happy-desktop-ui="setup-command" data-testid={props["data-testid"]}>
            <InputGroupAddon>
                <InputGroupText aria-hidden="true" className="font-mono">
                    $
                </InputGroupText>
            </InputGroupAddon>
            <InputGroupInput
                aria-label={props.label}
                className="font-mono"
                data-happy-desktop-ui="setup-command-text"
                readOnly
                // Hovering still reads the whole of a command the field clips.
                title={props.command}
                value={props.command}
            />
            <InputGroupAddon align="inline-end">
                <InputGroupButton
                    aria-label={copied ? "Copied" : `Copy ${props.label}`}
                    data-happy-desktop-ui="setup-command-copy"
                    onClick={copy}
                    size="icon-xs"
                    title={copied ? "Copied" : `Copy ${props.label}`}
                >
                    {copied ? <CheckIcon /> : <CopyIcon />}
                </InputGroupButton>
            </InputGroupAddon>
        </InputGroup>
    );
}
