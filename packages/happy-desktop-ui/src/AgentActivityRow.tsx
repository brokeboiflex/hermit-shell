import {
    createElement,
    Fragment,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from "react";
import {
    ArrowUpRightIcon,
    BrainIcon,
    CircleAlertIcon,
    CircleQuestionMarkIcon,
    ClockIcon,
    CodeXmlIcon,
    CpuIcon,
    EyeIcon,
    FileIcon,
    FilePenIcon,
    FileTextIcon,
    FilmIcon,
    FunnelIcon,
    GlobeIcon,
    ImageIcon,
    PackageIcon,
    SearchIcon,
    SquareCheckIcon,
    TerminalIcon,
    ZapIcon,
    type LucideIcon,
} from "lucide-react";
import type {
    ConversationActivity,
    ConversationActivityPresentation,
    ConversationAgentFace,
    ConversationActivityReview,
    ConversationActivityStatus,
    ConversationFileDiff,
    ConversationJson,
    ConversationMediaItem,
    ConversationToolCall,
    HappyReference,
} from "happy-desktop-state";
import { happyReferencePlaceholder } from "happy-desktop-state";
import { compactCount, changeCountLabel } from "./countText";
import { AvatarPlaceholder } from "./AvatarPlaceholder";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle } from "./components/ui/item";
import { Spinner } from "./components/ui/spinner";
import {
    Trace,
    TraceCollapsible,
    TraceCollapsibleContent,
    TraceCollapsibleTrigger,
    TraceDescription,
    TraceIcon,
    TraceLine,
    TraceTitle,
} from "./components/ui/trace";
import { ConversationMedia } from "./ConversationMedia";
import { CopyButton } from "./CopyButton";
import { codeBlockLanguage } from "./codeBlockLanguage";
import { DiffSnippet, type DiffLine, type DiffSnippetSource } from "./DiffSnippet";
import { filePreviewKind } from "./FilePreview";
import { InlinePage, type InlinePageProps } from "./InlinePage";
import type { InlinePageGeometry } from "./inlinePageFit";
import { cn } from "./lib/utils";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
import { renderMessageMarkdown } from "./MessageMarkdown";
import { conversationMediaVisible } from "./conversationInlineLayouts";
import { messageReferencesPlainText, type MessageReferences } from "./messageReferences";
import { ArtifactTypeGlyph } from "./pages/artifacts/artifactPresentation";
import { ScrollingText } from "./ScrollingText";
import { toolCallStillGlyph } from "./toolCallStillGlyph";
import { useFileRevealMenu } from "./FileRevealMenu";
import { TypedText } from "./TypedText";

/**
 * Which live labels type when their value changes. This affects animation
 * only: wording, timestamps, controls, and every other piece of row content
 * stay identical across profiles.
 */
export type ActivityMotion = "typewriter" | "verb-typed" | "calm-typed" | "calm";

/**
 * Content treatment independent of animation. `focused` keeps one action word
 * for the call's life, leaves copy metadata to the detail surface, and reveals
 * the tool's start time over the row's trailing edge.
 */
export type ActivityTreatment = "detailed" | "focused";

/** How a call in a run of picture-showing calls draws its pictures. */
export type AgentActivityMediaRun =
    | { readonly type: "deferred" }
    | {
          readonly type: "end";
          readonly columns: 1 | 2;
          /** Every picture of the run, in order. */
          readonly items: readonly ConversationMediaItem[];
          /** Opens one picture by its position in `items`. */
          readonly onItemOpen?: (position: number) => void;
      };

export type AgentActivityRowProps = {
    activity: ConversationActivity;
    /** Motion profile for live updates. Defaults to the historical `typewriter`. */
    motion?: ActivityMotion;
    /** Row content/chrome policy, independent of which labels animate. */
    treatment?: ActivityTreatment;
    /** Opens a tool's complete body in an owner-provided detail surface. */
    onToolSelect?: (tool: ConversationToolCall) => void;
    /**
     * Opens the workspace file a tool call worked on, in the product's file
     * viewer. A row whose tool names no single showable file offers nothing,
     * and a surface with no workspace behind it passes nothing.
     */
    onFileOpen?: (path: string) => void;
    /**
     * Opens one file a tool call presented, by its position in the call's
     * media: a picture full size, a document or file in its preview.
     */
    onMediaOpen?: (tool: ConversationToolCall, index: number) => void;
    /**
     * This call's part in a run of calls whose pictures form one grid: its
     * own pictures are drawn under a later call, or it is the last call and
     * draws the whole run's. Absent, the call draws its own.
     */
    mediaRun?: AgentActivityMediaRun;
    /**
     * This call's pictures, by index, that a reply placed in its own layout.
     * They are drawn there instead, so the call does not draw them again.
     */
    mediaPlaced?: ReadonlySet<number>;
    /** Start expanded (blueprint/tests). Otherwise rich bodies collapse by default. */
    defaultExpanded?: boolean;
    /** Controlled disclosure state for a virtualized transcript row. */
    expanded?: boolean;
    /** Reports disclosure changes so an owner can rebuild modeled row geometry. */
    onExpandedChange?: (expanded: boolean) => void;
    /**
     * Local conversation tool rows: one neutral line aligned with agent text, with
     * no inline result or expand affordance.
     */
    singleLine?: boolean;
    /** Durable event time, revealed with the row's trailing hover metadata. */
    time?: string;
    /**
     * What the Happy references in a reasoning or agent-message body read as,
     * and what a published artifact is called now and how it opens.
     */
    references?: MessageReferences;
    /**
     * The page a tool call shows inline — an artifact it follows, or a web
     * page — drawn under the call's line in place of a card. The owner decides
     * whether a call shows one and keeps its height and collapse.
     */
    inlinePage?: InlinePageProps;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** Max file diffs rendered per tool before an overflow note replaces the rest. */
const MAX_DIFF_FILES = 5;
/** Head/tail line budget for exec-command output before the middle is elided. */
const EXEC_HEAD_TAIL = 5;
/** Bounded JSON budget for generic tool-call arguments (chars). */
const JSON_BUDGET = 4096;
/** MCP result-row budget: dim child rows shown before an overflow note (A3). */
const MCP_RESULT_ROWS = 5;

function useExpansion(
    defaultExpanded: boolean,
    expanded: boolean | undefined,
    onExpandedChange: ((expanded: boolean) => void) | undefined,
) {
    const [ownExpanded, setOwnExpanded] = useState(defaultExpanded);
    const disclosureAnchor = useMessageListDisclosureAnchor();
    const value = expanded ?? ownExpanded;
    return [
        value,
        (next: boolean, disclosure: HTMLElement | null) => {
            if (disclosure) disclosureAnchor?.(disclosure);
            if (expanded === undefined) setOwnExpanded(next);
            onExpandedChange?.(next);
        },
    ] as const;
}

/**
 * Hover actions on a row: hidden until the pointer or focus is in the row, so a
 * run of rows reads as text, while keeping their place in the line.
 */
const HOVER_REVEAL =
    "flex shrink-0 opacity-0 transition-opacity group-focus-within/activity:opacity-100 group-hover/activity:opacity-100";

/** TypedText sets its own monospace; a row's labels read in the transcript's face. */
const UI_TYPED = "[&_.happy-typed-text]:font-sans";

/**
 * The row's start time, revealed with its other hover actions. On a focused row
 * it leaves the flow and rides the line's trailing edge over a fade of the page,
 * so it takes no width from the subject before or after it appears.
 */
function AgentActivityTime(props: { time?: string; focused?: boolean }) {
    return props.time ? (
        <span
            className={cn(
                HOVER_REVEAL,
                "text-xs text-muted-foreground tabular-nums",
                props.focused
                    ? "pointer-events-none absolute inset-y-0 right-0 w-23 items-center justify-end bg-linear-to-r from-transparent to-background to-35% pl-8"
                    : "ml-auto",
            )}
            data-happy-desktop-ui="agent-activity-time"
        >
            {props.time}
        </span>
    ) : null;
}

/**
 * Parses an MCP tool name (`mcp__server__tool`) into its server and tool parts.
 * Returns undefined for any name that is not an MCP invocation, so the caller
 * falls back to the generic tool rendering path.
 */
function parseMcpToolName(name: string): { server: string; tool: string } | undefined {
    if (!name.startsWith("mcp__")) return undefined;
    const parts = name.split("__");
    if (parts.length < 3) return undefined;
    return { server: parts[1]!, tool: parts.slice(2).join("__") };
}

/** Splits an MCP result into ≤`budget` dim rows, returning the overflow count. */
function mcpResultRows(display: string, budget: number): { rows: string[]; omitted: number } {
    const all = display.replace(/\n+$/, "").split("\n");
    if (all.length <= budget) return { rows: all, omitted: 0 };
    return { rows: all.slice(0, budget), omitted: all.length - budget };
}

/** Friendly tool label — mirrors the TUI `humanizeToolName` mapping (A3). */
function humanizeToolName(name: string): string {
    const explicit: Record<string, string> = {
        Agent: "Subagent",
        compact: "Context compaction",
        create_artifact: "artifact",
        edit_artifact_files: "artifact files",
        update_artifact: "artifact",
        show_page: "page",
        TaskInput: "Terminal input",
        TaskList: "Task list",
        TaskOutput: "Background output",
        spawn_agent: "Start subagent",
        wait_agent: "Wait for subagents",
        workflow: "Workflow",
        write_stdin: "Terminal input",
    };
    if (explicit[name]) return explicit[name]!;
    if (name.startsWith("mcp__")) {
        const parts = name.split("__");
        if (parts.length >= 3) return `${parts[1]} · ${parts.slice(2).join("__")}`;
    }
    return name
        .replace(/[_-]+/g, " ")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^./, (character) => character.toUpperCase());
}

/**
 * Tools that type into a terminal that is already running, rather than starting
 * one. Matched by name for the window before the result arrives, when the row
 * has no presentation to classify it by.
 */
const TERMINAL_INPUT_TOOL = /stdin|terminal_?input|taskinput/;
/** Happy Agent's own artifact and page tools, which name what they did themselves. */
const ARTIFACT_TOOL = /^(create_artifact|edit_artifact_files|update_artifact|show_page)$/;

/** Tools that start or message another agent, by the noun their row leads with. */
const DELEGATION_TOOL_NOUN: Readonly<Record<string, string>> = {
    create_agent: "Agent",
    create_subtask: "Subtask",
    create_task: "Task",
    send_agent_message: "Message",
    send_bot_message: "Message",
    send_task_message: "Message",
};

/** Active/done verb for a tool by name + status (A2/A3). */
function toolVerb(
    name: string,
    status: ConversationActivityStatus,
    presentation?: ConversationActivityPresentation,
): string {
    if (presentation?.type === "agentSpawn") {
        if (status === "awaitingApproval") return "Awaiting approval to spawn";
        if (status === "failed") return "Failed to spawn";
        if (status === "stopped") return "Stopped spawning";
        return status === "running" ? "Spawning" : "Spawned";
    }
    if (status === "awaitingApproval") return "Awaiting approval";
    if (status === "stopped") return "Stopped";
    const active = status === "running";
    const lower = name.toLowerCase();
    if (presentation?.type === "compaction") {
        return status === "failed" ? "Failed" : active ? "Compacting" : "Compacted";
    }
    if (presentation?.type === "search") return active ? "Searching" : "Searched";
    /* A read that turned out to be a picture still says it read it; every
       other call that presents files is named by what it presented. */
    if (presentation?.type === "media")
        return /(read|view)/.test(lower) ? "Read" : mediaNoun(presentation.items);
    // An artifact's tools say what they did to it in their own words: the
    // generic family below would read `edit_artifact_files` as an edit of a
    // file called "Edit artifact files".
    if (
        presentation?.type === "artifact" ||
        presentation?.type === "page" ||
        ARTIFACT_TOOL.test(lower)
    ) {
        if (status === "failed") return "Failed";
        if (presentation?.type === "page" || lower === "show_page")
            return active ? "Showing" : "Showed";
        if (lower === "edit_artifact_files") return active ? "Opening" : "Opened";
        if (lower === "create_artifact") return active ? "Creating" : "Created";
        return active ? "Updating" : "Updated";
    }
    if (presentation?.type === "exploration") return active ? "Exploring" : "Explored";
    // Typing into a terminal that is already running is not the same act as
    // starting one, and it is certainly not editing a file: `write_stdin` would
    // otherwise fall through to the write/edit family below and claim to have
    // edited something called "Write stdin".
    if (presentation?.type === "backgroundTerminalInteraction" || TERMINAL_INPUT_TOOL.test(lower))
        return active ? "Typing" : "Typed";
    // Waiting ends when a child sends input. That expected wake-up is projected
    // as success; the verb describes the wait rather than a generic tool use.
    const still = toolCallStillGlyph(name);
    if (lower === "wait_agent" || still === "clock") return active ? "Waiting" : "Waited";
    if (still === "question") return active ? "Asking" : "Asked";
    if (presentation?.type === "execCommand" || /(bash|exec|shell|command|run)/.test(lower))
        return lower === "powershell" ? "PowerShell" : lower === "bash" ? "Bash" : "Shell";
    // Starting or messaging another agent is named like a command is: by what
    // it is, with the call's own words on it beside.
    const delegation = DELEGATION_TOOL_NOUN[lower];
    if (delegation) return status === "failed" ? "Failed" : delegation;
    if (/(grep|find|glob|^ls$|list|search)/.test(lower)) return active ? "Exploring" : "Explored";
    if (/(read|view|cat|open)/.test(lower)) return active ? "Reading" : "Read";
    if (/(write|edit|patch|update|apply)/.test(lower)) return active ? "Editing" : "Edited";
    return active ? "Tool" : "Used";
}

/** What `toolVerb` calls a tool it has no word for. */
const GENERIC_VERBS: ReadonlySet<string> = new Set(["Tool", "Used"]);

/** Turns the lifecycle word into the stable action label used by focused rows. */
function toolVerbFocused(verb: string): string {
    switch (verb) {
        case "Exploring":
        case "Explored":
            return "Explore";
        case "Typing":
        case "Typed":
            return "Type";
        case "Reading":
            return "Read";
        case "Editing":
        case "Edited":
            return "Edit";
        case "Waiting":
        case "Waited":
            return "Wait";
        case "Asking":
        case "Asked":
            return "Ask";
        case "Used":
            return "Tool";
        case "Created":
            return "Create";
        case "Updated":
            return "Update";
        default:
            return verb;
    }
}

/**
 * Tool → the glyph saying what kind of work it was: a command is code, typing
 * into a running terminal is the terminal, an edit is a file being written, and
 * a failed call is an alert whatever it was.
 */
function toolGlyph(
    name: string,
    presentation: ConversationActivityPresentation | undefined,
    failed: boolean,
): LucideIcon {
    if (failed) return CircleAlertIcon;
    const still = toolCallStillGlyph(name);
    if (still === "clock") return ClockIcon;
    if (still === "question") return CircleQuestionMarkIcon;
    if (presentation?.type === "agentSpawn") return CpuIcon;
    if (presentation?.type === "compaction") return FunnelIcon;
    if (presentation?.type === "search") return GlobeIcon;
    if (presentation?.type === "exploration") return SearchIcon;
    if (presentation?.type === "fileDiff") return FilePenIcon;
    if (presentation?.type === "artifact") return PackageIcon;
    if (presentation?.type === "page") return GlobeIcon;
    if (presentation?.type === "media")
        return presentation.items.some((item) => item.kind === "image")
            ? ImageIcon
            : presentation.items.some((item) => item.kind === "video")
              ? FilmIcon
              : FileIcon;
    const lower = name.toLowerCase();
    // Typing into a running terminal gets the terminal itself, so it is not
    // mistaken for the command that started one or for a file edit.
    if (presentation?.type === "backgroundTerminalInteraction" || TERMINAL_INPUT_TOOL.test(lower))
        return TerminalIcon;
    if (presentation?.type === "execCommand") return CodeXmlIcon;
    if (/(bash|exec|shell|command|run)/.test(lower)) return CodeXmlIcon;
    if (DELEGATION_TOOL_NOUN[lower]) return CpuIcon;
    if (/(grep|find|glob|^ls$|list|search)/.test(lower)) return SearchIcon;
    if (/(read|view|cat|open)/.test(lower)) return FileTextIcon;
    if (/(write|edit|patch|update|apply)/.test(lower)) return FilePenIcon;
    if (/(fetch|http|web|url|browser)/.test(lower)) return GlobeIcon;
    if (/(task|todo|plan)/.test(lower)) return SquareCheckIcon;
    if (/(agent|spawn|subagent|workflow)/.test(lower)) return CpuIcon;
    return ZapIcon;
}

/**
 * Retypes a tool label whenever this row's projected text changes.
 *
 * `typeFirst` also types the text the label opens with. A subject only retypes
 * when it changes, and whether a command ever changes is decided by the wire —
 * arguments that streamed in arrive as several values and type, the same
 * command delivered whole arrives once and does not. Rows that are live when
 * they appear ask for the first value to type too, so the same act looks the
 * same either way.
 */
function AgentActivityChangingText(props: {
    value: string;
    typed?: boolean;
    typeFirst?: boolean;
    shimmer?: boolean;
}) {
    return (props.typed ?? true) ? (
        <TypedText
            data-happy-desktop-ui="agent-activity-changing-text"
            {...(props.shimmer ? { shimmer: true } : {})}
            {...(props.typeFirst ? { typeInitial: true } : {})}
            value={props.value}
        />
    ) : (
        // The exact inline box TypedText occupies, so a row that renders one
        // rather than the other sits on the same baseline as its neighbours.
        <span
            className="inline-block align-bottom whitespace-nowrap"
            data-happy-desktop-ui="agent-activity-changing-text"
        >
            {props.shimmer ? (
                <span className="shimmer motion-reduce:shimmer-none">{props.value}</span>
            ) : (
                props.value
            )}
        </span>
    );
}

function explorationSummary(
    presentation: Extract<ConversationActivityPresentation, { type: "exploration" }>,
): string {
    const operations = presentation.operations;
    if (operations.every((operation) => operation.kind === "read")) {
        return [
            ...new Set(
                operations.flatMap((operation) =>
                    operation.kind === "read" ? [operation.name] : [],
                ),
            ),
        ].join(", ");
    }
    return operations
        .map((operation) => {
            if (operation.kind === "list") return `List ${operation.target}`;
            if (operation.kind === "read") return `Read ${operation.name}`;
            const detail =
                operation.query !== undefined && operation.path !== undefined
                    ? `${operation.query} in ${operation.path}`
                    : (operation.query ?? operation.path ?? operation.command);
            return `Search ${detail}`;
        })
        .join(" · ");
}

function compactionSummary(
    presentation: Extract<ConversationActivityPresentation, { type: "compaction" }>,
): string {
    const before = presentation.tokensBefore;
    const after = presentation.tokensAfter;
    if (before === undefined) {
        return after === undefined ? "context" : `context to ${contextTokenCount(after)} tokens`;
    }
    return after === undefined
        ? `context from ${contextTokenCount(before)} tokens`
        : `context ${contextTokenCount(before)} → ${contextTokenCount(after)} tokens`;
}

/** Context occupancy keeps one useful decimal deeper into the thousands than a file count. */
function contextTokenCount(tokens: number): string {
    if (tokens < 1_000) return String(Math.max(0, Math.round(tokens)));
    const thousands = tokens / 1_000;
    return `${thousands < 100 ? thousands.toFixed(1).replace(/\.0$/, "") : String(Math.round(thousands))}k`;
}

/**
 * What a call presented, as the row's leading word: the kind its files share,
 * counted, or "Files" for a mix.
 */
function mediaNoun(
    items: Extract<ConversationActivityPresentation, { type: "media" }>["items"],
): string {
    const kinds = new Set(items.map((item) => item.kind));
    const plural = items.length > 1;
    if (kinds.size !== 1) return "Files";
    switch (items[0]?.kind) {
        case "image":
            return plural ? "Images" : "Image";
        case "video":
            return plural ? "Videos" : "Video";
        case "document":
            return plural ? "Documents" : "Document";
        default:
            return plural ? "Files" : "File";
    }
}

/** Status → semantic dot tone: warning while active/awaiting, error on stop/fail. */
function statusTone(status: ConversationActivityStatus): "success" | "warning" | "error" {
    if (status === "success") return "success";
    if (status === "failed" || status === "stopped") return "error";
    return "warning";
}

function diffVerb(kind: ConversationFileDiff["kind"]): string {
    if (kind === "add") return "Added";
    if (kind === "delete") return "Deleted";
    return "Edited";
}

/**
 * What was typed into a terminal, on one line. Terminal input is mostly control
 * characters and newlines, which paint as nothing at all: an interrupt would
 * otherwise be an empty row. Control codes are shown the way a terminal echoes
 * them, and a multi-line paste keeps its first line with the rest counted.
 */
function terminalInputSummary(input: string): string {
    const visible = input
        .replaceAll("\r\n", "\n")
        .replace(/\n+$/, "")
        // eslint-disable-next-line no-control-regex -- Terminal input is exactly where control codes arrive, and they must be made visible rather than filtered out.
        .replaceAll(/[\u0000-\u001F\u007F]/g, (character) =>
            character === "\n"
                ? "\n"
                : `^${String.fromCharCode(character.charCodeAt(0) ^ 0x40).toUpperCase()}`,
        );
    if (visible.length === 0) return "";
    const lines = visible.split("\n");
    return lines.length > 1 ? `${lines[0]!} … +${String(lines.length - 1)} lines` : lines[0]!;
}

function fileName(path: string): string {
    const normalized = path.replaceAll("\\", "/");
    return normalized.slice(normalized.lastIndexOf("/") + 1) || path;
}

/** One string argument of a call, when it has one by that name. */
function argumentString(
    argumentsValue: ConversationToolCall["arguments"],
    key: string,
): string | undefined {
    if (typeof argumentsValue !== "object" || argumentsValue === null) return undefined;
    if (Array.isArray(argumentsValue)) return undefined;
    const value = (argumentsValue as Record<string, ConversationJson>)[key];
    return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

/** The tools that write into an artifact, and what each did. Their `path` is a file of the artifact. */
const ARTIFACT_FILE_VERBS: Readonly<Record<string, readonly [string, string]>> = {
    write_artifact_file: ["Wrote", "Writing"],
    edit_artifact_file: ["Edited", "Editing"],
    edit_artifact_files: ["Edited", "Editing"],
    update_artifact: ["Updated", "Updating"],
};

/** File tools whose result arrives as a diff; until it does, their own path says what they touch. */
const FILE_WRITE_VERBS: Readonly<Record<string, readonly [string, string]>> = {
    edit: ["Edited", "Editing"],
    multiedit: ["Edited", "Editing"],
    edit_file: ["Edited", "Editing"],
    notebookedit: ["Edited", "Editing"],
    write: ["Wrote", "Writing"],
    write_file: ["Wrote", "Writing"],
};

/** What an artifact type is called in a sentence about it; nothing for one with no common name. */
const ARTIFACT_NOUN: Readonly<Record<string, string>> = {
    html: "preview",
    markdown: "document",
    image: "image",
    video: "video",
};

/**
 * What a call did, said the way a person would say it: a verb and its object
 * in plain words, such as "Read VoiceBar.tsx" or "Told Steve". Read from the
 * tool and its own arguments; the raw call stays in the row's body. Only a
 * call that is running or done is told this way: one that failed, stopped, or
 * waits for approval keeps its status word, which is the louder fact.
 */
function toolAction(
    tool: ConversationToolCall,
    presentation: ConversationActivityPresentation | undefined,
    summary: string | undefined,
    references: MessageReferences | undefined,
): { verb: string; subject: string } | undefined {
    if (tool.failed || (tool.status !== "running" && tool.status !== "success")) return undefined;
    const running = tool.status === "running";
    const said = (done: string, active: string, subject: string) => ({
        verb: running ? active : done,
        subject,
    });
    const lower = tool.toolName.toLowerCase();
    // A description already says the action; do not prepend another verb.
    if (
        summary !== undefined &&
        (tool.summaryKind === "description" ||
            presentation?.type === "execCommand" ||
            /^(bash|exec_command|shell)$/.test(lower))
    )
        return { verb: "", subject: summary };
    if (
        presentation?.type === "exploration" &&
        presentation.operations.every((operation) => operation.kind === "read")
    ) {
        const names = [
            ...new Set(
                presentation.operations.flatMap((operation) =>
                    operation.kind === "read" ? [fileName(operation.name)] : [],
                ),
            ),
        ];
        if (names.length > 0) return said("Read", "Reading", names.join(", "));
    }
    if (presentation === undefined && /^(read|read_file|view)$/.test(lower)) {
        const file = argumentFilePath(tool.arguments);
        return said("Read", "Reading", file === undefined ? "a file" : fileName(file));
    }
    if (presentation === undefined && lower === "create_artifact") {
        const title = argumentString(tool.arguments, "title");
        return said("Created", "Creating", title ?? "an artifact");
    }
    // An edit or a command still being written, before its diff or output
    // arrives, says what it is about from what its arguments hold so far.
    const fileVerb = presentation === undefined ? FILE_WRITE_VERBS[lower] : undefined;
    if (fileVerb !== undefined) {
        const file = argumentFilePath(tool.arguments);
        return said(fileVerb[0], fileVerb[1], file === undefined ? "a file" : fileName(file));
    }
    if (presentation === undefined && /^(bash|exec_command|shell)$/.test(lower)) {
        const description = argumentString(tool.arguments, "description");
        if (description !== undefined) return { verb: "", subject: description };
        const command = argumentString(tool.arguments, "command");
        return said("Ran", "Running", command === undefined ? "a command" : command);
    }
    if (presentation?.type === "artifact" && lower === "create_artifact") {
        const noun = ARTIFACT_NOUN[presentation.artifactType];
        // The live title once it has been read, else the one it was published with.
        const view = references?.view({ kind: "artifact", id: presentation.artifactId });
        const title =
            view?.type === "link" && !view.reading && view.label.trim()
                ? view.label.trim()
                : presentation.title.trim();
        return said(
            "Created",
            "Creating",
            !title ? "an artifact" : noun === undefined ? title : `the ${title} ${noun}`,
        );
    }
    const artifactVerb = presentation === undefined ? ARTIFACT_FILE_VERBS[lower] : undefined;
    if (artifactVerb !== undefined) {
        const id = argumentString(tool.arguments, "artifactId");
        const view = id === undefined ? undefined : references?.view({ kind: "artifact", id });
        return said(
            artifactVerb[0],
            artifactVerb[1],
            view?.type === "link" && view.label.trim() ? view.label.trim() : "an artifact",
        );
    }
    if (lower === "list_teammates") return said("Checked", "Checking", "who's on the team");
    if (lower === "notify_teammate") {
        const id = argumentString(tool.arguments, "userId");
        const label =
            id === undefined ? undefined : references?.view({ kind: "user", id }).label.trim();
        const name = label?.replace(/^@/, "");
        return said(
            "Told",
            "Telling",
            name === undefined || name.length === 0 || name === "…" ? "a teammate" : name,
        );
    }
    return undefined;
}

/** Argument names the file-reading and file-writing tools carry a path under. */
const FILE_PATH_ARGUMENTS = ["file_path", "filePath", "path", "notebook_path"] as const;

/**
 * The one workspace file a tool call is about, when it is about exactly one and
 * Happy can show it. A multi-file edit has no single answer, and a tool whose
 * subject is an archive or a binary would only open on "no preview", so both
 * report nothing rather than offering a click that goes nowhere.
 */
function toolFilePath(tool: ConversationToolCall): string | undefined {
    const candidate = toolSubjectPath(tool);
    if (candidate === undefined) return undefined;
    return filePreviewKind(candidate) === "binary" ? undefined : candidate;
}

/** The one workspace file a tool call is about, whatever kind of file it is. */
function toolSubjectPath(tool: ConversationToolCall): string | undefined {
    // An artifact's own files are not the workspace's; the artifact opens them.
    if (ARTIFACT_FILE_VERBS[tool.toolName.toLowerCase()] !== undefined) return undefined;
    const presentation = tool.presentation;
    const candidate =
        presentation?.type === "fileDiff"
            ? presentation.files.length === 1
                ? presentation.files[0]!.path
                : undefined
            : argumentFilePath(tool.arguments);
    return candidate === undefined || candidate.trim().length === 0 ? undefined : candidate;
}

/**
 * What a scheduled wait is waiting for, in the words its own arguments use:
 * `wait_until`'s date, or `wait`'s duration as text or as one count per unit.
 */
function waitSubject(tool: ConversationToolCall): string | undefined {
    const args = tool.arguments;
    if (typeof args !== "object" || args === null || Array.isArray(args)) return undefined;
    const fields = args as Record<string, ConversationJson>;
    if (tool.toolName === "wait_until") {
        const at = fields.at;
        return typeof at === "string" || typeof at === "number" ? `until ${at}` : undefined;
    }
    if (typeof fields.duration === "string" && fields.duration.trim().length > 0)
        return `for ${fields.duration.trim()}`;
    const parts = (["days", "hours", "minutes", "seconds"] as const).flatMap((unit) => {
        const count = fields[unit];
        return typeof count === "number" && count > 0
            ? [`${count} ${count === 1 ? unit.slice(0, -1) : unit}`]
            : [];
    });
    return parts.length > 0 ? `for ${parts.join(" ")}` : undefined;
}

function argumentFilePath(argumentsValue: ConversationToolCall["arguments"]): string | undefined {
    if (typeof argumentsValue !== "object" || argumentsValue === null) return undefined;
    if (Array.isArray(argumentsValue)) return undefined;
    for (const key of FILE_PATH_ARGUMENTS) {
        const value = (argumentsValue as Record<string, ConversationJson>)[key];
        if (typeof value === "string" && value.trim().length > 0) return value;
    }
    return undefined;
}

function diffCounts(file: ConversationFileDiff): { added: number; deleted: number } {
    if (file.added !== undefined || file.deleted !== undefined)
        return { added: file.added ?? 0, deleted: file.deleted ?? 0 };
    let added = 0;
    let deleted = 0;
    for (const hunk of file.hunks)
        for (const line of hunk.lines) {
            if (line.kind === "add") added += 1;
            else if (line.kind === "delete") deleted += 1;
        }
    return { added, deleted };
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

/** Flattens a file's hunks into numbered DiffSnippet lines with `@@` meta rows. */
function diffLines(file: ConversationFileDiff): DiffLine[] {
    const lines: DiffLine[] = [];
    file.hunks.forEach((hunk, index) => {
        if (file.hunks.length > 1 || index > 0)
            lines.push({
                kind: "meta",
                text: `@@ -${hunk.oldStart} +${hunk.newStart} @@`,
            });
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
    });
    return lines;
}

/** Keep the first and last `budget` lines, eliding the middle with a count note. */
function headTail(text: string, budget: number): { lines: string[]; omitted: number } {
    const all = text.replace(/\n+$/, "").split("\n");
    if (all.length <= budget * 2) return { lines: all, omitted: 0 };
    return {
        lines: [...all.slice(0, budget), ...all.slice(all.length - budget)],
        omitted: all.length - budget * 2,
    };
}

/**
 * Whether a tool's arguments have anything to show, answered without
 * serializing them. A call still being generated grows its arguments with every
 * frame of the stream, and the row only asks this to decide whether it can be
 * opened at all — so the question is settled from the shape rather than from a
 * string the row is about to throw away.
 */
function jsonPresent(value: ConversationJson): boolean {
    if (value === null) return false;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "object") return Object.keys(value).length > 0;
    return true;
}

function boundedJson(value: ConversationJson): string | undefined {
    if (!jsonPresent(value)) return undefined;
    const text = JSON.stringify(value, null, 2);
    return text.length > JSON_BUDGET ? `${text.slice(0, JSON_BUDGET)}\n… truncated` : text;
}

/** One line of a call's result or detail, in the result's own words. */
function ChildRow(props: { tone?: "muted" | "error"; children: ReactNode }) {
    return (
        <p
            className={cn(
                "min-w-0 text-sm whitespace-pre-wrap wrap-anywhere",
                props.tone === "error" ? "text-destructive" : "text-muted-foreground",
            )}
            data-tone={props.tone ?? "muted"}
            data-happy-desktop-ui="agent-activity-child"
        >
            {props.children}
        </p>
    );
}

function PermissionReviewRow(props: { review: ConversationActivityReview }) {
    const { review } = props;
    const title =
        review.decision === "allow"
            ? "Approved"
            : review.decision === "deny"
              ? "Denied"
              : "Awaiting approval";
    return (
        <Item data-happy-desktop-ui="agent-activity-review" size="xs" variant="muted">
            <ItemContent>
                <ItemTitle data-happy-desktop-ui="agent-activity-review-title">
                    {title} · {review.action}
                </ItemTitle>
                <ItemDescription>{review.reason}</ItemDescription>
            </ItemContent>
            <ItemActions>
                <Badge
                    data-happy-desktop-ui="agent-activity-review-risk"
                    data-risk={review.risk}
                    variant={review.risk === "high" ? "destructive" : "secondary"}
                >
                    Risk: {review.risk}
                </Badge>
            </ItemActions>
        </Item>
    );
}

/**
 * One tool invocation: a rich body chosen by `presentation` (file diff, exec
 * command, background-terminal interaction) with a generic header + result/args
 * fallback. A colored status dot and verb encode running/awaiting-approval/
 * success/failed/stopped, and a pending `review` renders an inline "Awaiting
 * approval" child line. Collapse/expand of the rich body is the only local UI
 * state; every value comes from props.
 */
function AgentToolActivity(props: {
    tool: ConversationToolCall;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    motion?: ActivityMotion;
    treatment?: ActivityTreatment;
    onSelect?: (tool: ConversationToolCall) => void;
    onFileOpen?: (path: string) => void;
    onMediaOpen?: (tool: ConversationToolCall, index: number) => void;
    mediaRun?: AgentActivityMediaRun;
    mediaPlaced?: ReadonlySet<number>;
    references?: MessageReferences;
    inlinePage?: InlinePageProps;
    singleLine?: boolean;
    time?: string;
}) {
    const { tool } = props;
    const presentation = tool.presentation;
    /* What this call draws under its line: its files, less any a reply placed. */
    const mediaVisible =
        presentation?.type === "media"
            ? conversationMediaVisible(presentation.items, presentation.layout, props.mediaPlaced)
            : undefined;
    const [expanded, setExpanded] = useExpansion(
        props.defaultExpanded ?? false,
        props.expanded,
        props.onExpandedChange,
    );
    const trigger = useRef<HTMLButtonElement>(null);
    const singleLine = props.singleLine ?? false;
    const running = tool.status === "running";
    /* A call that holds the turn open without working — a scheduled wait, a
       question for the reader — keeps its still glyph while it runs. */
    const stillGlyph = toolCallStillGlyph(tool.toolName);
    const spinning = running && stillGlyph === undefined;
    const motion = props.motion ?? "typewriter";
    const focused = props.treatment === "focused";
    const verbTyped = motion === "typewriter" || motion === "verb-typed";
    /** The subject types only in the profiles that type it. */
    const subjectTyped = motion === "typewriter" || motion === "calm-typed";

    const tone = singleLine ? "neutral" : statusTone(tool.status);

    // MCP tool calls (`mcp__server__tool`) have no protocol presentation; the TUI
    // derives their block at render time from the name, arguments, and result. We
    // do the same, but only when no richer presentation (diff/exec) applies.
    const mcp = presentation ? undefined : parseMcpToolName(tool.toolName);
    /* The agent a spawn made, once the window knows it, which a click opens
       where this reader may. */
    const spawned =
        presentation?.type === "agentSpawn" && !tool.failed && tool.status !== "failed"
            ? presentation.agent
            : undefined;
    const spawnedId = presentation?.type === "agentSpawn" ? presentation.agentId : undefined;
    const references = props.references;
    const spawnedOpen =
        spawned !== undefined &&
        spawnedId !== undefined &&
        references !== undefined &&
        references.view({ kind: "agent", id: spawnedId }).type === "link"
            ? () => references.open({ kind: "agent", id: spawnedId })
            : undefined;

    /* The call's own few words, with any agent it names by ID read as that
       agent's name. */
    const summary =
        tool.summary === undefined ? undefined : agentIdsNamed(tool.summary, props.references);
    let primaryText: string;
    let stats: { added: number; deleted: number } | undefined;
    let verb: string;
    /** The row's one word is the tool's own name, said as plain words rather than typed out. */
    let named = false;
    if (mcp) {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = `${mcp.server} · ${mcp.tool}`;
    } else if (presentation?.type === "agentSpawn" && spawned !== undefined) {
        /* The agent it made, by its own name, then what it was asked and the
           model it runs on. */
        verb = spawned.name;
        named = true;
        primaryText = [summary, presentation.model?.name].filter(Boolean).join(" · ");
    } else if (presentation?.type === "agentSpawn") {
        verb = toolVerb(tool.toolName, tool.failed ? "failed" : tool.status, presentation);
        primaryText =
            summary ?? (presentation.model ? `${presentation.model.name} sub-agent` : "sub-agent");
    } else if (presentation?.type === "compaction") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = compactionSummary(presentation);
    } else if (presentation?.type === "search") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = presentation.query;
    } else if (presentation?.type === "media") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = presentation.items.map((item) => item.name).join(", ");
    } else if (presentation?.type === "artifact") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = presentation.shows === "latest" ? presentation.title : "artifact";
    } else if (presentation?.type === "page") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = presentation.url;
    } else if (presentation?.type === "exploration") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = explorationSummary(presentation);
    } else if (presentation?.type === "fileDiff") {
        const first = presentation.files[0];
        // The counts are the whole operation's, so a row that names one file
        // must be about one file; more than one reads as how many.
        const fileCount =
            new Set(presentation.files.map((file) => file.path)).size +
            (presentation.omittedFiles ?? 0);
        verb =
            fileCount > 1
                ? "Edited"
                : first
                  ? diffVerb(first.kind)
                  : toolVerb(tool.toolName, tool.status, presentation);
        primaryText =
            fileCount > 1
                ? `${String(fileCount)} files`
                : first
                  ? fileName(first.path)
                  : humanizeToolName(tool.toolName);
        stats = presentation.files.reduce(
            (total, file) => {
                const counts = diffCounts(file);
                return {
                    added: total.added + counts.added,
                    deleted: total.deleted + counts.deleted,
                };
            },
            { added: 0, deleted: 0 },
        );
    } else if (presentation?.type === "execCommand") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText = summary ?? presentation.command;
    } else if (presentation?.type === "backgroundTerminalInteraction") {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        // What was typed, not the command that started the terminal: several
        // interactions with one background task all carry the same command, so
        // showing that made a run of rows read as the same thing happening over
        // and over. The command is context, and it moves into the body below.
        primaryText = terminalInputSummary(presentation.input) || presentation.command;
    } else if (
        summary === undefined &&
        stillGlyph === undefined &&
        GENERIC_VERBS.has(toolVerb(tool.toolName, tool.status, presentation))
    ) {
        /* A tool the row knows nothing about is named by what it is, in the
           row's own words: "Discover work", not "Tool" over its name in code. */
        verb = humanizeToolName(tool.toolName);
        named = true;
        primaryText = "";
    } else {
        verb = toolVerb(tool.toolName, tool.status, presentation);
        primaryText =
            tool.toolName.toLowerCase() === "wait_agent"
                ? "for subagents"
                : stillGlyph === "question"
                  ? "a question"
                  : ((stillGlyph === "clock" ? waitSubject(tool) : undefined) ??
                    summary ??
                    humanizeToolName(tool.toolName));
    }
    // Rich bodies retain their data, links, and diff counts; their label still
    // comes from the call's explicit description, including on a failed call.
    if (!mcp && summary !== undefined && tool.summaryKind === "description") {
        primaryText = summary;
        verb =
            tool.status === "stopped"
                ? "Stopped"
                : tool.failed || tool.status === "failed"
                  ? "Failed"
                  : tool.status === "awaitingApproval"
                    ? "Awaiting approval"
                    : "";
    }
    /* Said in the call's own words rather than its raw input. */
    const described = summary !== undefined && primaryText === summary;
    /* Said as what it did, in plain words, rather than as the tool it was. */
    const action = mcp ? undefined : toolAction(tool, presentation, summary, props.references);
    if (action) {
        verb = action.verb;
        primaryText = action.subject;
    } else if (focused && presentation?.type !== "fileDiff") verb = toolVerbFocused(verb);
    /* Ran outside the sandbox. Said in colour alone — the whole line turns
       amber — because a word in the verb would push the command itself out of
       a row that is already short. A call that stopped or failed never got
       that far, and its own status is the louder fact. */
    const elevated =
        tool.elevated === true &&
        tool.status !== "stopped" &&
        tool.status !== "failed" &&
        !tool.failed;
    const filePath = props.onFileOpen ? toolFilePath(tool) : undefined;
    // Any file the call is about can be shown in Finder, including one Happy
    // has no preview for.
    const revealMenu = useFileRevealMenu(toolSubjectPath(tool));

    /* Only a row that is open, and open on its arguments, ever prints them.
       Serializing them anyway cost the whole argument tree on every frame of a
       call still being generated — for a transcript row that never shows a body
       at all, and for a closed row nobody has asked to see. */
    const argsPresent = presentation === undefined && jsonPresent(tool.arguments);
    const execOutput =
        presentation?.type === "execCommand"
            ? headTail(presentation.output, EXEC_HEAD_TAIL)
            : undefined;
    const terminalInput =
        presentation?.type === "backgroundTerminalInteraction"
            ? presentation.input.replace(/\n+$/, "").split("\n")
            : undefined;
    const compactionFailure =
        presentation?.type === "compaction" ? presentation.failureReason : undefined;

    /* What a reader reaches for the clipboard to get: the subject that scrolled
       out of the row, followed by the output or result the row only shows in
       part. Both are elided on screen, so the copy is the unabridged text. */
    /* The raw call a row told in words stands for: its command, or the tool
       and its arguments. A single-line row never opens, so it is the row's
       hover title there and part of what it copies. */
    const rawCall =
        action === undefined
            ? undefined
            : presentation?.type === "execCommand"
              ? `$ ${presentation.command}`
              : `${tool.toolName} ${JSON.stringify(tool.arguments)}`;
    const copyText = [
        primaryText || verb,
        // A described command copies with the command itself, which the row no longer shows.
        described && presentation?.type === "execCommand" ? presentation.command : undefined,
        action !== undefined && presentation?.type !== "execCommand" ? rawCall : undefined,
        presentation?.type === "execCommand"
            ? presentation.output
            : presentation?.type === "search"
              ? presentation.sources?.map((source) => `${source.title}\n${source.url}`).join("\n")
              : presentation?.type === "compaction"
                ? presentation.failureReason
                : presentation?.type === "artifact"
                  ? presentation.title
                  : presentation === undefined
                    ? tool.display
                    : undefined,
    ]
        .map((part) => part?.replace(/\n+$/, ""))
        .filter((part): part is string => part !== undefined && part.length > 0)
        .join("\n");

    const hasBody = singleLine
        ? false
        : presentation?.type === "fileDiff"
          ? presentation.files.length > 0
          : presentation?.type === "search"
            ? (presentation.sources?.length ?? 0) > 0
            : presentation?.type === "execCommand"
              ? // A described command keeps the command itself one click away.
                described || presentation.output.trim().length > 0
              : presentation?.type === "backgroundTerminalInteraction"
                ? presentation.input.trim().length > 0
                : argsPresent;

    // MCP results render as capped dim rows (≤5, then "… N more"); an interrupted
    // call collapses to a single "Interrupted." row, matching the TUI.
    const mcpResult = mcp
        ? tool.failure?.kind === "interrupted"
            ? { rows: ["Interrupted."], omitted: 0 }
            : tool.display && tool.display.trim().length > 0
              ? mcpResultRows(tool.display, MCP_RESULT_ROWS)
              : { rows: ["(empty result)"], omitted: 0 }
        : undefined;

    const genericResult =
        mcp || presentation
            ? undefined
            : tool.display !== undefined && tool.display.length > 0
              ? tool.display
              : "(empty result)";

    const failed = tool.failed || tool.status === "failed";
    /* A static lucide component picked per call, drawn through createElement so
       no component identity is minted during render. */
    const glyph = toolGlyph(tool.toolName, presentation, failed);
    /* A call that went through a permission review turns its glyph and verb
       amber: worth spotting in a scan, and no further, because the subject is
       the command itself. One that then ran with temporary Full access ran
       outside the sandbox, so the whole line turns, subject included. A failure
       outranks both: the line itself takes the error status. */
    const tint = failed
        ? undefined
        : elevated
          ? "text-(color:--activity-elevated-line)"
          : tool.review
            ? "text-(color:--review-accent)"
            : undefined;
    /* A question still waiting for the reader is the one still glyph that
       needs them, so it is red while it waits. */
    const glyphTint = running && stillGlyph === "question" ? "text-destructive" : tint;

    const line = (
        <TraceLine status={failed ? "error" : spinning ? "running" : undefined}>
            {/* What kind of work this was, told at a glance. TraceIcon keeps it
                out of the accessibility tree: the verb says the same in words. */}
            <TraceIcon
                data-happy-desktop-ui="agent-activity-glyph"
                data-still={stillGlyph}
                data-waiting={running && stillGlyph !== undefined ? "" : undefined}
            >
                {spinning ? (
                    <Spinner aria-label={`${humanizeToolName(tool.toolName)} is running`} />
                ) : spawned !== undefined ? (
                    <AgentMessageFace face={spawned.face} />
                ) : (
                    createElement(glyph, { className: glyphTint })
                )}
            </TraceIcon>
            {verb === "" ? null : (
                /* `TraceLine[data-status=running]` applies `shimmer` (`background-clip: text`)
                   to direct `TraceTitle` children. Putting `shimmer` on the innermost text node
                   inside `TypedText` / `ScrollingText` instead keeps it inside the `clip-path`
                   and `scroll-fade-x` boundaries so Blink and WebKit never drop text paint. */
                <span
                    className={cn("min-w-0 truncate", named ? undefined : "shrink-0")}
                    data-happy-desktop-ui="agent-activity-verb"
                >
                    <span className={cn(UI_TYPED, tint)}>
                        <AgentActivityChangingText
                            shimmer={spinning}
                            typed={verbTyped && !named}
                            value={verb}
                        />
                    </span>
                </span>
            )}
            {primaryText ? (
                <ScrollingText data-happy-desktop-ui="agent-activity-text">
                    <span
                        className={cn(
                            UI_TYPED,
                            elevated && !failed
                                ? "text-(color:--activity-elevated-line)"
                                : undefined,
                        )}
                    >
                        <AgentActivityChangingText
                            shimmer={spinning}
                            typeFirst={running}
                            typed={subjectTyped}
                            value={primaryText}
                        />
                    </span>
                </ScrollingText>
            ) : null}
            {/* A side that changed nothing is left unsaid: "+0" is a number the
                reader has to read before learning there was nothing to learn. */}
            {stats && (stats.added || stats.deleted) ? (
                <TraceDescription
                    className="font-mono"
                    data-happy-desktop-ui="agent-activity-stats"
                >
                    {stats.added ? (
                        <span aria-hidden="true" className="text-(color:--git-added-text)">
                            +{compactCount(stats.added)}
                        </span>
                    ) : null}
                    {stats.added && stats.deleted ? " " : null}
                    {stats.deleted ? (
                        <span aria-hidden="true" className="text-(color:--git-removed-text)">
                            &minus;{compactCount(stats.deleted)}
                        </span>
                    ) : null}
                    <span className="sr-only">
                        {changeCountLabel(stats.added ?? 0, stats.deleted ?? 0)}
                    </span>
                </TraceDescription>
            ) : null}
        </TraceLine>
    );

    /* The row's hover actions sit beside the line rather than in it: the line
       is itself a trigger in most variants, and a nested button would be
       neither valid nor clickable. */
    const actions = (
        <>
            <AgentActivityTime focused={focused} time={props.time} />
            {filePath !== undefined && props.onFileOpen ? (
                <span className={HOVER_REVEAL}>
                    <Button
                        aria-label={`Open ${fileName(filePath)}`}
                        className="-my-0.5"
                        data-happy-desktop-ui="agent-activity-open"
                        data-path={filePath}
                        onClick={(event) => {
                            event.stopPropagation();
                            props.onFileOpen?.(filePath);
                        }}
                        size="icon-xs"
                        variant="ghost"
                    >
                        <EyeIcon />
                    </Button>
                </span>
            ) : null}
            {focused ? null : (
                <span className={HOVER_REVEAL}>
                    <CopyButton
                        className="-my-0.5"
                        data-happy-desktop-ui="agent-activity-copy"
                        label="Copy tool detail"
                        text={copyText}
                    />
                </span>
            )}
        </>
    );

    /* A spawned agent opens itself wherever its row is drawn; a single-line row
       opens the call's detail; a fuller row unfolds its body in place. */
    const opens =
        spawnedOpen ?? (singleLine && props.onSelect ? () => props.onSelect?.(tool) : undefined);
    const unfolds = opens === undefined && hasBody;
    const lineRow = (lead: ReactNode) => (
        <div
            className="relative flex min-w-0 items-center gap-1"
            data-happy-desktop-ui="agent-activity-line"
            onContextMenu={revealMenu.onContextMenu}
        >
            {revealMenu.menu}
            {lead}
            {actions}
        </div>
    );

    const body = (
        <div className="flex min-w-0 flex-col gap-1.5" data-happy-desktop-ui="agent-activity-body">
            {presentation?.type === "fileDiff"
                ? (() => {
                      const shown = presentation.files.slice(0, MAX_DIFF_FILES);
                      const omittedFiles =
                          (presentation.omittedFiles ?? 0) +
                          Math.max(0, presentation.files.length - MAX_DIFF_FILES);
                      return (
                          <>
                              {shown.map((file, index) => (
                                  <div
                                      className="flex min-w-0 flex-col gap-1"
                                      key={`${file.path}-${index}`}
                                  >
                                      <DiffSnippet
                                          file={file.path}
                                          {...(file.kind === "add"
                                              ? {
                                                    created: true,
                                                    source: createdFileSource(file),
                                                }
                                              : { lines: diffLines(file) })}
                                          stats={{
                                              added: diffCounts(file).added,
                                              removed: diffCounts(file).deleted,
                                          }}
                                      />
                                      {file.omittedLines ? (
                                          <ChildRow>… {file.omittedLines} more lines</ChildRow>
                                      ) : null}
                                  </div>
                              ))}
                              {omittedFiles > 0 ? (
                                  <ChildRow>… {omittedFiles} more files</ChildRow>
                              ) : null}
                          </>
                      );
                  })()
                : null}

            {described && presentation?.type === "execCommand" ? (
                <pre className={OUTPUT_TEXT} data-happy-desktop-ui="agent-activity-command">
                    $ {presentation.command}
                </pre>
            ) : null}

            {presentation?.type === "execCommand" &&
            execOutput &&
            presentation.output.trim().length > 0
                ? (() => {
                      const headCount =
                          execOutput.omitted > 0 ? EXEC_HEAD_TAIL : execOutput.lines.length;
                      return (
                          <pre
                              className={OUTPUT_TEXT}
                              data-happy-desktop-ui="agent-activity-output"
                          >
                              {execOutput.lines.map((outputLine, index) => (
                                  <div key={index}>
                                      {outputLine || "\u00a0"}
                                      {execOutput.omitted > 0 && index === headCount - 1 ? (
                                          <div className="opacity-70">
                                              … +{execOutput.omitted} lines
                                          </div>
                                      ) : null}
                                  </div>
                              ))}
                          </pre>
                      );
                  })()
                : null}

            {terminalInput ? (
                <pre className={OUTPUT_TEXT} data-happy-desktop-ui="agent-activity-terminal">
                    {terminalInput.map((inputLine, index) => (
                        <div key={index}>{inputLine || "\u00a0"}</div>
                    ))}
                </pre>
            ) : null}

            {presentation?.type === "search" && (presentation.sources?.length ?? 0) > 0 ? (
                <Trace>
                    {presentation.sources?.map((source) => (
                        <a href={source.url} key={source.url} rel="noreferrer" target="_blank">
                            <TraceLine>
                                <TraceIcon>
                                    <GlobeIcon />
                                </TraceIcon>
                                <TraceTitle>
                                    {source.title || source.url}
                                    <span className="sr-only"> (opens in a new tab)</span>
                                </TraceTitle>
                                <TraceIcon>
                                    <ArrowUpRightIcon />
                                </TraceIcon>
                            </TraceLine>
                        </a>
                    ))}
                </Trace>
            ) : null}

            {argsPresent ? (
                <pre className={OUTPUT_TEXT} data-happy-desktop-ui="agent-activity-args">
                    {boundedJson(tool.arguments)}
                </pre>
            ) : null}
        </div>
    );

    // `data-review` marks a call that went through a permission review, and
    // `data-elevated` the reviewed call that then ran with temporary Full
    // access. Both sit on the row rather than on the review line so the mark
    // survives the single-line variant, where that line is cut.
    return (
        <div
            className="flex min-w-0 flex-col gap-2"
            data-status={tool.status}
            data-failed={failed ? "" : undefined}
            data-tone={tone}
            data-presentation={presentation?.type ?? "generic"}
            data-described={described ? "" : undefined}
            data-spawned={spawned !== undefined ? "" : undefined}
            data-review={tool.review ? "" : undefined}
            data-elevated={elevated ? "" : undefined}
            data-single-line={singleLine ? "" : undefined}
            data-expanded={expanded ? "" : undefined}
            data-happy-desktop-ui="agent-activity-call"
        >
            {unfolds ? (
                <Trace>
                    <TraceCollapsible
                        onOpenChange={(next) => setExpanded(next, trigger.current)}
                        open={expanded}
                    >
                        {lineRow(
                            <TraceCollapsibleTrigger
                                data-happy-desktop-ui="agent-activity-header"
                                ref={trigger}
                            >
                                {line}
                            </TraceCollapsibleTrigger>,
                        )}
                        <TraceCollapsibleContent>{body}</TraceCollapsibleContent>
                    </TraceCollapsible>
                </Trace>
            ) : (
                lineRow(
                    <Trace>
                        {opens ? (
                            <button
                                aria-label={
                                    spawnedOpen && spawned ? `Open ${spawned.name}` : undefined
                                }
                                data-happy-desktop-ui="agent-activity-header"
                                data-opens={spawnedOpen ? "agent" : undefined}
                                onClick={opens}
                                title={rawCall}
                                type="button"
                            >
                                {line}
                            </button>
                        ) : (
                            <span data-happy-desktop-ui="agent-activity-header" title={rawCall}>
                                {line}
                            </span>
                        )}
                    </Trace>,
                )
            )}

            {mediaVisible === undefined ||
            mediaVisible.items.length === 0 ||
            props.mediaRun?.type === "deferred" ? null : props.mediaRun?.type === "end" ? (
                <ConversationMedia
                    items={props.mediaRun.items}
                    layout={{ type: "columns", columns: props.mediaRun.columns }}
                    {...(props.mediaRun.onItemOpen
                        ? { onItemOpen: props.mediaRun.onItemOpen }
                        : {})}
                />
            ) : (
                <ConversationMedia
                    items={mediaVisible.items}
                    {...(mediaVisible.layout ? { layout: mediaVisible.layout } : {})}
                    {...(props.onMediaOpen
                        ? {
                              onItemOpen: (position: number) =>
                                  props.onMediaOpen?.(tool, mediaVisible.indexes[position]!),
                          }
                        : {})}
                />
            )}

            {props.inlinePage ? (
                <InlinePage {...props.inlinePage} />
            ) : presentation?.type === "artifact" ? (
                <ArtifactTitleRow presentation={presentation} references={props.references} />
            ) : presentation?.type === "page" ? (
                <InlinePage
                    geometry={TITLE_ONLY}
                    glyph={<GlobeIcon size={16} />}
                    onHeightChange={ignoreHeight}
                    title={presentation.title}
                />
            ) : null}

            {/* What the call returned, under the line and aligned with its words. */}
            {!singleLine &&
            (tool.review ||
                genericResult !== undefined ||
                compactionFailure !== undefined ||
                mcpResult) ? (
                <div
                    className="flex min-w-0 flex-col gap-0.5 pl-6"
                    data-happy-desktop-ui="agent-activity-result"
                >
                    {tool.review ? <PermissionReviewRow review={tool.review} /> : null}
                    {genericResult !== undefined ? (
                        <ChildRow tone={tool.failed ? "error" : "muted"}>{genericResult}</ChildRow>
                    ) : null}
                    {compactionFailure !== undefined ? (
                        <ChildRow tone="error">{compactionFailure}</ChildRow>
                    ) : null}
                    {mcpResult ? (
                        <div data-happy-desktop-ui="agent-activity-mcp-result">
                            {mcpResult.rows.map((row, index) => (
                                <ChildRow key={index} tone={tool.failed ? "error" : "muted"}>
                                    {row || "\u00a0"}
                                </ChildRow>
                            ))}
                            {mcpResult.omitted > 0 ? (
                                <ChildRow>… {mcpResult.omitted} more</ChildRow>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}

/** Command output, arguments, and anything else a call printed, as the terminal printed it. */
const OUTPUT_TEXT = "min-w-0 font-mono text-xs leading-4.5 whitespace-pre-wrap wrap-anywhere";

/** A row that is only its title: nothing under it to expand or measure. */
const TITLE_ONLY: InlinePageGeometry = { placement: "title", collapsed: true };
const ignoreHeight = (): void => undefined;

/**
 * The artifact a call published, where the transcript has no artifacts of its
 * own to show inline: the same row as every other artifact in a reply, at its
 * title, which opens it the way a reference to it in a message does. It reads
 * the live title through the same references, keeping the title the call
 * published while that is still being read; an artifact the reader cannot open
 * stays a plain title.
 */
function ArtifactTitleRow(props: {
    presentation: Extract<ConversationActivityPresentation, { type: "artifact" }>;
    references?: MessageReferences;
}) {
    const { presentation, references } = props;
    // Only a creation makes version 1, and an agent writes a new artifact's
    // files after the call that created it, so that row follows the artifact
    // instead of opening the entry it started from.
    const reference: HappyReference =
        presentation.version === 1 || presentation.shows === "latest"
            ? { kind: "artifact", id: presentation.artifactId }
            : { kind: "artifact", id: presentation.artifactId, version: presentation.version };
    const view = references?.view(reference);
    const title =
        view === undefined || (view.type === "link" && view.reading === true)
            ? presentation.title || "Untitled artifact"
            : view.label;
    return (
        <InlinePage
            geometry={TITLE_ONLY}
            glyph={<ArtifactTypeGlyph size={16} type={presentation.artifactType} />}
            onHeightChange={ignoreHeight}
            {...(references !== undefined && view?.type === "link"
                ? { onOpenSide: () => references.open(reference) }
                : {})}
            title={title}
        />
    );
}

/** Model reasoning: one compact line that expands into the full thinking text. */
function AgentReasoningActivity(props: {
    references?: MessageReferences;
    text: string;
    streaming: boolean;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    focused?: boolean;
    time?: string;
}) {
    const [expanded, setExpanded] = useExpansion(
        props.defaultExpanded ?? false,
        props.expanded,
        props.onExpandedChange,
    );
    const trigger = useRef<HTMLButtonElement>(null);
    const summary = messageReferencesPlainText(
        props.text.split("\n").find((line) => line.trim().length > 0) ?? "",
        props.references,
    );
    return (
        <Trace
            data-expanded={expanded ? "" : undefined}
            data-presentation="reasoning"
            data-tone="warning"
            data-happy-desktop-ui="agent-activity-reasoning"
        >
            <TraceCollapsible
                onOpenChange={(next) => setExpanded(next, trigger.current)}
                open={expanded}
            >
                <div
                    className="relative flex min-w-0 items-center gap-1"
                    data-happy-desktop-ui="agent-activity-line"
                >
                    <TraceCollapsibleTrigger
                        data-happy-desktop-ui="agent-activity-header"
                        ref={trigger}
                    >
                        <TraceLine status={props.streaming ? "running" : undefined}>
                            <TraceIcon data-happy-desktop-ui="agent-activity-glyph">
                                {props.streaming ? (
                                    <Spinner aria-label="Thinking" />
                                ) : (
                                    <BrainIcon />
                                )}
                            </TraceIcon>
                            <TraceTitle
                                className="shrink-0"
                                data-happy-desktop-ui="agent-activity-verb"
                            >
                                {props.streaming ? "Thinking" : "Thought"}
                            </TraceTitle>
                            {summary ? (
                                <ScrollingText data-happy-desktop-ui="agent-activity-text">
                                    <span
                                        className={
                                            props.streaming
                                                ? "shimmer motion-reduce:shimmer-none"
                                                : undefined
                                        }
                                    >
                                        {summary}
                                    </span>
                                </ScrollingText>
                            ) : null}
                        </TraceLine>
                    </TraceCollapsibleTrigger>
                    <AgentActivityTime focused={props.focused} time={props.time} />
                </div>
                <TraceCollapsibleContent>
                    <div
                        className="happy-message__body--markdown text-xs leading-4.5"
                        data-happy-desktop-ui="agent-activity-reasoning-body"
                    >
                        {renderMessageMarkdown(
                            props.text,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            props.references,
                        )}
                    </div>
                </TraceCollapsibleContent>
            </TraceCollapsible>
        </Trace>
    );
}

/**
 * A message one agent sent another: who it came from on the row, and the
 * message itself behind it. The addressing envelope Happy Agent wrote for the
 * receiving model is part of the text and is shown with it rather than trimmed.
 */
function AgentMessageActivity(props: {
    agentId: string;
    agentName?: string;
    agentFace?: ConversationAgentFace;
    /** The sender's one line on what the message is; without it the row names the sender. */
    explanation?: string;
    references?: MessageReferences;
    text: string;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    focused?: boolean;
    time?: string;
}) {
    const [expanded, setExpanded] = useExpansion(
        props.defaultExpanded ?? false,
        props.expanded,
        props.onExpandedChange,
    );
    const trigger = useRef<HTMLButtonElement>(null);
    const hasBody = props.text.trim().length > 0;
    const sender = props.agentName ?? agentIdShort(props.agentId);
    /* With an explanation the verb is the sender's name, which can be as long
       as a subagent's task, so it gives way before the explanation does. A
       line that names its sender already says who it is from. */
    const verb =
        props.explanation === undefined
            ? "Message"
            : props.explanation.includes(props.agentId)
              ? undefined
              : `${sender} replied`;
    const line = (
        <TraceLine title={props.agentName ?? props.agentId}>
            <TraceIcon data-happy-desktop-ui="agent-activity-glyph">
                {props.agentFace === undefined ? (
                    <CpuIcon />
                ) : (
                    <AgentMessageFace face={props.agentFace} />
                )}
            </TraceIcon>
            {verb === undefined ? null : (
                <TraceTitle
                    className={props.explanation === undefined ? "shrink-0" : undefined}
                    data-happy-desktop-ui="agent-activity-verb"
                >
                    {verb}
                </TraceTitle>
            )}
            <ScrollingText data-happy-desktop-ui="agent-activity-text">
                {props.explanation === undefined ? (
                    `from ${sender}`
                ) : (
                    <AgentMessageExplanation
                        references={props.references}
                        text={props.explanation}
                    />
                )}
            </ScrollingText>
        </TraceLine>
    );
    const time = <AgentActivityTime focused={props.focused} time={props.time} />;
    return (
        <Trace
            data-expanded={expanded ? "" : undefined}
            data-presentation="agent-message"
            data-tone="neutral"
            data-happy-desktop-ui="agent-activity-message"
        >
            {hasBody ? (
                <TraceCollapsible
                    onOpenChange={(next) => setExpanded(next, trigger.current)}
                    open={expanded}
                >
                    <div
                        className="relative flex min-w-0 items-center gap-1"
                        data-happy-desktop-ui="agent-activity-line"
                    >
                        <TraceCollapsibleTrigger
                            data-happy-desktop-ui="agent-activity-header"
                            ref={trigger}
                        >
                            {line}
                        </TraceCollapsibleTrigger>
                        {time}
                    </div>
                    <TraceCollapsibleContent>
                        <div
                            className="happy-message__body--markdown text-xs leading-4.5"
                            data-happy-desktop-ui="agent-activity-message-body"
                        >
                            {renderMessageMarkdown(
                                props.text,
                                undefined,
                                undefined,
                                undefined,
                                undefined,
                                undefined,
                                props.references,
                            )}
                        </div>
                    </TraceCollapsibleContent>
                </TraceCollapsible>
            ) : (
                <div
                    className="relative flex min-w-0 items-center gap-1"
                    data-happy-desktop-ui="agent-activity-line"
                >
                    <span data-happy-desktop-ui="agent-activity-header">{line}</span>
                    {time}
                </div>
            )}
        </Trace>
    );
}

/** The edge of a sender's face: TraceIcon's own box, so a face never moves the verb. */
const AGENT_MESSAGE_FACE_SIZE = 16;

/**
 * The sender's face, as its own row elsewhere pictures it, shrunk to the glyph
 * lane: a picture, or the placeholder its seed picks. A glyph-sized picture, not
 * an Avatar: the stock Avatar's smallest size is wider than the lane.
 */
function AgentMessageFace(props: { face: ConversationAgentFace }) {
    const face = props.face;
    const style = { width: AGENT_MESSAGE_FACE_SIZE, height: AGENT_MESSAGE_FACE_SIZE };
    return face.kind === "image" ? (
        <img
            alt=""
            aria-hidden="true"
            className="shrink-0 rounded-sm object-cover"
            draggable={false}
            src={face.url}
            style={style}
        />
    ) : (
        <AvatarPlaceholder
            className="shrink-0 rounded-sm"
            seed={face.seed}
            side={AGENT_MESSAGE_FACE_SIZE}
            style={style}
        />
    );
}

/**
 * An agent nobody here can name — deleted, or not visible to this reader — by
 * the start of its id: enough to tell two apart, short enough for one row. The
 * whole id stays in the message, where the receiving model replies to it, and
 * on the row's tooltip.
 */
/**
 * An agent ID as Happy Agent mints them: 24 lowercase letters and digits.
 * Agents name each other this way in the few words they say about a message.
 */
const AGENT_ID = /\b[a-z0-9]{24}\b/g;

/** An agent a line names, read as its name; `link` when the reader can open it. */
type AgentIdSegment = { readonly id: string; readonly label: string; readonly link: boolean };

/**
 * `text` with every agent it names by ID split out, so each reads as that
 * agent's name. An ID the window knows no name for stays as written.
 */
function agentIdSegments(
    text: string,
    references: MessageReferences | undefined,
): readonly (string | AgentIdSegment)[] {
    if (references === undefined) return [text];
    const segments: (string | AgentIdSegment)[] = [];
    let cursor = 0;
    for (const match of text.matchAll(AGENT_ID)) {
        const id = match[0];
        // A run of 24 digits is a number, whatever else it might name.
        if (!/[a-z]/.test(id)) continue;
        const reference: HappyReference = { kind: "agent", id };
        const view = references.view(reference);
        // A child the reader cannot open still has a name worth more than its
        // ID; an agent the window cannot name keeps the ID that tells it apart.
        if (
            view.type !== "link" &&
            (view.label === id ||
                view.label.length === 0 ||
                view.label === happyReferencePlaceholder(reference))
        )
            continue;
        if (match.index > cursor) segments.push(text.slice(cursor, match.index));
        segments.push({ id, label: view.label, link: view.type === "link" });
        cursor = match.index + id.length;
    }
    if (cursor === 0) return [text];
    if (cursor < text.length) segments.push(text.slice(cursor));
    return segments;
}

/** `text` with the agents it names by ID read as their names, for a row that shows only text. */
function agentIdsNamed(text: string, references: MessageReferences | undefined): string {
    const segments = agentIdSegments(text, references);
    return segments.length === 1 && typeof segments[0] === "string"
        ? segments[0]
        : segments
              .map((segment) => (typeof segment === "string" ? segment : segment.label))
              .join("");
}

/**
 * The sender's few words on a message, each agent it names by ID shown as
 * that agent — underlined only under the pointer, because a column of these
 * rows would otherwise be a column of links — and opened on click.
 */
function AgentMessageExplanation(props: {
    text: string;
    references: MessageReferences | undefined;
}) {
    const references = props.references;
    const segments = agentIdSegments(props.text, references);
    if (references === undefined || (segments.length === 1 && typeof segments[0] === "string"))
        return <>{props.text}</>;
    return (
        <>
            {segments.map((segment, index) =>
                typeof segment === "string" || !segment.link ? (
                    // The runs of one line never move, so their order is their identity.
                    <Fragment key={index}>
                        {typeof segment === "string" ? segment : segment.label}
                    </Fragment>
                ) : (
                    // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a pointer shortcut inside the row's own button, which keyboard users open instead
                    <span
                        className="cursor-pointer underline-offset-2 hover:underline"
                        data-happy-desktop-ui="agent-activity-agent-reference"
                        key={index}
                        onClick={(event) => {
                            // The row's own click opens the message; this one opens the agent.
                            event.stopPropagation();
                            references.open({ kind: "agent", id: segment.id });
                        }}
                    >
                        {segment.label}
                    </span>
                ),
            )}
        </>
    );
}

function agentIdShort(agentId: string): string {
    return agentId.length > 10 ? `${agentId.slice(0, 8)}…` : agentId;
}

/** A shell-mode run: the command line, its exit state, and its captured output. */
function AgentShellActivity(props: {
    command: string;
    output: string;
    exitCode: number | null;
    running: boolean;
    timedOut: boolean;
    defaultExpanded?: boolean;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
    focused?: boolean;
    time?: string;
}) {
    const [expanded, setExpanded] = useExpansion(
        props.defaultExpanded ?? true,
        props.expanded,
        props.onExpandedChange,
    );
    const trigger = useRef<HTMLButtonElement>(null);
    const failed = !props.running && (props.timedOut || (props.exitCode ?? 0) !== 0);
    const status = props.running
        ? "Running"
        : props.timedOut
          ? "Timed out"
          : `Exit ${props.exitCode ?? "?"}`;
    const hasBody = props.output.trim().length > 0;
    const line = (
        <TraceLine status={failed ? "error" : props.running ? "running" : undefined}>
            <TraceIcon data-happy-desktop-ui="agent-activity-glyph">
                {failed ? (
                    <CircleAlertIcon />
                ) : props.running ? (
                    <Spinner aria-label="Command is running" />
                ) : (
                    <CodeXmlIcon />
                )}
            </TraceIcon>
            <TraceTitle className="shrink-0" data-happy-desktop-ui="agent-activity-verb">
                Bash
            </TraceTitle>
            <ScrollingText data-happy-desktop-ui="agent-activity-text">
                <span className={props.running ? "shimmer motion-reduce:shimmer-none" : undefined}>
                    {props.command}
                </span>
            </ScrollingText>
            <TraceDescription
                className="font-mono"
                data-failed={failed ? "true" : undefined}
                data-happy-desktop-ui="agent-activity-status"
            >
                {status}
            </TraceDescription>
        </TraceLine>
    );
    const time = <AgentActivityTime focused={props.focused} time={props.time} />;
    return (
        <Trace
            data-expanded={expanded ? "" : undefined}
            data-presentation="shell"
            data-tone={props.running ? "warning" : failed ? "error" : "success"}
            data-happy-desktop-ui="agent-activity-shell"
        >
            {hasBody ? (
                <TraceCollapsible
                    onOpenChange={(next) => setExpanded(next, trigger.current)}
                    open={expanded}
                >
                    <div
                        className="relative flex min-w-0 items-center gap-1"
                        data-happy-desktop-ui="agent-activity-line"
                    >
                        <TraceCollapsibleTrigger
                            data-happy-desktop-ui="agent-activity-header"
                            ref={trigger}
                        >
                            {line}
                        </TraceCollapsibleTrigger>
                        {time}
                    </div>
                    <TraceCollapsibleContent>
                        <pre className={OUTPUT_TEXT} data-happy-desktop-ui="agent-activity-output">
                            {props.output}
                        </pre>
                    </TraceCollapsibleContent>
                </TraceCollapsible>
            ) : (
                <div
                    className="relative flex min-w-0 items-center gap-1"
                    data-happy-desktop-ui="agent-activity-line"
                >
                    <span data-happy-desktop-ui="agent-activity-header">{line}</span>
                    {time}
                </div>
            )}
        </Trace>
    );
}

/**
 * A step the producer already described: its label and subject go straight to
 * the same single line a live tool call renders, so summarized and streamed
 * activity read identically.
 */
function AgentLabeledActivity(props: {
    label: string;
    subject?: string;
    status: ConversationActivityStatus;
    mono: boolean;
    focused?: boolean;
    time?: string;
}) {
    return (
        <Trace
            data-happy-desktop-ui="agent-activity-call"
            data-mono={props.mono ? "" : undefined}
            data-single-line=""
            data-status={props.status}
            data-tone="neutral"
        >
            <div
                className="relative flex min-w-0 items-center gap-1"
                data-happy-desktop-ui="agent-activity-line"
            >
                <TraceLine data-happy-desktop-ui="agent-activity-header">
                    <TraceTitle className="shrink-0" data-happy-desktop-ui="agent-activity-verb">
                        <span className={UI_TYPED}>
                            <AgentActivityChangingText value={props.label} />
                        </span>
                    </TraceTitle>
                    {props.subject !== undefined && props.subject.length > 0 ? (
                        <ScrollingText
                            className={props.mono ? "font-mono" : undefined}
                            data-happy-desktop-ui="agent-activity-text"
                        >
                            {/* A step its producer marked as code keeps the monospace. */}
                            <span className={props.mono ? undefined : UI_TYPED}>
                                <AgentActivityChangingText value={props.subject} />
                            </span>
                        </ScrollingText>
                    ) : null}
                </TraceLine>
                <AgentActivityTime focused={props.focused} time={props.time} />
            </div>
        </Trace>
    );
}

/**
 * AgentActivityRow — the one glanceable row for everything an agent does inside
 * a conversation: a tool call, a reasoning block, a shell run, or a message
 * another agent sent it. Each variant shows its mark, a verb, and its subject on
 * a single line and expands to the detail on demand, so a long working turn
 * stays readable without hiding what happened. Presentational only: the caller
 * supplies the projected activity and the surface decides which rows to show at
 * all.
 */
export function AgentActivityRow(props: AgentActivityRowProps) {
    const activity = props.activity;
    const focused = props.treatment === "focused";
    return (
        <div
            className={cn(
                // Every row shares the agent message measure: 30px in from the
                // transcript edge, and short of prose's trailing edge so a
                // subject that ellipsizes stops before the surface does. A row
                // inside the Message that opens its turn takes that Message's
                // inset instead of adding its own.
                "happy-agent-activity-row group/activity flex w-full flex-none flex-col pr-24 pl-7.5 in-[.happy-message--activity-lead]:pr-0 in-[.happy-message--activity-lead]:pl-0",
                // Compact single lines own 6px above and below so a run scans as
                // distinct actions; reasoning and a shell run sit 10px apart.
                activity.kind === "reasoning" || activity.kind === "shell" ? "py-2.5" : "py-1.5",
                // A focused row's hover time rides its trailing edge, so that
                // edge matches the 30px leading inset.
                focused ? "pr-7.5" : undefined,
                props.className,
            )}
            data-happy-desktop-ui="agent-activity-row"
            data-kind={activity.kind}
            data-treatment={props.treatment ?? "detailed"}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {activity.kind === "tool" ? (
                <AgentToolActivity
                    defaultExpanded={props.defaultExpanded}
                    expanded={props.expanded}
                    motion={props.motion}
                    onExpandedChange={props.onExpandedChange}
                    treatment={props.treatment}
                    onSelect={props.onToolSelect}
                    {...(props.onFileOpen ? { onFileOpen: props.onFileOpen } : {})}
                    {...(props.onMediaOpen ? { onMediaOpen: props.onMediaOpen } : {})}
                    {...(props.mediaRun ? { mediaRun: props.mediaRun } : {})}
                    {...(props.mediaPlaced ? { mediaPlaced: props.mediaPlaced } : {})}
                    {...(props.references ? { references: props.references } : {})}
                    {...(props.inlinePage ? { inlinePage: props.inlinePage } : {})}
                    singleLine={props.singleLine}
                    time={props.time}
                    tool={activity.tool}
                />
            ) : activity.kind === "labeled" ? (
                <AgentLabeledActivity
                    focused={focused}
                    label={activity.label}
                    mono={activity.mono}
                    status={activity.status}
                    subject={activity.subject}
                    time={props.time}
                />
            ) : activity.kind === "agentMessage" ? (
                <AgentMessageActivity
                    agentId={activity.agentId}
                    {...(activity.agentName === undefined ? {} : { agentName: activity.agentName })}
                    {...(activity.agentFace === undefined ? {} : { agentFace: activity.agentFace })}
                    {...(activity.explanation === undefined
                        ? {}
                        : { explanation: activity.explanation })}
                    defaultExpanded={props.defaultExpanded}
                    expanded={props.expanded}
                    focused={focused}
                    onExpandedChange={props.onExpandedChange}
                    {...(props.references ? { references: props.references } : {})}
                    text={activity.text}
                    time={props.time}
                />
            ) : activity.kind === "reasoning" ? (
                <AgentReasoningActivity
                    defaultExpanded={props.defaultExpanded}
                    expanded={props.expanded}
                    focused={focused}
                    onExpandedChange={props.onExpandedChange}
                    {...(props.references ? { references: props.references } : {})}
                    streaming={activity.streaming}
                    text={activity.text}
                    time={props.time}
                />
            ) : (
                <AgentShellActivity
                    command={activity.command}
                    defaultExpanded={props.defaultExpanded}
                    expanded={props.expanded}
                    exitCode={activity.exitCode}
                    focused={focused}
                    onExpandedChange={props.onExpandedChange}
                    output={activity.output}
                    running={activity.running}
                    timedOut={activity.timedOut}
                    time={props.time}
                />
            )}
        </div>
    );
}
