import { KeyRoundIcon, LockIcon } from "lucide-react";
import { Fragment, useState } from "react";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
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
import { EmptyState } from "../../EmptyState";
import {
    HappyAgentSecretCreateDialog,
    happyAgentSecretCreateDraftValid,
    type HappyAgentSecretCreateDraft,
} from "./HappyAgentSecretCreateDialog";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

export interface HappyAgentSecretRow {
    readonly availableToAgents: boolean;
    readonly description: string;
    readonly environmentVariables: readonly string[];
    readonly id: string;
    readonly managed: boolean;
    /** Already localized by the application boundary. */
    readonly updatedAt: string;
}

export interface HappyAgentSecretCreateInput {
    readonly availableToAgents: boolean;
    readonly description: string;
    readonly environmentVariables: readonly {
        readonly name: string;
        readonly value: string;
    }[];
}

export interface HappyAgentSecretSettingsProps {
    readonly error?: string;
    /** Opens the transient create form on first render, for restored/fixture state. */
    readonly initialCreateOpen?: boolean;
    readonly loading?: boolean;
    readonly secrets: readonly HappyAgentSecretRow[];
    readonly unavailable?: string;
    onSecretCreate(input: HappyAgentSecretCreateInput): Promise<void>;
}

const createDraft = (): HappyAgentSecretCreateDraft => ({
    availableToAgents: false,
    description: "",
    nextVariableId: 2,
    variables: [{ id: 1, name: "", value: "" }],
});

/** Global secret metadata and the write-only flow for creating one. */
export function HappyAgentSecretSettings(props: HappyAgentSecretSettingsProps) {
    const [draft, setDraft] = useState<HappyAgentSecretCreateDraft | undefined>(() =>
        props.initialCreateOpen ? createDraft() : undefined,
    );
    const [attempted, setAttempted] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string>();
    const close = () => {
        if (submitting) return;
        setDraft(undefined);
        setAttempted(false);
        setSubmitError(undefined);
    };
    const change = (
        update: (current: HappyAgentSecretCreateDraft) => HappyAgentSecretCreateDraft,
    ) => {
        setDraft((current) => (current === undefined ? current : update(current)));
        setSubmitError(undefined);
    };
    const submit = () => {
        if (draft === undefined || submitting) return;
        setAttempted(true);
        if (!happyAgentSecretCreateDraftValid(draft) || props.unavailable !== undefined) return;
        setSubmitting(true);
        setSubmitError(undefined);
        void Promise.resolve()
            .then(() =>
                props.onSecretCreate({
                    availableToAgents: draft.availableToAgents,
                    description: draft.description.trim(),
                    environmentVariables: draft.variables.map(({ name, value }) => ({
                        name,
                        value,
                    })),
                }),
            )
            .then(
                () => {
                    setSubmitting(false);
                    setDraft(undefined);
                    setAttempted(false);
                },
                (error: unknown) => {
                    setSubmitting(false);
                    setSubmitError(error instanceof Error ? error.message : String(error));
                },
            );
    };
    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Hermit Agent reconnecting">
                    {props.unavailable}
                </Banner>
            ) : null}
            <HappyAgentSettingsSection rows="cards">
                <Card>
                    <CardContent>
                        <ItemGroup aria-label="Environment bundles">
                            <Item role="listitem">
                                <ItemMedia variant="icon">
                                    <KeyRoundIcon />
                                </ItemMedia>
                                <ItemContent className="min-w-56">
                                    <ItemTitle>Environment bundles</ItemTitle>
                                    <ItemDescription>
                                        Environment variables agents can use. Values can’t be read
                                        back.
                                    </ItemDescription>
                                </ItemContent>
                                <ItemActions>
                                    <Button
                                        disabled={props.unavailable !== undefined}
                                        icon="plus"
                                        onClick={() => {
                                            setDraft(createDraft());
                                            setAttempted(false);
                                            setSubmitError(undefined);
                                        }}
                                        size="small"
                                        title={props.unavailable}
                                        variant="secondary"
                                    >
                                        New secret
                                    </Button>
                                </ItemActions>
                            </Item>
                            {props.error || props.loading
                                ? null
                                : props.secrets.map((secret) => (
                                      <Fragment key={secret.id}>
                                          <ItemSeparator />
                                          <Item
                                              data-happy-desktop-ui="happy-agent-secret"
                                              role="listitem"
                                          >
                                              <ItemMedia variant="icon">
                                                  <LockIcon />
                                              </ItemMedia>
                                              <ItemContent className="min-w-56">
                                                  <ItemTitle data-happy-desktop-ui="happy-agent-secret-description">
                                                      {secret.description}
                                                  </ItemTitle>
                                                  <ItemDescription data-happy-desktop-ui="happy-agent-secret-updated">
                                                      Updated {secret.updatedAt}
                                                  </ItemDescription>
                                              </ItemContent>
                                              <ItemActions>
                                                  <HappyAgentSettingsStatus
                                                      label={[
                                                          secret.managed ? "Managed" : undefined,
                                                          secret.availableToAgents
                                                              ? "All agents"
                                                              : "Scoped",
                                                      ]
                                                          .filter(Boolean)
                                                          .join(" · ")}
                                                      variant={
                                                          secret.availableToAgents
                                                              ? "success"
                                                              : "neutral"
                                                      }
                                                  />
                                              </ItemActions>
                                              <ItemFooter>
                                                  <div
                                                      aria-label="Environment variables"
                                                      className="flex flex-wrap gap-1"
                                                      role="list"
                                                  >
                                                      {secret.environmentVariables.map((name) => (
                                                          <Badge
                                                              data-happy-desktop-ui="happy-agent-secret-variable"
                                                              key={name}
                                                              role="listitem"
                                                              variant="secondary"
                                                          >
                                                              <code>{name}</code>
                                                          </Badge>
                                                      ))}
                                                  </div>
                                              </ItemFooter>
                                          </Item>
                                      </Fragment>
                                  ))}
                        </ItemGroup>
                    </CardContent>
                </Card>
                {props.error ? (
                    <Banner tone="danger" title="Secrets unavailable">
                        {props.error}
                    </Banner>
                ) : props.loading ? (
                    <HappyAgentSettingsPending label="Reading secrets…" />
                ) : props.secrets.length === 0 ? (
                    <EmptyState
                        description="Create a write-only environment bundle for agents on this Hermit Agent."
                        icon="lock"
                        size="inline"
                        title="No secrets yet"
                    />
                ) : null}
            </HappyAgentSettingsSection>
            {draft === undefined ? null : (
                <HappyAgentSecretCreateDialog
                    attempted={attempted}
                    draft={draft}
                    error={submitError}
                    onAvailableToAgentsChange={(availableToAgents) =>
                        change((current) => ({ ...current, availableToAgents }))
                    }
                    onClose={close}
                    onDescriptionChange={(description) =>
                        change((current) => ({ ...current, description }))
                    }
                    onSubmit={submit}
                    onVariableAdd={() =>
                        change((current) => ({
                            ...current,
                            nextVariableId: current.nextVariableId + 1,
                            variables: [
                                ...current.variables,
                                { id: current.nextVariableId, name: "", value: "" },
                            ],
                        }))
                    }
                    onVariableNameChange={(id, name) =>
                        change((current) => ({
                            ...current,
                            variables: current.variables.map((variable) =>
                                variable.id === id ? { ...variable, name } : variable,
                            ),
                        }))
                    }
                    onVariableRemove={(id) =>
                        change((current) => ({
                            ...current,
                            variables: current.variables.filter((variable) => variable.id !== id),
                        }))
                    }
                    onVariableValueChange={(id, value) =>
                        change((current) => ({
                            ...current,
                            variables: current.variables.map((variable) =>
                                variable.id === id ? { ...variable, value } : variable,
                            ),
                        }))
                    }
                    submitting={submitting}
                    unavailable={props.unavailable}
                />
            )}
        </>
    );
}
