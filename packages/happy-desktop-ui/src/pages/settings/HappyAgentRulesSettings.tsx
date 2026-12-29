import { FileTextIcon, ShieldCheckIcon } from "lucide-react";
import { Banner } from "../../Banner";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Separator } from "../../components/ui/separator";
import { RuntimeGlyph } from "../../ComposerModelControl";
import { FileEditor } from "../../FileEditor";
import { cn } from "../../lib/utils";
import { MarkdownDocument } from "../../MarkdownDocument";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentRuleDocumentView {
    readonly id: string;
    readonly scope: "master" | "harness";
    readonly label: string;
    readonly description: string;
    readonly displayPath: string;
    readonly fileName: string;
    readonly harnessId: string | null;
    readonly exists: boolean;
    readonly value: string;
    readonly dirty?: boolean;
    readonly saving?: boolean;
    readonly error?: string | null;
    readonly saveError?: string;
    readonly saveDisabled?: boolean;
    readonly saveDisabledReason?: string;
    readonly readOnly?: boolean;
    readonly bytes: number;
    readonly maximumBytes: number;
}

export type HappyAgentRulesSettingsState =
    | { readonly kind: "loading" }
    | { readonly kind: "error"; readonly message: string }
    | { readonly kind: "ready"; readonly rules: readonly HappyAgentRuleDocumentView[] };

export interface HappyAgentRulesSettingsProps {
    readonly state: HappyAgentRulesSettingsState;
    readonly selectedRuleId: string;
    readonly unavailable?: string;
    readonly importedInstructions?: {
        readonly summary: string;
        readonly onOpenImports?: () => void;
    };
    onRuleSelect(ruleId: string): void;
    onRuleChange(ruleId: string, value: string): void;
    onRuleSave(ruleId: string): void;
    onRuleRevert(ruleId: string): void;
}

/**
 * Unified Rules management: lists Master rules (`AGENTS.md`, `SECURITY.md`)
 * above each coding harness's own rules file (`Claude Code`, `Codex`,
 * `Antigravity`, `OpenCode`) and edits/previews the selected file directly in
 * the standard Markdown `FileEditor`.
 */
export function HappyAgentRulesSettings(props: HappyAgentRulesSettingsProps) {
    const { state } = props;
    const unread =
        (state.kind === "loading" || state.kind === "error") && Boolean(props.unavailable);

    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Hermit Agent unavailable">
                    {props.unavailable}
                </Banner>
            ) : null}
            {state.kind === "ready" ? (
                <RulesReady {...props} rules={state.rules} />
            ) : unread ? null : (
                <HappyAgentSettingsSection rows="cards">
                    {state.kind === "loading" ? (
                        <HappyAgentSettingsPending label="Reading rule files…" />
                    ) : (
                        <Banner tone="danger" title="Rules unavailable">
                            {state.message}
                        </Banner>
                    )}
                </HappyAgentSettingsSection>
            )}
        </>
    );
}

function RulesReady(
    props: Omit<HappyAgentRulesSettingsProps, "state"> & {
        readonly rules: readonly HappyAgentRuleDocumentView[];
    },
) {
    const masterRules = props.rules.filter((rule) => rule.scope === "master");
    const harnessRules = props.rules.filter((rule) => rule.scope === "harness");
    const active = props.rules.find((rule) => rule.id === props.selectedRuleId) ?? props.rules[0];
    if (!active) return null;
    const oversize = active.bytes > active.maximumBytes;

    return (
        <>
            <HappyAgentSettingsSection
                description="Master rules apply above every harness on this machine. Each harness also has its own native instructions file."
                rows="cards"
                title="Rule files"
            >
                <Card data-happy-desktop-ui="happy-agent-rules-selector">
                    <CardContent className="flex flex-col gap-3">
                        <RuleGroup
                            activeId={active.id}
                            onSelect={props.onRuleSelect}
                            rules={masterRules}
                            title="Master rules"
                        />
                        {props.importedInstructions ? (
                            <div
                                className="flex flex-wrap items-center justify-between gap-2 px-2.5 text-xs text-muted-foreground"
                                data-happy-desktop-ui="happy-agent-rules-imported-summary"
                            >
                                <span className="min-w-0 flex-1">
                                    {props.importedInstructions.summary}
                                </span>
                                {props.importedInstructions.onOpenImports ? (
                                    <Button
                                        onClick={props.importedInstructions.onOpenImports}
                                        size="xs"
                                        variant="ghost"
                                    >
                                        Imported settings
                                    </Button>
                                ) : null}
                            </div>
                        ) : null}
                        {masterRules.length > 0 && harnessRules.length > 0 ? <Separator /> : null}
                        <RuleGroup
                            activeId={active.id}
                            onSelect={props.onRuleSelect}
                            rules={harnessRules}
                            title="Harness rules"
                        />
                    </CardContent>
                </Card>
            </HappyAgentSettingsSection>

            <HappyAgentSettingsSection
                description={active.description}
                rows="cards"
                title={active.label}
            >
                {active.error ? (
                    <Banner tone="danger" title={`${active.label} unavailable`}>
                        {active.error}
                    </Banner>
                ) : (
                    <div
                        className="flex h-130 overflow-hidden rounded-lg border"
                        data-happy-desktop-ui="happy-agent-rules-editor"
                    >
                        <FileEditor
                            banner={
                                active.saveError ? (
                                    <Banner tone="danger" title="Not saved">
                                        {active.saveError}
                                    </Banner>
                                ) : oversize ? (
                                    <Banner tone="warning" title="Too long to keep">
                                        {`${active.label} is ${bytesLabel(active.bytes)}, and this machine keeps at most ${bytesLabel(active.maximumBytes)}.`}
                                    </Banner>
                                ) : undefined
                            }
                            dirty={active.dirty}
                            initialFace={active.value.trim().length > 0 ? "rendered" : "source"}
                            key={active.id}
                            onRevert={() => props.onRuleRevert(active.id)}
                            onSave={() => props.onRuleSave(active.id)}
                            onValueChange={(value) => props.onRuleChange(active.id, value)}
                            path={active.displayPath}
                            placeholder={placeholderForRule(active)}
                            readOnly={active.readOnly}
                            rendered={<MarkdownDocument text={active.value} />}
                            saveDisabled={active.saveDisabled}
                            saving={active.saving}
                            status={
                                (active.readOnly ? "Read only" : active.saveDisabledReason) ??
                                `${bytesLabel(active.bytes)} of ${bytesLabel(active.maximumBytes)}`
                            }
                            value={active.value}
                        />
                    </div>
                )}
            </HappyAgentSettingsSection>
        </>
    );
}

function RuleGroup(props: {
    readonly title: string;
    readonly rules: readonly HappyAgentRuleDocumentView[];
    readonly activeId: string;
    readonly onSelect: (ruleId: string) => void;
}) {
    if (props.rules.length === 0) return null;
    return (
        <div className="flex flex-col gap-1">
            <span className="px-2 text-xs font-medium text-muted-foreground">{props.title}</span>
            <div aria-label={props.title} className="flex flex-col gap-0.5" role="listbox">
                {props.rules.map((rule) => (
                    <RuleSelectorRow
                        active={rule.id === props.activeId}
                        key={rule.id}
                        onSelect={() => props.onSelect(rule.id)}
                        rule={rule}
                    />
                ))}
            </div>
        </div>
    );
}

function RuleSelectorRow(props: {
    readonly rule: HappyAgentRuleDocumentView;
    readonly active: boolean;
    readonly onSelect: () => void;
}) {
    const { rule, active } = props;

    return (
        <button
            aria-selected={active}
            className={cn(
                "flex min-h-9 w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
            )}
            data-active={active ? "" : undefined}
            data-happy-desktop-ui={`happy-agent-rule-row-${rule.id}`}
            onClick={props.onSelect}
            role="option"
            type="button"
        >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {rule.id === "security" ? (
                    <ShieldCheckIcon className="size-4 shrink-0 text-muted-foreground" />
                ) : rule.scope === "harness" && rule.harnessId ? (
                    <RuntimeGlyph className="size-4" runtimeId={rule.harnessId} />
                ) : (
                    <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
                )}
                <span className="shrink-0 font-medium text-foreground">{rule.label}</span>
                <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                    {rule.displayPath}
                </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
                {rule.error ? (
                    <Badge variant="destructive">Error</Badge>
                ) : rule.dirty ? (
                    <Badge variant="default">Unsaved</Badge>
                ) : !rule.exists ? (
                    <Badge variant="outline">Not created</Badge>
                ) : (
                    <span className="text-xs text-muted-foreground">{bytesLabel(rule.bytes)}</span>
                )}
            </div>
        </button>
    );
}

function placeholderForRule(rule: HappyAgentRuleDocumentView): string {
    if (rule.id === "security") {
        return "Rules for deciding which agent actions are allowed…";
    }
    if (rule.scope === "master") {
        return "Instructions every agent on this machine should follow…";
    }
    return `Instructions written to ${rule.displayPath} for ${rule.label}…`;
}

function bytesLabel(bytes: number): string {
    return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}
