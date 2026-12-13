import { useSyncExternalStore } from "react";
import { Button } from "../../components/ui/button";
import {
    Item,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import { MediaImageTile } from "../../ConversationMedia";
import { cn } from "../../lib/utils";
import type { LocalTimeZone } from "../../localTime";
import {
    uiTextClampLayout,
    uiTextNaturalWidth,
    type UiTextClampLayout,
} from "../../messageTextLayout";
import { reducedMotionGet, reducedMotionSubscribe } from "../../reducedMotion";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";
import {
    FeedActorFaces,
    FeedSubjectAvatar,
    FeedSubjectGlyph,
    feedActivityText,
    feedTimeText,
    type HappyAgentFeedCover,
    type HappyAgentFeedEntry,
} from "./feedPresentation";

/*
 * Every height below is what the stock Item the rows are made of lays out,
 * so the virtualizer is told each slot's height without measuring one: the
 * Item's 1px border and 10px block padding around a 19.25px title, a 4px gap
 * and the 24px faces, and the 1px ItemSeparator under it. Change them
 * together, with the post head's `h-[69px]` below.
 */

/** The Item a row is: its border and padding, its title line, and its faces. */
const ROW_ITEM = 69;
/** The ItemSeparator under a row, kept in every slot so a date's last row is as tall. */
const ROW_RULE = 1;
/** Every entry row is this tall, so a long feed is laid out without measuring. */
export const HAPPY_AGENT_FEED_ROW_HEIGHT = ROW_ITEM + ROW_RULE;
/** A date's heading over its rows, with the gap down from the rows before it. */
export const HAPPY_AGENT_FEED_HEADING_HEIGHT = 44;

/*
 * A post, top to bottom: the row's own Item; the summary's lines; the cover;
 * a 12px foot; the rule. The summary and the cover stand 12px in from the
 * sides, on the Item's own inline padding, with the Item's 10px gap between
 * them.
 */
const POST_GAP = 10;
const POST_INSET = 12;
const POST_FOOT = 12;
/* The summary: the feed's 14/20 body text, kept to four lines until opened. */
const SUMMARY_SIZE = 14;
const SUMMARY_LINE = 20;
const SUMMARY_LINES = 4;
/* The controls that end the summary's last line, glued to the word before
   them as they are drawn. */
const SUMMARY_MORE = "… Show more";
const SUMMARY_LESS = " Show less";

/** A cover's height when drawn `width` wide, at exactly its shape. */
export function happyAgentFeedCoverHeight(
    cover: Pick<HappyAgentFeedCover, "aspect">,
    width: number,
): number {
    return cover.aspect === "wide" ? Math.round((width * 9) / 16) : width;
}

/** How a post's summary is laid out in a list `width` wide. */
function summaryLayout(summary: string, width: number): UiTextClampLayout {
    return uiTextClampLayout(
        summary,
        SUMMARY_SIZE,
        Math.max(0, width - 2 * POST_INSET),
        SUMMARY_LINES,
        uiTextNaturalWidth(SUMMARY_MORE, SUMMARY_SIZE),
        uiTextNaturalWidth(SUMMARY_LESS, SUMMARY_SIZE),
    );
}

/** Whether an entry is drawn as a post: an artifact with a cover or a summary. */
function isPost(entry: HappyAgentFeedEntry): boolean {
    return entry.cover !== undefined || entry.summary !== undefined;
}

/**
 * How tall an entry's slot is in a list `width` wide: a row's fixed height,
 * or a post's, which is its summary's lines as laid out at that width,
 * collapsed or `expanded`, and its cover's shape at that width. Known ahead,
 * so the feed is laid out without measuring a post.
 */
export function happyAgentFeedEntryHeight(
    entry: HappyAgentFeedEntry,
    width: number,
    expanded: boolean,
): number {
    if (!isPost(entry)) return HAPPY_AGENT_FEED_ROW_HEIGHT;
    let height = ROW_ITEM + POST_FOOT + ROW_RULE;
    if (entry.summary !== undefined) {
        const layout = summaryLayout(entry.summary, width);
        height +=
            SUMMARY_LINE *
            (expanded && layout.clamped !== null ? layout.lines : layout.clampedLines);
    }
    if (entry.cover !== undefined)
        height +=
            (entry.summary !== undefined ? POST_GAP : 0) +
            happyAgentFeedCoverHeight(entry.cover, Math.max(0, width - 2 * POST_INSET));
    return height;
}

export interface HappyAgentFeedRowProps {
    entry: HappyAgentFeedEntry;
    /** The row's place among its date's rows: the last draws no rule under it. */
    first: boolean;
    last: boolean;
    /** The moment the row's time is told against. */
    now: number;
    zone?: LocalTimeZone;
    onOpen: (entryId: string) => void;
    /** The list's width, which a post's summary is laid out at. */
    width: number;
    /** Whether a post's long summary is shown whole: the reader's own choice, per entry. */
    expanded: boolean;
    onExpandedChange: (entryId: string, expanded: boolean) => void;
}

/**
 * One feed entry as a row of its date: the subject's avatar, its title and
 * when it last changed, and under them the faces of who changed it beside
 * what they did — the newest change's own words where it has them, such as a
 * new todo's text. An entry the reader has not looked at is set heavier and
 * carries a dot in a lane every row reserves, so reading it recolours the row
 * and moves nothing. The whole row opens the subject.
 *
 * The row is a stock Item drawn as a button, in a slot that carries its hover
 * fill (shadcn gives an Item a hover only when it is a link), with the stock
 * ItemSeparator under it but the date's last.
 *
 * An artifact with a cover or a summary is a post: the same Item, then its
 * summary, then the cover across the list at exactly its shape, 16:9 or
 * square. A long summary shows four lines, the last ending in "Show more",
 * which opens the rest in place; anywhere else on the post opens the
 * artifact. The post's height is known from the summary's laid-out lines and
 * the cover's shape, and the picture fades in over its ThumbHash without
 * moving anything. An animated cover plays, unless the reader asked for less
 * motion, when it holds its first frame.
 */
export function HappyAgentFeedRow(props: HappyAgentFeedRowProps) {
    const entry = props.entry;
    const shared = {
        "data-entry-id": entry.id,
        "data-first": props.first ? "" : undefined,
        "data-happy-desktop-ui": "happy-agent-feed-row",
        "data-last": props.last ? "" : undefined,
        "data-unread": entry.unread ? "" : undefined,
    } as const;
    const rule = props.last ? null : <ItemSeparator className="my-0 flex-none" />;
    if (!isPost(entry))
        return (
            <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex min-h-0 flex-1 rounded-lg hover:bg-muted/50">
                    <Item
                        {...shared}
                        className="flex-1"
                        onClick={(event) => {
                            event.preventDefault();
                            props.onOpen(entry.id);
                        }}
                        render={(anchorProps) => (
                            <a {...anchorProps} href={`#feed-${entry.id}`}>
                                {anchorProps.children}
                            </a>
                        )}
                    >
                        <HappyAgentFeedRowHead {...props} />
                    </Item>
                </div>
                {rule}
            </div>
        );
    const cover = entry.cover;
    // The post opens through one control laid over all of it, so "Show more"
    // can be a control of its own rather than one nested in another.
    return (
        <div className="flex min-w-0 flex-1 flex-col">
            <div
                {...shared}
                className="relative flex min-h-0 flex-1 flex-col rounded-lg pb-3 hover:bg-muted/50"
                data-post=""
            >
                <div className="flex h-[69px] flex-none">
                    <Item className="flex-1">
                        <HappyAgentFeedRowHead {...props} />
                    </Item>
                </div>
                {entry.summary === undefined ? null : (
                    <FeedPostSummary
                        expanded={props.expanded}
                        layout={summaryLayout(entry.summary, props.width)}
                        onExpandedChange={(expanded) => props.onExpandedChange(entry.id, expanded)}
                    />
                )}
                {cover === undefined ? null : (
                    <FeedPostCover
                        cover={cover}
                        spaced={entry.summary !== undefined}
                        title={entry.title}
                    />
                )}
                {/* An empty stock Item rendered as a link (the Item docs'
                    render pattern), over the whole post. */}
                <Item
                    className="absolute inset-0"
                    data-happy-desktop-ui="happy-agent-feed-row-open"
                    onClick={(event) => {
                        event.preventDefault();
                        props.onOpen(entry.id);
                    }}
                    render={
                        <a
                            aria-label={`Open ${entry.title || "Untitled"}`}
                            href={`#feed-${entry.id}`}
                        >
                            <span className="sr-only">Open {entry.title || "Untitled"}</span>
                        </a>
                    }
                />
            </div>
            {rule}
        </div>
    );
}

/**
 * A post's summary, its line breaks kept: whole, or its first four lines with
 * "Show more" closing the last, as `layout` laid them out at the list's width.
 * The text is the feed's 14/20 body, on the lines `uiTextClampLayout` laid it
 * out on; a word too long for a line breaks anywhere, as that layout does.
 */
function FeedPostSummary(props: {
    layout: UiTextClampLayout;
    expanded: boolean;
    onExpandedChange: (expanded: boolean) => void;
}) {
    const layout = props.layout;
    const clamped = layout.clamped !== null && !props.expanded;
    return (
        <p
            className="m-0 mx-3 flex-none text-sm leading-5 [overflow-wrap:anywhere] whitespace-pre-wrap"
            data-expanded={layout.clamped !== null && props.expanded ? "" : undefined}
            data-happy-desktop-ui="happy-agent-feed-row-post-summary"
        >
            {clamped ? layout.clamped : layout.text}
            {layout.clamped === null ? null : (
                <>
                    {clamped ? "… " : " "}
                    {/* A stock link Button at the end of the text, standing over
                        the control that opens the post so a click on it stays
                        its own. Its margins cancel its padding and keep it to
                        the text's 20px line, so the laid-out lines hold. */}
                    <Button
                        aria-expanded={props.expanded}
                        className="relative z-10 -mx-2 -my-1"
                        data-happy-desktop-ui="happy-agent-feed-row-more"
                        onClick={() => props.onExpandedChange(!props.expanded)}
                        size="xs"
                        variant="link"
                    >
                        {clamped ? "Show more" : "Show less"}
                    </Button>
                </>
            )}
        </p>
    );
}

/**
 * A post's cover across the list, read whole so an animated one plays; the
 * browser stops it while it is off screen or the window is hidden, and it
 * holds its first frame for a reader who asked for less motion. It takes the
 * rest of the post, which its shape decided, so nothing is cropped or
 * letterboxed, and fades in over its ThumbHash, the artifact's own
 * background, or the muted placeholder.
 */
function FeedPostCover(props: { cover: HappyAgentFeedCover; title: string; spaced: boolean }) {
    const cover = props.cover;
    const still = useSyncExternalStore(reducedMotionSubscribe, reducedMotionGet);
    const placeholderUrl =
        cover.thumbhash === undefined ? undefined : thumbhashDataUrl(cover.thumbhash);
    return (
        <MediaImageTile
            alt={`${props.title || "Untitled"} cover`}
            className={cn("mx-3 min-h-0 flex-1 rounded-xl", props.spaced && "mt-2.5")}
            {...(placeholderUrl === undefined ? {} : { placeholderUrl })}
            still={still}
            style={cover.background === undefined ? undefined : { background: cover.background }}
            url={cover.url}
        />
    );
}

/** A row's avatar, headline, and activity: the whole of a row, and the top of a post. */
function HappyAgentFeedRowHead(props: HappyAgentFeedRowProps) {
    const entry = props.entry;
    return (
        <>
            <ItemMedia>
                <FeedSubjectAvatar face={entry.face} size="md">
                    <FeedSubjectGlyph
                        size={16}
                        subject={entry.subject}
                        {...(entry.artifactType === undefined
                            ? {}
                            : { artifactType: entry.artifactType })}
                    />
                </FeedSubjectAvatar>
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle className="max-w-full">
                    <span className={cn("min-w-0 truncate", entry.unread && "font-semibold")}>
                        {entry.title || "Untitled"}
                    </span>
                </ItemTitle>
                <div className="flex h-6 min-w-0 items-center gap-1.5">
                    <FeedActorFaces actors={entry.actors} count={entry.actorCount} />
                    <ItemDescription className="min-w-0">
                        <span className="block truncate">
                            {entry.detail ?? feedActivityText(entry)}
                        </span>
                    </ItemDescription>
                </div>
            </ItemContent>
            <ItemContent className="flex-none self-start">
                <ItemDescription>
                    <span className="flex items-center gap-2 text-xs tabular-nums">
                        {feedTimeText(entry.lastAt, props.now, props.zone)}
                        {/* Every row reserves the dot's lane, so reading an
                            entry only fades it. */}
                        <span
                            aria-label={entry.unread ? "Unread" : undefined}
                            className={cn(
                                "size-1.5 flex-none rounded-full bg-primary transition-opacity",
                                entry.unread ? "opacity-100" : "opacity-0",
                            )}
                            data-happy-desktop-ui="happy-agent-feed-row-unread"
                            role={entry.unread ? "img" : undefined}
                        />
                    </span>
                </ItemDescription>
            </ItemContent>
        </>
    );
}

/** A date's heading over its rows, at the foot of its slot. */
export function HappyAgentFeedHeading(props: { label: string }) {
    return (
        <div
            className="flex h-full min-w-0 flex-1 items-end px-3 pb-2"
            data-happy-desktop-ui="happy-agent-feed-heading"
        >
            <p className="text-xs leading-normal font-normal text-muted-foreground">
                {props.label}
            </p>
        </div>
    );
}
