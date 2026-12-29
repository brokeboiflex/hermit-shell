import { Fragment, useId, useState } from "react";
import type { BadgeVariant } from "../../Badge";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "../../components/ui/field";
import { Separator } from "../../components/ui/separator";
import { Spinner } from "../../components/ui/spinner";
import { Switch } from "../../components/ui/switch";
import { RuntimeGlyph } from "../../ComposerModelControl";
import { EmptyState } from "../../EmptyState";
import { cn } from "../../lib/utils";
import {
    compareHarnessRuntimeOrder,
    fallbackModelSlug,
    resolveHarnessRuntimeLabel,
} from "../../modelPicker/harnessRuntime";
import { TextField } from "../../TextField";
import {
    HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS,
    happyAgentCustomProviderProtocolOffered,
    type HappyAgentCustomProviderProtocolId,
} from "./HappyAgentCustomProviderDialog";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

/** Why a provider is or is not usable, straight from the daemon's catalog. */
export type HappyAgentProviderStatus = "ready" | "not_authenticated" | "not_enabled" | "no_models";

export interface HappyAgentProviderModelRow {
    /** Stable row key, `${providerId}:${modelId}`. */
    readonly id: string;
    readonly name: string;
    /** The model's own identifier, shown as the machine-readable subtitle. */
    readonly modelId: string;
    /** Clean unprefixed slug when `modelId` carries a harness/vendor prefix. */
    readonly rawSlug?: string;
    /** Harness runtime ID (`"happy"`, `"claude_code"`, `"codex_cli"`, `"opencode"`, `"antigravity"`). */
    readonly harnessId?: string;
    /** Human-readable harness runtime label (`"Hermit"`, `"Claude Code"`, `"Codex"`, ...). */
    readonly harnessName?: string;
    readonly enabled: boolean;
    /** The workspace default; it is offered even when the rest are switched off. */
    readonly isDefault: boolean;
    readonly contextWindow?: number;
    /** Reasoning levels this model exposes, already labelled. */
    readonly efforts: readonly string[];
}

/** Where one team key stands, as the server reports it. */
export type HappyAgentProviderKeyState = "ready" | "cooling" | "invalid" | "disabled";

export interface HappyAgentProviderKeyRow {
    readonly id: string;
    readonly label: string;
    readonly enabled: boolean;
    readonly state: HappyAgentProviderKeyState;
    /** When a cooling key is tried again, already formatted. */
    readonly coolingUntil?: string;
    /** A change asked for and not answered yet. */
    readonly saving?: boolean;
}

/** The keys a team keeps for one of its own providers. */
export interface HappyAgentProviderKeys {
    readonly list: readonly HappyAgentProviderKeyRow[];
    /** Whether a key can be added here. */
    readonly addable: boolean;
    /** Whose key answers now: the team's, the server operator's, or nobody's. */
    readonly source: "tenant" | "operator" | null;
}

/** What adding a key sends. */
export interface HappyAgentProviderKeyInput {
    readonly label: string;
    readonly apiKey: string;
}

export interface HappyAgentProviderRow {
    readonly id: string;
    /** Service identity shown separately from the account's friendly name. */
    readonly typeName?: string;
    readonly name: string;
    readonly status: HappyAgentProviderStatus;
    /** Whether the machine will use this provider at all. */
    readonly enabled: boolean;
    /** A requested enablement change the machine has not confirmed yet. */
    readonly saving?: boolean;
    readonly models: readonly HappyAgentProviderModelRow[];
    /** Service tiers the provider offers, already labelled. */
    readonly serviceTiers: readonly string[];
    /** The keys of one of a team's own providers. */
    readonly keys?: HappyAgentProviderKeys;
    /** A provider the team added itself, with the protocol it speaks. */
    readonly custom?: { readonly protocol: HappyAgentCustomProviderProtocolId };
}

export type HappyAgentProviderSettingsProps = {
    providers: readonly HappyAgentProviderRow[];
    /** Initial runtime tab selected in Blueprint specimens; defaults to the first runtime (`"happy"`). */
    initialRuntimeId?: string;
    loading?: boolean;
    error?: string;
    /** Why the last provider change was refused. */
    saveError?: string;
    /** Why model enablement cannot currently be changed. */
    unavailable?: string;
    onModelEnabledChange: (id: string, enabled: boolean) => void;
    /** Switches one whole provider on or off for the machine. */
    onProviderEnabledChange: (id: string, enabled: boolean) => void;
    /** Adds a team key; rejects with the reason to show in the form. */
    onKeyAdd?: (providerId: string, input: HappyAgentProviderKeyInput) => Promise<void>;
    onKeyEnabledChange?: (providerId: string, keyId: string, enabled: boolean) => void;
    onKeyRemove?: (providerId: string, keyId: string) => void;
    /** Opens the dialog that adds a provider of the team's own; absent when the reader may not. */
    onCustomProviderCreate?: () => void;
    /** Opens one of the team's own providers for editing; absent when the reader may not. */
    onCustomProviderEdit?: (providerId: string) => void;
};

const STATUS_LABELS: Record<HappyAgentProviderStatus, string> = {
    ready: "Connected",
    not_authenticated: "Not signed in",
    not_enabled: "Disabled",
    no_models: "No models",
};

const STATUS_VARIANTS: Record<HappyAgentProviderStatus, BadgeVariant> = {
    ready: "success",
    not_authenticated: "warning",
    not_enabled: "neutral",
    no_models: "neutral",
};

const STATUS_HINTS: Partial<Record<HappyAgentProviderStatus, string>> = {
    not_authenticated: "Sign in from Hermit Agent to use its models.",
    not_enabled: "Turned off for every agent on this machine.",
};

const OWN_LOGIN_RUNTIME_IDS: ReadonlySet<string> = new Set(["antigravity", "opencode"]);

interface RuntimeProviderSlice {
    readonly provider: HappyAgentProviderRow;
    readonly models: readonly HappyAgentProviderModelRow[];
    readonly sharedAcrossRuntimes: boolean;
}

interface InferenceRuntimeScope {
    readonly id: string;
    readonly label: string;
    readonly slices: readonly RuntimeProviderSlice[];
}

function formatProviderTitle(provider: HappyAgentProviderRow): string {
    return provider.typeName ? `${provider.typeName} · ${provider.name}` : provider.name;
}

function projectInferenceRuntimes(
    providers: readonly HappyAgentProviderRow[],
): readonly InferenceRuntimeScope[] {
    const runtimeMap = new Map<
        string,
        { id: string; label: string; slices: RuntimeProviderSlice[] }
    >();

    const ensureRuntime = (id: string, label: string) => {
        let entry = runtimeMap.get(id);
        if (!entry) {
            entry = { id, label, slices: [] };
            runtimeMap.set(id, entry);
        }
        return entry;
    };

    for (const provider of providers) {
        if (provider.models.length === 0) {
            const runtimeId = OWN_LOGIN_RUNTIME_IDS.has(provider.id) ? provider.id : "happy";
            const label = resolveHarnessRuntimeLabel(
                runtimeId,
                runtimeId === "happy" ? undefined : provider.name,
            );
            ensureRuntime(runtimeId, label).slices.push({
                provider,
                models: [],
                sharedAcrossRuntimes: false,
            });
            continue;
        }

        const modelsByRuntime = new Map<
            string,
            { id: string; label: string; models: HappyAgentProviderModelRow[] }
        >();
        for (const model of provider.models) {
            const runtimeId =
                model.harnessId ?? (OWN_LOGIN_RUNTIME_IDS.has(provider.id) ? provider.id : "happy");
            const label = resolveHarnessRuntimeLabel(runtimeId, model.harnessName);
            let bucket = modelsByRuntime.get(runtimeId);
            if (!bucket) {
                bucket = { id: runtimeId, label, models: [] };
                modelsByRuntime.set(runtimeId, bucket);
            }
            bucket.models.push(model);
        }

        const shared = modelsByRuntime.size > 1;
        for (const bucket of modelsByRuntime.values()) {
            ensureRuntime(bucket.id, bucket.label).slices.push({
                provider,
                models: bucket.models,
                sharedAcrossRuntimes: shared,
            });
        }
    }

    return [...runtimeMap.values()].sort((left, right) =>
        compareHarnessRuntimeOrder(left.id, left.label, right.id, right.label),
    );
}

function summarizeRuntime(runtime: InferenceRuntimeScope): string {
    let readyTotal = 0;
    let readyEnabled = 0;
    let fallbackTotal = 0;
    for (const slice of runtime.slices) {
        fallbackTotal += slice.models.length;
        if (slice.provider.status === "ready") {
            readyTotal += slice.models.length;
            readyEnabled += slice.models.filter((model) => model.enabled).length;
        }
    }
    if (readyTotal > 0) {
        if (readyEnabled === readyTotal) {
            return `${String(readyTotal)} ${readyTotal === 1 ? "model" : "models"}`;
        }
        return `${String(readyEnabled)} of ${String(readyTotal)} models`;
    }
    const first = runtime.slices[0]?.provider;
    if (!first) return "0 models";
    if (fallbackTotal === 0) return STATUS_LABELS[first.status];
    return STATUS_LABELS[first.status];
}

function summarizeSlice(slice: RuntimeProviderSlice): string | undefined {
    const hint = providerHint(slice.provider);
    if (slice.provider.status !== "ready" && hint) return hint;
    const total = slice.models.length;
    if (total === 0) return hint;
    const enabled = slice.models.filter((model) => model.enabled).length;
    const countText =
        enabled === total
            ? `${String(total)} ${total === 1 ? "model" : "models"}`
            : `${String(enabled)} of ${String(total)} models`;
    return [countText, slice.provider.serviceTiers.join(", ")].filter(Boolean).join(" · ");
}

function isExpandedProviderSlice(slice: RuntimeProviderSlice): boolean {
    return (
        slice.provider.status === "ready" ||
        slice.provider.keys !== undefined ||
        slice.provider.custom !== undefined
    );
}

/**
 * Settings › Inference: selects one runtime at a time (Hermit above installed
 * coding CLIs, matching Rules, Skills, and the session model picker). Within
 * the chosen runtime, every connected/configured provider displays its models
 * directly — never hiding Claude behind Codex or vice versa — while disabled or
 * unauthenticated built-in providers collapse into quiet single-line rows.
 */
export function HappyAgentProviderSettings(props: HappyAgentProviderSettingsProps) {
    const [selectedRuntimeId, setSelectedRuntimeId] = useState(props.initialRuntimeId ?? "happy");

    if (props.error) {
        return (
            <Banner tone="danger" title="Inference unavailable">
                {props.error}
            </Banner>
        );
    }
    if (props.loading) return <HappyAgentSettingsPending label="Reading the model catalog…" />;
    if (props.providers.length === 0) {
        return (
            <EmptyState
                description="This Hermit Agent daemon reports no model providers yet."
                icon="globe"
                title="No providers"
            />
        );
    }

    const runtimes = projectInferenceRuntimes(props.providers);
    const activeRuntime =
        runtimes.find((runtime) => runtime.id === selectedRuntimeId) ?? runtimes[0]!;
    const directRuntimes = runtimes.filter((runtime) => runtime.id === "happy");
    const cliRuntimes = runtimes.filter((runtime) => runtime.id !== "happy");

    const canCreateCustom =
        props.onCustomProviderCreate !== undefined &&
        (runtimes.length === 1 || activeRuntime.id === "happy");

    const expandedSlices =
        activeRuntime.slices.length === 1
            ? activeRuntime.slices
            : activeRuntime.slices.filter(isExpandedProviderSlice);
    const collapsedSlices =
        activeRuntime.slices.length === 1
            ? []
            : activeRuntime.slices.filter((slice) => !isExpandedProviderSlice(slice));

    const sharedSingleRuntime =
        activeRuntime.slices.length === 1 && activeRuntime.slices[0]?.sharedAcrossRuntimes === true;
    const sectionDescription = sharedSingleRuntime
        ? `Account shared with Hermit. Turning off a model hides it only from ${activeRuntime.label} pickers.`
        : "Turning off a provider stops agents using it. Turning off a model hides it from session pickers.";

    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Hermit Agent reconnecting">
                    {props.unavailable}
                </Banner>
            ) : null}
            {props.saveError ? (
                <Banner tone="danger" title="Provider unchanged">
                    {props.saveError}
                </Banner>
            ) : null}

            {runtimes.length > 1 ? (
                <HappyAgentSettingsSection
                    description="Choose a runtime to manage its connected accounts and which models appear in session pickers."
                    rows="cards"
                    title="Runtimes"
                >
                    <Card data-happy-desktop-ui="happy-agent-inference-runtimes">
                        <CardContent className="flex flex-col gap-3">
                            <RuntimeScopeGroup
                                activeId={activeRuntime.id}
                                onSelect={setSelectedRuntimeId}
                                runtimes={directRuntimes}
                                title="Direct"
                            />
                            {directRuntimes.length > 0 && cliRuntimes.length > 0 ? (
                                <Separator />
                            ) : null}
                            <RuntimeScopeGroup
                                activeId={activeRuntime.id}
                                onSelect={setSelectedRuntimeId}
                                runtimes={cliRuntimes}
                                title="CLIs"
                            />
                        </CardContent>
                    </Card>
                </HappyAgentSettingsSection>
            ) : null}

            <HappyAgentSettingsSection
                description={sectionDescription}
                rows="cards"
                title={runtimes.length > 1 ? activeRuntime.label : "Model providers"}
            >
                {expandedSlices.map((slice) => (
                    <ProviderActiveCard
                        key={`${activeRuntime.id}:${slice.provider.id}`}
                        onCustomProviderEdit={props.onCustomProviderEdit}
                        onKeyAdd={props.onKeyAdd}
                        onKeyEnabledChange={props.onKeyEnabledChange}
                        onKeyRemove={props.onKeyRemove}
                        onModelEnabledChange={props.onModelEnabledChange}
                        onProviderEnabledChange={props.onProviderEnabledChange}
                        runtimeLabel={activeRuntime.label}
                        slice={slice}
                        unavailable={props.unavailable}
                    />
                ))}

                {collapsedSlices.length > 0 ? (
                    <Card>
                        <CardContent className="flex flex-col gap-3">
                            {expandedSlices.length > 0 ? (
                                <span className="text-xs font-medium text-muted-foreground">
                                    Inactive providers
                                </span>
                            ) : null}
                            {collapsedSlices.map((slice, index) => (
                                <Fragment key={`${activeRuntime.id}:${slice.provider.id}`}>
                                    {index > 0 ? <Separator /> : null}
                                    <ProviderHeaderRow
                                        onCustomProviderEdit={props.onCustomProviderEdit}
                                        onProviderEnabledChange={props.onProviderEnabledChange}
                                        slice={slice}
                                        unavailable={props.unavailable}
                                    />
                                </Fragment>
                            ))}
                        </CardContent>
                    </Card>
                ) : null}

                {canCreateCustom ? (
                    <Card>
                        <CardContent className="flex items-center justify-between gap-3">
                            <span className="text-sm text-muted-foreground">
                                Connect an OpenAI-compatible endpoint such as vLLM or a gateway.
                            </span>
                            <Button
                                disabled={props.unavailable !== undefined}
                                icon="plus"
                                onClick={props.onCustomProviderCreate}
                                size="small"
                                variant="secondary"
                            >
                                Add a provider
                            </Button>
                        </CardContent>
                    </Card>
                ) : null}
            </HappyAgentSettingsSection>
        </>
    );
}

function RuntimeScopeGroup(props: {
    readonly title: string;
    readonly runtimes: readonly InferenceRuntimeScope[];
    readonly activeId: string;
    readonly onSelect: (runtimeId: string) => void;
}) {
    if (props.runtimes.length === 0) return null;
    return (
        <div className="flex flex-col gap-1">
            <span className="px-2 text-xs font-medium text-muted-foreground">{props.title}</span>
            <div aria-label={props.title} className="flex flex-col gap-0.5" role="listbox">
                {props.runtimes.map((runtime) => {
                    const active = runtime.id === props.activeId;
                    return (
                        <button
                            aria-selected={active}
                            className={cn(
                                "flex min-h-9 w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                active ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
                            )}
                            data-active={active ? "" : undefined}
                            data-happy-desktop-ui={`happy-agent-inference-runtime-${runtime.id}`}
                            key={runtime.id}
                            onClick={() => props.onSelect(runtime.id)}
                            role="option"
                            type="button"
                        >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                <RuntimeGlyph className="size-4" runtimeId={runtime.id} />
                                <span className="truncate font-medium text-foreground">
                                    {runtime.label}
                                </span>
                            </div>
                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                {summarizeRuntime(runtime)}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

function ProviderHeaderRow(props: {
    readonly slice: RuntimeProviderSlice;
    readonly unavailable: string | undefined;
    readonly onProviderEnabledChange: (id: string, enabled: boolean) => void;
    readonly onCustomProviderEdit?: (providerId: string) => void;
}) {
    const { provider } = props.slice;
    const providerTitle = formatProviderTitle(provider);
    const meta = summarizeSlice(props.slice);

    return (
        <div
            className="flex items-center justify-between gap-3"
            data-happy-desktop-ui="happy-agent-provider"
            data-status={provider.status}
        >
            <div className="flex min-w-0 flex-1 items-baseline gap-2.5">
                <span
                    className="shrink-0 text-sm font-medium text-foreground"
                    data-happy-desktop-ui="happy-agent-provider-name"
                >
                    {providerTitle}
                </span>
                {meta ? (
                    <span
                        className="min-w-0 truncate text-xs text-muted-foreground"
                        data-happy-desktop-ui="happy-agent-provider-meta"
                    >
                        {meta}
                    </span>
                ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
                <HappyAgentSettingsStatus
                    label={STATUS_LABELS[provider.status]}
                    variant={STATUS_VARIANTS[provider.status]}
                />
                {provider.saving ? <Spinner /> : null}
                {provider.custom && props.onCustomProviderEdit ? (
                    <Button
                        aria-label={`Edit ${provider.name}`}
                        disabled={props.unavailable !== undefined}
                        icon="edit"
                        iconOnly
                        onClick={() => props.onCustomProviderEdit?.(provider.id)}
                        size="small"
                        variant="ghost"
                    />
                ) : null}
                <Switch
                    aria-label={`${providerTitle} enabled`}
                    checked={provider.enabled}
                    disabled={props.unavailable !== undefined || provider.saving}
                    onCheckedChange={(enabled) =>
                        props.onProviderEnabledChange(provider.id, enabled)
                    }
                    size="sm"
                />
            </div>
        </div>
    );
}

function ProviderActiveCard(props: {
    readonly runtimeLabel: string;
    readonly slice: RuntimeProviderSlice;
    readonly unavailable: string | undefined;
    readonly onProviderEnabledChange: (id: string, enabled: boolean) => void;
    readonly onModelEnabledChange: (id: string, enabled: boolean) => void;
    readonly onCustomProviderEdit?: (providerId: string) => void;
    readonly onKeyAdd?: (providerId: string, input: HappyAgentProviderKeyInput) => Promise<void>;
    readonly onKeyEnabledChange?: (providerId: string, keyId: string, enabled: boolean) => void;
    readonly onKeyRemove?: (providerId: string, keyId: string) => void;
}) {
    const idBase = useId();
    const { provider, models } = props.slice;
    const hint = providerHint(provider);

    return (
        <Card>
            <CardContent className="flex flex-col gap-3">
                <ProviderHeaderRow
                    onCustomProviderEdit={props.onCustomProviderEdit}
                    onProviderEnabledChange={props.onProviderEnabledChange}
                    slice={props.slice}
                    unavailable={props.unavailable}
                />

                {provider.keys ? (
                    <>
                        <Separator />
                        <FieldGroup>
                            <HappyAgentProviderKeyList
                                keys={provider.keys}
                                providerId={provider.id}
                                providerName={provider.name}
                                unavailable={props.unavailable !== undefined}
                                {...(props.onKeyAdd ? { onKeyAdd: props.onKeyAdd } : {})}
                                {...(props.onKeyEnabledChange
                                    ? { onKeyEnabledChange: props.onKeyEnabledChange }
                                    : {})}
                                {...(props.onKeyRemove ? { onKeyRemove: props.onKeyRemove } : {})}
                            />
                        </FieldGroup>
                    </>
                ) : null}

                <Separator />

                {models.length === 0 ? (
                    <span
                        className="text-sm text-muted-foreground"
                        data-happy-desktop-ui="happy-agent-provider-models-empty"
                    >
                        {hint ?? "This provider offers no models right now."}
                    </span>
                ) : (
                    <div
                        className="flex flex-col gap-3"
                        data-happy-desktop-ui="happy-agent-provider-models"
                    >
                        {models.map((model, index) => {
                            const id = `${idBase}-model-${String(index)}`;
                            const slug = model.rawSlug ?? fallbackModelSlug(model.modelId);
                            const showSlug = slug.toLowerCase() !== model.name.toLowerCase();
                            const disabled =
                                props.unavailable !== undefined ||
                                model.isDefault ||
                                provider.status !== "ready";

                            return (
                                <Fragment key={model.id}>
                                    {index > 0 ? <Separator /> : null}
                                    <div
                                        className={cn(
                                            "flex items-center justify-between gap-3",
                                            provider.status !== "ready" ? "opacity-60" : undefined,
                                        )}
                                        data-disabled={
                                            provider.status === "ready" ? undefined : "true"
                                        }
                                        data-happy-desktop-ui="happy-agent-provider-model"
                                    >
                                        <label
                                            className="flex min-w-0 flex-1 cursor-pointer items-baseline gap-2"
                                            data-happy-desktop-ui="happy-agent-provider-model-name"
                                            htmlFor={id}
                                        >
                                            <span className="truncate text-sm font-medium text-foreground">
                                                {model.name}
                                            </span>
                                            {showSlug ? (
                                                <span
                                                    className="min-w-0 truncate font-mono text-xs text-muted-foreground"
                                                    data-happy-desktop-ui="happy-agent-provider-model-meta"
                                                >
                                                    {slug}
                                                </span>
                                            ) : null}
                                            {model.isDefault ? (
                                                <Badge className="shrink-0" variant="secondary">
                                                    Default
                                                </Badge>
                                            ) : null}
                                        </label>
                                        <Switch
                                            aria-label={`${props.runtimeLabel} ${model.name} enabled`}
                                            checked={model.enabled}
                                            disabled={disabled}
                                            id={id}
                                            onCheckedChange={(enabled) =>
                                                props.onModelEnabledChange(model.id, enabled)
                                            }
                                            size="sm"
                                        />
                                    </div>
                                </Fragment>
                            );
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

/**
 * What the reader has to do before a provider's models work. On a team server
 * a provider that takes a key and has none waits for one, rather than for a
 * sign-in on some machine.
 */
function providerHint(provider: HappyAgentProviderRow): string | undefined {
    if (provider.custom && !happyAgentCustomProviderProtocolOffered(provider.custom.protocol))
        return `This server doesn’t serve ${HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS[provider.custom.protocol]} yet, so this provider offers no models.`;
    if (provider.keys?.addable && provider.keys.source === null)
        return "Add a team API key to use its models.";
    if (provider.keys) return undefined;
    return STATUS_HINTS[provider.status];
}

const KEY_STATE_LABELS: Record<HappyAgentProviderKeyState, string> = {
    ready: "Ready",
    cooling: "Resting",
    invalid: "Rejected",
    disabled: "Off",
};

const KEY_STATE_VARIANTS: Record<HappyAgentProviderKeyState, BadgeVariant> = {
    ready: "success",
    cooling: "warning",
    invalid: "danger",
    disabled: "neutral",
};

function keyMeta(key: HappyAgentProviderKeyRow): string {
    if (key.state === "cooling")
        return key.coolingUntil
            ? `Hit a limit; tried again at ${key.coolingUntil}.`
            : "Hit a limit; tried again soon.";
    if (key.state === "invalid") return "The provider refused this key. Add a new one.";
    if (key.state === "disabled") return "Not used until it is switched on.";
    return "Used for this team's turns.";
}

/**
 * A provider's team keys on a team server, and the form that adds one.
 * The draft lives here only while the form is open: the key goes straight to
 * the server and is never shown again.
 */
function HappyAgentProviderKeyList(props: {
    readonly providerId: string;
    readonly providerName: string;
    readonly keys: HappyAgentProviderKeys;
    readonly unavailable: boolean;
    readonly onKeyAdd?: (providerId: string, input: HappyAgentProviderKeyInput) => Promise<void>;
    readonly onKeyEnabledChange?: (providerId: string, keyId: string, enabled: boolean) => void;
    readonly onKeyRemove?: (providerId: string, keyId: string) => void;
}) {
    const [draft, setDraft] = useState<KeyDraft | undefined>(undefined);
    const submit = (): void => {
        if (!draft || draft.busy || !props.onKeyAdd) return;
        const input = keyInput(draft);
        if (typeof input === "string") {
            setDraft({ ...draft, error: input });
            return;
        }
        setDraft({ ...draft, busy: true, error: undefined });
        void props.onKeyAdd(props.providerId, input).then(
            () => setDraft(undefined),
            (error: unknown) =>
                setDraft((current) =>
                    current
                        ? {
                              ...current,
                              busy: false,
                              error: error instanceof Error ? error.message : String(error),
                          }
                        : current,
                ),
        );
    };
    return (
        <>
            {props.keys.source === "operator" && props.keys.list.length === 0 ? (
                <FieldDescription data-happy-desktop-ui="happy-agent-provider-keys">
                    This server provides this one. Add a team key to use your own account.
                </FieldDescription>
            ) : null}
            {props.keys.list.map((key) => (
                <Field
                    data-happy-desktop-ui="happy-agent-provider-key"
                    data-state={key.state}
                    key={key.id}
                    orientation="horizontal"
                >
                    <FieldContent className="min-w-0">
                        <FieldLabel htmlFor={`${props.providerId}-key-${key.id}`}>
                            {key.label}
                        </FieldLabel>
                        <FieldDescription>{keyMeta(key)}</FieldDescription>
                    </FieldContent>
                    <HappyAgentSettingsStatus
                        label={KEY_STATE_LABELS[key.state]}
                        variant={KEY_STATE_VARIANTS[key.state]}
                    />
                    {key.saving ? <Spinner /> : null}
                    <Switch
                        aria-label={`${key.label} enabled`}
                        checked={key.enabled}
                        disabled={props.unavailable || key.saving || !props.onKeyEnabledChange}
                        id={`${props.providerId}-key-${key.id}`}
                        onCheckedChange={(enabled) =>
                            props.onKeyEnabledChange?.(props.providerId, key.id, enabled)
                        }
                        size="sm"
                    />
                    <Button
                        aria-label={`Remove ${key.label}`}
                        disabled={props.unavailable || key.saving || !props.onKeyRemove}
                        icon="trash"
                        iconOnly
                        onClick={() => props.onKeyRemove?.(props.providerId, key.id)}
                        size="small"
                        variant="ghost"
                    />
                </Field>
            ))}
            {props.keys.addable && props.onKeyAdd ? (
                draft ? (
                    <FieldGroup data-happy-desktop-ui="happy-agent-provider-key-form">
                        <TextField
                            autoFocus
                            disabled={draft.busy}
                            label="Name"
                            onSubmit={submit}
                            onValueChange={(label) => setDraft({ ...draft, label })}
                            placeholder="Team key"
                            size="small"
                            value={draft.label}
                        />
                        <TextField
                            autoComplete="off"
                            disabled={draft.busy}
                            label="API key"
                            onSubmit={submit}
                            onValueChange={(apiKey) => setDraft({ ...draft, apiKey })}
                            size="small"
                            type="password"
                            value={draft.apiKey}
                        />
                        {draft.error ? (
                            <FieldError data-happy-desktop-ui="happy-agent-provider-key-error">
                                {draft.error}
                            </FieldError>
                        ) : null}
                        <Field orientation="horizontal">
                            <Button
                                className="ml-auto"
                                disabled={draft.busy}
                                onClick={() => setDraft(undefined)}
                                size="small"
                                variant="ghost"
                            >
                                Cancel
                            </Button>
                            <Button
                                loading={draft.busy}
                                onClick={submit}
                                size="small"
                                variant="primary"
                            >
                                Add key
                            </Button>
                        </Field>
                    </FieldGroup>
                ) : (
                    <div>
                        <Button
                            aria-label={`Add an API key for ${props.providerName}`}
                            disabled={props.unavailable}
                            icon="plus"
                            onClick={() => setDraft(KEY_DRAFT_EMPTY)}
                            size="small"
                            variant="secondary"
                        >
                            Add API key
                        </Button>
                    </div>
                )
            ) : null}
        </>
    );
}

interface KeyDraft {
    readonly label: string;
    readonly apiKey: string;
    readonly busy: boolean;
    readonly error?: string;
}

const KEY_DRAFT_EMPTY: KeyDraft = { label: "", apiKey: "", busy: false };

/** What the draft sends, or what is still missing from it. */
function keyInput(draft: KeyDraft): HappyAgentProviderKeyInput | string {
    const apiKey = draft.apiKey.trim();
    if (!apiKey) return "Paste the API key.";
    return { label: draft.label.trim() || "Team key", apiKey };
}
