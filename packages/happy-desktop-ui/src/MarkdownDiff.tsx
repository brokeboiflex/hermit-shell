import { partitionComponentProps } from "./componentProps";
import {
    createContext,
    useContext,
    useState,
    type ComponentPropsWithoutRef,
    type CSSProperties,
    type ReactNode,
} from "react";
import Markdown, { type Components, type ExtraProps } from "react-markdown";
import { UnfoldVerticalIcon } from "lucide-react";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Separator } from "./components/ui/separator";
import { cn } from "./lib/utils";
import { DiffSnippet, type DiffLine } from "./DiffSnippet";
import type { FileLinkOpenHandler, FileOpenHandler } from "./fileReference";
import type { MessageReferences } from "./messageReferences";
import type { MarkdownDiffCode, MarkdownDiffModel } from "./markdownDiffModel";
import { markdownDiffTree, type MarkdownDiffSlot } from "./markdownDiffTree";
import {
    MarkdownDocumentFrame,
    MarkdownDocumentPre,
    markdownDocumentComponents,
    markdownFileUrlTransform,
    type MarkdownDocumentReferences,
} from "./MarkdownDocument";

export type MarkdownDiffProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** The comparison to draw, from `markdownDiffCompute`. */
    diff: MarkdownDiffModel;
    /**
     * Unchanged top-level blocks kept in view on each side of a change. A
     * longer unchanged run folds behind a control that shows it. Omit it to
     * show the whole document.
     */
    unchangedContext?: number;
    /** Opens a link to another file, as `MarkdownDocument` does. */
    onFileOpen?: FileOpenHandler;
    /** Opens a `happy://` or `happy-file://` file link, as `MarkdownDocument` does. */
    onFileLinkOpen?: FileLinkOpenHandler;
    /** Reads and opens the `happy://` links to Happy entities, as `MarkdownDocument` does. */
    entities?: MessageReferences;
    /** Resolves the document's own relative references, as `MarkdownDocument` does. */
    references?: MarkdownDocumentReferences;
    /** `scroll`, the default, or `inline`, as `MarkdownDocument` lays out. */
    flow?: "scroll" | "inline";
};

type MarkdownDiffSlots = {
    readonly slots: ReadonlyMap<string, MarkdownDiffSlot>;
    readonly onFoldExpand: (first: number) => void;
};

const MarkdownDiffSlotsContext = createContext<MarkdownDiffSlots>({
    slots: new Map(),
    onFoldExpand: () => {},
});

/** The diff attributes the tree put on an element, for a component that draws its own. */
function diffAttributes(props: object): Record<string, string> {
    const attributes: Record<string, string> = {};
    for (const name of ["data-markdown-diff", "data-markdown-diff-moved"]) {
        const value = (props as Record<string, unknown>)[name];
        if (typeof value === "string") attributes[name] = value;
    }
    return attributes;
}

type DiffStatus = { readonly change?: string; readonly moved: boolean };

function diffStatus(props: object): DiffStatus {
    const attributes = diffAttributes(props);
    return {
        change: attributes["data-markdown-diff"],
        moved: attributes["data-markdown-diff-moved"] !== undefined,
    };
}

/*
 * What a change looks like, on the document's own elements. A whole added or
 * removed block sits on its diff wash (the diff tokens in theme.css), with no
 * bar or border of its own; the wash bleeds 8px past the text on both sides so
 * the text stays exactly where it would be unchanged. Removed content is
 * struck through in the removed ink. A moved block takes the primary colour
 * instead, faintly, and the place it left is only a ghost.
 */
const DIFF_INK = {
    removed: "text-(--diff-removed-text) line-through decoration-(--diff-removed-border)",
    moved: "text-foreground no-underline",
    movedFrom: "text-muted-foreground no-underline",
} as const;
const DIFF_WASH = {
    added: "bg-(--diff-added-bg)",
    removed: "bg-(--diff-removed-bg)",
    moved: "bg-[color-mix(in_oklch,var(--primary)_10%,var(--background))]",
    movedFrom: "bg-[color-mix(in_oklch,var(--primary)_4%,var(--background))]",
} as const;

function diffWash(status: DiffStatus): string | undefined {
    if (status.change !== "added" && status.change !== "removed") return undefined;
    if (status.moved) return status.change === "removed" ? DIFF_WASH.movedFrom : DIFF_WASH.moved;
    return DIFF_WASH[status.change];
}

function diffInk(status: DiffStatus): string | undefined {
    if (status.change !== "removed" && !(status.moved && status.change === "added"))
        return undefined;
    if (status.moved) return status.change === "removed" ? DIFF_INK.movedFrom : DIFF_INK.moved;
    return DIFF_INK.removed;
}

/** A block (paragraph, heading, list, fence): its wash bleeds into the gutter. */
function diffBlockClass(status: DiffStatus, list = false): string | undefined {
    const wash = diffWash(status);
    return cn(
        diffInk(status),
        wash && cn("-mx-2 rounded px-2", wash, list && "ps-8"),
        // A moved block's ink stays the document's own wherever it lands.
        status.moved && status.change !== "removed" && status.change !== "added" && DIFF_INK.moved,
    );
}

/** Wraps a document element so it carries its change. */
function diffElement<T extends keyof Components>(
    tag: T,
    classOf: (status: DiffStatus, props: Record<string, unknown>) => string | undefined,
): NonNullable<Components[T]> {
    const Base = markdownDocumentComponents[tag] as unknown as (
        props: Record<string, unknown>,
    ) => ReactNode;
    const DiffElement = (props: Record<string, unknown>) => {
        const extra = classOf(diffStatus(props), props);
        return Base({
            ...props,
            className: cn(props["className"] as string | undefined, extra),
        });
    };
    return DiffElement as unknown as NonNullable<Components[T]>;
}

/** A list item's wash is painted behind it, reaching back over its marker. */
function diffItemClass(status: DiffStatus, props: Record<string, unknown>): string | undefined {
    const wash = diffWash(status);
    if (wash === undefined) return diffInk(status);
    const task = String(props["className"] ?? "").includes("task-list-item");
    return cn(
        diffInk(status),
        "relative z-0 before:absolute before:inset-y-0 before:-right-2 before:-z-1 before:rounded before:content-['']",
        task ? "before:-left-7" : "before:-left-8",
        wash.replace(/^bg-/u, "before:bg-"),
    );
}

/** Tables are washed cell by cell: a row has no box of its own to bleed. */
function diffTableClass(status: DiffStatus): string | undefined {
    if (status.change === "added") return "[&_:is(th,td)]:bg-(--diff-added-bg)";
    if (status.change === "removed")
        return cn(DIFF_INK.removed, "[&_:is(th,td)]:bg-(--diff-removed-bg)");
    return undefined;
}

function diffRowClass(status: DiffStatus): string | undefined {
    if (status.change === "added") return "[&>:is(th,td)]:bg-(--diff-added-bg)";
    if (status.change === "removed")
        return cn(DIFF_INK.removed, "[&>:is(th,td)]:bg-(--diff-removed-bg)");
    return undefined;
}

function diffCellClass(status: DiffStatus): string | undefined {
    if (status.change === "added") return "bg-(--diff-added-bg)";
    if (status.change === "removed") return cn(DIFF_INK.removed, "bg-(--diff-removed-bg)");
    return undefined;
}

/** A rule is nothing but its line, so it sits on the change's wash. */
const DiffRule = (props: ComponentPropsWithoutRef<"hr"> & ExtraProps) => {
    const status = diffStatus(props);
    const wash = diffWash(status);
    return wash === undefined ? (
        <Separator className="my-6" />
    ) : (
        <div className={cn("my-6 rounded py-1", wash)} {...diffAttributes(props)}>
            <Separator />
        </div>
    );
};

/** Inline changes: inserted words underlined on green, deleted ones struck on red. */
const DiffIns = ({
    children,
    node: _node,
    ...props
}: ComponentPropsWithoutRef<"ins"> & ExtraProps) => (
    <ins
        {...props}
        className={
            "data-markdown-diff-inline" in props
                ? "rounded-sm bg-(--diff-inline-added-bg) text-(--diff-inline-added-text) underline decoration-(--diff-added-border) decoration-1 underline-offset-3 [box-decoration-break:clone] [&_a]:text-inherit"
                : undefined
        }
    >
        {children}
    </ins>
);

const DiffDel = ({
    children,
    className,
    node: _node,
    ...props
}: ComponentPropsWithoutRef<"del"> & ExtraProps) =>
    "data-markdown-diff-inline" in props ? (
        <del
            {...props}
            className="rounded-sm bg-(--diff-inline-removed-bg) text-(--diff-inline-removed-text) line-through decoration-(--diff-removed-border) [box-decoration-break:clone] [&_a]:text-inherit"
        >
            {children}
        </del>
    ) : (
        <del {...props} className={cn("text-muted-foreground", className)}>
            {children}
        </del>
    );

/**
 * A change a rendering cannot show — a heading's previous level, a task ticked
 * — as a stock secondary Badge after the block's text, in the badge's own
 * size whatever the block's. It is never struck through.
 */
const DiffSpan = ({
    children,
    node: _node,
    ...props
}: ComponentPropsWithoutRef<"span"> & ExtraProps) =>
    "data-markdown-diff-note" in props ? (
        <Badge className="ms-2" data-markdown-diff-note="" variant="secondary">
            {children}
        </Badge>
    ) : (
        <span {...props}>{children}</span>
    );

/**
 * A whole fenced block that was added or removed is the document's own code
 * block, inside a frame that says which; its status rides on the inner
 * `<code>`, where the renderer puts a code node's properties.
 */
const DiffPre = (props: ComponentPropsWithoutRef<"pre"> & ExtraProps) => {
    const code = props.node?.children.find(
        (child) => child.type === "element" && child.tagName === "code",
    );
    const status = code?.type === "element" ? code.properties["dataMarkdownDiffCode"] : undefined;
    if (typeof status !== "string") return <MarkdownDocumentPre {...props} />;
    const moved =
        code?.type === "element" && code.properties["dataMarkdownDiffCodeMoved"] !== undefined;
    return (
        <div
            className={cn(
                "happy-markdown-diff__code my-6 first:mt-0 [&>*]:my-0",
                diffBlockClass({ change: status, moved }),
                (status === "added" || status === "removed") && "py-2",
            )}
            data-happy-desktop-ui="markdown-diff-code"
            data-markdown-diff={status}
            data-markdown-diff-moved={moved ? "" : undefined}
        >
            <MarkdownDocumentPre {...props} />
        </div>
    );
};

function codeLabel(block: MarkdownDiffCode): string | undefined {
    if (block.lang === block.langBefore) return block.lang;
    return `${block.langBefore ?? "text"} → ${block.lang ?? "text"}`;
}

/** A fenced block that changed, as the product's line diff of its source. */
function DiffCodeChange(props: { block: MarkdownDiffCode }) {
    const lines = props.block.lines.map(
        (line): DiffLine =>
            line.change === "inserted"
                ? { kind: "add", number: line.numberAfter, text: line.text }
                : line.change === "deleted"
                  ? { kind: "del", number: line.numberBefore, text: line.text }
                  : { kind: "context", number: line.numberAfter, text: line.text },
    );
    const label = codeLabel(props.block);
    return (
        <div
            className="happy-markdown-diff__code my-6 first:mt-0"
            data-happy-desktop-ui="markdown-diff-code"
            data-markdown-diff="changed"
        >
            <DiffSnippet
                {...(label === undefined ? {} : { file: label })}
                lines={lines}
                stats={{
                    added: lines.filter((line) => line.kind === "add").length,
                    removed: lines.filter((line) => line.kind === "del").length,
                }}
            />
        </div>
    );
}

function DiffFold(props: { count: number; first: number }) {
    const { onFoldExpand } = useContext(MarkdownDiffSlotsContext);
    return (
        // The control's text lines up with the text column; its padding and
        // hover fill hang into the gutter, as a wash does.
        <div
            className="my-6 flex items-center first:mt-0"
            data-happy-desktop-ui="markdown-diff-fold"
        >
            <Button
                className="-ms-2"
                onClick={() => onFoldExpand(props.first)}
                size="sm"
                variant="ghost"
            >
                <UnfoldVerticalIcon data-icon="inline-start" />
                {`Show ${String(props.count)} unchanged blocks`}
            </Button>
        </div>
    );
}

/** A placeholder `div` the tree left for a slot draws that slot; any other is a `div`. */
const DiffDiv = ({ node: _node, ...props }: ComponentPropsWithoutRef<"div"> & ExtraProps) => {
    const { slots } = useContext(MarkdownDiffSlotsContext);
    const key = (props as Record<string, unknown>)["data-markdown-diff-slot"];
    const slot = typeof key === "string" ? slots.get(key) : undefined;
    if (slot?.kind === "code") return <DiffCodeChange block={slot.block} />;
    if (slot?.kind === "fold") return <DiffFold count={slot.count} first={slot.first} />;
    return <div {...props} />;
};

/** Headings keep the document's no-`id` rule and type ramp, and carry their diff status. */
const diffHeading = (
    tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6",
): NonNullable<Components[typeof tag]> => {
    const Base = markdownDocumentComponents[tag] as unknown as (props: {
        children?: ReactNode;
        className?: string;
    }) => ReactNode;
    /* The change marks ride on the heading itself, so it stays a direct child
       of the document and keeps the type ramp's space above it. */
    const DiffHeading = ({ children, ...props }: { children?: ReactNode }) =>
        Base({
            ...diffAttributes(props),
            children,
            className: diffBlockClass(diffStatus(props)),
        });
    return DiffHeading as NonNullable<Components[typeof tag]>;
};

const markdownDiffComponents: Components = {
    ...markdownDocumentComponents,
    blockquote: diffElement("blockquote", (status) => cn(diffInk(status), diffWash(status))),
    del: DiffDel,
    div: DiffDiv,
    hr: DiffRule,
    ins: DiffIns,
    li: diffElement("li", diffItemClass),
    ol: diffElement("ol", (status) => diffBlockClass(status, true)),
    p: diffElement("p", (status) => diffBlockClass(status)),
    pre: DiffPre,
    span: DiffSpan,
    table: diffElement("table", diffTableClass),
    td: diffElement("td", diffCellClass),
    th: diffElement("th", diffCellClass),
    tr: diffElement("tr", diffRowClass),
    ul: diffElement("ul", (status) => diffBlockClass(status, true)),
    h1: diffHeading("h1"),
    h2: diffHeading("h2"),
    h3: diffHeading("h3"),
    h4: diffHeading("h4"),
    h5: diffHeading("h5"),
    h6: diffHeading("h6"),
};

/**
 * C-331 MarkdownDiff — two versions of a Markdown document, read as one
 * rendered document.
 *
 * The document is drawn by the same renderer and on the same surface as
 * `MarkdownDocument`, so a heading, table, or fenced block in the diff reads
 * exactly as it does when the file is opened. An added block sits on the
 * added wash and a removed one on the removed wash, struck through; inside a
 * changed block, inserted words are underlined on green and deleted ones
 * struck on red. A changed fence is the product's line diff of its source. A
 * moved block is tinted with the link colour where it arrived and left as a
 * faded ghost where it was. A change a rendering cannot show — a heading's
 * level, a task ticked — is said in a short note beside it.
 *
 * Props only: the caller computes the diff with `markdownDiffCompute`.
 * Unfolding an unchanged run is local to this view.
 */
export function MarkdownDiff(props: MarkdownDiffProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "diff",
        "unchangedContext",
        "onFileOpen",
        "onFileLinkOpen",
        "entities",
        "references",
        "flow",
    ]);
    const [expanded, setExpanded] = useState<ReadonlySet<number>>(() => new Set());
    const tree = markdownDiffTree(local.diff, local.unchangedContext, expanded);
    const slots: MarkdownDiffSlots = {
        slots: tree.slots,
        onFoldExpand: (first) => setExpanded((current) => new Set(current).add(first)),
    };
    // The tree is already built; the plugin hands it to the renderer in place
    // of parsing the empty source.
    const remarkPlugins = [() => () => tree.root];
    return (
        <MarkdownDocumentFrame
            className={cn("happy-markdown-diff", local.className)}
            data-testid={local["data-testid"]}
            entities={local.entities}
            flow={local.flow}
            onFileLinkOpen={local.onFileLinkOpen}
            onFileOpen={local.onFileOpen}
            part="markdown-diff"
            references={local.references}
            style={local.style}
        >
            <MarkdownDiffSlotsContext.Provider value={slots}>
                <Markdown
                    components={markdownDiffComponents}
                    remarkPlugins={remarkPlugins}
                    urlTransform={markdownFileUrlTransform}
                >
                    {""}
                </Markdown>
            </MarkdownDiffSlotsContext.Provider>
        </MarkdownDocumentFrame>
    );
}
