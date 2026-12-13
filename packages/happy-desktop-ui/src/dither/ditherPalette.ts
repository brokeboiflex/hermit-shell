/** Ported from https://github.com/Boring-Software-Inc/dither-kit at
 * 1e7faee9aa252e499651e6736ed65f7a07d9a6bd. MIT per its package.json.
 * palette.ts named colors resolve through shadcn's tokens, and the status tokens
 * theme.css keeps for the meanings shadcn has no token for. */
import type { DitherColor } from "./ditherTypes";
const TOKENS: Readonly<Record<DitherColor, string>> = {
    blue: "--status-info",
    green: "--success",
    orange: "--status-warning",
    red: "--destructive",
    grey: "--muted-foreground",
};
export function ditherPalette(root: HTMLElement): Readonly<Record<DitherColor, string>> {
    const style = getComputedStyle(root);
    return {
        blue: style.getPropertyValue(TOKENS.blue).trim(),
        green: style.getPropertyValue(TOKENS.green).trim(),
        orange: style.getPropertyValue(TOKENS.orange).trim(),
        red: style.getPropertyValue(TOKENS.red).trim(),
        grey: style.getPropertyValue(TOKENS.grey).trim(),
    };
}
