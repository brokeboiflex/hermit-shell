import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, ImageIcon, XIcon } from "lucide-react";
import { Children, createContext, useContext, useRef, useState, type ReactNode } from "react";
import { CodeBlock } from "../CodeBlock";
import { Alert } from "../components/ui/alert";
import { AspectRatio } from "../components/ui/aspect-ratio";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import {
    CodeBlock as CodeBlockFrame,
    CodeBlockActions,
    CodeBlockCopyButton,
    CodeBlockHeader,
    CodeBlockTitle,
} from "../components/ui/code-block";
import { Item, ItemContent } from "../components/ui/item";
import { Progress } from "../components/ui/progress";
import { Separator } from "../components/ui/separator";
import { Spinner } from "../components/ui/spinner";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "../components/ui/table";
import { Lightbox } from "../Lightbox";
import { cn } from "../lib/utils";
import { ModalOverlay } from "../ModalOverlay";
import { ScrollArea } from "../Scrollbar";
import { thumbhashDataUrl } from "../thumbhashDataUrl";
import { genUiLucideIcons } from "./GenUiIcon";
import { genUiInk, genUiText } from "./genUiTheme";
import { GenUiPlot } from "./GenUiPlot";
import type {
    GenUiAction,
    GenUiActionType,
    GenUiBox,
    GenUiButton,
    GenUiGap,
    GenUiGrid,
    GenUiImage,
    GenUiMarker,
    GenUiPill,
    GenUiPress,
    GenUiRenderDocument,
    GenUiRenderNode,
    GenUiScroll,
    GenUiSpark,
    GenUiText,
    GenUiTextRole,
    GenUiViewerItem,
} from "./genUiRender";

/*
 * GenUiRenderView draws a Gen UI render document with the stock components
 * each primitive is: a card box is a Card, a notice an Alert, a pill a Badge, a
 * button a Button, a pressable row an Item, a table grid a Table, a bar a
 * Progress, a divided list's hairline a Separator, code the CodeBlock frame,
 * and every icon a lucide-react glyph. Layout boxes, text roles, pictures, step
 * markers and sparklines are plain elements laid out with Tailwind utilities.
 * The tones of icons, text, markers, sparklines and plots are the shared Gen UI
 * theme (genUiTheme.ts), the domain colours every client paints alike. The
 * document carries no dimensions; every number here is the desktop's.
 *
 * A renderer never runs an action. It tells the host `(elementKey, action)`
 * and the host decides. Picture loading goes through the host too: a `file` is
 * a path in the artifact, and only the host knows its authenticated address.
 */

export type GenUiActionHandler = (elementKey: string, action: GenUiAction) => void | Promise<void>;

export type GenUiRenderViewProps = {
    readonly document: GenUiRenderDocument;
    /**
     * Told when the person activates an interactive element. A returned
     * promise holds that control pressed until it settles, so the action
     * cannot be triggered twice while the host is handling it.
     */
    readonly onAction?: GenUiActionHandler;
    /** Which kinds of action the host can run; the others are drawn unavailable. */
    readonly actionsSupported?: ReadonlySet<GenUiActionType>;
    /**
     * Elements whose action the host has finished for good, such as a secret
     * form that was saved: drawn done and never offered again.
     */
    readonly settled?: ReadonlySet<string>;
    /** The address of one of the artifact's files, through the host's file route. */
    readonly fileUrl: (path: string) => string;
    /**
     * Told when the person taps an image that opens the viewer. The viewer is
     * not an action: when the host takes this, it owns the viewer; without it
     * the view opens its own over the window.
     */
    readonly onViewerOpen?: (elementKey: string, group: string, index: number) => void;
    /** Holds every loop on one frame, for fixtures and screenshots. */
    readonly still?: boolean;
};

/** Where "regular" layouts begin, in CSS pixels of the document's own width. */
const REGULAR_MIN_WIDTH = 560;

const ALL_ACTIONS: ReadonlySet<GenUiActionType> = new Set([
    "message",
    "open",
    "copy",
    "tool",
    "secret",
    "plugin",
]);

type Host = {
    readonly act: (elementKey: string, action: GenUiAction) => Promise<void>;
    readonly supported: (action: GenUiAction) => boolean;
    readonly fileUrl: (path: string) => string;
    readonly still: boolean;
    readonly compact: boolean;
    readonly viewerOpen: (elementKey: string, group: string, index: number) => void;
    /** Single-choice groups: the key picked in each group so far. */
    readonly picked: ReadonlyMap<string, string>;
    readonly pick: (group: string, elementKey: string) => void;
    readonly settled: ReadonlySet<string>;
};

const HostContext = createContext<Host>({
    act: async () => {},
    supported: () => true,
    fileUrl: (path) => path,
    still: false,
    compact: false,
    viewerOpen: () => {},
    picked: new Map(),
    pick: () => {},
    settled: new Set(),
});

/** Whether a box is inside a card, so a nested card drops its frame. */
const InCardContext = createContext(false);

/** Whether a box is inside a section, so a nested section drops its rule. */
const InSectionContext = createContext(false);

/**
 * Whether text sits beside fixed text in a row: there an identifier may break
 * after its `_`s, so its narrowest readable width is its widest piece.
 */
const KeyContext = createContext(false);

/** A break allowed after each `_` between two letters or digits (`STRIPE_SECRET_KEY`). */
function underscoreBreaks(text: string): ReactNode {
    const pieces = text.split(/(?<=[\p{L}\p{N}]_)(?=[\p{L}\p{N}])/u);
    if (pieces.length === 1) return text;
    return pieces.flatMap((piece, index) => (index === 0 ? [piece] : [<wbr key={index} />, piece]));
}

/**
 * A row holding fixed text, which wraps its other children onto the next line
 * when the fixed text would leave one narrower than its widest piece.
 */
function keyRow(node: GenUiBox): boolean {
    return (
        node.direction === "row" &&
        !node.wrap &&
        !node.equal &&
        node.divide === "none" &&
        node.children.some((child) => child.type === "text" && child.fixed)
    );
}

const NOT_SUPPORTED = "Not supported yet";
const NONE_SETTLED: ReadonlySet<string> = new Set();

/* ---- Pressed state ---------------------------------------------------------- */

type Press = "idle" | "pending" | "done";

/** How long a handled action keeps its done mark before the control is offered again. */
const DONE_MS = 1_600;

/**
 * One activatable element's state: held while the host handles its action,
 * then done for a moment. In a single-choice group the first pick sticks, and
 * every other member of the group is disabled.
 */
function useActivation(
    elementKey: string,
    action: GenUiAction | undefined,
    group: string | undefined,
) {
    const host = useContext(HostContext);
    const [press, setPress] = useState<Press>("idle");
    const supported = action !== undefined && host.supported(action);
    const picked = group === undefined ? undefined : host.picked.get(group);
    const chosen = (picked !== undefined && picked === elementKey) || host.settled.has(elementKey);
    const disabled = !supported || (picked !== undefined && !chosen);
    const run = () => {
        if (!action || disabled || press !== "idle" || chosen) return;
        if (group !== undefined) host.pick(group, elementKey);
        setPress("pending");
        host.act(elementKey, action).then(
            () => {
                setPress("done");
                setTimeout(() => setPress("idle"), DONE_MS);
            },
            () => setPress("idle"),
        );
    };
    return { press, run, disabled, chosen, supported };
}

/* ---- Text ------------------------------------------------------------------ */

/** Each text role's type, on the app's scale. */
const TEXT_ROLE: Readonly<Record<GenUiTextRole, string>> = {
    title: "text-base font-semibold",
    subtitle: "text-[13px]/[18px] text-muted-foreground",
    heading: "text-[13px]/[18px] font-semibold text-muted-foreground",
    prompt: "font-semibold",
    body: "",
    note: "text-[13px]/[18px] text-muted-foreground",
    label: "text-[13px]/[18px] text-muted-foreground",
    value: "text-2xl font-semibold tracking-tight whitespace-nowrap tabular-nums",
    delta: "text-[13px]/[18px] font-semibold whitespace-nowrap tabular-nums",
    item: "font-medium",
    detail: "text-[13px]/[18px] text-muted-foreground",
    trailing: "text-[13px]/[18px] whitespace-nowrap text-muted-foreground tabular-nums",
    column: "text-[13px]/[18px] font-medium whitespace-nowrap text-muted-foreground",
    rowhead: "font-medium",
    cell: "tabular-nums",
    number: "tabular-nums",
    ordinal: "w-5 flex-none text-[13px] font-semibold text-muted-foreground tabular-nums",
};

function TextView(props: { node: GenUiText }) {
    const { node } = props;
    const host = useContext(HostContext);
    const key = useContext(KeyContext);
    return (
        <p
            className={cn(
                "min-w-0 wrap-break-word",
                TEXT_ROLE[node.role],
                node.align === "end" && "text-end",
                node.overflow === "truncate" && "truncate",
                node.overflow === "clamp" && "line-clamp-2",
                node.fixed && "flex-none",
            )}
            data-align={node.align}
            data-fixed={node.fixed ? "" : undefined}
            data-happy-desktop-ui="gen-ui-text"
            data-overflow={node.overflow}
            data-role={node.role}
            data-tone={node.tone}
            style={node.tone ? { color: genUiText(node.tone) } : undefined}
        >
            {node.spans.map((span, index) => {
                let body: ReactNode = key ? underscoreBreaks(span.text) : span.text;
                if (span.code)
                    body = (
                        <code className="rounded bg-muted px-1 py-px font-mono text-[0.86em]">
                            {body}
                        </code>
                    );
                if (span.emphasis) body = <em>{body}</em>;
                if (span.strong) body = <strong>{body}</strong>;
                const link = span.link;
                if (link !== undefined)
                    body = (
                        <a
                            className="underline underline-offset-3"
                            href={link}
                            onClick={(event) => {
                                event.preventDefault();
                                void host.act(node.key, { type: "open", url: link });
                            }}
                        >
                            {body}
                        </a>
                    );
                return <span key={index}>{body}</span>;
            })}
        </p>
    );
}

/* ---- Media ----------------------------------------------------------------- */

const SHAPE_RATIO = {
    landscape: 3 / 2,
    square: 1,
    portrait: 3 / 4,
} as const;

/** A figure is capped by its shape and stays on the leading edge. */
const FIGURE_WIDTH = {
    landscape: "w-full max-w-[540px]",
    square: "w-full max-w-[360px]",
    portrait: "w-full max-w-[270px]",
} as const;

function Picture(props: { node: GenUiImage; mosaic?: "feature" | "column" | "single" }) {
    const { node } = props;
    const host = useContext(HostContext);
    const placeholder = thumbhashDataUrl(node.thumbhash);
    const viewer = node.viewer;
    const opens = viewer !== undefined;
    const figure = node.role === "figure" || node.role === "cover";
    const ratio =
        props.mosaic === "feature"
            ? 4 / 3
            : props.mosaic === "single" && node.shape === "landscape"
              ? 16 / 9
              : SHAPE_RATIO[node.shape];
    const imageBody = (
        <span
            className={cn(
                "group/gen-ui-image relative flex size-full overflow-hidden bg-muted bg-cover bg-center",
                figure && "rounded-lg",
                node.role === "thumb" && "rounded-md",
            )}
            data-happy-desktop-ui="gen-ui-image"
            data-role={node.role}
            data-shape={node.shape}
            style={placeholder ? { backgroundImage: `url("${placeholder}")` } : undefined}
        >
            <span
                aria-hidden="true"
                className="absolute inset-0 hidden items-center justify-center text-muted-foreground group-has-[[data-failed]]/gen-ui-image:flex"
            >
                <ImageIcon size={20} />
            </span>
            <img
                alt={node.alt}
                className="absolute inset-0 size-full object-cover data-failed:invisible"
                decoding="async"
                draggable={false}
                height={node.height}
                loading="lazy"
                onError={(event) => {
                    event.currentTarget.dataset.failed = "";
                }}
                src={host.fileUrl(node.file)}
                width={node.width}
            />
            {node.overlay !== undefined ? (
                // Over a photograph, so the ink is the photograph's, not the theme's.
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-[22px]/7 font-semibold text-white tabular-nums">
                    {node.overlay}
                </span>
            ) : null}
        </span>
    );
    const picture =
        props.mosaic === "column" ? (
            <div className="flex h-full min-h-0 w-full flex-auto">{imageBody}</div>
        ) : (
            <AspectRatio
                className={cn(
                    node.role === "figure" && !opens && FIGURE_WIDTH[node.shape],
                    node.role === "thumb" && "w-10 flex-none",
                    opens && "w-full flex-auto",
                )}
                ratio={ratio}
            >
                {imageBody}
            </AspectRatio>
        );
    if (!viewer) return picture;
    return (
        <Button
            aria-label={node.alt}
            className={cn(
                "h-auto min-w-0 flex-col items-stretch p-0",
                props.mosaic === "column" ? "h-full w-full" : "w-full",
                node.role === "figure" && FIGURE_WIDTH[node.shape],
            )}
            data-role={node.role}
            data-shape={node.shape}
            onClick={() => host.viewerOpen(node.key, viewer.group, viewer.index)}
            variant="ghost"
        >
            {picture}
        </Button>
    );
}

/* ---- Containers ------------------------------------------------------------ */

/**
 * The tiles of a mosaic by count: 1 alone, 2 side by side, 3 one large beside
 * two stacked, 4 as 2 × 2, 5 as two over three. The compiler gives the tiles;
 * this arrangement is the platform's.
 */
function Mosaic(props: { node: GenUiBox }) {
    const images = props.node.children.filter((child) => child.type === "image");
    const tile = (image: GenUiImage, mosaic?: "feature" | "column" | "single") => (
        <div className="flex min-h-0 min-w-0 flex-1 *:flex-auto" key={image.key}>
            <Picture node={image} {...(mosaic ? { mosaic } : {})} />
        </div>
    );
    const rows =
        images.length >= 5
            ? [images.slice(0, 2), images.slice(2, 5)]
            : images.length === 4
              ? [images.slice(0, 2), images.slice(2, 4)]
              : [images];
    return (
        <div
            className="flex flex-col gap-0.5 overflow-hidden rounded-lg"
            data-count={Math.min(images.length, 5)}
            data-happy-desktop-ui="gen-ui-mosaic"
        >
            {images.length === 3 && images[0] && images[1] && images[2] ? (
                <div className="flex gap-0.5">
                    <div className="flex min-w-0 flex-[2_1_0] *:flex-auto">
                        <Picture mosaic="feature" node={images[0]} />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        {tile(images[1], "column")}
                        {tile(images[2], "column")}
                    </div>
                </div>
            ) : (
                rows.map((row, index) => (
                    <div className="flex gap-0.5" key={index}>
                        {row.map((image) =>
                            tile(image, images.length === 1 ? "single" : undefined),
                        )}
                    </div>
                ))
            )}
        </div>
    );
}

const GAP: Readonly<Record<GenUiGap, string>> = {
    none: "",
    inline: "gap-2",
    tight: "gap-0",
    related: "gap-0.5",
    labeled: "gap-2",
    heading: "gap-3",
    items: "gap-4",
    blocks: "gap-4",
};

const ALIGN = {
    start: "items-start",
    center: "items-center",
    end: "items-end",
    baseline: "items-baseline",
    stretch: "",
} as const;

/** Where an inset hairline starts: past the list's leading column. */
const INSET = { none: "", icon: "ml-6", number: "ml-7", thumb: "ml-12" } as const;

/* A divided row that is itself a pressable item gives its padding to the press. */
function pressRole(node: GenUiRenderNode | undefined) {
    return node?.type === "press" ? node.role : undefined;
}

function BoxView(props: { node: GenUiBox }) {
    const { node } = props;
    const host = useContext(HostContext);
    const inCard = useContext(InCardContext);
    const inSection = useContext(InSectionContext);
    const stacks = keyRow(node);
    /* A mosaic of pictures is laid out here by count. An older compiler sent
       its rows as boxes; those are drawn as the boxes they are. */
    if (node.role === "mosaic" && node.children.every((child) => child.type === "image"))
        return <Mosaic node={node} />;
    const children = node.children.map((child) =>
        stacks && !(child.type === "text" && child.fixed) ? (
            <KeyContext key={child.key} value>
                <Node node={child} />
            </KeyContext>
        ) : (
            <Node key={child.key} node={child} />
        ),
    );
    const divided = node.divide !== "none";
    /* A hairline between children is a Separator, stopping at the shared
       leading column when the list is inset. */
    const cells = divided
        ? children.flatMap((child, index) => {
              const cell = (
                  <div
                      className={cn(
                          "flex min-w-0 flex-col",
                          pressRole(node.children[index]) === "item" ? "" : "py-2.5",
                      )}
                      data-happy-desktop-ui="gen-ui-box-cell"
                      key={node.children[index]?.key}
                  >
                      {child}
                  </div>
              );
              return index === 0
                  ? [cell]
                  : [
                        <Separator
                            className={
                                node.divide === "inset" && node.leading !== "none"
                                    ? cn(INSET[node.leading], "self-stretch data-horizontal:w-auto")
                                    : undefined
                            }
                            key={`${node.children[index]?.key ?? index}-rule`}
                        />,
                        cell,
                    ];
          })
        : node.equal
          ? Children.map(children, (child) => (
                <div
                    className={cn(
                        "flex min-w-0 flex-1 basis-0 flex-col",
                        node.wrap && "min-w-[max(104px,calc((100%-3*16px)/4))]",
                    )}
                >
                    {child}
                </div>
            ))
          : children;
    const nested = node.role === "card" && inCard;
    const section = node.role === "section";
    const row = node.direction === "row" && !(node.role === "actions" && host.compact);
    const box = (
        <div
            className={cn(
                "flex min-w-0",
                row ? "flex-row" : "flex-col",
                divided ? "gap-0" : GAP[node.gap],
                node.role === "actions" && host.compact ? "items-stretch" : ALIGN[node.align],
                node.justify === "between" && "justify-between",
                node.justify === "end" && "justify-end",
                node.wrap && "flex-wrap",
                node.grow && "flex-auto",
                node.role === "actions" && "pt-1",
                node.role === "tile" && "gap-0.5 [&>:first-child]:mb-2",
                node.role === "item" &&
                    node.leading === "icon" &&
                    "[&>:first-child]:min-w-4 [&>:first-child]:flex-none",
                node.role === "item" &&
                    node.leading === "thumb" &&
                    "[&>:first-child]:min-w-10 [&>:first-child]:flex-none",
                section && !inSection && "border-t pt-3 first:border-t-0 first:pt-0",
                stacks &&
                    "flex-wrap gap-y-0.5 [&>:not([data-fixed])]:max-w-max [&>:not([data-fixed])]:min-w-min [&>:not([data-fixed])]:flex-1 [&>:not([data-fixed])]:basis-0 [&>[data-grow]]:max-w-none",
            )}
            data-align={node.align}
            data-direction={node.direction}
            data-divide={node.divide}
            data-equal={node.equal ? "" : undefined}
            data-gap={node.gap}
            data-grow={node.grow ? "" : undefined}
            data-happy-desktop-ui={`gen-ui-box-${node.role}`}
            data-justify={node.justify}
            data-leading={node.leading}
            data-nested={nested ? "" : undefined}
            data-role={node.role}
            data-stacks={stacks ? "" : undefined}
            data-wrap={node.wrap ? "" : undefined}
        >
            {cells}
        </div>
    );
    if (node.role === "notice")
        return (
            <Alert
                data-tone={node.tone ?? "neutral"}
                role="note"
                variant={node.tone === "danger" ? "destructive" : "default"}
            >
                {box}
            </Alert>
        );
    const framed =
        node.role === "card" && !nested ? (
            <Card size="sm">
                <CardContent>{box}</CardContent>
            </Card>
        ) : (
            box
        );
    const carded = node.role === "card" ? <InCardContext value>{framed}</InCardContext> : framed;
    return section ? <InSectionContext value>{carded}</InSectionContext> : carded;
}

function GridView(props: { node: GenUiGrid }) {
    const { node } = props;
    const count = Math.max(node.columns.length, 1);
    const rows: GenUiRenderNode[][] = [];
    node.children.forEach((child, index) => {
        const row = Math.floor(index / count);
        (rows[row] ??= []).push(child);
    });
    if (node.density === "pairs")
        return (
            <ScrollArea axes="horizontal" className="min-w-0">
                <div
                    className="grid min-w-0 gap-x-4 gap-y-1.5"
                    data-happy-desktop-ui="gen-ui-grid"
                    role="table"
                    style={{
                        gridTemplateColumns: node.columns
                            .map((column) => (column.width === "fill" ? "minmax(0, 1fr)" : "auto"))
                            .join(" "),
                    }}
                >
                    {node.children.map((child, index) => {
                        const column = node.columns[index % count];
                        return (
                            <div
                                className={cn(
                                    "flex min-w-0 flex-col justify-center",
                                    column?.align === "end" && "items-end",
                                )}
                                key={child.key}
                                role={
                                    child.type === "text" && child.role === "rowhead"
                                        ? "rowheader"
                                        : "cell"
                                }
                            >
                                <Node node={child} />
                            </div>
                        );
                    })}
                </div>
            </ScrollArea>
        );
    const [head, ...body] = node.header ? rows : [undefined, ...rows];
    const cell = (child: GenUiRenderNode, columnIndex: number) => {
        const column = node.columns[columnIndex];
        return column?.align === "end" ? (
            <div className="flex flex-col items-end">
                <Node node={child} />
            </div>
        ) : (
            <Node node={child} />
        );
    };
    return (
        <Table data-happy-desktop-ui="gen-ui-grid">
            {head ? (
                <TableHeader>
                    <TableRow>
                        {head.map((child, columnIndex) => (
                            <TableHead
                                className={
                                    node.columns[columnIndex]?.align === "end"
                                        ? "text-right"
                                        : undefined
                                }
                                key={child.key}
                            >
                                {cell(child, columnIndex)}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
            ) : null}
            <TableBody>
                {body.map((row, rowIndex) => (
                    <TableRow key={row?.[0]?.key ?? rowIndex}>
                        {(row ?? []).map((child, columnIndex) => (
                            <TableCell
                                className={
                                    node.columns[columnIndex]?.align === "end"
                                        ? "text-right"
                                        : undefined
                                }
                                key={child.key}
                            >
                                {cell(child, columnIndex)}
                            </TableCell>
                        ))}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

/** A carousel card's width: three and a quarter across, or one leading card when compact. */
const SCROLL_COMPACT_WIDTH = {
    landscape: "w-[72%]",
    square: "w-[60%]",
    portrait: "w-[48%]",
} as const;

/** The arrows sit on the middle of a card's picture, which is 3:2, 1:1 or 3:4 of its width. */
const SCROLL_ARROW_TOP = {
    landscape: "top-[calc((100cqw-36px)/3.25/3-14px)]",
    square: "top-[calc((100cqw-36px)/3.25/2-14px)]",
    portrait: "top-[calc((100cqw-36px)/3.25*2/3-14px)]",
} as const;

function ScrollView(props: { node: GenUiScroll }) {
    const { node } = props;
    const host = useContext(HostContext);
    const scroller = useRef<HTMLDivElement | null>(null);
    /* No arrows until the cards are measured: one shown before then could vanish. */
    const [edges, setEdges] = useState({ start: true, end: true });
    const edgesRead = (element: HTMLDivElement) => {
        const start = element.scrollLeft <= 1;
        const end = element.scrollLeft + element.clientWidth >= element.scrollWidth - 1;
        if (start !== edges.start || end !== edges.end) setEdges({ start, end });
    };
    const page = (direction: 1 | -1) => {
        const element = scroller.current;
        if (!element) return;
        const card = element.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="gen-ui-scroll-item"]',
        );
        const step = card ? card.offsetWidth + 12 : element.clientWidth;
        element.scrollBy({ left: direction * step * 2, behavior: "smooth" });
    };
    const arrow = (side: "start" | "end") => (
        <Button
            aria-label={side === "start" ? "Previous" : "Next"}
            className={cn(
                "absolute z-10",
                SCROLL_ARROW_TOP[node.shape],
                side === "start" ? "left-2" : "right-2",
            )}
            onClick={() => page(side === "start" ? -1 : 1)}
            size="icon-sm"
            variant="outline"
        >
            {side === "start" ? <ChevronLeftIcon /> : <ChevronRightIcon />}
        </Button>
    );
    return (
        <div
            className="@container relative flex min-w-0"
            data-happy-desktop-ui="gen-ui-scroll"
            data-shape={node.shape}
        >
            <div
                className="no-scrollbar w-full min-w-0 flex-auto snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
                onScroll={(event) => edgesRead(event.currentTarget)}
                ref={(element) => {
                    scroller.current = element;
                    if (!element) return;
                    /* Whether anything lies past the end is known only once the
                       cards are laid out, and changes with the width. */
                    const observer = new ResizeObserver(() => edgesRead(element));
                    observer.observe(element);
                    return () => observer.disconnect();
                }}
            >
                <div className="flex gap-3" role="list">
                    {node.children.map((child) => (
                        <div
                            className={cn(
                                "flex flex-none snap-start *:flex-auto [&_[data-justify=between][data-direction=row]]:flex-wrap",
                                host.compact
                                    ? SCROLL_COMPACT_WIDTH[node.shape]
                                    : "w-[calc((100%-36px)/3.25)]",
                            )}
                            data-happy-desktop-ui="gen-ui-scroll-item"
                            key={child.key}
                            role="listitem"
                        >
                            <Node node={child} />
                        </div>
                    ))}
                </div>
            </div>
            {edges.start ? null : arrow("start")}
            {edges.end ? null : arrow("end")}
        </div>
    );
}

/* ---- Input ----------------------------------------------------------------- */

const BUTTON_VARIANT = {
    primary: "default",
    secondary: "outline",
    plain: "ghost",
    chip: "outline",
} as const;

function ButtonView(props: { node: GenUiButton }) {
    const { node } = props;
    const { press, run, disabled, chosen, supported } = useActivation(
        node.key,
        node.action,
        node.group,
    );
    const chip = node.variant === "chip";
    const glyph = press === "done" || chosen ? "check" : node.icon;
    const Glyph = glyph === undefined ? undefined : genUiLucideIcons[glyph];
    return (
        <Button
            aria-pressed={chosen || press !== "idle" ? true : undefined}
            className="max-w-full min-w-0"
            data-button-tone={node.tone}
            data-chip={chip ? "" : undefined}
            data-gen-ui-key={node.key}
            data-happy-desktop-ui="gen-ui-button"
            data-picked={chosen ? "" : undefined}
            data-press={press}
            disabled={disabled || press !== "idle"}
            onClick={run}
            size={chip ? "sm" : "default"}
            title={supported ? undefined : NOT_SUPPORTED}
            variant={node.tone === "danger" ? "destructive" : BUTTON_VARIANT[node.variant]}
        >
            {press === "pending" ? (
                <Spinner data-icon="inline-start" />
            ) : Glyph ? (
                <Glyph data-icon="inline-start" />
            ) : null}
            <span className="min-w-0 truncate">{node.label}</span>
        </Button>
    );
}

/* A press without an action draws its child, not tappable. */
function PressView(props: { node: GenUiPress }) {
    const { node } = props;
    if (node.action) return <ActivePress action={node.action} node={node} />;
    return (
        <div
            className="flex min-w-0 flex-col"
            data-gen-ui-key={node.key}
            data-happy-desktop-ui="gen-ui-press"
            data-role={node.role}
        >
            {node.children.map((child) => (
                <Node key={child.key} node={child} />
            ))}
        </div>
    );
}

/**
 * A pressable area. An `item` row is the stock Item pressed through Base UI's
 * Button (as ResultCard presses its Item), with the hover fill on the row
 * around it; a plain press or a carousel tile is the bare button around its
 * children, and a tile's picture dims under the pointer.
 */
function ActivePress(props: { node: GenUiPress; action: GenUiAction }) {
    const { node } = props;
    const { press, run, disabled, chosen, supported } = useActivation(
        node.key,
        props.action,
        node.group,
    );
    const shared = {
        "aria-pressed": node.group === undefined ? undefined : chosen,
        "data-gen-ui-key": node.key,
        "data-happy-desktop-ui": "gen-ui-press",
        "data-picked": chosen ? "" : undefined,
        "data-press": press,
        "data-role": node.role,
        onClick: run,
        title: supported ? undefined : NOT_SUPPORTED,
    } as const;
    const children = node.children.map((child) => <Node key={child.key} node={child} />);
    if (node.role === "item")
        return (
            <div className="-mx-2 rounded-lg hover:bg-muted has-disabled:opacity-50 has-disabled:hover:bg-transparent">
                <Item {...shared} render={<button disabled={disabled} type="button" />} size="sm">
                    <ItemContent>
                        {/* A button centres its text; the row's words read from the start. */}
                        <div className="flex min-w-0 flex-col text-start">{children}</div>
                    </ItemContent>
                </Item>
            </div>
        );
    return (
        <Button
            {...shared}
            className="h-auto w-full min-w-0 flex-col items-stretch p-0"
            disabled={disabled}
            variant="ghost"
        >
            <div className="flex min-w-0 flex-col text-start">{children}</div>
        </Button>
    );
}

/* ---- Data ------------------------------------------------------------------ */

/**
 * A pill is the stock Badge: destructive for danger, secondary for neutral,
 * and outline for any other tone, whose ink then marks its icon, or a dot
 * where it has none.
 */
function PillView(props: { node: GenUiPill }) {
    const { node } = props;
    const Glyph = node.icon === undefined ? undefined : genUiLucideIcons[node.icon];
    const plain = node.tone === "neutral" || node.tone === "danger";
    return (
        <Badge
            className="max-w-full"
            data-happy-desktop-ui="gen-ui-pill"
            data-tone={node.tone}
            variant={
                node.tone === "danger"
                    ? "destructive"
                    : node.tone === "neutral"
                      ? "secondary"
                      : "outline"
            }
        >
            {Glyph ? (
                <Glyph
                    data-icon="inline-start"
                    style={plain ? undefined : { color: genUiInk(node.tone) }}
                />
            ) : plain ? null : (
                <span
                    aria-hidden="true"
                    className="size-1.5 flex-none rounded-full"
                    style={{ background: genUiInk(node.tone) }}
                />
            )}
            <span className="min-w-0 truncate">{node.text}</span>
        </Badge>
    );
}

function MarkerView(props: { node: GenUiMarker }) {
    const host = useContext(HostContext);
    const { status, rail } = props.node;
    return (
        <span
            className="flex w-5 flex-none flex-col items-center self-stretch"
            data-happy-desktop-ui="gen-ui-marker"
            data-status={status}
        >
            {/* Circular step indicator above the timeline rail: 20px circle using theme tokens. */}
            <span
                className={cn(
                    "flex size-5 flex-none items-center justify-center rounded-full border [&_svg]:size-3",
                    status === "done"
                        ? "border-transparent bg-primary text-primary-foreground"
                        : status === "failed"
                          ? "border-transparent bg-destructive/10 text-destructive dark:bg-destructive/20"
                          : "border-border bg-background text-foreground",
                )}
            >
                {status === "done" ? (
                    <CheckIcon />
                ) : status === "failed" ? (
                    <XIcon />
                ) : status === "active" ? (
                    <span
                        className={cn(
                            "size-2 rounded-full bg-primary",
                            !host.still && "animate-pulse motion-reduce:animate-none",
                        )}
                        data-still={host.still ? "" : undefined}
                    />
                ) : null}
            </span>
            {rail ? (
                <span className="mt-1 -mb-3 flex min-h-2 flex-auto justify-center">
                    <Separator orientation="vertical" />
                </span>
            ) : null}
        </span>
    );
}

function SparkView(props: { node: GenUiSpark }) {
    const width = 120;
    const height = 28;
    const { values, tone } = props.node;
    const low = Math.min(...values);
    const high = Math.max(...values);
    const span = high - low || 1;
    const line = values
        .map((value, index) => {
            const x = (index / (values.length - 1)) * width;
            /* One pixel of air above and below the 1.5px stroke. */
            const y = 2 + (1 - (value - low) / span) * (height - 4);
            return `${index === 0 ? "M" : "L"}${x},${y}`;
        })
        .join("");
    return (
        <svg
            aria-hidden="true"
            className="mt-1 block h-7 overflow-visible"
            data-happy-desktop-ui="gen-ui-spark"
            data-tone={tone}
            height={height}
            preserveAspectRatio="none"
            style={{ color: genUiInk(tone) }}
            viewBox={`0 0 ${width} ${height}`}
            width="100%"
        >
            <path
                d={`${line}L${width},${height}L0,${height}Z`}
                fill="currentColor"
                opacity={0.08}
            />
            <path
                d={line}
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
}

/* ---- One node ---------------------------------------------------------------- */

function Node(props: { node: GenUiRenderNode }): ReactNode {
    const { node } = props;
    const host = useContext(HostContext);
    switch (node.type) {
        case "box":
            return <BoxView node={node} />;
        case "grid":
            return <GridView node={node} />;
        case "scroll":
            return <ScrollView node={node} />;
        case "switch": {
            const shown = host.compact
                ? (node.compact ?? node.regular)
                : (node.regular ?? node.compact);
            return shown ? <Node node={shown} /> : null;
        }
        case "text":
            return <TextView node={node} />;
        case "icon": {
            const Glyph = genUiLucideIcons[node.name];
            return (
                <span
                    className={cn(
                        "flex flex-none items-center justify-center",
                        node.role === "leading" ? "h-5 w-4" : "self-center",
                    )}
                    data-happy-desktop-ui="gen-ui-icon"
                    data-role={node.role}
                    data-tone={node.tone}
                    style={{ color: genUiInk(node.tone) }}
                >
                    <Glyph aria-hidden="true" size={node.role === "leading" ? 16 : 14} />
                </span>
            );
        }
        case "image":
            return <Picture node={node} />;
        case "pill":
            return <PillView node={node} />;
        case "button":
            return <ButtonView node={node} />;
        case "press":
            return <PressView node={node} />;
        case "bar":
            return (
                <Progress
                    aria-label={`${String(Math.round(node.value * 100))}%`}
                    data-happy-desktop-ui="gen-ui-bar"
                    data-tone={node.tone}
                    value={Math.round(node.value * 100)}
                />
            );
        case "marker":
            return <MarkerView node={node} />;
        case "spark":
            return <SparkView node={node} />;
        case "plot":
            return <GenUiPlot plot={node} />;
        case "code":
            return (
                <CodeBlockFrame data-happy-desktop-ui="gen-ui-code">
                    <CodeBlockHeader>
                        <CodeBlockTitle>{node.title ?? node.language ?? "Code"}</CodeBlockTitle>
                        <CodeBlockActions>
                            <CodeBlockCopyButton value={node.text} />
                        </CodeBlockActions>
                    </CodeBlockHeader>
                    {/* The highlighter is the app's Pierre renderer; it scrolls
                        inside the frame past a readable height. */}
                    <ScrollArea
                        axes="both"
                        className="max-h-[408px]"
                        data-happy-desktop-ui="gen-ui-code-body"
                    >
                        <CodeBlock lang={node.language} text={node.text} />
                    </ScrollArea>
                </CodeBlockFrame>
            );
    }
}

/* ---- Root -------------------------------------------------------------------- */

type Viewing = { readonly items: readonly GenUiViewerItem[]; readonly index: number };

/**
 * GenUiRenderView — one render document as part of an agent's reply, on the
 * chat's own surface. A document with nothing drawable shows its `fallback`
 * as plain text, or nothing.
 */
export function GenUiRenderView(props: GenUiRenderViewProps) {
    const { document } = props;
    const [compact, setCompact] = useState(false);
    const [picked, setPicked] = useState<ReadonlyMap<string, string>>(new Map());
    const [viewing, setViewing] = useState<Viewing | null>(null);
    const supported = props.actionsSupported ?? ALL_ACTIONS;
    const onAction = props.onAction;
    const host: Host = {
        act: async (elementKey, action) => {
            await onAction?.(elementKey, action);
        },
        supported: (action) => supported.has(action.type),
        fileUrl: props.fileUrl,
        still: props.still ?? false,
        compact,
        viewerOpen: (elementKey, group, index) => {
            if (props.onViewerOpen) {
                props.onViewerOpen(elementKey, group, index);
                return;
            }
            const items = document.viewers.get(group);
            if (items?.[index]) setViewing({ items, index });
        },
        picked,
        pick: (group, elementKey) => {
            if (picked.has(group)) return;
            setPicked(new Map([...picked, [group, elementKey]]));
        },
        settled: props.settled ?? NONE_SETTLED,
    };
    const shown = viewing ? viewing.items[viewing.index] : undefined;
    const step = (direction: 1 | -1) => {
        if (!viewing) return;
        const count = viewing.items.length;
        setViewing({ items: viewing.items, index: (viewing.index + direction + count) % count });
    };
    return (
        <HostContext value={host}>
            <div
                className="flex min-w-0 flex-col text-sm text-foreground"
                data-compact={compact ? "" : undefined}
                data-happy-desktop-ui="gen-ui"
                ref={(element) => {
                    if (!element) return;
                    /* `switch` draws its compact layout below the regular width. */
                    const observer = new ResizeObserver((entries) => {
                        const width = entries[0]?.contentRect.width;
                        if (width !== undefined && width > 0) setCompact(width < REGULAR_MIN_WIDTH);
                    });
                    observer.observe(element);
                    return () => observer.disconnect();
                }}
            >
                {document.root ? (
                    <Node node={document.root} />
                ) : document.fallback !== undefined ? (
                    <p className="text-base wrap-break-word">{document.fallback}</p>
                ) : null}
            </div>
            {viewing && shown ? (
                <ModalOverlay onDismiss={() => setViewing(null)} placement="fill">
                    <Lightbox
                        alt={shown.alt}
                        caption={shown.caption ?? shown.alt}
                        imageThumbnail={{
                            url: thumbhashDataUrl(shown.thumbhash),
                            width: shown.width,
                            height: shown.height,
                        }}
                        imageUrl={props.fileUrl(shown.file)}
                        onClose={() => setViewing(null)}
                        {...(viewing.items.length > 1
                            ? {
                                  onNext: () => step(1),
                                  onPrevious: () => step(-1),
                                  position: { index: viewing.index, total: viewing.items.length },
                              }
                            : {})}
                    />
                </ModalOverlay>
            ) : null}
        </HostContext>
    );
}
