import { type CSSProperties, type ReactNode } from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { ChevronRightIcon } from "lucide-react";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";

export type ResultCardProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** What kind of thing the card opens, as one 20px glyph in the leading media. */
    glyph: ReactNode;
    /** The thing's own name: a title or a file name. Truncates, never wraps. */
    title: string;
    /** A short line of facts under the title, such as type and size. */
    detail: string;
    /** Opens the thing. Absent leaves the card a plain record rather than an inert button. */
    onOpen?: () => void;
    "aria-label"?: string;
};

/**
 * Height of one card: stock Item's 1px border and `py-2.5` above and below an
 * ItemTitle (`text-sm`, `leading-snug`), ItemContent's `gap-1`, and an
 * ItemDescription line (`text-sm`, `leading-normal`). Row models that lay a
 * card out without mounting it read this.
 */
export const RESULT_CARD_HEIGHT = 2 + 2 * 10 + 14 * 1.375 + 4 + 14 * 1.5;

/**
 * C-291 ResultCard — one thing an agent produced, as a full-width stock Item
 * the reader opens: a published artifact, a presented document, any other
 * file.
 *
 * It says what the thing is and nothing of what is inside it, so it is the
 * same row whatever was produced: the kind as its media, the title, the facts
 * (type, size, or version) beneath it, and a trailing chevron when it opens.
 * An openable card is one button.
 */
export function ResultCard(props: ResultCardProps) {
    const inner = (
        <>
            <ItemMedia aria-hidden="true" data-happy-desktop-ui="result-card-glyph" variant="icon">
                {props.glyph}
            </ItemMedia>
            <ItemContent className="min-w-0" data-happy-desktop-ui="result-card-copy">
                <ItemTitle className="max-w-full" data-happy-desktop-ui="result-card-title">
                    {/* One line however long the name: the row model counts one. */}
                    <span className="truncate">{props.title}</span>
                </ItemTitle>
                <ItemDescription data-happy-desktop-ui="result-card-detail">
                    <span className="block truncate">{props.detail}</span>
                </ItemDescription>
            </ItemContent>
            {props.onOpen ? (
                <ItemActions aria-hidden="true" data-happy-desktop-ui="result-card-action">
                    <ChevronRightIcon className="size-4" />
                </ItemActions>
            ) : null}
        </>
    );
    return props.onOpen ? (
        <Item
            aria-label={props["aria-label"] ?? `Open ${props.title}`}
            className={props.className}
            data-happy-desktop-ui="result-card"
            data-testid={props["data-testid"]}
            onClick={props.onOpen}
            render={<ButtonPrimitive />}
            style={props.style}
            variant="outline"
        >
            {inner}
        </Item>
    ) : (
        <Item
            className={props.className}
            data-happy-desktop-ui="result-card"
            data-testid={props["data-testid"]}
            style={props.style}
            variant="outline"
        >
            {inner}
        </Item>
    );
}
