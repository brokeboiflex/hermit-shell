import { useState } from "react";
import {
    HappyAgentRulesSettings,
    HappyAgentSettingsShell,
    HappyAgentSkillsSettings,
    type HappyAgentRuleDocumentView,
    type HappyAgentSettingsCategory,
    type HappyAgentSkillFolderView,
    type HappyAgentSkillScopeView,
    type HappyAgentSkillSettingsItem,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-359";

const noop = () => undefined;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General" },
    { icon: "users", id: "account", label: "Account" },
    { icon: "bell", id: "sharing", label: "Notifications" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access" },
    { icon: "link", id: "devices", label: "Devices" },
    { icon: "call", id: "voice", label: "Voice" },
    { group: "Agents", icon: "doc", id: "rules", label: "Rules" },
    { group: "Agents", icon: "spark", id: "skills", label: "Skills" },
    { group: "Agents", icon: "import", id: "imports", label: "Imported settings" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference" },
    { group: "Agents", icon: "zap", id: "usage", label: "Usage" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets" },
];

const INITIAL_RULES: readonly HappyAgentRuleDocumentView[] = [
    {
        id: "master",
        scope: "master",
        label: "Master rules",
        description:
            "Given to every Hermit agent on this machine, above project AGENTS.md and harness defaults.",
        displayPath: "~/Happy/Config/AGENTS.md",
        fileName: "AGENTS.md",
        harnessId: null,
        exists: true,
        value: "# Master Rules\n\n- Use stock `shadcn/ui` components and semantic design tokens.\n- Model data explicitly across owned boundaries — no heuristics.\n- Never launch visible Electron windows during automated runs.\n",
        bytes: 214,
        maximumBytes: 256 * 1024,
    },
    {
        id: "security",
        scope: "master",
        label: "Security policy",
        description: "Applied when reviewing whether an agent tool action is permitted.",
        displayPath: "~/Happy/Config/SECURITY.md",
        fileName: "SECURITY.md",
        harnessId: null,
        exists: true,
        value: "# Security Policy\n\nRequire explicit confirmation before modifying Electron main process or pushing to remote branches.\n",
        bytes: 118,
        maximumBytes: 32 * 1024,
    },
    {
        id: "claude_code",
        scope: "harness",
        label: "Claude Code",
        description: "User-level instructions read directly by the Claude Code CLI harness.",
        displayPath: "~/.claude/CLAUDE.md",
        fileName: "CLAUDE.md",
        harnessId: "claude_code",
        exists: true,
        value: "# Claude Code Instructions\n\nPrefer `pnpm` and concise unified diffs.\n",
        bytes: 69,
        maximumBytes: 256 * 1024,
    },
    {
        id: "codex",
        scope: "harness",
        label: "Codex",
        description: "User-level instructions read directly by the Codex CLI harness.",
        displayPath: "~/.codex/AGENTS.md",
        fileName: "AGENTS.md",
        harnessId: "codex",
        exists: true,
        value: "# Codex Instructions\n\nRun `pnpm typecheck` after changing TypeScript contracts.\n",
        bytes: 80,
        maximumBytes: 256 * 1024,
    },
    {
        id: "antigravity",
        scope: "harness",
        label: "Antigravity",
        description: "User-level instructions read directly by the Antigravity CLI harness.",
        displayPath: "~/.gemini/GEMINI.md",
        fileName: "GEMINI.md",
        harnessId: "antigravity",
        exists: true,
        value: "# Antigravity Instructions\n\nUse `codegraph_explore` first in indexed repositories.\n",
        bytes: 84,
        maximumBytes: 256 * 1024,
    },
    {
        id: "opencode",
        scope: "harness",
        label: "OpenCode",
        description: "User-level instructions read directly by the OpenCode CLI harness.",
        displayPath: "~/.config/opencode/AGENTS.md",
        fileName: "AGENTS.md",
        harnessId: "opencode",
        exists: false,
        value: "",
        bytes: 0,
        maximumBytes: 256 * 1024,
    },
];

const INITIAL_SCOPES: readonly HappyAgentSkillScopeView[] = [
    {
        id: "master",
        scope: "master",
        label: "Master skills",
        displayPath: "~/.agents/skills",
        harnessId: null,
        installed: true,
        exists: true,
        linkedCount: 1,
        syncAcrossClis: false,
    },
    {
        id: "claude_code",
        scope: "harness",
        label: "Claude Code",
        displayPath: "~/.claude/skills",
        harnessId: "claude_code",
        installed: true,
        exists: true,
        linkedCount: 3,
        syncAcrossClis: false,
    },
    {
        id: "codex",
        scope: "harness",
        label: "Codex",
        displayPath: "~/.codex/skills",
        harnessId: "codex_cli",
        installed: true,
        exists: true,
        linkedCount: 3,
        syncAcrossClis: false,
    },
    {
        id: "antigravity",
        scope: "harness",
        label: "Antigravity",
        displayPath: "~/.gemini/config/skills",
        harnessId: "antigravity",
        installed: true,
        exists: true,
        linkedCount: 4,
        syncAcrossClis: false,
    },
    {
        id: "opencode",
        scope: "harness",
        label: "OpenCode",
        displayPath: "~/.config/opencode/skills",
        harnessId: "opencode",
        installed: true,
        exists: false,
        linkedCount: 0,
        syncAcrossClis: false,
    },
];

const INITIAL_SKILLS: readonly HappyAgentSkillSettingsItem[] = [
    {
        key: "global:shadcn",
        name: "shadcn",
        description:
            "Manages shadcn/ui components and projects — adding, searching, composing, and theming UI.",
        origin: "global",
        scopeId: "master",
        sourceId: "hermit",
        sourceLabel: "Master",
        displayPath: "~/.agents/skills/shadcn/SKILL.md",
        enabled: true,
        canToggle: true,
        effective: true,
        shadowedBy: null,
        syncedAcrossClis: false,
        syncBlockedReason: "not_cli",
        status: "ready",
        error: null,
    },
    {
        key: "global:gauntlet-loop",
        name: "gauntlet-loop",
        description:
            "Iterative builder-critic loop with fresh-context critics grading actual artifacts.",
        origin: "global",
        scopeId: "master",
        sourceId: "hermit",
        sourceLabel: "Master",
        displayPath: "~/.agents/skills/gauntlet-loop/SKILL.md",
        enabled: true,
        canToggle: true,
        effective: true,
        shadowedBy: null,
        syncedAcrossClis: false,
        syncBlockedReason: "not_cli",
        status: "ready",
        error: null,
    },
    {
        key: "global:impeccable",
        name: "impeccable",
        description: "Design review, visual hierarchy, typography, and frontend polish playbooks.",
        origin: "global",
        scopeId: "master",
        sourceId: "hermit",
        sourceLabel: "Master",
        displayPath: "~/.agents/skills/impeccable/SKILL.md",
        enabled: true,
        canToggle: true,
        effective: true,
        shadowedBy: null,
        syncedAcrossClis: false,
        syncBlockedReason: "not_cli",
        status: "ready",
        error: null,
    },
    {
        key: "builtin:guided-review",
        name: "guided-review",
        description:
            "Builds interactive HTML code-review tours with diff, file-tree, and architecture diagrams.",
        origin: "builtin",
        scopeId: "master",
        sourceId: "builtin",
        sourceLabel: "Built-in",
        displayPath: "~/Happy/skills/guided-review/SKILL.md",
        enabled: true,
        canToggle: false,
        effective: true,
        shadowedBy: null,
        syncedAcrossClis: false,
        syncBlockedReason: "not_cli",
        status: "ready",
        error: null,
    },
    {
        key: "imported:claude_code:block-kit",
        name: "block-kit",
        description:
            "Builds and validates Slack Block Kit layouts for messages, modals, and Home tabs.",
        origin: "imported",
        scopeId: "claude_code",
        sourceId: "claude_code",
        sourceLabel: "Claude Code",
        displayPath: "~/.claude/skills/block-kit/SKILL.md",
        enabled: true,
        canToggle: true,
        effective: true,
        shadowedBy: null,
        syncedAcrossClis: true,
        syncBlockedReason: null,
        status: "ready",
        error: null,
        plugin: { name: "slack" },
    },
    {
        key: "imported:claude_code:claude-api",
        name: "claude-api",
        description: "Anthropic Messages API, tool use, prompt caching, and batch processing.",
        origin: "imported",
        scopeId: "claude_code",
        sourceId: "claude_code",
        sourceLabel: "Claude Code",
        displayPath: "~/.claude/skills/claude-api/SKILL.md",
        enabled: true,
        canToggle: true,
        effective: true,
        shadowedBy: null,
        syncedAcrossClis: false,
        syncBlockedReason: null,
        status: "ready",
        error: null,
    },
    {
        key: "imported:codex:remotion",
        name: "remotion",
        description: "Programmatic video composition, captions, and rendering workflows.",
        origin: "imported",
        scopeId: "codex",
        sourceId: "codex",
        sourceLabel: "Codex",
        displayPath: "~/.codex/skills/remotion/SKILL.md",
        enabled: true,
        canToggle: true,
        effective: true,
        shadowedBy: null,
        syncedAcrossClis: false,
        syncBlockedReason: null,
        status: "ready",
        error: null,
    },
];

const INITIAL_FOLDERS: readonly HappyAgentSkillFolderView[] = [];

const windows = [
    { width: 1100, height: 920 },
    { width: 720, height: 920 },
] as const;

function LiveRulesSpecimen() {
    const [selectedRuleId, setSelectedRuleId] = useState("master");
    const [rules, setRules] = useState<readonly HappyAgentRuleDocumentView[]>(INITIAL_RULES);

    return (
        <HappyAgentSettingsShell
            activeCategoryId="rules"
            categories={categories}
            description="Master instructions, security policy, and per-harness rule files"
            onCategorySelect={noop}
            onClose={noop}
            title="Rules"
        >
            <HappyAgentRulesSettings
                importedInstructions={{
                    summary: "Hermit also imports ~/.claude/CLAUDE.md from Claude Code.",
                    onOpenImports: noop,
                }}
                onRuleChange={(ruleId, value) =>
                    setRules((prev) =>
                        prev.map((rule) =>
                            rule.id === ruleId
                                ? {
                                      ...rule,
                                      value,
                                      dirty: true,
                                      bytes: new TextEncoder().encode(value).length,
                                  }
                                : rule,
                        ),
                    )
                }
                onRuleRevert={(ruleId) =>
                    setRules((prev) =>
                        prev.map((rule) => {
                            const orig = INITIAL_RULES.find((item) => item.id === ruleId);
                            return rule.id === ruleId && orig ? orig : rule;
                        }),
                    )
                }
                onRuleSave={(ruleId) =>
                    setRules((prev) =>
                        prev.map((rule) =>
                            rule.id === ruleId ? { ...rule, dirty: false, exists: true } : rule,
                        ),
                    )
                }
                onRuleSelect={setSelectedRuleId}
                selectedRuleId={selectedRuleId}
                state={{ kind: "ready", rules }}
            />
        </HappyAgentSettingsShell>
    );
}

function LiveSkillsSpecimen(props: { readonly initialScopeId?: string }) {
    const [selectedScopeId, setSelectedScopeId] = useState(props.initialScopeId ?? "master");
    const [scopes, setScopes] = useState<readonly HappyAgentSkillScopeView[]>(INITIAL_SCOPES);
    const [skills, setSkills] = useState<readonly HappyAgentSkillSettingsItem[]>(INITIAL_SKILLS);
    const [folders, setFolders] = useState<readonly HappyAgentSkillFolderView[]>(INITIAL_FOLDERS);

    return (
        <HappyAgentSettingsShell
            activeCategoryId="skills"
            categories={categories}
            description="Master global skills and per-CLI skills"
            onCategorySelect={noop}
            onClose={noop}
            title="Skills"
        >
            <HappyAgentSkillsSettings
                onScopeCliSyncChange={(scopeId, syncAcrossClis) => {
                    setScopes((prev) =>
                        prev.map((scope) =>
                            scope.id === scopeId ? { ...scope, syncAcrossClis } : scope,
                        ),
                    );
                    setSkills((prev) =>
                        prev.map((skill) =>
                            skill.scopeId === scopeId && skill.syncBlockedReason !== "in_master"
                                ? {
                                      ...skill,
                                      syncedAcrossClis: syncAcrossClis || skill.syncedAcrossClis,
                                      syncBlockedReason: syncAcrossClis ? "scope_synced" : null,
                                  }
                                : skill,
                        ),
                    );
                }}
                onScopeSelect={setSelectedScopeId}
                onSkillCliSyncChange={(key, syncedAcrossClis) =>
                    setSkills((prev) =>
                        prev.map((skill) =>
                            skill.key === key ? { ...skill, syncedAcrossClis } : skill,
                        ),
                    )
                }
                onSkillEnabledChange={(key, enabled) =>
                    setSkills((prev) =>
                        prev.map((skill) => (skill.key === key ? { ...skill, enabled } : skill)),
                    )
                }
                onSkillFolderAdd={(path) =>
                    setFolders((prev) => [
                        ...prev,
                        {
                            path,
                            displayPath: path,
                            source: "runtime",
                            exists: true,
                        },
                    ])
                }
                onSkillFolderRemove={(path) =>
                    setFolders((prev) => prev.filter((folder) => folder.path !== path))
                }
                onSkillPreviewClose={noop}
                onSkillPreviewOpen={noop}
                selectedScopeId={selectedScopeId}
                state={{
                    kind: "ready",
                    scopes,
                    cliSyncSupported: true,
                    skills,
                    folders,
                    foldersEditable: true,
                }}
            />
        </HappyAgentSettingsShell>
    );
}

export function HappyAgentRulesAndSkillsSettingsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Rules and Skills categories in Settings. Both separate global Master configuration at the top from per-CLI folders (Claude Code, Codex, Antigravity, OpenCode), showing one scope at a time."
            title="Rules and Skills settings"
        >
            {windows.flatMap((win) => [
                <FullScreenSpecimen
                    detail="Master rules above Claude Code, Codex, Antigravity, and OpenCode rule files, edited in FileEditor."
                    key={`rules-${win.width}`}
                    label={`Settings › Rules ${win.width} × ${win.height}`}
                    number="01"
                    screen={`01-rules-${win.width}x${win.height}`}
                    window={win}
                >
                    <LiveRulesSpecimen />
                </FullScreenSpecimen>,
                <FullScreenSpecimen
                    detail="Master global skills in ~/.agents/skills above per-CLI folders."
                    key={`skills-${win.width}`}
                    label={`Settings › Skills (Master) ${win.width} × ${win.height}`}
                    number="02"
                    screen={`02-skills-${win.width}x${win.height}`}
                    window={win}
                >
                    <LiveSkillsSpecimen />
                </FullScreenSpecimen>,
                <FullScreenSpecimen
                    detail="CLI-specific skills for Claude Code with scope-wide and per-skill cross-CLI syncing."
                    key={`skills-cli-${win.width}`}
                    label={`Settings › Skills (Claude Code) ${win.width} × ${win.height}`}
                    number="03"
                    screen={`03-skills-cli-${win.width}x${win.height}`}
                    window={win}
                >
                    <LiveSkillsSpecimen initialScopeId="claude_code" />
                </FullScreenSpecimen>,
            ])}
        </ComponentPage>
    );
}
