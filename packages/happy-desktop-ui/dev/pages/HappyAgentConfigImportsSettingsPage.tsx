import {
    HappyAgentConfigImportsSettings,
    HappyAgentSettingsShell,
    Toasts,
    happyAgentConfigImportsApplyErrorToastShow,
    toastDismiss,
    type HappyAgentConfigImportSourceView,
    type HappyAgentConfigImportsSettingsState,
    type HappyAgentSettingsCategory,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-358";

const noop = () => undefined;

/** A fixed reference time, so every "5 minutes ago" photographs the same. */
const NOW = 1_797_542_495_412;
const MINUTE = 60_000;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General" },
    { icon: "users", id: "account", label: "Account" },
    { icon: "bell", id: "sharing", label: "Notifications" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access" },
    { icon: "link", id: "devices", label: "Devices" },
    { icon: "call", id: "voice", label: "Voice" },
    { group: "Agents", icon: "doc", id: "instructions", label: "Instructions" },
    { group: "Agents", icon: "import", id: "imports", label: "Claude Code & Codex" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference" },
    { group: "Agents", icon: "zap", id: "usage", label: "Usage" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets" },
];

const description = "MCP servers, instructions and skills from Claude Code and Codex";

/*
 * Every fixture's counts agree with its list, as the Hermit Agent's do: the
 * skills in the folder are those imported plus the skills left out, and a
 * reason names only a source that offers the name. The list comes in the
 * Hermit Agent's order: servers, then instructions, then skills.
 */

/** 107 skills in the folder: 104 imported, the 3 listed left out. */
const claudeCode: HappyAgentConfigImportSourceView = {
    source: "claude_code",
    found: true,
    mcpServers: 8,
    instructions: true,
    skills: 107,
    skillsImported: 104,
    skipped: [
        { kind: "mcpServer", name: "codegraph", because: "hermit" },
        { kind: "mcpServer", name: "figma-dev-mode", because: "unsupported" },
        { kind: "skill", name: "deep-research", because: "hermit" },
        { kind: "skill", name: "find-skills", because: "hermit" },
        { kind: "skill", name: "skill-creator", because: "hermit" },
    ],
};

/**
 * 60 skills in the folder: 59 imported, `pdf` left out for Claude Code's,
 * which imports its own `pdf`, its instructions, and a `playwright` server.
 */
const codex: HappyAgentConfigImportSourceView = {
    source: "codex",
    found: true,
    mcpServers: 10,
    instructions: false,
    skills: 60,
    skillsImported: 59,
    skipped: [
        { kind: "mcpServer", name: "playwright", because: "claude_code" },
        { kind: "instructions", name: "AGENTS.md", because: "claude_code" },
        { kind: "skill", name: "pdf", because: "claude_code" },
    ],
};

const notFound = (source: HappyAgentConfigImportSourceView): HappyAgentConfigImportSourceView => ({
    source: source.source,
    found: false,
    mcpServers: 0,
    instructions: false,
    skills: 0,
    skipped: [],
});

/** `null` stands for a Hermit Agent that reported no imports, so nothing was ever read. */
const ready = (
    sources: readonly HappyAgentConfigImportSourceView[],
    syncedAt: number | null = NOW - 5 * MINUTE,
    applyError?: string,
): HappyAgentConfigImportsSettingsState => ({
    kind: "ready",
    ...(syncedAt === null ? {} : { syncedAt }),
    ...(applyError === undefined ? {} : { applyError }),
    sources,
});

/** The Hermit Agent's own words, as it reports a change it read but could not put into use. */
const APPLY_ERROR =
    "Hermit couldn't load the imported MCP servers because its own MCP settings file ~/Happy/Config/mcp.toml is invalid. It will try again at the next sync.";

/** A Hermit Agent built before it counted the skills agents are offered. */
const uncounted = (source: HappyAgentConfigImportSourceView): HappyAgentConfigImportSourceView => {
    const { skillsImported: _skillsImported, ...rest } = source;
    return rest;
};

/** The toast specimen's own region, so its toast shows there and in no other specimen. */
const TOAST_REGION = "config-imports-apply-error";

/**
 * Shows the specimen's toast as its window mounts, as the app does when
 * another machine's sync answers with an apply error, and takes it away as it
 * unmounts. A ref callback, so the page opens on the toast without an effect.
 */
const toastSpecimenShow = (node: HTMLDivElement | null) => {
    if (node === null) return undefined;
    happyAgentConfigImportsApplyErrorToastShow({
        id: TOAST_REGION,
        message: APPLY_ERROR,
        connectionName: "Studio Mac",
        onSettingsOpen: noop,
        toasterId: TOAST_REGION,
    });
    return () => toastDismiss(TOAST_REGION);
};

/**
 * Nine left out, so the list closes after five; the long name is among those
 * five. Claude Code is not set up beside it, so Codex's instructions are
 * imported and only Hermit's own names take precedence: 60 skills in the
 * folder, 54 imported, the 6 listed left out.
 */
const longSkipped: HappyAgentConfigImportSourceView = {
    ...codex,
    instructions: true,
    skillsImported: 54,
    skipped: [
        {
            kind: "mcpServer",
            name: "acme-internal-knowledge-base-and-document-search-production-us-east-1-read-only-replica-for-agents",
            because: "hermit",
        },
        { kind: "mcpServer", name: "linear", because: "hermit" },
        { kind: "mcpServer", name: "playwright", because: "hermit" },
        { kind: "skill", name: "docx", because: "hermit" },
        { kind: "skill", name: "frontend-design", because: "hermit" },
        { kind: "skill", name: "pdf", because: "hermit" },
        { kind: "skill", name: "slack-gif-creator", because: "hermit" },
        { kind: "skill", name: "webapp-testing", because: "hermit" },
        { kind: "skill", name: "xlsx", because: "hermit" },
    ],
};

/**
 * More left out than the Hermit Agent lists, as when Codex's skill folder
 * links to Hermit's own skills: 260 skills in the folder, 40 imported, 220
 * left out besides a server and the instructions. The list stops at 200: the
 * server, the instructions and the first 198 skills.
 */
const cappedSkipped: HappyAgentConfigImportSourceView = {
    ...codex,
    skills: 260,
    skillsImported: 40,
    skipped: [
        { kind: "mcpServer", name: "playwright", because: "claude_code" },
        { kind: "instructions", name: "AGENTS.md", because: "claude_code" },
        ...Array.from({ length: 198 }, (_, index) => ({
            kind: "skill" as const,
            name: `team-skill-${String(index + 1).padStart(3, "0")}`,
            because: "hermit" as const,
        })),
    ],
};

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly imports: HappyAgentConfigImportsSettingsState;
    readonly syncing?: boolean;
    readonly syncError?: string;
    readonly unavailable?: string;
    /** The window's toast region, holding the apply-error toast. */
    readonly toast?: boolean;
    /** Also shown at the Electron minimum window. */
    readonly narrow?: boolean;
    /** The window's height where the page is taller than the window, so all of it shows. */
    readonly height?: number;
    /** The same at the minimum window, where reasons wrap onto more lines. */
    readonly narrowHeight?: number;
}

const screens: readonly Screen[] = [
    {
        name: "imported",
        label: "Imported, with items left out",
        detail: "Counts per source, what was left out and why, when the files were last read",
        imports: ready([claudeCode, codex]),
        narrow: true,
        height: 1440,
        narrowHeight: 1600,
    },
    {
        name: "syncing",
        label: "Syncing",
        detail: "The spinner takes the icon’s place; the button keeps its size",
        imports: ready([claudeCode, codex]),
        syncing: true,
        height: 1440,
    },
    {
        name: "sync-failed",
        label: "Sync failed",
        detail: "The Hermit Agent’s reason under the row; what was imported before stays",
        imports: ready([claudeCode, codex]),
        syncError: "Only the owner of this Hermit Agent may sync its imports.",
        height: 1520,
    },
    {
        name: "apply-error",
        label: "Read, but not put into use",
        detail: "The Hermit Agent’s reason as a destructive alert under the row, until a later sync succeeds",
        imports: ready([claudeCode, codex], NOW - 5 * MINUTE, APPLY_ERROR),
        narrow: true,
        height: 1540,
        narrowHeight: 1720,
    },
    {
        name: "apply-error-toast-remote",
        label: "Another machine’s apply error",
        detail: "The window’s toast while this machine’s page is open: it names the other machine, by the name the rail shows it under, since the file its sentence names is there. This machine’s own is not toasted here: its alert says it",
        imports: ready([claudeCode, codex]),
        toast: true,
        height: 1440,
    },
    {
        name: "skills-uncounted",
        label: "Skills imported not reported",
        detail: "A Hermit Agent that does not count them: no Skills imported row, nothing worked out instead",
        imports: ready([uncounted(claudeCode), uncounted(codex)]),
        height: 1360,
    },
    {
        name: "source-error",
        label: "A file that couldn’t be read",
        detail: "The source’s error as a destructive alert; the rest of it is still imported",
        imports: ready([
            {
                ...claudeCode,
                mcpServers: 0,
                // No server was read, so none is left out; the skills still are.
                skipped: claudeCode.skipped.filter((item) => item.kind !== "mcpServer"),
                // The Hermit Agent's own words, as it reports a settings file it can't parse.
                error: "Claude Code's settings file ~/.claude.json is not valid JSON, so its MCP servers were not imported.",
            },
            notFound(codex),
        ]),
        narrow: true,
        height: 1060,
        narrowHeight: 1240,
    },
    {
        name: "not-found",
        label: "Neither tool set up",
        detail: "A short line per source",
        imports: ready([notFound(claudeCode), notFound(codex)]),
        narrow: true,
        height: 780,
    },
    {
        name: "long-list",
        label: "Many items left out",
        detail: "The first five, then Show all; long names end in an ellipsis",
        imports: ready([notFound(claudeCode), longSkipped]),
        narrow: true,
        height: 1200,
        narrowHeight: 1340,
    },
    {
        name: "capped",
        label: "More left out than listed",
        detail: "The Hermit Agent lists 200 at most, so a list that long counts as at least 200 and opens on the first 200",
        imports: ready([claudeCode, cappedSkipped]),
        height: 1580,
    },
    {
        name: "never-synced",
        label: "Nothing reported",
        detail: "A protocol 38 Hermit Agent that reported no imports",
        imports: ready([], null),
    },
    {
        name: "loading",
        label: "Reading",
        detail: "Before the first answer",
        imports: { kind: "loading" },
    },
    {
        name: "unsupported",
        label: "Hermit Agent older than protocol 38",
        detail: "A short notice and no Sync button",
        imports: { kind: "unsupported" },
        narrow: true,
    },
    {
        name: "read-failed",
        label: "Read failed",
        detail: "It is asked for again by itself",
        imports: { kind: "read-failed", message: "The Hermit Agent did not answer. Trying again." },
    },
    {
        name: "unavailable",
        label: "Hermit Agent unreachable",
        detail: "What is known stays; Sync waits for the connection",
        imports: ready([claudeCode, codex]),
        unavailable: "This computer’s Hermit Agent is reconnecting.",
        height: 1530,
    },
    {
        name: "unavailable-unread",
        label: "No Hermit Agent to ask",
        detail: "Only the notice: nothing is read while it is away, so no spinner and no second error",
        imports: { kind: "loading" },
        unavailable: "The local Hermit Agent is unavailable.",
    },
];

const windows = [
    { width: 1100, height: 760, narrow: false },
    { width: 720, height: 640, narrow: true },
] as const;

function settings(screen: Screen) {
    return (
        <HappyAgentSettingsShell
            activeCategoryId="imports"
            categories={categories}
            description={description}
            onCategorySelect={noop}
            onClose={noop}
            title="Claude Code & Codex"
        >
            <HappyAgentConfigImportsSettings
                imports={screen.imports}
                now={NOW}
                onSync={noop}
                {...(screen.syncing ? { syncing: true } : {})}
                {...(screen.syncError ? { syncError: screen.syncError } : {})}
                {...(screen.unavailable ? { unavailable: screen.unavailable } : {})}
            />
        </HappyAgentSettingsShell>
    );
}

export function HappyAgentConfigImportsSettingsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Claude Code & Codex settings"
            summary="What the Hermit Agent imports from Claude Code and Codex on its own machine, what it left out and why, when it last read the files, and syncing them now."
        >
            {windows.flatMap((window) =>
                screens
                    .filter((screen) => !window.narrow || screen.narrow)
                    .map((screen, index) => {
                        const height = Math.max(
                            window.height,
                            (window.narrow ? screen.narrowHeight : undefined) ?? screen.height ?? 0,
                        );
                        const number = String(index + 1).padStart(2, "0");
                        return (
                            <FullScreenSpecimen
                                detail={screen.detail}
                                key={`${screen.name}-${window.width}`}
                                label={`${screen.label} ${window.width} × ${height}`}
                                number={number}
                                screen={`${number}-${screen.name}-${window.width}x${window.height}`}
                                window={{ width: window.width, height }}
                            >
                                {screen.toast ? (
                                    // Containing paint makes the window the box the
                                    // fixed toast region is placed in, as the app's
                                    // window is.
                                    <div className="flex [contain:paint]" ref={toastSpecimenShow}>
                                        {settings(screen)}
                                        <Toasts id={TOAST_REGION} />
                                    </div>
                                ) : (
                                    settings(screen)
                                )}
                            </FullScreenSpecimen>
                        );
                    }),
            )}
        </ComponentPage>
    );
}
