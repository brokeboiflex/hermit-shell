import { useContext } from "react";
import { cn } from "./lib/utils";
import { mathFormulaClassName, mathFormulaRender } from "./mathFormulaRender";
import {
    MESSAGE_BLOCK_CODE_CLASS,
    MessageMarkdownSurfaceContext,
    messageInlineCodeClass,
} from "./messageMarkdownStyle";

export type MathFormulaProps = {
    /** TeX source, without its `$`/`\(`/`\[` delimiters. */
    source: string;
    /** Display style on its own line, or inline in running text. */
    display: boolean;
};

/** KaTeX could not read it: a soft wavy underline in the destructive colour. */
const FAILED_CLASS =
    "underline decoration-destructive decoration-wavy decoration-1 underline-offset-3 [text-decoration-skip-ink:none]";

/**
 * One TeX formula, typeset by KaTeX.
 *
 * KaTeX's markup is generated from the source with `trust` off, so it carries
 * no links, scripts, or arbitrary HTML and is inserted as is. Ink takes the
 * surrounding text colour, so a formula follows the theme and an own bubble's
 * text. A formula KaTeX cannot parse shows its source as the body's own code
 * (inline code in a line, a fence's code on a line of its own) with a soft
 * wavy underline, and the parser's reason on hover; it never throws.
 *
 * A display formula never wraps. Its host decides how it scrolls when it is
 * wider than the measure.
 */
export function MathFormula(props: MathFormulaProps) {
    const surface = useContext(MessageMarkdownSurfaceContext);
    const rendered = mathFormulaRender(props.source, props.display);
    if (rendered.kind === "failed") {
        return props.display ? (
            <pre className="m-0">
                <code
                    className={cn(MESSAGE_BLOCK_CODE_CLASS, FAILED_CLASS)}
                    data-happy-desktop-ui="math-formula-error"
                    title={rendered.message}
                >
                    {props.source}
                </code>
            </pre>
        ) : (
            <code
                className={cn(messageInlineCodeClass(surface), FAILED_CLASS)}
                data-happy-desktop-ui="math-formula-error"
                title={rendered.message}
            >
                {props.source}
            </code>
        );
    }
    const markup = { __html: rendered.html };
    return props.display ? (
        <div
            className={mathFormulaClassName(true)}
            dangerouslySetInnerHTML={markup}
            data-happy-desktop-ui="math-formula"
        />
    ) : (
        <span
            className={mathFormulaClassName(false)}
            dangerouslySetInnerHTML={markup}
            data-happy-desktop-ui="math-formula"
        />
    );
}
