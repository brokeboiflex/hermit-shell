import { RefreshCwIcon } from "lucide-react";
import { useState } from "react";
import { Banner } from "../../Banner";
import { Button } from "../../components/ui/button";
import { FieldSeparator } from "../../components/ui/field";
import { Spinner } from "../../components/ui/spinner";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { relativeTime } from "../../relativeTime";
import { toastErrorShow } from "../../Toasts";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** A tool whose configuration the Hermit Agent reads as its own. */
export type HappyAgentConfigImportSourceName = "claude_code" | "codex";

/** One item a source has that was not imported, and why. */
export interface HappyAgentConfigImportSkippedView {
    readonly kind: "mcpServer" | "skill" | "instructions";
    /** The server name, the skill name, or the instructions file name. */
    readonly name: string;
    /** The source that provides the name first, or that Hermit can't use it. */
    readonly because: "hermit" | "claude_code" | "unsupported";
}

/** What was imported from one source. */
export interface HappyAgentConfigImportSourceView {
    readonly source: HappyAgentConfigImportSourceName;
    /** Whether any of the source's files exists on this computer. */
    readonly found: boolean;
    /** How many of its MCP servers were imported. */
    readonly mcpServers: number;
    readonly instructions: boolean;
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
          readonly sources: readonly HappyAgentConfigImportSourceView[];
      };

export interface HappyAgentConfigImportsSettingsProps {
    readonly imports: HappyAgentConfigImportsSettingsState;
    /** The reference time "Last synced 5 minutes ago" is drawn against (epoch ms). */
    readonly now: number;
    /** A sync is on its way. */
    readonly syncing?: boolean;
    /** Why the last sync failed. */
    readonly syncError?: string;
    /** Why actions cannot currently reach this Hermit Agent. */
    readonly unavailable?: string;
    onSync(): void;
}

const SOURCE_LABELS: Record<HappyAgentConfigImportSourceName, string> = {
    claude_code: "Claude Code",
    codex: "Codex",
};

/** How many items a source's "Not imported" list shows before it is opened. */
const SKIPPED_SHOWN = 5;

/**
 * The most items the Hermit Agent lists per source; it leaves out the rest. A
 * list this long may be cut short, so it is counted as "at least".
 */
const SKIPPED_LISTED_MAX = 200;

const EXPLANATION =
    "Hermit reads the MCP servers, instructions and skills you set up in Claude Code and Codex on this computer. It uses them where they are and never copies them, and when a name is taken, Hermit’s own settings win. To change one, edit it in Claude Code or Codex, then sync. Agents pick up the change from their next turn.";

/**
 * What the page's alert and the window's toast call imports the Hermit Agent
 * read but could not put into use.
 */
const APPLY_ERROR_TITLE = "Couldn’t apply Claude Code & Codex settings";

/**
 * Tells the person in a toast that the Hermit Agent read Claude Code's and
 * Codex's files but could not put what changed into use: the page's alert
 * title over the Hermit Agent's sentence, and the way to that page. Another
 * with the same `id` takes its place; `toastDismiss(id)` takes it away.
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
    /** Opens Settings › Claude Code & Codex; absent, the toast offers no action. */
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
): string {
    switch (item.because) {
        case "hermit":
            // A skill is left out for Hermit also where Hermit's own skill of
            // that name is turned off or broken, as when the folder links to it.
            return item.kind === "mcpServer"
                ? "Hermit’s own configuration already has a server with this name."
                : item.kind === "skill"
                  ? "Hermit has its own skill with this name (even if it’s turned off in Hermit)."
                  : "Hermit’s own instructions come first.";
        case "claude_code":
            return item.kind === "mcpServer"
                ? "Claude Code’s server with this name takes precedence."
                : item.kind === "skill"
                  ? "Claude Code’s skill with this name takes precedence."
                  : "Claude Code’s instructions take precedence.";
        case "unsupported":
            return item.kind === "mcpServer"
                ? "Hermit can’t run this kind of server."
                : item.kind === "skill"
                  ? "Hermit can’t use this skill."
                  : "Hermit can’t use these instructions.";
    }
}

/** "Just now", "5 minutes ago", "Yesterday": the relative time, as a sentence starts. */
function sentenceStart(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * C-358 HappyAgentConfigImportsSettings — the Claude Code & Codex category:
 * what the Hermit Agent imports from each tool on its own machine (MCP
 * servers, instructions, skills), what it left out and why, when it last read
 * the files, and syncing them now.
 *
 * Props only. The counts and reasons are the Hermit Agent's; this page states
 * them in words.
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
                            description="This Hermit Agent version can’t import from Claude Code and Codex yet. Update it to use the MCP servers, instructions and skills you set up there."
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

function ImportsReady(
    props: Omit<HappyAgentConfigImportsSettingsProps, "imports"> & {
        readonly imports: Extract<HappyAgentConfigImportsSettingsState, { kind: "ready" }>;
    },
) {
    const { imports } = props;
    const syncing = props.syncing === true;
    return (
        <>
            <HappyAgentSettingsSection description={EXPLANATION} rows="cards">
                <HappyAgentSettingsGroup>
                    <FormRow
                        control={
                            // The owner allowed this one re-read button on 2026-12-18, overriding AGENTS.md's Reactivity rule.
                            <Button
                                disabled={syncing || props.unavailable !== undefined}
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
            </HappyAgentSettingsSection>
            {imports.sources.map((source) => (
                <SourceSection key={source.source} source={source} />
            ))}
        </>
    );
}

function SourceSection(props: { readonly source: HappyAgentConfigImportSourceView }) {
    const { source } = props;
    const label = SOURCE_LABELS[source.source];
    return (
        <HappyAgentSettingsSection rows="cards" title={label}>
            {source.error === undefined ? null : (
                <Banner tone="danger" title={`Some of ${label}’s files couldn’t be read`}>
                    {source.error}
                </Banner>
            )}
            <HappyAgentSettingsGroup>
                {source.found ? (
                    <>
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
                                <Value>{source.instructions ? "Imported" : "Not imported"}</Value>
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
                    </>
                ) : (
                    <FormRow
                        control={null}
                        description={`Hermit found none of ${label}’s files, so there is nothing to import.`}
                        label="Not set up on this computer"
                    />
                )}
                {source.skipped.length === 0 ? null : (
                    <>
                        <FieldSeparator />
                        <SkippedList label={label} skipped={source.skipped} />
                    </>
                )}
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
                                    {happyAgentConfigImportSkippedReason(item)}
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
