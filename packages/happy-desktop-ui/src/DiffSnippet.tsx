import { type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { partitionComponentProps } from "./componentProps";
import { Badge } from "./components/ui/badge";
import {
    CodeBlock,
    CodeBlockContent,
    CodeBlockHeader,
    CodeBlockLine,
    CodeBlockTitle,
} from "./components/ui/code-block";
import { compactCount, changeCountLabel } from "./countText";
import { FileTreeFamilyIcon, fileTreeFamily } from "./FileTree";
import { useHighlightedCode } from "./hooks/use-highlighted-code";
export type DiffLineKind = "add" | "del" | "context" | "meta";
export type DiffLine = {
    kind: DiffLineKind;
    number?: number;
    text: string;
};
/** Whole-file text shown highlighted, as the file it is, instead of diff lines. */
export type DiffSnippetSource = {
    text: string;
    /** File name the highlighting language is inferred from. */
    name: string;
    /** Explicit highlighting language, when the producer knows it. */
    lang?: string;
};
export type DiffSnippetProps = Omit<HTMLAttributes<HTMLDivElement>, "style"> & {
    className?: string;
    file?: string;
    /** The file was created: a "New" mark beside its name says so. */
    created?: boolean;
    stats?: {
        added: number;
        removed: number;
    };
    style?: CSSProperties;
    /**
     * Soft-wraps long lines instead of scrolling them sideways. A diff read in a
     * narrow column — an inspector panel rather than a full-width page — has no
     * room to carry a scrollport per block, and a line the reader never sees is
     * worse than a line that takes two rows.
     */
    wrap?: boolean;
} & (
        | { lines: DiffLine[]; source?: never }
        | {
              lines?: never;
              /**
               * A created file has nothing to differ from, so it is read as a
               * file: numbered and syntax-highlighted like any other source,
               * with no +/− markers and no added tint on every line.
               */
              source: DiffSnippetSource;
          }
    );

const LINE_VARIANT = {
    add: "added",
    del: "removed",
    context: "default",
    meta: "highlighted",
} as const;

/**
 * The highlighting language a name asks for: its extension, which the stock
 * highlighter resolves itself (`ts`, `tsx`, `md`, `py`, `yml`, …) and answers
 * with plain lines when it has no grammar for it.
 */
function languageOf(name: string | undefined): string {
    if (name === undefined) return "";
    const base = name.slice(name.lastIndexOf("/") + 1);
    const dot = base.lastIndexOf(".");
    return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

/**
 * The runs of a diff that share one numbered column. A hunk header has no line
 * number of its own, so it stands as its own run between the hunks it divides.
 */
function lineRuns(lines: readonly DiffLine[]): { line: DiffLine; index: number }[][] {
    const runs: { line: DiffLine; index: number }[][] = [];
    lines.forEach((line, index) => {
        const last = runs.at(-1);
        const meta = line.kind === "meta";
        if (last !== undefined && !meta && last[0]?.line.kind !== "meta")
            last.push({ line, index });
        else runs.push([{ line, index }]);
    });
    return runs;
}

/**
 * DiffSnippet — a change shown inline, as shadcn's stock CodeBlock draws
 * a diff: a header naming the file (its family glyph, a New badge and the line
 * totals), then the lines, each `added`, `removed` or plain, highlighted by the
 * stock `useHighlightedCode`. Lines keep the numbers they were given — an
 * addition and a removal number from different sides of the file, so the
 * gutter is set line by line rather than counted — and a hunk header is a
 * highlighted line between the hunks it divides.
 */
export function DiffSnippet(props: DiffSnippetProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "created",
        "file",
        "lines",
        "source",
        "stats",
        "style",
        "wrap",
    ]);
    const lines = local.lines ?? [];
    const numbered = lines.some((line) => line.number !== undefined);
    const code = local.source
        ? local.source.text
        : lines
              .filter((line) => line.kind !== "meta")
              .map((line) => line.text)
              .join("\n");
    const tokens = useHighlightedCode(
        code,
        local.source
            ? (local.source.lang ?? languageOf(local.source.name))
            : languageOf(local.file),
    );
    const stats =
        local.stats && (local.stats.added || local.stats.removed) ? local.stats : undefined;
    // Each line's highlighted tokens; a hunk header is not code and keeps its text.
    const lineTokens: ReactNode[] = [];
    let codeLine = 0;
    for (const line of lines) {
        if (line.kind === "meta") lineTokens.push(line.text);
        else lineTokens.push(tokens[codeLine++] ?? line.text);
    }
    return (
        <CodeBlock
            {...rest}
            className={local.className}
            data-happy-desktop-ui="diff-snippet"
            size="sm"
            style={local.style}
        >
            {local.file !== undefined || stats !== undefined || local.created ? (
                <CodeBlockHeader data-happy-desktop-ui="diff-snippet-header">
                    {local.file !== undefined ? (
                        <CodeBlockTitle data-happy-desktop-ui="diff-snippet-file">
                            <FileTreeFamilyIcon
                                family={fileTreeFamily({
                                    kind: "file",
                                    name: local.file.slice(local.file.lastIndexOf("/") + 1),
                                })}
                            />
                            {local.file}
                        </CodeBlockTitle>
                    ) : null}
                    {local.created ? (
                        <Badge data-happy-desktop-ui="diff-snippet-tag" variant="secondary">
                            New
                        </Badge>
                    ) : null}
                    {/* A side that changed nothing is left unsaid: "+0" is a
                        number the reader has to read before learning there was
                        nothing to learn. */}
                    {stats ? (
                        <span
                            className="ms-auto flex shrink-0 items-center gap-1.5 font-mono text-xs tabular-nums"
                            data-happy-desktop-ui="diff-snippet-stats"
                        >
                            {stats.added ? (
                                <span
                                    aria-hidden="true"
                                    className="text-(--git-added-text)"
                                    data-happy-desktop-ui="diff-snippet-added"
                                >
                                    +{compactCount(stats.added)}
                                </span>
                            ) : null}
                            {stats.removed ? (
                                <span
                                    aria-hidden="true"
                                    className="text-(--git-removed-text)"
                                    data-happy-desktop-ui="diff-snippet-removed"
                                >
                                    &minus;{compactCount(stats.removed)}
                                </span>
                            ) : null}
                            <span className="sr-only">
                                {changeCountLabel(stats.added ?? 0, stats.removed ?? 0)}
                            </span>
                        </span>
                    ) : null}
                </CodeBlockHeader>
            ) : null}
            {local.source !== undefined ? (
                <CodeBlockContent lineNumbers wrap={local.wrap}>
                    {tokens.map((token, index) => (
                        <CodeBlockLine key={index}>{token}</CodeBlockLine>
                    ))}
                </CodeBlockContent>
            ) : numbered ? (
                lineRuns(lines).map((run, runIndex) =>
                    run[0]?.line.kind === "meta" ? (
                        <CodeBlockContent key={runIndex} wrap={local.wrap}>
                            <CodeBlockLine
                                data-happy-desktop-ui="diff-snippet-line"
                                data-kind="meta"
                                variant="highlighted"
                            >
                                {run[0].line.text}
                            </CodeBlockLine>
                        </CodeBlockContent>
                    ) : (
                        <CodeBlockContent key={runIndex} lineNumbers wrap={local.wrap}>
                            {run.map(({ line, index }) => (
                                <CodeBlockLine
                                    data-happy-desktop-ui="diff-snippet-line"
                                    data-kind={line.kind}
                                    key={index}
                                    // The gutter's counter, set to the line's own
                                    // number the way `startLine` sets a block's
                                    // first one.
                                    style={
                                        line.number === undefined
                                            ? undefined
                                            : { counterSet: `line ${String(line.number)}` }
                                    }
                                    variant={LINE_VARIANT[line.kind]}
                                >
                                    {lineTokens[index]}
                                </CodeBlockLine>
                            ))}
                        </CodeBlockContent>
                    ),
                )
            ) : (
                <CodeBlockContent wrap={local.wrap}>
                    {lines.map((line, index) => (
                        <CodeBlockLine
                            data-happy-desktop-ui="diff-snippet-line"
                            data-kind={line.kind}
                            key={index}
                            variant={LINE_VARIANT[line.kind]}
                        >
                            {lineTokens[index]}
                        </CodeBlockLine>
                    ))}
                </CodeBlockContent>
            )}
        </CodeBlock>
    );
}
