import {
    CodeBlock,
    CodeBlockActions,
    CodeBlockContent,
    CodeBlockCopyButton,
    CodeBlockHeader,
    CodeBlockTitle,
} from "./components/ui/code-block";

export interface SetupPromptProps {
    /** Exactly what the reader is meant to paste into another assistant, copied verbatim. */
    readonly prompt: string;
    /** A short visible excerpt; copying always includes the complete prompt above. */
    readonly preview?: string;
    /** Names this particular prompt, for example "diagnostic details". */
    readonly label: string;
    readonly "data-testid"?: string;
    /** Told when the prompt has been copied. */
    readonly onCopy?: () => void;
}

/**
 * C-306 SetupPrompt — one paragraph meant to be handed to another assistant.
 *
 * The code-block example's bounded-height block: a header naming the prompt
 * with the copy button that takes the whole of it, and the text under it,
 * wrapped and selectable, scrolling inside its frame past a readable height so
 * a long diagnostic never pushes the page's action out of the window.
 *
 * Props only: what the prompt says is the flow's business.
 */
export function SetupPrompt(props: SetupPromptProps) {
    const title = props.label.charAt(0).toUpperCase() + props.label.slice(1);
    return (
        <CodeBlock data-happy-desktop-ui="setup-prompt" data-testid={props["data-testid"]}>
            <CodeBlockHeader>
                <CodeBlockTitle>{title}</CodeBlockTitle>
                <CodeBlockActions>
                    <CodeBlockCopyButton
                        data-happy-desktop-ui="setup-prompt-copy"
                        onClick={() => props.onCopy?.()}
                        value={props.prompt}
                    />
                </CodeBlockActions>
            </CodeBlockHeader>
            <CodeBlockContent
                aria-label={props.label}
                className="max-h-48 scroll-fade-y"
                data-happy-desktop-ui="setup-prompt-text"
                wrap
            >
                {props.preview ?? props.prompt}
            </CodeBlockContent>
        </CodeBlock>
    );
}
