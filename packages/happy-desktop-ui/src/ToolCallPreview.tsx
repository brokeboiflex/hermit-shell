import type {
    ConversationActivityPresentation,
    ConversationFileDiff,
    ConversationToolCall,
} from "happy-desktop-state";
import { happyAgentArtifactTypeLabel } from "happy-desktop-state";
import { type ReactNode } from "react";
import {
    BotIcon,
    FileTextIcon,
    FolderOpenIcon,
    PackageIcon,
    SearchIcon,
    TerminalIcon,
    ZapIcon,
} from "lucide-react";
import { Badge } from "./components/ui/badge";
import {
    CodeBlock,
    CodeBlockContent,
    CodeBlockHeader,
    CodeBlockTitle,
} from "./components/ui/code-block";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import { Separator } from "./components/ui/separator";
import { Trace, TraceIcon, TraceLine, TraceTitle } from "./components/ui/trace";
import { ConversationMedia } from "./ConversationMedia";
import { conversationMediaVisible } from "./conversationInlineLayouts";
import { codeBlockLanguage } from "./codeBlockLanguage";
import { DiffSnippet, type DiffLine, type DiffSnippetSource } from "./DiffSnippet";
import { cn } from "./lib/utils";
import { ArtifactTypeGlyph } from "./pages/artifacts/artifactPresentation";
import { ResultCard } from "./ResultCard";
import { ScrollArea } from "./Scrollbar";

export interface ToolCallPreviewProps {
    readonly tool: ConversationToolCall;
}

function humanize(name: string): string {
    return name
        .replace(/[_-]+/gu, " ")
        .replace(/([a-z0-9])([A-Z])/gu, "$1 $2")
        .replace(/\s+/gu, " ")
        .trim()
        .replace(/^./u, (character) => character.toUpperCase());
}

function json(value: ConversationToolCall["arguments"]): string {
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
}

/**
 * A created file as the file it is: its lines as one text, highlighted in the
 * language the producer named or the one its path implies.
 */
function createdFileSource(file: ConversationFileDiff): DiffSnippetSource {
    const lang = codeBlockLanguage(file.language);
    return {
        name: file.path,
        text: file.hunks.flatMap((hunk) => hunk.lines.map((line) => line.text)).join("\n"),
        ...(lang === undefined ? {} : { lang }),
    };
}

function diffLines(file: ConversationFileDiff): DiffLine[] {
    const lines: DiffLine[] = [];
    for (const hunk of file.hunks) {
        let oldLine = hunk.oldStart;
        let newLine = hunk.newStart;
        for (const line of hunk.lines) {
            if (line.kind === "add") {
                lines.push({ kind: "add", number: newLine, text: line.text });
                newLine += 1;
            } else if (line.kind === "delete") {
                lines.push({ kind: "del", number: oldLine, text: line.text });
                oldLine += 1;
            } else {
                lines.push({ kind: "context", number: newLine, text: line.text });
                oldLine += 1;
                newLine += 1;
            }
        }
    }
    return lines;
}

function statusLabel(tool: ConversationToolCall): string {
    if (tool.status === "awaitingApproval") return "Awaiting approval";
    if (tool.status === "running") return "Running";
    if (tool.status === "stopped") return "Stopped";
    return tool.failed || tool.status === "failed" ? "Failed" : "Completed";
}

function presentationTitle(
    presentation: ConversationActivityPresentation | undefined,
): "File edit" | "Terminal" | "Sub-agent spawn" | "Presented files" | "Artifact" | "Tool call" {
    if (presentation?.type === "agentSpawn") return "Sub-agent spawn";
    if (presentation?.type === "media") return "Presented files";
    if (presentation?.type === "artifact") return "Artifact";
    if (presentation?.type === "fileDiff") return "File edit";
    if (
        presentation?.type === "execCommand" ||
        presentation?.type === "backgroundTerminalInteraction"
    )
        return "Terminal";
    return "Tool call";
}

/** One labelled block of exact text: a stock CodeBlock with its title. */
function TextBlock(props: {
    title: string;
    text: string;
    destructive?: boolean;
    className?: string;
}) {
    return (
        <CodeBlock
            className={cn("flex-none", props.className)}
            size="sm"
            variant={props.destructive ? "destructive" : "default"}
        >
            <CodeBlockHeader>
                <CodeBlockTitle>{props.title}</CodeBlockTitle>
            </CodeBlockHeader>
            <CodeBlockContent wrap>
                {/* Paths, IDs and commands have no spaces to wrap at; in a
                    narrow inspector they break anywhere rather than run out
                    of the block. */}
                <span className="min-w-0 wrap-anywhere">{props.text}</span>
            </CodeBlockContent>
        </CodeBlock>
    );
}

/** A labelled group of richer content (files, an artifact, operations). */
function Section(props: { label: string; children: ReactNode }) {
    return (
        <section className="flex flex-none flex-col gap-2">
            <h3 className="text-sm leading-snug font-medium text-foreground">{props.label}</h3>
            <div className="flex min-w-0 flex-col gap-1">{props.children}</div>
        </section>
    );
}

/**
 * Full, read-only body of one tool invocation. The heading is a stock Item —
 * the kind's glyph, what kind of call it was and which tool, and its status as
 * a Badge — over a Separator; below it one scrollport holds the call's exact
 * text as stock CodeBlocks (command, output, arguments, result), its diffs,
 * presented files, published artifact, and exploration as a stock Trace.
 * Nothing is guessed: what is not a rich producer keeps its typed arguments
 * and result text.
 */
export function ToolCallPreview(props: ToolCallPreviewProps) {
    const { tool } = props;
    const presentation = tool.presentation;
    const title = presentationTitle(presentation);
    const failed = tool.failed || tool.status === "failed";
    /* An absurdly tall tree is broken, and its files fall back to the automatic layout. */
    const mediaLayout =
        presentation?.type === "media"
            ? conversationMediaVisible(presentation.items, presentation.layout, undefined).layout
            : undefined;
    const command =
        presentation?.type === "execCommand" ||
        presentation?.type === "backgroundTerminalInteraction"
            ? presentation.command
            : undefined;
    const terminalBody =
        presentation?.type === "execCommand"
            ? presentation.output
            : presentation?.type === "backgroundTerminalInteraction"
              ? presentation.input
              : undefined;
    return (
        <section
            className="flex min-h-0 min-w-0 flex-1 flex-col"
            data-happy-desktop-ui="tool-call-preview"
            data-kind={presentation?.type ?? "generic"}
        >
            <Item className="flex-none" data-happy-desktop-ui="tool-call-preview-heading" size="sm">
                <ItemMedia variant="icon">
                    {title === "Terminal" ? (
                        <TerminalIcon />
                    ) : title === "File edit" || title === "Presented files" ? (
                        <FileTextIcon />
                    ) : title === "Artifact" ? (
                        <PackageIcon />
                    ) : title === "Sub-agent spawn" ? (
                        <BotIcon />
                    ) : (
                        <ZapIcon />
                    )}
                </ItemMedia>
                <ItemContent className="min-w-0">
                    <ItemTitle>{title}</ItemTitle>
                    <ItemDescription>
                        <span className="block truncate">
                            {presentation?.type === "agentSpawn"
                                ? (presentation.model?.name ?? "Model unresolved")
                                : humanize(tool.toolName)}
                        </span>
                    </ItemDescription>
                </ItemContent>
                <ItemActions>
                    <Badge
                        data-happy-desktop-ui="tool-call-preview-status"
                        variant={failed ? "destructive" : "secondary"}
                    >
                        {statusLabel(tool)}
                    </Badge>
                </ItemActions>
            </Item>
            <Separator className="flex-none" />
            <ScrollArea axes="both" className="min-h-0 min-w-0 flex-1" viewportClassName="flex">
                <div
                    className={cn(
                        "flex w-full min-w-0 flex-col gap-3 p-3",
                        /* Terminal previews own the remaining panel height so
                           their output is the scrollport; other kinds stay
                           content-sized in the outer one. */
                        terminalBody !== undefined ? "min-h-full flex-1" : "flex-[1_0_auto]",
                    )}
                >
                    {presentation?.type === "agentSpawn" ? (
                        <>
                            {presentation.model ? (
                                <>
                                    <TextBlock
                                        text={presentation.model.providerId}
                                        title="Provider ID"
                                    />
                                    <TextBlock text={presentation.model.modelId} title="Model ID" />
                                </>
                            ) : null}
                            {presentation.agentId ? (
                                <TextBlock text={presentation.agentId} title="Agent ID" />
                            ) : null}
                        </>
                    ) : null}
                    {command !== undefined ? <TextBlock text={command} title="Command" /> : null}
                    {terminalBody !== undefined ? (
                        <div className="flex min-h-40 flex-1 flex-col">
                            <CodeBlock className="flex-1" size="sm">
                                <CodeBlockHeader>
                                    <CodeBlockTitle>
                                        {presentation?.type === "backgroundTerminalInteraction"
                                            ? "Input"
                                            : "Output"}
                                    </CodeBlockTitle>
                                </CodeBlockHeader>
                                <CodeBlockContent className="flex-1" wrap>
                                    <span className="min-w-0 wrap-anywhere">
                                        {terminalBody || "(no output)"}
                                    </span>
                                </CodeBlockContent>
                            </CodeBlock>
                        </div>
                    ) : null}
                    {presentation?.type === "fileDiff"
                        ? presentation.files.map((file) => (
                              <DiffSnippet
                                  className="flex-none"
                                  file={file.path}
                                  key={file.path}
                                  {...(file.kind === "add"
                                      ? { created: true, source: createdFileSource(file) }
                                      : { lines: diffLines(file) })}
                                  stats={{
                                      added: file.added ?? 0,
                                      removed: file.deleted ?? 0,
                                  }}
                                  // The inspector is a narrow column, so a diff
                                  // that scrolled sideways here would keep most
                                  // of every line it shows out of sight.
                                  wrap
                              />
                          ))
                        : null}
                    {presentation?.type === "media" ? (
                        <Section label="Files">
                            <ConversationMedia
                                items={presentation.items}
                                {...(mediaLayout ? { layout: mediaLayout } : {})}
                            />
                        </Section>
                    ) : null}
                    {presentation?.type === "artifact" ? (
                        <Section label="Published">
                            <ResultCard
                                detail={`${happyAgentArtifactTypeLabel(presentation.artifactType)} · Version ${String(presentation.version)}`}
                                glyph={
                                    <ArtifactTypeGlyph size={20} type={presentation.artifactType} />
                                }
                                title={presentation.title || "Untitled artifact"}
                            />
                        </Section>
                    ) : null}
                    {presentation?.type === "exploration" ? (
                        <Section label="Operations">
                            <Trace>
                                {presentation.operations.map((operation, index) => (
                                    <TraceLine key={`${operation.kind}:${index}`}>
                                        <TraceIcon>
                                            {operation.kind === "list" ? (
                                                <FolderOpenIcon />
                                            ) : operation.kind === "read" ? (
                                                <FileTextIcon />
                                            ) : (
                                                <SearchIcon />
                                            )}
                                        </TraceIcon>
                                        <TraceTitle>
                                            {humanize(operation.kind)}{" "}
                                            <code className="font-mono text-xs">
                                                {operation.kind === "list"
                                                    ? operation.target
                                                    : operation.kind === "read"
                                                      ? operation.name
                                                      : operation.command}
                                            </code>
                                        </TraceTitle>
                                    </TraceLine>
                                ))}
                            </Trace>
                        </Section>
                    ) : null}
                    {presentation === undefined || presentation.type === "agentSpawn" ? (
                        <TextBlock text={json(tool.arguments)} title="Arguments" />
                    ) : null}
                    {tool.display || tool.failure?.message ? (
                        <TextBlock
                            destructive={tool.failed}
                            text={tool.failure?.message ?? tool.display ?? ""}
                            title={tool.failed ? "Failure" : "Result"}
                        />
                    ) : null}
                </div>
            </ScrollArea>
        </section>
    );
}
