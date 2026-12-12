import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Avatar, type ToneName } from "./Avatar";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandItem,
    CommandList,
} from "./components/ui/command";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
import type { MessageSegment } from "./Message";
export type SearchResultType = "message" | "channel" | "user" | "file";
export type SearchResultAvatar = {
    initials: string;
    tone?: ToneName;
    imageUrl?: string;
};
export type SearchResultItem = {
    id: string;
    title: string | MessageSegment[];
    meta?: string;
    avatar?: SearchResultAvatar;
    icon?: IconName;
};
export type SearchResultGroup = {
    type: SearchResultType;
    results: SearchResultItem[];
};
export type SearchResultsVariant = "card" | "flush";
export type SearchResultsProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    groups: SearchResultGroup[];
    query?: string;
    onSelect?: (type: SearchResultType, id: string) => void;
    emptyLabel?: string;
    /**
     * `card` (default) is the standalone popover surface. `flush` drops the
     * card chrome so the results fill a host surface such as CommandPalette.
     */
    variant?: SearchResultsVariant;
};
const groupLabels: Record<SearchResultType, string> = {
    channel: "Channels",
    file: "Files",
    user: "People",
    message: "Messages",
};
const defaultIcons: Record<SearchResultType, IconName> = {
    channel: "hash",
    file: "doc",
    user: "at",
    message: "chat",
};
/**
 * Splits `text` on case-insensitive occurrences of `query`, wrapping each match
 * in a highlight <mark>. Preserves the original casing of the source text and
 * returns the raw string untouched when there is no query or no match, so a
 * plain title never gains an extra element.
 */
function highlight(text: string, query?: string): ReactNode {
    const needle = query?.trim().toLowerCase();
    if (!needle) return text;
    const haystack = text.toLowerCase();
    let from = haystack.indexOf(needle);
    if (from === -1) return text;
    const parts: ReactNode[] = [];
    let cursor = 0;
    while (from !== -1) {
        if (from > cursor)
            parts.push(<Fragment key={`text-${cursor}`}>{text.slice(cursor, from)}</Fragment>);
        parts.push(
            <mark
                className="rounded-sm bg-primary/15 text-inherit"
                data-happy-desktop-ui="search-results-mark"
                key={`match-${from}`}
            >
                {text.slice(from, from + needle.length)}
            </mark>,
        );
        cursor = from + needle.length;
        from = haystack.indexOf(needle, cursor);
    }
    if (cursor < text.length)
        parts.push(<Fragment key={`text-${cursor}`}>{text.slice(cursor)}</Fragment>);
    return parts;
}
function renderSegment(segment: MessageSegment, query?: string): ReactNode {
    switch (segment.kind) {
        case "mention":
            return (
                <span
                    className="font-medium text-primary"
                    data-happy-desktop-ui="search-results-mention"
                >
                    @{segment.text}
                </span>
            );
        case "code":
            return (
                <code
                    className="rounded-sm bg-muted px-1 font-mono text-[0.9em]"
                    data-happy-desktop-ui="search-results-code"
                >
                    {segment.text}
                </code>
            );
        case "link":
            return (
                <span
                    className="text-primary underline underline-offset-2"
                    data-happy-desktop-ui="search-results-link"
                >
                    {segment.text}
                </span>
            );
        default:
            return highlight(segment.text, query);
    }
}
function renderTitle(title: string | MessageSegment[], query?: string): ReactNode {
    if (typeof title === "string") return highlight(title, query);
    return title.map((segment, index) => <span key={index}>{renderSegment(segment, query)}</span>);
}
function SearchResultRow(props: {
    item: SearchResultItem;
    onSelect?: (type: SearchResultType, id: string) => void;
    query?: string;
    type: SearchResultType;
}) {
    const item = props.item;
    return (
        <CommandItem
            data-happy-desktop-ui="search-results-row"
            data-item-id={item.id}
            data-type={props.type}
            onSelect={() => props.onSelect?.(props.type, item.id)}
            value={`${props.type}:${item.id}`}
        >
            {/* One 24px lane for a face (the stock Avatar's smallest) or a
                16px glyph, so every title starts on the same column. */}
            <span className="flex size-6 shrink-0 items-center justify-center">
                {item.avatar ? (
                    <Avatar
                        imageUrl={item.avatar.imageUrl}
                        initials={item.avatar.initials}
                        size="sm"
                        tone={item.avatar.tone}
                    />
                ) : (
                    <Icon name={item.icon ?? defaultIcons[props.type]} />
                )}
            </span>
            <span
                className="flex min-w-0 flex-1 flex-col"
                data-happy-desktop-ui="search-results-row-body"
            >
                <span className="truncate" data-happy-desktop-ui="search-results-row-title">
                    {renderTitle(item.title, props.query)}
                </span>
                {item.meta ? (
                    <span
                        className="truncate text-xs text-muted-foreground"
                        data-happy-desktop-ui="search-results-row-meta"
                    >
                        {item.meta}
                    </span>
                ) : null}
            </span>
        </CommandItem>
    );
}
/**
 * C-036 SearchResults — grouped unified search on shadcn's Command, without an
 * input of its own: a CommandGroup per kind (its label and count as the
 * heading) of CommandItems that lead with a face or a glyph over a title (the
 * query marked) and a muted line, and CommandEmpty when nothing matched.
 * `card` stands alone, the Command held to the docs' max-w-sm; `flush` fills
 * a host surface such as the palette.
 */
export function SearchResults(props: SearchResultsProps) {
    const card = (props.variant ?? "card") === "card";
    return (
        <Command
            className={cn(card && "max-w-sm", props.className)}
            data-happy-desktop-ui="search-results"
            data-testid={props["data-testid"]}
            data-variant={props.variant ?? "card"}
            shouldFilter={false}
            style={props.style}
        >
            <CommandList>
                <CommandEmpty data-happy-desktop-ui="search-results-empty">
                    {props.emptyLabel ?? "No results"}
                </CommandEmpty>
                {props.groups.map((group) =>
                    group.results.length > 0 ? (
                        <CommandGroup
                            data-happy-desktop-ui="search-results-group"
                            data-type={group.type}
                            heading={`${groupLabels[group.type]} · ${group.results.length}`}
                            key={group.type}
                        >
                            {group.results.map((item) => (
                                <SearchResultRow
                                    item={item}
                                    key={item.id}
                                    onSelect={props.onSelect}
                                    query={props.query}
                                    type={group.type}
                                />
                            ))}
                        </CommandGroup>
                    ) : null,
                )}
            </CommandList>
        </Command>
    );
}
