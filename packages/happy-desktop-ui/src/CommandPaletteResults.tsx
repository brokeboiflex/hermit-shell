import { Fragment, useCallback, type CSSProperties, type ReactNode } from "react";
import { CircleArrowUpIcon } from "lucide-react";
import { Avatar, type ToneName } from "./Avatar";
import {
    CommandEmpty,
    CommandGroup,
    CommandItem,
    CommandList,
    CommandSeparator,
    CommandShortcut,
} from "./components/ui/command";
import { Icon, type IconName } from "./Icon";
import type { KeyboardShortcut } from "./keyboardShortcut";
import { type ImageMark } from "./imageMark";
/**
 * A row whose leading glyph is the product's own mark for one kind of news
 * rather than a chosen glyph. `update` is lucide's circle-arrow-up, the mark of
 * a waiting update. It takes the place of `icon` and `avatar`.
 */
export type CommandPaletteRowEmphasis = "update";
/**
 * A face in the leading place, drawn by Avatar at its smallest size. `agent` is
 * the rounded tile a bot, a task, or a project wears; `human` the round one a
 * person wears. A tile with no picture may hold a glyph instead of initials, as
 * a task or the home project's does.
 */
export type CommandPaletteResultsAvatar = {
    initials: string;
    imageUrl?: string;
    icon?: IconName;
    /** The ID whose live placeholder it wears without a picture or glyph (`Avatar`). */
    placeholderSeed?: string;
    tone?: ToneName;
    type?: "agent" | "human";
};
/**
 * A row that runs something — open a chat, create a workspace, jump to a
 * settings section, apply an update. Enter on it, or a click, commits it.
 */
export type CommandPaletteCommandRow = {
    kind: "command";
    id: string;
    title: string;
    /** The quiet second line: a project/worktree, a settings path, a version. */
    meta?: string;
    /** Leading glyph. An `avatar` takes the lane instead when both are given. */
    icon?: IconName;
    avatar?: CommandPaletteResultsAvatar;
    /** The artwork a sidebar row wears, at the item's icon size. It outranks `avatar`. */
    imageMark?: ImageMark;
    /** The product's own mark for this row's kind of news; it wins the lane. */
    emphasis?: CommandPaletteRowEmphasis;
    /** Trailing cap. The chord is announced on the row and drawn decoratively. */
    shortcut?: KeyboardShortcut;
};
/**
 * A row that *is* a settings row: the caller hands over the same FormRow +
 * Switch/SegmentedControl composition its settings page renders, wired to the
 * same store action, so the palette row stays live rather than being a picture
 * of one. The hosted control keeps its own native semantics and its own place
 * in the tab order, so it is reachable and announced as the control it is.
 *
 * The hosted control owns the pointer: this row highlights and hosts, and never
 * turns a click into a second commit that would undo the control's own. Enter
 * on the highlighted row is the owner's to dispatch, from the palette input.
 */
export type CommandPaletteControlRow = {
    kind: "control";
    id: string;
    /**
     * Leading glyph, in the same lane a command row's sits in, so the hosted
     * row's words start on the column every other row's do.
     */
    icon?: IconName;
    control: ReactNode;
    /**
     * What this row is, in words. The row's visible text lives inside `control`
     * as opaque `ReactNode`, which cannot be read back, so the words the live
     * region speaks when the highlight lands here have to be given rather than
     * derived. It is the same wording the hosted FormRow shows.
     */
    label: string;
    /** The FormRow's second line, if it has one; spoken after the label. */
    description?: string;
};
export type CommandPaletteResultsRow = CommandPaletteCommandRow | CommandPaletteControlRow;
export type CommandPaletteResultsSection = {
    id: string;
    /** Small muted sentence-case caption over the section's rows. */
    caption?: string;
    rows: readonly CommandPaletteResultsRow[];
};
export type CommandPaletteResultsProps = {
    sections: readonly CommandPaletteResultsSection[];
    /**
     * The highlighted row, counted flat across every section and clamped into
     * the current list on every render. It is an index rather than an id
     * because the list narrows as the query is typed: a shrinking list moves
     * the highlight instead of losing it.
     */
    activeIndex: number;
    /** Pointer travel over a row reports its index; the owner moves the highlight. */
    onActiveIndexChange?: (index: number) => void;
    /** A click on a command row. Control rows commit through their own control. */
    onSelect?: (id: string, index: number) => void;
    /** Names the list for anyone who cannot see it (default "Results"). */
    label?: string;
    emptyLabel?: string;
    emptyDescription?: string;
    className?: string;
    style?: CSSProperties;
    "data-testid"?: string;
};
/**
 * The rows in the flat order `activeIndex` counts in. The owner arrows and
 * commits against this order, so it is stated once here instead of being
 * re-derived beside every caller.
 */
export function commandPaletteResultsRows(
    sections: readonly CommandPaletteResultsSection[],
): readonly CommandPaletteResultsRow[] {
    return sections.flatMap((section) => [...section.rows]);
}
/**
 * What the live region says when the highlight lands on a row. Focus never
 * leaves the palette input, so nothing about moving the highlight is announced
 * unless these words are spoken — including where in the list it landed, which
 * is the part a sighted user reads from the scrollbar.
 */
function rowAnnouncement(row: CommandPaletteResultsRow, index: number, total: number) {
    const words = row.kind === "control" ? [row.label, row.description] : [row.title, row.meta];
    return `${words.filter(Boolean).join(" — ")}, ${index + 1} of ${total}`;
}
/*
 * The leading lane every row shares. A face is the stock Avatar at its
 * smallest (24px) and a glyph is the item's 16px icon, so each sits centred in
 * one 24px lane: every title starts on the same column whichever mark leads it.
 */
const leadingLane = "flex size-6 shrink-0 items-center justify-center";
/** The inside of a command row: its glyph, mark, or face, its words, then its cap. */
function commandRowContent(row: CommandPaletteCommandRow) {
    return (
        <>
            <span className={leadingLane}>{commandRowLeading(row)}</span>
            {/* The secondary text gives way first, so a long path never hides
                whose it is; the title truncates only once it is gone. */}
            <span
                className="min-w-0 truncate"
                data-happy-desktop-ui="command-palette-results-title"
            >
                {row.title}
            </span>
            {row.meta ? (
                <span
                    className="min-w-0 shrink-[100000] truncate text-muted-foreground"
                    data-happy-desktop-ui="command-palette-results-meta"
                >
                    {row.meta}
                </span>
            ) : null}
            {row.shortcut ? <CommandShortcut>{row.shortcut.caps}</CommandShortcut> : null}
        </>
    );
}
/** A command row's glyph, mark, or face, if it has one. */
function commandRowLeading(row: CommandPaletteCommandRow) {
    return (
        <>
            {row.emphasis === "update" ? (
                <CircleArrowUpIcon data-happy-desktop-ui="command-palette-results-leading" />
            ) : row.imageMark ? (
                <img
                    alt={row.imageMark.alt ?? ""}
                    className="size-4"
                    data-happy-desktop-ui="command-palette-results-leading"
                    src={row.imageMark.src}
                    srcSet={row.imageMark.srcSet}
                />
            ) : row.avatar ? (
                <Avatar
                    icon={row.avatar.icon}
                    imageUrl={row.avatar.imageUrl}
                    initials={row.avatar.initials}
                    placeholderSeed={row.avatar.placeholderSeed}
                    size="xs"
                    tone={row.avatar.tone}
                    type={row.avatar.type}
                />
            ) : row.icon ? (
                <Icon name={row.icon} />
            ) : null}
        </>
    );
}
/* The keys cmdk's root acts on. A hosted control keeps them for itself, so
   Enter on a focused switch flips it instead of committing the highlight. */
const COMMAND_KEYS = new Set(["ArrowDown", "ArrowUp", "End", "Enter", "Home"]);
/**
 * C-273 CommandPaletteResults — the ⌘K palette's body, on shadcn's Command
 * (cmdk) as its docs draw one: a CommandGroup per captioned section, a
 * CommandItem per row (glyph, title, muted secondary text, CommandShortcut),
 * and CommandEmpty when nothing matched. Render it inside `CommandPalette`
 * (or another `Command` root), whose `activeId` names the highlighted row.
 * Sections are parted by CommandSeparator, as the docs' Groups example does.
 *
 * It is presentational. The rows, their order, and which one is highlighted
 * come in as props, and the arrow keys are never listened for here: the palette
 * input keeps focus and its owner moves the index. Pointer travel over a row
 * reports its index, and a click on a command row selects it.
 *
 * Two kinds of row share one list. A command row runs something. A control
 * row hosts the very FormRow + Switch/SegmentedControl the settings page
 * renders, so a preference can be changed where it was found; the hosted
 * control owns the pointer and its own keys. Because focus stays in the input,
 * a polite live region speaks the row the highlight lands on.
 */
export function CommandPaletteResults(props: CommandPaletteResultsProps) {
    const rows = commandPaletteResultsRows(props.sections);
    const active =
        rows.length === 0 ? -1 : Math.min(Math.max(props.activeIndex, 0), rows.length - 1);
    const activeRow = active === -1 ? undefined : rows[active];
    // One stable callback ref, deliberately memoized: a fresh ref is cleared and
    // re-attached on every render, which would scroll the list whenever anything
    // above it re-rendered. Stable, it runs exactly when the highlight moves to a
    // different row — which is the moment that row has to be brought into view.
    const activeRowRef = useCallback((element: HTMLElement | null) => {
        element?.scrollIntoView({ block: "nearest" });
    }, []);
    const firstSection = props.sections.findIndex((section) => section.rows.length > 0);
    const offsets: number[] = [];
    let offset = 0;
    for (const section of props.sections) {
        offsets.push(offset);
        offset += section.rows.length;
    }
    return (
        <>
            <CommandList
                className={props.className}
                data-happy-desktop-ui="command-palette-results"
                data-testid={props["data-testid"]}
                label={props.label ?? "Results"}
                style={props.style}
            >
                <CommandEmpty data-happy-desktop-ui="command-palette-results-empty">
                    {props.emptyLabel ?? "No results"}
                    {props.emptyDescription ? (
                        <p className="text-muted-foreground">{props.emptyDescription}</p>
                    ) : null}
                </CommandEmpty>
                {props.sections.map((section, sectionIndex) =>
                    section.rows.length === 0 ? null : (
                        <Fragment key={section.id}>
                            {/* Groups are parted by CommandSeparator, as in the
                            command docs' Groups example. */}
                            {sectionIndex > firstSection ? <CommandSeparator /> : null}
                            <CommandGroup
                                data-happy-desktop-ui="command-palette-results-section"
                                data-section-id={section.id}
                                heading={section.caption}
                            >
                                {section.rows.map((row, rowIndex) => {
                                    const index = offsets[sectionIndex]! + rowIndex;
                                    const isActive = index === active;
                                    return (
                                        <CommandItem
                                            aria-keyshortcuts={
                                                row.kind === "command"
                                                    ? row.shortcut?.aria
                                                    : undefined
                                            }
                                            data-active={isActive ? "" : undefined}
                                            data-happy-desktop-ui="command-palette-results-row"
                                            data-kind={row.kind}
                                            data-row-id={row.id}
                                            key={row.id}
                                            onKeyDown={
                                                row.kind === "control"
                                                    ? (event) => {
                                                          if (COMMAND_KEYS.has(event.key))
                                                              event.stopPropagation();
                                                      }
                                                    : undefined
                                            }
                                            // cmdk owns onPointerMove. Pointer travel, not
                                            // pointer presence: a list that scrolled under a
                                            // resting cursor has not been pointed at.
                                            onPointerMoveCapture={() => {
                                                if (!isActive) props.onActiveIndexChange?.(index);
                                            }}
                                            onSelect={
                                                row.kind === "command"
                                                    ? () => props.onSelect?.(row.id, index)
                                                    : undefined
                                            }
                                            ref={isActive ? activeRowRef : undefined}
                                            value={row.id}
                                        >
                                            {row.kind === "control" ? (
                                                <>
                                                    <span className={leadingLane}>
                                                        {row.icon ? <Icon name={row.icon} /> : null}
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        {row.control}
                                                    </div>
                                                </>
                                            ) : (
                                                commandRowContent(row)
                                            )}
                                        </CommandItem>
                                    );
                                })}
                            </CommandGroup>
                        </Fragment>
                    ),
                )}
            </CommandList>
            {/* Focus stays in the input, so nothing about the highlight reaches
                a screen reader unless it is spoken here. */}
            <span
                aria-live="polite"
                className="sr-only"
                data-happy-desktop-ui="command-palette-results-announcement"
                role="status"
            >
                {activeRow ? rowAnnouncement(activeRow, active, rows.length) : ""}
            </span>
        </>
    );
}
