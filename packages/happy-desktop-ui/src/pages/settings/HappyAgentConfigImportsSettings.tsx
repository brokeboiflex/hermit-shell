import { RefreshCwIcon } from "lucide-react";
import { useId, useState } from "react";
import { Banner } from "../../Banner";
import { Button } from "../../components/ui/button";
import { FieldSeparator } from "../../components/ui/field";
import { Spinner } from "../../components/ui/spinner";
import { Switch } from "../../components/ui/switch";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { relativeTime } from "../../relativeTime";
import { Select, type SelectOption } from "../../Select";
import { toastErrorShow } from "../../Toasts";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** A tool whose configuration the Hermit Agent reads as its own. */
export type HappyAgentConfigImportSourceName = string;

/** One item a source has that was not imported, and why. */
export interface HappyAgentConfigImportSkippedView {
    readonly kind: "mcpServer" | "skill" | "instructions";
    /** The server name, the skill name, or the instructions file name. */
    readonly name: string;
    /** The source that provides the name first, `"hermit"`, or `"unsupported"`. */
    readonly because: string;
}

/** What was imported from one source. */
export interface HappyAgentConfigImportSourceView {
    readonly source: HappyAgentConfigImportSourceName;
    /** Human-readable name reported by the Hermit Agent (e.g. `"Claude Code"`). */
    readonly label: string;
    /** Whether any of the source's files exists on this computer. */
    readonly found: boolean;
    /** Whether importing from this source is currently turned on. */
    readonly enabled: boolean;
    /** How many of its MCP servers were imported. */
    readonly mcpServers: number;
    readonly instructions: boolean;
    /** Basename of the detected instructions file (e.g. `"CLAUDE.md"`), or `null`. */
    readonly instructionsFile: string | null;
    /** How many skills its skill folder holds, those left out included. */
    readonly skills: number;
    /**
     * How many of them agents are offered, after precedence. Absent where the
     * Hermit Agent did not say, and then its row is not shown.
     */
    readonly skillsImported?: number;
    /** What was left out, as the Hermit Agent lists it: at most 200 items. */
    readonly skipped: readonly HappyAgentConfigImportSkippedView[];
    /** Why a file that exists could not be read, in the Hermit Agent's words. */
    readonly error?: string;
}

/** What is known of what the Hermit Agent imports. */
export type HappyAgentConfigImportsSettingsState =
    | { readonly kind: "loading" }
    /** This Hermit Agent version imports nothing. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    | {
          readonly kind: "ready";
          /** When the files were last read (epoch ms); absent when nothing was. */
          readonly syncedAt?: number;
          /**
           * Why the Hermit Agent read the files but could not put what changed
           * into use, in its words; absent once a later sync put it into use.
           */
          readonly applyError?: string;
          /** Which source supplies imported global instructions (`"auto"`, `"none"`, or a source ID). */
          readonly instructionsSource: string;
          readonly sources: readonly HappyAgentConfigImportSourceView[];
      };

export interface HappyAgentConfigImportsSettingsProps {
    readonly imports: HappyAgentConfigImportsSettingsState;
    /** The reference time "Last synced 5 minutes ago" is drawn against (epoch ms). */
    readonly now: number;
    /** Whether per-source toggles and the instructions picker are supported (protocol 40+). */
    readonly controlsSupported?: boolean;
    /** A sync is on its way. */
    readonly syncing?: boolean;
    /** Why the last sync failed. */
    readonly syncError?: string;
    /** A settings change (source toggle or instructions picker) is on its way. */
    readonly saving?: boolean;
    /** Why the last settings change failed. */
    readonly saveError?: string;
    /** Why actions cannot currently reach this Hermit Agent. */
    readonly unavailable?: string;
    onSync(): void;
    onSourceEnabledChange?(source: HappyAgentConfigImportSourceName, enabled: boolean): void;
    onInstructionsSourceChange?(source: string): void;
}

const FALLBACK_SOURCE_LABELS: Readonly<Record<string, string>> = {
    claude_code: "Claude Code",
    codex: "Codex",
    antigravity: "Antigravity",
    opencode: "OpenCode",
    grok: "Grok CLI",
};

/** How many items a source's "Not imported" list shows before it is opened. */
const SKIPPED_SHOWN = 5;

/**
 * The most items the Hermit Agent lists per source; it leaves out the rest. A
 * list this long may be cut short, so it is counted as "at least".
 */
const SKIPPED_LISTED_MAX = 200;

const EXPLANATION =
    "Hermit reads the MCP servers, instructions and skills you set up in other coding agents on this computer. It uses them where they are and never copies them, and when a name is taken, Hermit’s own settings win. To change one, edit it in that agent, then sync. Agents pick up the change from their next turn.";

/**
 * What the page's alert and the window's toast call imports the Hermit Agent
 * read but could not put into use.
 */
const APPLY_ERROR_TITLE = "Couldn’t apply imported settings";

/**
 * Tells the person in a toast that the Hermit Agent read imported files but
 * could not put what changed into use: the page's alert title over the Hermit
 * Agent's sentence, and the way to that page. Another with the same `id` takes
 * its place; `toastDismiss(id)` takes it away.
 */
export function happyAgentConfigImportsApplyErrorToastShow(input: {
    /** One per connection, so a newer failure replaces the one before. */
    readonly id: string;
    /** The Hermit Agent's sentence. */
    readonly message: string;
    /**
     * The Hermit Agent's machine by the name the window shows it under, where
     * it is not this computer's own: the files the sentence names are on that
     * machine, so the title says which. Absent for this computer.
     */
    readonly connectionName?: string;
    /** Opens Settings › Imported settings; absent, the toast offers no action. */
    readonly onSettingsOpen?: () => void;
    /** The `Toasts` region it appears in; the window's own when absent. */
    readonly toasterId?: string;
}): void {
    const settingsOpen = input.onSettingsOpen;
    toastErrorShow({
        id: input.id,
        title:
            input.connectionName === undefined
                ? APPLY_ERROR_TITLE
                : `${APPLY_ERROR_TITLE} on ${input.connectionName}`,
        description: input.message,
        ...(settingsOpen ? { action: { label: "Open settings", onClick: settingsOpen } } : {}),
        ...(input.toasterId === undefined ? {} : { toasterId: input.toasterId }),
    });
}

/** Why one item was left out, in a sentence. */
export function happyAgentConfigImportSkippedReason(
    item: Pick<HappyAgentConfigImportSkippedView, "kind" | "because">,
    sourceLabels?: ReadonlyMap<string, string>,
): string {
    if (item.because === "hermit") {
        // A skill is left out for Hermit also where Hermit's own skill of
        // that name is turned off or broken, as when the folder links to it.
        return item.kind === "mcpServer"
            ? "Hermit’s own configuration already has a server with this name."
            : item.kind === "skill"
              ? "Hermit has its own skill with this name (even if it’s turned off in Hermit)."
              : "Hermit’s own instructions come first.";
    }
    if (item.because === "unsupported") {
        return item.kind === "mcpServer"
            ? "Hermit can’t run this kind of server."
            : item.kind === "skill"
              ? "Hermit can’t use this skill."
              : "Hermit can’t use these instructions.";
    }
    const label =
        sourceLabels?.get(item.because) ?? FALLBACK_SOURCE_LABELS[item.because] ?? item.because;
    return item.kind === "mcpServer"
        ? `${label}’s server with this name takes precedence.`
        : item.kind === "skill"
          ? `${label}’s skill with this name takes precedence.`
          : `${label}’s instructions are used instead.`;
}

/** "Just now", "5 minutes ago", "Yesterday": the relative time, as a sentence starts. */
function sentenceStart(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Joins human labels cleanly: "A", "A and B", "A, B and C". */
function joinLabels(labels: readonly string[]): string {
    if (labels.length === 0) return "";
    if (labels.length === 1) return labels[0]!;
    if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
    return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

/**
 * C-358 HappyAgentConfigImportsSettings — the Imported settings category:
 * what the Hermit Agent imports from other coding agents on its own machine
 * (MCP servers, instructions, skills), per-source toggles, the instructions
 * source picker, what it left out and why, when it last read the files, and
 * syncing them now.
 *
 * Props only. The counts, labels, and reasons are the Hermit Agent's; this
 * page states them in words.
 */
export function HappyAgentConfigImportsSettings(props: HappyAgentConfigImportsSettingsProps) {
    const { imports } = props;
    // Nothing is read while the Hermit Agent can't be reached, so before its
    // first answer the unavailable notice is all there is to say: a read that
    // failed because it was away is the same news, not a second error.
    const unread =
        (imports.kind === "loading" || imports.kind === "read-failed") &&
        Boolean(props.unavailable);
    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Hermit Agent unavailable">
                    {props.unavailable}
                </Banner>
            ) : null}
            {imports.kind === "ready" ? (
                <ImportsReady {...props} imports={imports} />
            ) : unread ? null : (
                <HappyAgentSettingsSection rows="cards">
                    {imports.kind === "loading" ? (
                        <HappyAgentSettingsPending label="Reading what was imported…" />
                    ) : imports.kind === "unsupported" ? (
                        <EmptyState
                            description="This Hermit Agent version can’t import settings from other coding agents yet. Update it to use the MCP servers, instructions and skills you set up there."
                            icon="import"
                            size="inline"
                            title="Importing needs a newer Hermit Agent"
                        />
                    ) : (
                        <Banner tone="danger" title="Imports unavailable">
                            {imports.message}
                        </Banner>
                    )}
                </HappyAgentSettingsSection>
            )}
        </>
    );
}

function instructionsPickerOptions(
    imports: Extract<HappyAgentConfigImportsSettingsState, { kind: "ready" }>,
): SelectOption[] {
    const options: SelectOption[] = [{ value: "auto", label: "Automatic" }];
    for (const source of imports.sources) {
        if (source.instructionsFile !== null) {
            options.push({
                value: source.source,
                label: source.enabled
                    ? `${source.label} (${source.instructionsFile})`
                    : `${source.label} (${source.instructionsFile} — off)`,
            });
        } else if (source.source === imports.instructionsSource) {
            options.push({
                value: source.source,
                label: `${source.label} (no file)`,
            });
        }
    }
    options.push({ value: "none", label: "None" });
    if (
        imports.instructionsSource !== "auto" &&
        imports.instructionsSource !== "none" &&
        !options.some((option) => option.value === imports.instructionsSource)
    ) {
        options.push({
            value: imports.instructionsSource,
            label: imports.instructionsSource,
        });
    }
    return options;
}

function instructionsPickerDescription(
    imports: Extract<HappyAgentConfigImportsSettingsState, { kind: "ready" }>,
): string {
    if (imports.instructionsSource === "none")
        return "No global instructions are imported from other agents.";
    if (imports.instructionsSource === "auto") {
        const active = imports.sources.find((source) => source.instructions);
        if (active) {
            return active.instructionsFile
                ? `Using ${active.label}’s ${active.instructionsFile}.`
                : `Using ${active.label}’s instructions.`;
        }
        return "Uses the first enabled agent with instructions.";
    }
    const chosen = imports.sources.find((source) => source.source === imports.instructionsSource);
    if (!chosen) return "The selected agent is not available on this computer.";
    if (!chosen.enabled)
        return `${chosen.label} is turned off, so no imported instructions are used.`;
    if (chosen.instructions) {
        return chosen.instructionsFile
            ? `Using ${chosen.label}’s ${chosen.instructionsFile}.`
            : `Using ${chosen.label}’s instructions.`;
    }
    if (chosen.instructionsFile === null)
        return `${chosen.label} has no global instructions file on this computer.`;
    return `${chosen.label}’s ${chosen.instructionsFile} was not imported.`;
}

function ImportsReady(
    props: Omit<HappyAgentConfigImportsSettingsProps, "imports"> & {
        readonly imports: Extract<HappyAgentConfigImportsSettingsState, { kind: "ready" }>;
    },
) {
    const { imports } = props;
    const instructionsSelectId = useId();
    const syncing = props.syncing === true;
    const saving = props.saving === true;
    const busy = syncing || saving;
    const controlsSupported = props.controlsSupported === true;
    const showInstructionsPicker =
        controlsSupported && props.onInstructionsSourceChange !== undefined;
    const sourceLabels = new Map(imports.sources.map((source) => [source.source, source.label]));
    const detectedSources = imports.sources.filter((source) => source.found);
    return (
        <>
            <HappyAgentSettingsSection description={EXPLANATION} rows="cards">
                <HappyAgentSettingsGroup>
                    <FormRow
                        control={
                            // The owner allowed this one re-read button on 2026-12-18, overriding AGENTS.md's Reactivity rule.
                            <Button
                                disabled={busy || props.unavailable !== undefined}
                                onClick={props.onSync}
                                size="sm"
                                title={props.unavailable}
                                variant="outline"
                            >
                                {syncing ? (
                                    // The size the small button gives its own icon, so
                                    // nothing moves while it spins.
                                    <Spinner className="size-3.5" data-icon="inline-start" />
                                ) : (
                                    <RefreshCwIcon data-icon="inline-start" />
                                )}
                                Sync
                            </Button>
                        }
                        description={
                            imports.syncedAt === undefined
                                ? "Not yet"
                                : sentenceStart(relativeTime(imports.syncedAt, props.now))
                        }
                        label="Last synced"
                    />
                    {showInstructionsPicker ? (
                        <>
                            <FieldSeparator />
                            <FormRow
                                control={
                                    <div className="w-52">
                                        <Select
                                            aria-label="Instructions from"
                                            disabled={busy || props.unavailable !== undefined}
                                            fullWidth
                                            id={instructionsSelectId}
                                            onValueChange={(value) =>
                                                props.onInstructionsSourceChange?.(value)
                                            }
                                            options={instructionsPickerOptions(imports)}
                                            size="small"
                                            value={imports.instructionsSource}
                                        />
                                    </div>
                                }
                                description={instructionsPickerDescription(imports)}
                                htmlFor={instructionsSelectId}
                                label="Instructions from"
                            />
                        </>
                    ) : null}
                </HappyAgentSettingsGroup>
                {imports.applyError === undefined ? null : (
                    // The same title the toast that told of it carries.
                    <Banner tone="danger" title={APPLY_ERROR_TITLE}>
                        {imports.applyError}
                    </Banner>
                )}
                {props.syncError === undefined ? null : (
                    <Banner tone="danger" title="Couldn’t sync">
                        {props.syncError}
                    </Banner>
                )}
                {props.saveError === undefined ? null : (
                    <Banner tone="danger" title="Couldn’t save import settings">
                        {props.saveError}
                    </Banner>
                )}
            </HappyAgentSettingsSection>
            {detectedSources.length > 0 ? (
                detectedSources.map((source) => (
                    <SourceSection
                        busy={busy}
                        controlsSupported={controlsSupported}
                        key={source.source}
                        {...(props.onSourceEnabledChange
                            ? { onSourceEnabledChange: props.onSourceEnabledChange }
                            : {})}
                        source={source}
                        sourceLabels={sourceLabels}
                        {...(props.unavailable === undefined
                            ? {}
                            : { unavailable: props.unavailable })}
                    />
                ))
            ) : imports.sources.length > 0 ? (
                <HappyAgentSettingsSection rows="cards">
                    <HappyAgentSettingsGroup>
                        <FormRow
                            control={null}
                            description={`Hermit checks ${joinLabels(imports.sources.map((source) => source.label))}. None of their settings files were found.`}
                            label="No coding agents found on this computer"
                        />
                    </HappyAgentSettingsGroup>
                </HappyAgentSettingsSection>
            ) : null}
        </>
    );
}

function instructionsRowValue(
    source: HappyAgentConfigImportSourceView,
    controlsSupported: boolean,
): string {
    if (source.instructions)
        return source.instructionsFile ? `Imported (${source.instructionsFile})` : "Imported";
    if (source.instructionsFile !== null) return `Not imported (${source.instructionsFile})`;
    return controlsSupported ? "None" : "Not imported";
}

function SourceSection(props: {
    readonly source: HappyAgentConfigImportSourceView;
    readonly sourceLabels: ReadonlyMap<string, string>;
    readonly controlsSupported: boolean;
    readonly busy: boolean;
    readonly unavailable?: string;
    onSourceEnabledChange?(source: HappyAgentConfigImportSourceName, enabled: boolean): void;
}) {
    const { source } = props;
    const toggleId = useId();
    const showToggle = props.controlsSupported && props.onSourceEnabledChange !== undefined;
    return (
        <HappyAgentSettingsSection rows="cards" title={source.label}>
            {source.error === undefined ? null : (
                <Banner tone="danger" title={`Some of ${source.label}’s files couldn’t be read`}>
                    {source.error}
                </Banner>
            )}
            <HappyAgentSettingsGroup>
                {showToggle ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label={`Import from ${source.label}`}
                                checked={source.enabled}
                                disabled={props.busy || props.unavailable !== undefined}
                                id={toggleId}
                                onCheckedChange={(enabled) =>
                                    props.onSourceEnabledChange?.(source.source, enabled)
                                }
                                size="sm"
                            />
                        }
                        {...(source.enabled
                            ? {}
                            : { description: `Importing from ${source.label} is turned off.` })}
                        htmlFor={toggleId}
                        label="Import settings"
                    />
                ) : null}
                {source.enabled ? (
                    <>
                        {showToggle ? <FieldSeparator /> : null}
                        {/* Each label says what its number counts: the Hermit Agent
                            counts the servers it imported, every skill in the
                            folder, those left out below included, and the skills
                            agents are offered. */}
                        <FormRow
                            control={<Value>{source.mcpServers}</Value>}
                            label="MCP servers imported"
                        />
                        <FormRow
                            control={
                                <Value>
                                    {instructionsRowValue(source, props.controlsSupported)}
                                </Value>
                            }
                            label="Instructions"
                        />
                        <FormRow
                            control={<Value>{source.skills}</Value>}
                            label="Skills in folder"
                        />
                        {/* A Hermit Agent that does not count it says nothing, and
                            nothing here works it out from the other counts. */}
                        {source.skillsImported === undefined ? null : (
                            <FormRow
                                control={<Value>{source.skillsImported}</Value>}
                                label="Skills imported"
                            />
                        )}
                        {source.skipped.length === 0 ? null : (
                            <>
                                <FieldSeparator />
                                <SkippedList
                                    label={source.label}
                                    skipped={source.skipped}
                                    sourceLabels={props.sourceLabels}
                                />
                            </>
                        )}
                    </>
                ) : null}
            </HappyAgentSettingsGroup>
        </HappyAgentSettingsSection>
    );
}

/** A read-only value on the right of a row. */
function Value(props: { readonly children: string | number }) {
    return <span className="text-sm text-muted-foreground tabular-nums">{props.children}</span>;
}

/** What a source has that was left out, the first few until the reader asks for all. */
function SkippedList(props: {
    readonly label: string;
    readonly skipped: readonly HappyAgentConfigImportSkippedView[];
    readonly sourceLabels: ReadonlyMap<string, string>;
}) {
    // Opening the list is this page's own business, not the Hermit Agent's.
    const [expanded, setExpanded] = useState(false);
    const count = props.skipped.length;
    const long = count > SKIPPED_SHOWN;
    // At the cap, more may have been left out than the Hermit Agent listed.
    const capped = count >= SKIPPED_LISTED_MAX;
    const shown = expanded || !long ? props.skipped : props.skipped.slice(0, SKIPPED_SHOWN);
    return (
        <FormRow
            control={
                <div className="flex min-w-0 flex-col items-start gap-3">
                    <ul
                        aria-label={`Not imported from ${props.label}`}
                        className="flex w-full min-w-0 flex-col gap-3"
                    >
                        {shown.map((item) => (
                            <li
                                className="flex min-w-0 flex-col gap-0.5"
                                key={`${item.kind}:${item.name}`}
                            >
                                <span className="truncate font-mono text-sm" title={item.name}>
                                    {item.name}
                                </span>
                                <span className="text-sm text-muted-foreground">
                                    {happyAgentConfigImportSkippedReason(item, props.sourceLabels)}
                                </span>
                            </li>
                        ))}
                    </ul>
                    {long ? (
                        <Button
                            aria-expanded={expanded}
                            onClick={() => setExpanded(!expanded)}
                            size="sm"
                            variant="outline"
                        >
                            {expanded
                                ? "Show fewer"
                                : capped
                                  ? `Show the first ${count}`
                                  : `Show all ${count}`}
                        </Button>
                    ) : null}
                </div>
            }
            description={
                capped
                    ? `At least ${count} items were left out.`
                    : count === 1
                      ? "1 item was left out."
                      : `${count} items were left out.`
            }
            label="Not imported"
            layout="stacked"
        />
    );
}
