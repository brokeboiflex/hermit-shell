import { createContext } from "react";

/**
 * The surface a chat Markdown body is painted on. `plain` is the page or a
 * muted bubble; `primary` is the reader's own bubble (stock Bubble's default
 * variant, `bg-primary text-primary-foreground`), where every fill and rule
 * is drawn in the bubble's own ink instead of the muted tokens.
 */
export type MessageMarkdownSurface = "plain" | "primary";

export const MessageMarkdownSurfaceContext = createContext<MessageMarkdownSurface>("plain");

/*
 * Chat Markdown follows the typography page of the shadcn docs
 * (https://ui.shadcn.com/docs/components/base/typography) in its treatments and
 * tokens, at the sizes `messageTextLayout` lays a body out with: a change to a
 * size, a line height, a padding or a weight here is a change to that model.
 */

/**
 * Inline code: the typography page's `rounded bg-muted font-mono text-sm
 * font-semibold`, with the 5px inline padding and 18px line the model reads.
 * On the reader's own bubble the fill is its ink at a fifth.
 */
export function messageInlineCodeClass(surface: MessageMarkdownSurface): string {
    return [
        "rounded px-[5px] font-mono text-sm leading-[18px] font-semibold",
        surface === "primary" ? "bg-primary-foreground/20" : "bg-muted",
    ].join(" ");
}

/** A fence's `<code>`: 14/20 mono that never wraps, inset 9px above and below. */
export const MESSAGE_BLOCK_CODE_CLASS =
    "block px-3 py-[9px] font-mono text-sm leading-5 whitespace-pre";

/** The well a fence (or a formula KaTeX could not read) sits in. */
export function messageCodeWellClass(surface: MessageMarkdownSurface): string {
    return [
        "relative max-w-full rounded-lg",
        surface === "primary" ? "bg-primary-foreground/20" : "bg-muted",
    ].join(" ");
}
