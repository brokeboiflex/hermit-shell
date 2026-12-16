/**
 * Minimal shadow-DOM scrollbar styling for Pierre's internal `[data-code]`
 * horizontal scrollport. Shadow roots do not inherit page styles, so Pierre's
 * code columns style their horizontal bar directly against shadcn's `--border`
 * and `--muted-foreground` tokens while honoring `--happy-scrollbar-rest-percent`
 * inherited across the shadow boundary (`0%` in Automatic mode, `100%` in Always).
 */
const PIERRE_SCROLLBAR_CSS = `
    [data-code]::-webkit-scrollbar {
        width: 10px;
        height: 10px;
        background: transparent;
    }
    [data-code]::-webkit-scrollbar-track,
    [data-code]::-webkit-scrollbar-corner {
        background: transparent;
    }
    [data-code]::-webkit-scrollbar-button {
        display: none;
        width: 0;
        height: 0;
    }
    [data-code]::-webkit-scrollbar-thumb {
        background-color: color-mix(in srgb, var(--border) var(--happy-scrollbar-rest-percent, 0%), transparent);
        background-clip: padding-box;
        border: 2px solid transparent;
        border-radius: 9999px;
    }
    [data-code]:hover::-webkit-scrollbar-thumb,
    [data-code]:focus-visible::-webkit-scrollbar-thumb {
        background-color: var(--border);
    }
    [data-code]:hover::-webkit-scrollbar-thumb:hover,
    [data-code]::-webkit-scrollbar-thumb:active {
        background-color: var(--muted-foreground);
    }
    @supports not selector(::-webkit-scrollbar) {
        [data-code] {
            scrollbar-color: color-mix(in srgb, var(--border) var(--happy-scrollbar-rest-percent, 0%), transparent) transparent;
            scrollbar-width: thin;
        }
        [data-code]:hover,
        [data-code]:focus-visible {
            scrollbar-color: var(--border) transparent;
        }
    }
`;

/**
 * The correction Pierre Diffs' shadow-DOM stylesheet needs wherever Happy owns
 * the scrollport around it — the working-tree diff and the file viewer's source
 * face. Both hand the renderer a whole pane and scroll it from outside, so both
 * need the same things, written once here rather than drifting apart.
 *
 * Pierre reserves a classic scrollbar gutter inside every code column. On a pane
 * whose vertical scrollport belongs to Happy, that gutter is only an unpainted
 * lane down the right of every row: an addition's green and a deletion's red
 * stop short of the edge, and the lane comes and goes with the file's length, so
 * the same code sits at different coordinates depending on how much of it there
 * is. Releasing it lets each row reach the pane edge.
 *
 * The horizontal scrollport inside each code column is Pierre's own, and a
 * shadow root does not inherit the page's rules, so minimal horizontal bar
 * rules are carried inline. Pierre layers its own rules beneath `unsafe`, so
 * these plain selectors win over its `[data-code]` thumb.
 */
export const PIERRE_PANE_CSS = `
    [data-code] {
        padding-bottom: var(--diffs-gap-block, var(--diffs-gap-fallback));
        scrollbar-gutter: auto;
    }
    [data-code]:last-of-type [data-line],
    [data-code]:last-of-type [data-no-newline] {
        padding-inline-end: var(--happy-code-trailing-clearance, 1ch);
    }
${PIERRE_SCROLLBAR_CSS}
`;

/**
 * What a diff header stops drawing once Happy draws the name itself.
 *
 * The renderer's header leads with a mark for the kind of change and then one
 * flat run of path text. `DiffFileTitle` replaces both — a glyph for what the
 * file is, and a name whose directories give way before the file name does —
 * through the prefix slot the renderer leaves ahead of them. These are the
 * originals standing down; without this both would be drawn twice.
 *
 * Separate from `PIERRE_PANE_CSS` because a surface with no header, or one that
 * keeps the renderer's own, must not inherit this.
 */
export const PIERRE_DIFF_HEADER_CSS = `
    /* Whether the pointer is on this header. Only the shadow root can know it —
       the controls slotted into the header are light DOM, and a page rule
       cannot ask about an element it cannot see. Inherited properties do cross
       into slotted content, so the answer is left here for them to read. */
    [data-diffs-header] {
        --happy-header-pointer: 0;
    }
    [data-diffs-header]:hover {
        --happy-header-pointer: 1;
    }
    [data-change-icon],
    [data-header-content] [data-title],
    [data-header-content] [data-prev-name],
    [data-rename-icon] {
        display: none;
    }
`;

/**
 * Pierre Diffs' theme variables for a standalone code surface (`CodeBlock`),
 * pointed at the page's shadcn tokens so code matches the active palette.
 */
export const PIERRE_CODE_SURFACE_CLASS =
    "block min-w-0 max-w-full [--diffs-font-family:var(--font-mono)] [--diffs-header-font-family:var(--font-sans)] [--diffs-font-size:12px] [--diffs-line-height:20px] [--diffs-gap-inline:10px] [--diffs-light-bg:var(--background)] [--diffs-dark-bg:var(--background)] [--diffs-light:var(--foreground)] [--diffs-dark:var(--foreground)]";

/**
 * Pierre Diffs' theme variables for a diff surface (`ChangedFileDiff`,
 * `ReviewStream`). Both the host and any inner `diffs-container` set them so
 * Shiki's `:host` backgrounds never outrank the page's shadcn tokens, and the
 * slotted file-title wrapper dissolves so long paths truncate beside counts.
 */
export const PIERRE_DIFF_SURFACE_CLASS =
    "happy-diff-surface [--diffs-font-family:var(--font-mono)] [--diffs-header-font-family:var(--font-sans)] [--diffs-font-size:12px] [--diffs-line-height:20px] [--diffs-gap-block:4px] [--diffs-gap-inline:10px] [--diffs-light-bg:var(--background)] [--diffs-dark-bg:var(--background)] [--diffs-light:var(--foreground)] [--diffs-dark:var(--foreground)] [--diffs-addition-color:var(--diff-added-border)] [--diffs-deletion-color:var(--diff-removed-border)] [&_diffs-container]:[--diffs-font-family:var(--font-mono)] [&_diffs-container]:[--diffs-header-font-family:var(--font-sans)] [&_diffs-container]:[--diffs-font-size:12px] [&_diffs-container]:[--diffs-line-height:20px] [&_diffs-container]:[--diffs-gap-block:4px] [&_diffs-container]:[--diffs-gap-inline:10px] [&_diffs-container]:[--diffs-light-bg:var(--background)] [&_diffs-container]:[--diffs-dark-bg:var(--background)] [&_diffs-container]:[--diffs-light:var(--foreground)] [&_diffs-container]:[--diffs-dark:var(--foreground)] [&_diffs-container]:[--diffs-addition-color:var(--diff-added-border)] [&_diffs-container]:[--diffs-deletion-color:var(--diff-removed-border)] [&_[slot=header-prefix]]:contents";

/**
 * Says a header row opens and closes its own file.
 *
 * Only a surface that actually answers a click on the header adds this — the
 * pointer is a promise, and a diff of one file has nothing to fold.
 */
export const PIERRE_DIFF_HEADER_CLICK_CSS = `
    [data-diffs-header] {
        cursor: pointer;
    }
`;
