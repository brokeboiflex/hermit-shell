import { GlobeIcon, PlusIcon } from "lucide-react";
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
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemFooter,
    ItemGroup,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import { Spinner } from "../../components/ui/spinner";
import { Switch } from "../../components/ui/switch";
import { EmptyState } from "../../EmptyState";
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

/** What has to happen in Happy Agent itself before the provider's models become usable. */
const STATUS_HINTS: Partial<Record<HappyAgentProviderStatus, string>> = {
    not_authenticated: "Sign it in from Hermit Agent to use its models.",
    not_enabled: "No agent on this machine may use it.",
};

/**
 * The Inference category: every provider the daemon knows about, whether it is
 * usable, and which of its models the session pickers may offer. A provider that
 * is not signed in or switched off still lists its models — knowing what would be
 * available is the reason to go and connect it.
 */
export function HappyAgentProviderSettings(props: HappyAgentProviderSettingsProps) {
    if (props.error)
        return (
            <Banner tone="danger" title="Inference unavailable">
                {props.error}
            </Banner>
        );
    if (props.loading) return <HappyAgentSettingsPending label="Reading the model catalog…" />;
    if (props.providers.length === 0)
        return (
            <EmptyState
                description="This Hermit Agent daemon reports no model providers yet."
                icon="globe"
                title="No providers"
            />
        );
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
            <HappyAgentSettingsSection
                description="Off for a provider stops every agent here using it. Off for a model only hides it from this window’s pickers."
                rows="cards"
                title="Model providers"
            >
                <Card>
                    <CardContent>
                        <ItemGroup aria-label="Model providers">
                            {props.providers.map((provider, index) => (
                                <Fragment key={provider.id}>
                                    {index > 0 ? <ItemSeparator /> : null}
                                    <ProviderRow {...props} provider={provider} />
                                </Fragment>
                            ))}
                            {props.onCustomProviderCreate ? (
                                <>
                                    <ItemSeparator />
                                    <Item role="listitem">
                                        <ItemMedia variant="icon">
                                            <PlusIcon />
                                        </ItemMedia>
                                        <ItemContent className="min-w-56">
                                            <ItemTitle>Add a provider</ItemTitle>
                                            <ItemDescription>
                                                Any endpoint that speaks the OpenAI Responses API,
                                                such as vLLM or a gateway.
                                            </ItemDescription>
                                        </ItemContent>
                                        <ItemActions>
                                            <Button
                                                disabled={props.unavailable !== undefined}
                                                icon="plus"
                                                onClick={props.onCustomProviderCreate}
                                                size="small"
                                                variant="secondary"
                                            >
                                                Add a provider
                                            </Button>
                                        </ItemActions>
                                    </Item>
                                </>
                            ) : null}
                        </ItemGroup>
                    </CardContent>
                </Card>
            </HappyAgentSettingsSection>
        </>
    );
}

/**
 * One provider: an Item with its name, what it offers and its state, its own
 * switch at the trailing edge, and under it its models (and team keys) as
 * stock horizontal Fields, each with its switch. A provider that cannot be
 * used yet still lists its models, muted, so they read as unavailable rather
 * than as switched off by the reader.
 */
function ProviderRow(
    props: HappyAgentProviderSettingsProps & { readonly provider: HappyAgentProviderRow },
) {
    const { provider } = props;
    const idBase = useId();
    const hint = providerHint(provider);
    return (
        <Item
            data-happy-desktop-ui="happy-agent-provider"
            data-status={provider.status}
            role="listitem"
        >
            <ItemMedia variant="icon">
                <GlobeIcon />
            </ItemMedia>
            <ItemContent className="min-w-56">
                <ItemTitle data-happy-desktop-ui="happy-agent-provider-name">
                    {provider.typeName ? `${provider.typeName} · ${provider.name}` : provider.name}
                </ItemTitle>
                <ItemDescription data-happy-desktop-ui="happy-agent-provider-meta">
                    {providerMeta(provider)}
                </ItemDescription>
                {hint ? (
                    <ItemDescription data-happy-desktop-ui="happy-agent-provider-hint">
                        {hint}
                    </ItemDescription>
                ) : null}
            </ItemContent>
            <ItemActions>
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
                    aria-label={`${provider.typeName ? `${provider.typeName} · ` : ""}${provider.name} enabled`}
                    checked={provider.enabled}
                    disabled={props.unavailable !== undefined || provider.saving}
                    onCheckedChange={(enabled) =>
                        props.onProviderEnabledChange(provider.id, enabled)
                    }
                />
            </ItemActions>
            <ItemFooter>
                <FieldGroup>
                    {provider.models.map((model, index) => {
                        const id = `${idBase}-model-${String(index)}`;
                        return (
                            <Field
                                data-disabled={provider.status === "ready" ? undefined : "true"}
                                data-happy-desktop-ui="happy-agent-provider-model"
                                key={model.id}
                                orientation="horizontal"
                            >
                                <FieldContent className="min-w-0">
                                    <FieldLabel
                                        data-happy-desktop-ui="happy-agent-provider-model-name"
                                        htmlFor={id}
                                    >
                                        {model.name}
                                        {model.isDefault ? (
                                            <Badge variant="secondary">Default</Badge>
                                        ) : null}
                                    </FieldLabel>
                                    <FieldDescription data-happy-desktop-ui="happy-agent-provider-model-meta">
                                        <span className="font-mono">{modelMeta(model)}</span>
                                    </FieldDescription>
                                </FieldContent>
                                <Switch
                                    aria-label={`${model.name} enabled`}
                                    checked={model.enabled}
                                    disabled={
                                        props.unavailable !== undefined ||
                                        model.isDefault ||
                                        provider.status !== "ready"
                                    }
                                    id={id}
                                    onCheckedChange={(enabled) =>
                                        props.onModelEnabledChange(model.id, enabled)
                                    }
                                />
                            </Field>
                        );
                    })}
                    {provider.models.length === 0 ? (
                        <FieldDescription data-happy-desktop-ui="happy-agent-provider-models-empty">
                            This provider offers no models right now.
                        </FieldDescription>
                    ) : null}
                    {provider.keys ? (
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
                    ) : null}
                </FieldGroup>
            </ItemFooter>
        </Item>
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

function providerMeta(provider: HappyAgentProviderRow): string {
    const models = `${provider.models.length} ${provider.models.length === 1 ? "model" : "models"}`;
    return [models, provider.serviceTiers.join(", ")].filter(Boolean).join(" · ");
}

function modelMeta(model: HappyAgentProviderModelRow): string {
    const parts = [model.modelId];
    if (model.contextWindow !== undefined)
        parts.push(`${Math.round(model.contextWindow / 1000)}K context`);
    if (model.efforts.length > 0) parts.push(model.efforts.join(" · "));
    return parts.join("  —  ");
}
