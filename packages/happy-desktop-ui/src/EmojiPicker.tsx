import { SearchIcon } from "lucide-react";
import { type CSSProperties } from "react";
import { partitionComponentProps } from "./componentProps";
import { Button } from "./components/ui/button";
import { Card, CardContent } from "./components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "./components/ui/input-group";

export type EmojiItem = {
    id: string;
    char?: string;
    imageUrl?: string;
    name: string;
};
export type EmojiPickerProps = {
    /** Placement only (margin, position). */
    className?: string;
    "data-testid"?: string;
    /** Placement only, like `className`. */
    style?: CSSProperties;
    emoji: EmojiItem[];
    recent?: string[];
    query?: string;
    onQueryChange?: (value: string) => void;
    onSelect?: (id: string) => void;
    columns?: number;
    /** Search-field placeholder copy (default "Search emoji"). */
    searchPlaceholder?: string;
    /** Section label above the recent row (default "Recently used"). */
    recentLabel?: string;
    /** Section label above the full grid when a recent row is shown (default "All emoji"). */
    allLabel?: string;
    /** Message shown when the emoji list is empty (default "No emoji found"). */
    emptyLabel?: string;
};

/* Every emoji, unicode or custom image, sits in the same 36px button: the stock
 * `icon-lg` size. */
const CELL = 36;
const DEFAULT_COLUMNS = 8;

/*
 * Optical corrections for font-fallback colour emoji. Apple Color Emoji carries
 * a consistent left side-bearing, so the advance-centred glyph lands off the
 * 24px slot centre by a per-engine amount measured at true 2x (visible-bounds
 * centroid on zeroed variables, EmojiPicker.test.tsx). One translate per engine
 * recentres the whole set; custom images are box-centred and get no shift.
 * Chromium is the base; Gecko (the only engine that parses -moz-appearance) and
 * WebKit (the only one that parses -webkit-named-image()) override it.
 */
const emojiOffsets =
    "[--happy-emoji-x:1.5px] [--happy-emoji-y:0px] supports-[-moz-appearance:none]:[--happy-emoji-x:2px] supports-[-moz-appearance:none]:[--happy-emoji-y:1px] supports-[background:-webkit-named-image(i)]:[--happy-emoji-x:0px] supports-[background:-webkit-named-image(i)]:[--happy-emoji-y:-0.5px]";

function EmojiCell(props: { item: EmojiItem; onSelect?: (id: string) => void }) {
    return (
        <Button
            aria-label={props.item.name}
            data-emoji-id={props.item.id}
            data-happy-desktop-ui="emoji-picker-cell"
            onClick={() => props.onSelect?.(props.item.id)}
            size="icon-lg"
            title={props.item.name}
            variant="ghost"
        >
            {/* A fixed 24px art slot shared by unicode glyphs and custom images,
                so both kinds occupy identical geometry. */}
            <span
                className="flex size-6 flex-none items-center justify-center font-(family-name:--happy-font-emoji) text-lg leading-6"
                data-happy-desktop-ui="emoji-picker-art"
            >
                {props.item.imageUrl ? (
                    <img
                        alt=""
                        className="block size-6 object-contain"
                        data-happy-desktop-ui="emoji-picker-image"
                        draggable={false}
                        src={props.item.imageUrl}
                    />
                ) : (
                    <span
                        className="block translate-x-(--happy-emoji-x) translate-y-(--happy-emoji-y) leading-6"
                        data-happy-desktop-ui="emoji-picker-glyph"
                    >
                        {props.item.char}
                    </span>
                )}
            </span>
        </Button>
    );
}

function EmojiSectionLabel(props: { children: string; "data-happy-desktop-ui": string }) {
    return (
        <div
            className="truncate px-1.5 text-xs font-medium text-muted-foreground"
            data-happy-desktop-ui={props["data-happy-desktop-ui"]}
        >
            {props.children}
        </div>
    );
}

/**
 * C-043 EmojiPicker — the composer's emoji picker as a stock Card: a stock
 * InputGroup search field over a grid of ghost icon Buttons, one 36px button
 * per emoji. Every emoji (unicode char or custom image) sits in the same
 * explicitly sized art slot so the grid stays perfectly regular regardless of
 * artwork; names ride in aria-label/title rather than overlapping the glyph.
 * Props-only and fully controlled: the host filters `emoji` for the current
 * `query` and the component only renders it.
 */
export function EmojiPicker(props: EmojiPickerProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "style",
        "emoji",
        "recent",
        "query",
        "onQueryChange",
        "onSelect",
        "columns",
        "searchPlaceholder",
        "recentLabel",
        "allLabel",
        "emptyLabel",
    ]);
    const columns = local.columns ?? DEFAULT_COLUMNS;
    const searching = (local.query ?? "") !== "";
    const byId = new Map(local.emoji.map((item) => [item.id, item]));
    const recentItems =
        searching || !local.recent
            ? []
            : local.recent
                  .map((id) => byId.get(id))
                  .filter((item): item is EmojiItem => item !== undefined);
    const hasRecent = recentItems.length > 0;
    const grid: CSSProperties = {
        gridTemplateColumns: `repeat(${String(columns)}, ${String(CELL)}px)`,
    };
    return (
        <Card
            {...rest}
            className={local.className}
            data-happy-desktop-ui="emoji-picker"
            size="sm"
            style={local.style}
        >
            <CardContent>
                <div
                    className={`flex flex-col gap-2 ${emojiOffsets}`}
                    style={{ width: `${String(columns * CELL)}px` }}
                >
                    <InputGroup data-happy-desktop-ui="emoji-picker-search">
                        <InputGroupAddon>
                            <SearchIcon />
                        </InputGroupAddon>
                        <InputGroupInput
                            aria-label={local.searchPlaceholder ?? "Search emoji"}
                            onChange={(event) => local.onQueryChange?.(event.currentTarget.value)}
                            placeholder={local.searchPlaceholder ?? "Search emoji"}
                            type="search"
                            value={local.query ?? ""}
                        />
                    </InputGroup>

                    {hasRecent ? (
                        <section
                            className="flex flex-col gap-1"
                            data-happy-desktop-ui="emoji-picker-recent-section"
                        >
                            <EmojiSectionLabel data-happy-desktop-ui="emoji-picker-recent-label">
                                {local.recentLabel ?? "Recently used"}
                            </EmojiSectionLabel>
                            <div
                                className="grid justify-start"
                                data-happy-desktop-ui="emoji-picker-recent-grid"
                                style={grid}
                            >
                                {recentItems.map((item) => (
                                    <EmojiCell
                                        item={item}
                                        key={item.id}
                                        onSelect={local.onSelect}
                                    />
                                ))}
                            </div>
                        </section>
                    ) : null}

                    <section
                        className="flex flex-col gap-1"
                        data-happy-desktop-ui="emoji-picker-all-section"
                    >
                        {hasRecent ? (
                            <EmojiSectionLabel data-happy-desktop-ui="emoji-picker-all-label">
                                {local.allLabel ?? "All emoji"}
                            </EmojiSectionLabel>
                        ) : null}
                        {local.emoji.length > 0 ? (
                            <div
                                className="grid justify-start"
                                data-happy-desktop-ui="emoji-picker-grid"
                                style={grid}
                            >
                                {local.emoji.map((item) => (
                                    <EmojiCell
                                        item={item}
                                        key={item.id}
                                        onSelect={local.onSelect}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div
                                className="flex min-h-9 items-center px-1.5 text-sm text-muted-foreground"
                                data-happy-desktop-ui="emoji-picker-empty"
                            >
                                {local.emptyLabel ?? "No emoji found"}
                            </div>
                        )}
                    </section>
                </div>
            </CardContent>
        </Card>
    );
}
