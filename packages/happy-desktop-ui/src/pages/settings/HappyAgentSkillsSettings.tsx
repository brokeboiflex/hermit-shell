import {
    CheckIcon,
    FolderOpenIcon,
    GlobeIcon,
    Link2Icon,
    PlusIcon,
    SearchIcon,
    Trash2Icon,
    XIcon,
} from "lucide-react";
import { Fragment, useId, useState } from "react";
import { Banner } from "../../Banner";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Field, FieldContent, FieldDescription, FieldLabel } from "../../components/ui/field";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from "../../components/ui/input-group";
import { Separator } from "../../components/ui/separator";
import { Spinner } from "../../components/ui/spinner";
import { Switch } from "../../components/ui/switch";
import { RuntimeGlyph } from "../../ComposerModelControl";
import { EmptyState } from "../../EmptyState";
import { cn } from "../../lib/utils";
import { MarkdownDocument } from "../../MarkdownDocument";
import { Modal } from "../../Modal";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export type HappyAgentSkillSyncBlockedReason = "not_cli" | "scope_synced" | "in_master" | "nested";

export interface HappyAgentSkillScopeView {
    readonly id: string;
    readonly scope: "master" | "harness";
    readonly label: string;
    readonly displayPath: string;
    readonly harnessId: string | null;
    readonly installed: boolean;
    readonly exists: boolean;
    readonly linkedCount: number;
    readonly syncAcrossClis: boolean;
}

export interface HappyAgentSkillSettingsItem {
    readonly key: string;
    readonly name: string;
    readonly description: string;
    readonly origin: "project" | "global" | "folder" | "imported" | "builtin";
    readonly scopeId: string;
    readonly sourceId: string;
    readonly sourceLabel: string;
    readonly displayPath: string;
    readonly enabled: boolean;
    readonly canToggle: boolean;
    readonly effective: boolean;
    readonly shadowedBy: string | null;
    readonly syncedAcrossClis: boolean;
    readonly syncBlockedReason: HappyAgentSkillSyncBlockedReason | null;
    readonly status: "ready" | "invalid" | "unreadable";
    readonly error: string | null;
    readonly disableModelInvocation?: boolean;
    readonly plugin?: {
        readonly name: string;
    } | null;
}

export interface HappyAgentSkillFolderView {
    readonly path: string;
    readonly displayPath: string;
    readonly source: "user" | "runtime";
    readonly exists?: boolean;
}

export type HappyAgentSkillPreviewView =
    | { readonly kind: "loading"; readonly key: string; readonly name: string }
    | {
          readonly kind: "ready";
          readonly skill: HappyAgentSkillSettingsItem;
          readonly content: string | null;
          readonly instructions: string | null;
      }
    | {
          readonly kind: "error";
          readonly key: string;
          readonly name: string;
          readonly error: string;
      };

export type HappyAgentSkillsSettingsState =
    | { readonly kind: "loading" }
    | { readonly kind: "unsupported" }
    | {
          readonly kind: "ready";
          readonly scopes: readonly HappyAgentSkillScopeView[];
          readonly cliSyncSupported: boolean;
          readonly skills: readonly HappyAgentSkillSettingsItem[];
          readonly folders: readonly HappyAgentSkillFolderView[];
          readonly foldersEditable: boolean;
      };

export interface HappyAgentSkillsSettingsProps {
    readonly state: HappyAgentSkillsSettingsState;
    readonly selectedScopeId?: string;
    readonly savingKeys?: ReadonlySet<string>;
    readonly syncingScopeIds?: ReadonlySet<string>;
    readonly syncingSkillKeys?: ReadonlySet<string>;
    readonly folderMutating?: boolean;
    readonly mutationError?: string;
    readonly unavailable?: string;
    readonly preview?: HappyAgentSkillPreviewView;
    onScopeSelect?(scopeId: string): void;
    onScopeCliSyncChange?(scopeId: string, syncAcrossClis: boolean): void;
    onSkillCliSyncChange?(key: string, syncedAcrossClis: boolean): void;
    onSkillEnabledChange(key: string, enabled: boolean): void;
    onSkillPreviewOpen(key: string): void;
    onSkillPreviewClose(): void;
    onSkillFolderAdd(path: string): void;
    onSkillFolderRemove(path: string): void;
}

const SEARCH_THRESHOLD = 6;

function joinLabels(labels: readonly string[]): string {
    if (labels.length === 0) return "";
    if (labels.length === 1) return labels[0]!;
    if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
    return `${labels.slice(0, -1).join(", ")}, and ${labels.at(-1)}`;
}

/**
 * Per-CLI and Master global skills management. Mirrors the Rules hierarchy:
 * Master skills stay global in `~/.agents/skills`, while each CLI keeps its own
 * per-CLI skills by default with options to sync individual CLI skills — or a
 * whole CLI's skills — across `~/.agents/skills` and installed CLIs.
 */
export function HappyAgentSkillsSettings(props: HappyAgentSkillsSettingsProps) {
    const { state } = props;
    const unread = state.kind === "loading" && Boolean(props.unavailable);

    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Hermit Agent unavailable">
                    {props.unavailable}
                </Banner>
            ) : null}
            {props.mutationError ? (
                <Banner tone="danger" title="Could not update skills">
                    {props.mutationError}
                </Banner>
            ) : null}
            {state.kind === "ready" ? (
                <SkillsReady {...props} ready={state} />
            ) : unread ? null : (
                <HappyAgentSettingsSection rows="cards">
                    {state.kind === "loading" ? (
                        <HappyAgentSettingsPending label="Scanning skill folders…" />
                    ) : (
                        <EmptyState
                            description="Update Hermit Agent to manage global master skills and per-CLI skills."
                            icon="spark"
                            size="inline"
                            title="Skills catalog needs a newer Hermit Agent"
                        />
                    )}
                </HappyAgentSettingsSection>
            )}
            <SkillPreviewDialog onClose={props.onSkillPreviewClose} preview={props.preview} />
        </>
    );
}

function SkillsReady(
    props: Omit<HappyAgentSkillsSettingsProps, "state"> & {
        readonly ready: Extract<HappyAgentSkillsSettingsState, { kind: "ready" }>;
    },
) {
    const scopeSyncSwitchId = useId();
    const [localScopeId, setLocalScopeId] = useState("master");
    const [query, setQuery] = useState("");
    const [addingFolder, setAddingFolder] = useState(false);
    const [newFolderPath, setNewFolderPath] = useState("");

    const { scopes, skills, folders, foldersEditable, cliSyncSupported } = props.ready;
    const countsByScope = new Map<string, number>();
    for (const skill of skills) {
        if (skill.scopeId === "project") continue;
        countsByScope.set(skill.scopeId, (countsByScope.get(skill.scopeId) ?? 0) + 1);
    }

    const visibleScopes = scopes.filter(
        (scope) =>
            scope.scope === "master" || scope.installed || (countsByScope.get(scope.id) ?? 0) > 0,
    );
    const masterScopes = visibleScopes.filter((scope) => scope.scope === "master");
    const cliScopes = visibleScopes.filter((scope) => scope.scope === "harness");

    const requestedScopeId = props.selectedScopeId ?? localScopeId;
    const activeScope = visibleScopes.find((scope) => scope.id === requestedScopeId) ??
        visibleScopes[0] ?? {
            id: "master",
            scope: "master" as const,
            label: "Master skills",
            displayPath: "~/.agents/skills",
            harnessId: null,
            installed: true,
            exists: true,
            linkedCount: 0,
            syncAcrossClis: false,
        };

    const selectScope = (scopeId: string) => {
        setLocalScopeId(scopeId);
        setQuery("");
        props.onScopeSelect?.(scopeId);
    };

    const scopeSkills = skills.filter((skill) => skill.scopeId === activeScope.id);
    const needle = query.trim().toLowerCase();
    const filteredSkills = needle
        ? scopeSkills.filter(
              (skill) =>
                  skill.name.toLowerCase().includes(needle) ||
                  skill.description.toLowerCase().includes(needle),
          )
        : scopeSkills;

    const controlsDisabled = Boolean(props.unavailable);
    const otherCliLabels = cliScopes
        .filter((cli) => cli.installed && cli.id !== activeScope.id)
        .map((cli) => cli.label);
    const scopeSyncing = props.syncingScopeIds?.has(activeScope.id) === true;
    const showSearch = scopeSkills.length >= SEARCH_THRESHOLD || query.length > 0;
    const showFolderSection =
        activeScope.scope === "master" && (foldersEditable || folders.length > 0);
    const showFolderCard = folders.length > 0 || addingFolder;

    const submitFolder = () => {
        const trimmed = newFolderPath.trim();
        if (!trimmed || props.folderMutating || controlsDisabled) return;
        props.onSkillFolderAdd(trimmed);
        setNewFolderPath("");
        setAddingFolder(false);
    };

    const sectionDescription =
        activeScope.scope === "master"
            ? activeScope.linkedCount > 0
                ? `Global skills in ${activeScope.displayPath}, shared across Hermit and your coding CLIs. ${String(activeScope.linkedCount)} CLI ${activeScope.linkedCount === 1 ? "skill is" : "skills are"} also synced here.`
                : `Global skills in ${activeScope.displayPath}, shared across Hermit and your coding CLIs.`
            : activeScope.linkedCount > 0
              ? `Skills specific to ${activeScope.label} in ${activeScope.displayPath}. ${String(activeScope.linkedCount)} ${activeScope.linkedCount === 1 ? "linked skill is" : "linked skills are"} also available here.`
              : `Skills specific to ${activeScope.label} in ${activeScope.displayPath}.`;

    return (
        <>
            {visibleScopes.length > 1 ? (
                <HappyAgentSettingsSection
                    description="Master skills stay global in one folder. CLI skills stay per-CLI by default unless synced across CLIs."
                    rows="cards"
                    title="Skill folders"
                >
                    <Card data-happy-desktop-ui="happy-agent-skills-selector">
                        <CardContent className="flex flex-col gap-3">
                            <SkillScopeGroup
                                activeId={activeScope.id}
                                counts={countsByScope}
                                onSelect={selectScope}
                                scopes={masterScopes}
                                title="Global"
                            />
                            {masterScopes.length > 0 && cliScopes.length > 0 ? <Separator /> : null}
                            <SkillScopeGroup
                                activeId={activeScope.id}
                                counts={countsByScope}
                                onSelect={selectScope}
                                scopes={cliScopes}
                                title="CLIs"
                            />
                        </CardContent>
                    </Card>
                </HappyAgentSettingsSection>
            ) : null}

            <HappyAgentSettingsSection
                description={sectionDescription}
                rows="cards"
                title={activeScope.label}
            >
                {activeScope.scope === "harness" &&
                cliSyncSupported &&
                props.onScopeCliSyncChange ? (
                    <HappyAgentSettingsGroup>
                        <Field
                            data-happy-desktop-ui="happy-agent-skills-cli-sync"
                            orientation="horizontal"
                        >
                            <FieldContent className="min-w-0">
                                <FieldLabel htmlFor={scopeSyncSwitchId}>
                                    {`Sync all ${activeScope.label} skills across CLIs`}
                                </FieldLabel>
                                <FieldDescription>
                                    {otherCliLabels.length > 0
                                        ? `Links enabled ${activeScope.label} skills into ~/.agents/skills and ${joinLabels(otherCliLabels)}.`
                                        : `Links enabled ${activeScope.label} skills into ~/.agents/skills and your other installed CLIs.`}
                                </FieldDescription>
                            </FieldContent>
                            {scopeSyncing ? <Spinner /> : null}
                            <Switch
                                aria-label={`Sync all ${activeScope.label} skills across CLIs`}
                                checked={activeScope.syncAcrossClis}
                                disabled={scopeSyncing || controlsDisabled}
                                id={scopeSyncSwitchId}
                                onCheckedChange={(checked) =>
                                    props.onScopeCliSyncChange?.(activeScope.id, checked)
                                }
                                size="sm"
                            />
                        </Field>
                    </HappyAgentSettingsGroup>
                ) : null}

                {showSearch ? (
                    <InputGroup>
                        <InputGroupAddon align="inline-start">
                            <SearchIcon />
                        </InputGroupAddon>
                        <InputGroupInput
                            aria-label={`Search ${activeScope.label}`}
                            data-happy-desktop-ui="happy-agent-skills-search"
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder={`Filter ${activeScope.label.toLowerCase()}…`}
                            value={query}
                        />
                        {query.length > 0 ? (
                            <InputGroupAddon align="inline-end">
                                <InputGroupButton
                                    aria-label="Clear search"
                                    onClick={() => setQuery("")}
                                    size="icon-xs"
                                >
                                    <XIcon />
                                </InputGroupButton>
                            </InputGroupAddon>
                        ) : null}
                    </InputGroup>
                ) : null}

                {scopeSkills.length === 0 ? (
                    <Card>
                        <CardContent>
                            <EmptyState
                                description={
                                    activeScope.scope === "master"
                                        ? "Add SKILL.md folders to ~/.agents/skills to make them available globally."
                                        : activeScope.linkedCount > 0
                                          ? `${String(activeScope.linkedCount)} ${activeScope.linkedCount === 1 ? "linked skill is" : "linked skills are"} available in ${activeScope.displayPath}. Place CLI-specific skills there and sync any of them across CLIs when needed.`
                                          : `Place SKILL.md folders in ${activeScope.displayPath} for ${activeScope.label}, then sync individual skills across CLIs whenever needed.`
                                }
                                icon="spark"
                                size="inline"
                                title={
                                    activeScope.scope === "master"
                                        ? "No master skills yet"
                                        : `No ${activeScope.label}-specific skills`
                                }
                            />
                        </CardContent>
                    </Card>
                ) : filteredSkills.length === 0 ? (
                    <Card>
                        <CardContent>
                            <EmptyState
                                description="Try clearing the filter to see every skill in this folder."
                                icon="search"
                                size="inline"
                                title="No matching skills"
                            />
                        </CardContent>
                    </Card>
                ) : (
                    <Card data-happy-desktop-ui="happy-agent-skills-list">
                        <CardContent className="flex flex-col gap-3">
                            {filteredSkills.map((skill, index) => {
                                const saving = props.savingKeys?.has(skill.key) === true;
                                const syncing = props.syncingSkillKeys?.has(skill.key) === true;
                                return (
                                    <Fragment key={skill.key}>
                                        {index > 0 ? <Separator /> : null}
                                        <SkillRow
                                            cliSyncSupported={
                                                activeScope.scope === "harness" && cliSyncSupported
                                            }
                                            controlsDisabled={controlsDisabled}
                                            onCliSyncChange={
                                                props.onSkillCliSyncChange
                                                    ? (synced) =>
                                                          props.onSkillCliSyncChange?.(
                                                              skill.key,
                                                              synced,
                                                          )
                                                    : undefined
                                            }
                                            onEnabledChange={(checked) =>
                                                props.onSkillEnabledChange(skill.key, checked)
                                            }
                                            onPreview={() => props.onSkillPreviewOpen(skill.key)}
                                            saving={saving}
                                            skill={skill}
                                            syncing={syncing || scopeSyncing}
                                        />
                                    </Fragment>
                                );
                            })}
                        </CardContent>
                    </Card>
                )}

                {showFolderSection ? (
                    showFolderCard ? (
                        <Card data-happy-desktop-ui="happy-agent-skill-folders">
                            <CardContent className="flex flex-col gap-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-muted-foreground">
                                        Extra global folders
                                    </span>
                                    {foldersEditable && !addingFolder ? (
                                        <Button
                                            disabled={props.folderMutating || controlsDisabled}
                                            onClick={() => setAddingFolder(true)}
                                            size="xs"
                                            variant="ghost"
                                        >
                                            <PlusIcon data-icon="inline-start" />
                                            Add folder
                                        </Button>
                                    ) : null}
                                </div>
                                {folders.length > 0 ? (
                                    <div className="flex flex-col gap-1">
                                        {folders.map((folder) => (
                                            <div
                                                className="flex min-h-8 items-center justify-between gap-2 rounded-md px-2 py-1"
                                                key={`${folder.source}:${folder.path}`}
                                            >
                                                <div className="flex min-w-0 flex-1 items-center gap-2">
                                                    <FolderOpenIcon className="size-4 shrink-0 text-muted-foreground" />
                                                    <span className="min-w-0 truncate font-mono text-xs text-foreground">
                                                        {folder.displayPath}
                                                    </span>
                                                    {folder.source === "user" ? (
                                                        <span className="shrink-0 text-xs text-muted-foreground">
                                                            happy.toml
                                                        </span>
                                                    ) : null}
                                                    {folder.exists === false ? (
                                                        <Badge variant="outline">Missing</Badge>
                                                    ) : null}
                                                </div>
                                                {foldersEditable && folder.source === "runtime" ? (
                                                    <Button
                                                        aria-label={`Remove ${folder.displayPath}`}
                                                        disabled={
                                                            props.folderMutating || controlsDisabled
                                                        }
                                                        onClick={() =>
                                                            props.onSkillFolderRemove(folder.path)
                                                        }
                                                        size="icon-xs"
                                                        variant="ghost"
                                                    >
                                                        <Trash2Icon />
                                                    </Button>
                                                ) : null}
                                            </div>
                                        ))}
                                    </div>
                                ) : null}
                                {foldersEditable && addingFolder ? (
                                    <div className="flex items-center gap-2">
                                        <InputGroup className="flex-1">
                                            <InputGroupAddon align="inline-start">
                                                <FolderOpenIcon />
                                            </InputGroupAddon>
                                            <InputGroupInput
                                                aria-label="Skill folder path"
                                                data-happy-desktop-ui="happy-agent-skill-folder-input"
                                                disabled={props.folderMutating || controlsDisabled}
                                                onChange={(event) =>
                                                    setNewFolderPath(event.target.value)
                                                }
                                                onKeyDown={(event) => {
                                                    if (event.key === "Enter") {
                                                        event.preventDefault();
                                                        submitFolder();
                                                    } else if (event.key === "Escape") {
                                                        setAddingFolder(false);
                                                        setNewFolderPath("");
                                                    }
                                                }}
                                                placeholder="~/path/to/skills"
                                                value={newFolderPath}
                                            />
                                        </InputGroup>
                                        <Button
                                            disabled={
                                                !newFolderPath.trim() ||
                                                props.folderMutating ||
                                                controlsDisabled
                                            }
                                            onClick={submitFolder}
                                            size="sm"
                                            variant="secondary"
                                        >
                                            {props.folderMutating ? (
                                                <Spinner data-icon="inline-start" />
                                            ) : null}
                                            Add
                                        </Button>
                                        <Button
                                            disabled={props.folderMutating}
                                            onClick={() => {
                                                setAddingFolder(false);
                                                setNewFolderPath("");
                                            }}
                                            size="sm"
                                            variant="ghost"
                                        >
                                            Cancel
                                        </Button>
                                    </div>
                                ) : null}
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="flex items-center">
                            <Button
                                disabled={props.folderMutating || controlsDisabled}
                                onClick={() => setAddingFolder(true)}
                                size="sm"
                                variant="outline"
                            >
                                <PlusIcon data-icon="inline-start" />
                                Add extra skill folder
                            </Button>
                        </div>
                    )
                ) : null}
            </HappyAgentSettingsSection>
        </>
    );
}

function SkillScopeGroup(props: {
    readonly title: string;
    readonly scopes: readonly HappyAgentSkillScopeView[];
    readonly counts: ReadonlyMap<string, number>;
    readonly activeId: string;
    readonly onSelect: (scopeId: string) => void;
}) {
    if (props.scopes.length === 0) return null;
    return (
        <div className="flex flex-col gap-1">
            <span className="px-2 text-xs font-medium text-muted-foreground">{props.title}</span>
            <div aria-label={props.title} className="flex flex-col gap-0.5" role="listbox">
                {props.scopes.map((scope) => (
                    <SkillScopeRow
                        active={scope.id === props.activeId}
                        count={props.counts.get(scope.id) ?? 0}
                        key={scope.id}
                        onSelect={() => props.onSelect(scope.id)}
                        scope={scope}
                    />
                ))}
            </div>
        </div>
    );
}

function SkillScopeRow(props: {
    readonly scope: HappyAgentSkillScopeView;
    readonly count: number;
    readonly active: boolean;
    readonly onSelect: () => void;
}) {
    const { scope, count, active } = props;
    const summary =
        scope.scope === "master"
            ? scope.linkedCount > 0
                ? `${String(count)} ${count === 1 ? "skill" : "skills"} · ${String(scope.linkedCount)} synced`
                : `${String(count)} ${count === 1 ? "skill" : "skills"}`
            : count > 0 && scope.linkedCount > 0
              ? `${String(count)} local · ${String(scope.linkedCount)} linked`
              : count > 0
                ? `${String(count)} ${count === 1 ? "skill" : "skills"}`
                : scope.linkedCount > 0
                  ? `${String(scope.linkedCount)} linked`
                  : "0 skills";

    return (
        <button
            aria-selected={active}
            className={cn(
                "flex min-h-9 w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
            )}
            data-active={active ? "" : undefined}
            data-happy-desktop-ui={`happy-agent-skill-scope-${scope.id}`}
            onClick={props.onSelect}
            role="option"
            type="button"
        >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {scope.scope === "harness" && scope.harnessId ? (
                    <RuntimeGlyph className="size-4" runtimeId={scope.harnessId} />
                ) : (
                    <GlobeIcon className="size-4 shrink-0 text-muted-foreground" />
                )}
                <span className="shrink-0 font-medium text-foreground">{scope.label}</span>
                <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                    {scope.displayPath}
                </span>
            </div>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{summary}</span>
        </button>
    );
}

function SkillRow(props: {
    readonly skill: HappyAgentSkillSettingsItem;
    readonly cliSyncSupported: boolean;
    readonly saving: boolean;
    readonly syncing: boolean;
    readonly controlsDisabled: boolean;
    readonly onPreview: () => void;
    readonly onCliSyncChange?: (syncedAcrossClis: boolean) => void;
    readonly onEnabledChange: (enabled: boolean) => void;
}) {
    const { skill } = props;
    const summary =
        skill.status !== "ready" && skill.error
            ? skill.error
            : skill.description || "No description";

    return (
        <div
            className="flex items-center justify-between gap-4"
            data-happy-desktop-ui="happy-agent-skill-row"
            data-skill-key={skill.key}
            data-skill-name={skill.name}
        >
            <button
                aria-label={`View ${skill.name}`}
                className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm text-left outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring"
                onClick={props.onPreview}
                type="button"
            >
                <div className="flex min-w-0 items-center gap-2">
                    <span
                        className={cn(
                            "truncate text-sm font-medium",
                            skill.enabled ? "text-foreground" : "text-muted-foreground",
                        )}
                    >
                        {skill.name}
                    </span>
                    {skill.status !== "ready" ? (
                        <Badge variant="destructive">
                            {skill.status === "unreadable" ? "Unreadable" : "Invalid"}
                        </Badge>
                    ) : null}
                    {skill.origin === "folder" ? (
                        <span className="shrink-0 text-xs text-muted-foreground">
                            {skill.sourceLabel}
                        </span>
                    ) : null}
                </div>
                <span className="truncate text-xs text-muted-foreground">{summary}</span>
            </button>
            <div className="flex shrink-0 items-center gap-2.5">
                {props.cliSyncSupported ? (
                    skill.syncBlockedReason === "in_master" ? (
                        <span className="text-xs text-muted-foreground">In master</span>
                    ) : skill.syncBlockedReason === "scope_synced" ? (
                        <span className="text-xs text-muted-foreground">Synced</span>
                    ) : skill.syncBlockedReason === null && props.onCliSyncChange ? (
                        <Button
                            aria-label={
                                skill.syncedAcrossClis
                                    ? `Stop syncing ${skill.name} across CLIs`
                                    : `Sync ${skill.name} across CLIs`
                            }
                            aria-pressed={skill.syncedAcrossClis}
                            data-happy-desktop-ui="happy-agent-skill-sync"
                            disabled={
                                props.syncing ||
                                props.saving ||
                                props.controlsDisabled ||
                                skill.status !== "ready"
                            }
                            onClick={() => props.onCliSyncChange?.(!skill.syncedAcrossClis)}
                            size="xs"
                            variant={skill.syncedAcrossClis ? "secondary" : "outline"}
                        >
                            {props.syncing ? (
                                <Spinner data-icon="inline-start" />
                            ) : skill.syncedAcrossClis ? (
                                <CheckIcon data-icon="inline-start" />
                            ) : (
                                <Link2Icon data-icon="inline-start" />
                            )}
                            {skill.syncedAcrossClis ? "Synced" : "Sync"}
                        </Button>
                    ) : null
                ) : null}
                {skill.canToggle ? (
                    <Switch
                        aria-label={`Enable ${skill.name}`}
                        checked={skill.enabled}
                        disabled={props.saving || props.syncing || props.controlsDisabled}
                        onCheckedChange={props.onEnabledChange}
                        size="sm"
                    />
                ) : (
                    <span className="text-xs text-muted-foreground">
                        {skill.origin === "builtin" ? "Built-in" : "Locked"}
                    </span>
                )}
            </div>
        </div>
    );
}

function SkillPreviewDialog(props: {
    readonly preview?: HappyAgentSkillPreviewView;
    readonly onClose: () => void;
}) {
    const { preview } = props;
    if (!preview) return null;
    const name = preview.kind === "ready" ? preview.skill.name : preview.name;
    return (
        <Modal onClose={props.onClose} size="large" title={name}>
            <div className="flex flex-col gap-3">
                {preview.kind === "ready" ? (
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{preview.skill.sourceLabel}</Badge>
                        {preview.skill.syncedAcrossClis ? (
                            <Badge variant="outline">Synced across CLIs</Badge>
                        ) : null}
                        {preview.skill.plugin ? (
                            <Badge variant="outline">{`Plugin · ${preview.skill.plugin.name}`}</Badge>
                        ) : null}
                        <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                            {preview.skill.displayPath}
                        </span>
                    </div>
                ) : null}
                {preview.kind === "loading" ? (
                    <HappyAgentSettingsPending label={`Reading ${preview.name}…`} />
                ) : preview.kind === "error" ? (
                    <Banner tone="danger" title="Skill unavailable">
                        {preview.error}
                    </Banner>
                ) : (
                    <div className="rounded-lg border p-4">
                        <MarkdownDocument
                            text={
                                preview.instructions ?? preview.content ?? preview.skill.description
                            }
                        />
                    </div>
                )}
            </div>
        </Modal>
    );
}
