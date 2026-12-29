import {
    HappyAgentApiError,
    type HappyAgentClient,
    type RuleDocument,
} from "@slopus/happy-agent-client";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { deepEqual, happyAgentUserError } from "./happyAgentSupport.js";
import { happyAgentSyncedReaderCreate } from "./happyAgentSyncedReader.js";

export type HappyAgentRuleId =
    | "master"
    | "security"
    | "claude_code"
    | "codex"
    | "antigravity"
    | "opencode";

export type HappyAgentRuleScope = "master" | "harness";

const HAPPY_AGENT_RULE_ID_SET: ReadonlySet<string> = new Set<HappyAgentRuleId>([
    "master",
    "security",
    "claude_code",
    "codex",
    "antigravity",
    "opencode",
]);

export function isHappyAgentRuleId(value: string): value is HappyAgentRuleId {
    return HAPPY_AGENT_RULE_ID_SET.has(value);
}

export interface HappyAgentRuleItem {
    readonly id: HappyAgentRuleId;
    readonly scope: HappyAgentRuleScope;
    readonly label: string;
    readonly description: string;
    readonly displayPath: string;
    readonly fileName: string;
    readonly harnessId: string | null;
    readonly exists: boolean;
    readonly maxBytes: number;
    readonly storedContent: string;
    readonly draft: string;
    readonly dirty: boolean;
    readonly bytes: number;
    readonly saving: boolean;
    readonly error: string | null;
    readonly saveError?: string;
}

export type HappyAgentRulesStatus =
    | { readonly kind: "loading" }
    | { readonly kind: "ready"; readonly rules: readonly HappyAgentRuleItem[] }
    | { readonly kind: "error"; readonly error: string };

export interface HappyAgentRulesSnapshot {
    readonly status: HappyAgentRulesStatus;
    readonly selectedRuleId: HappyAgentRuleId;
}

export interface HappyAgentRulesStore {
    get(): HappyAgentRulesSnapshot;
    subscribe(listener: () => void): () => void;
    ruleSelect(ruleId: HappyAgentRuleId): void;
    ruleDraftUpdate(ruleId: HappyAgentRuleId, content: string): void;
    ruleSave(ruleId: HappyAgentRuleId): void;
    ruleRevert(ruleId: HappyAgentRuleId): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentRulesStoreDeps {
    readonly client: Pick<HappyAgentClient, "listRules" | "putRule">;
    readonly sync: HappyAgentSync;
}

const INITIAL: HappyAgentRulesSnapshot = {
    status: { kind: "loading" },
    selectedRuleId: "master",
};

const RULES_EVENTS = ["config.updated"] as const;
const TEXT_ENCODER = new TextEncoder();

function byteLength(text: string): number {
    return TEXT_ENCODER.encode(text).length;
}

function projectRuleDocument(
    doc: RuleDocument,
    previous: HappyAgentRuleItem | undefined,
): HappyAgentRuleItem {
    const next: HappyAgentRuleItem =
        previous !== undefined && (previous.dirty || previous.saving)
            ? {
                  id: doc.id,
                  scope: doc.scope,
                  label: doc.label,
                  description: doc.description,
                  displayPath: doc.displayPath,
                  fileName: doc.fileName,
                  harnessId: doc.harnessId,
                  exists: doc.exists,
                  maxBytes: doc.maxBytes,
                  storedContent: doc.content,
                  draft: previous.draft,
                  dirty: previous.draft !== doc.content,
                  bytes: byteLength(previous.draft),
                  saving: previous.saving,
                  error: doc.error,
                  ...(previous.saveError === undefined ? {} : { saveError: previous.saveError }),
              }
            : {
                  id: doc.id,
                  scope: doc.scope,
                  label: doc.label,
                  description: doc.description,
                  displayPath: doc.displayPath,
                  fileName: doc.fileName,
                  harnessId: doc.harnessId,
                  exists: doc.exists,
                  maxBytes: doc.maxBytes,
                  storedContent: doc.content,
                  draft: doc.content,
                  dirty: false,
                  bytes: byteLength(doc.content),
                  saving: false,
                  error: doc.error,
              };
    return previous !== undefined && deepEqual(previous, next) ? previous : next;
}

export function happyAgentRulesStoreCreate(deps: HappyAgentRulesStoreDeps): HappyAgentRulesStore {
    const store = createStore<HappyAgentRulesSnapshot>()(() => INITIAL);
    const nextMutationId = cuid2Create(Date.now);
    /** Reuses one idempotency key across retries of the same rule content (`AGENTS.md`). */
    const pendingMutations = new Map<
        HappyAgentRuleId,
        { readonly content: string; readonly mutationId: string }
    >();

    const adoptDocuments = (docs: readonly RuleDocument[]): void => {
        const current = store.getState();
        const previousRules = current.status.kind === "ready" ? current.status.rules : [];
        const previousById = new Map<HappyAgentRuleId, HappyAgentRuleItem>(
            previousRules.map((item) => [item.id, item]),
        );
        const projected = docs.map((doc) => projectRuleDocument(doc, previousById.get(doc.id)));
        const rules =
            current.status.kind === "ready" &&
            projected.length === previousRules.length &&
            projected.every((rule, index) => rule === previousRules[index])
                ? previousRules
                : projected;
        const selectedExists = rules.some((rule) => rule.id === current.selectedRuleId);
        const selectedRuleId = selectedExists ? current.selectedRuleId : (rules[0]?.id ?? "master");
        if (
            current.status.kind === "ready" &&
            current.status.rules === rules &&
            current.selectedRuleId === selectedRuleId
        ) {
            return;
        }
        store.setState(
            {
                status: { kind: "ready", rules },
                selectedRuleId,
            },
            true,
        );
    };

    const reader = happyAgentSyncedReaderCreate({
        sync: deps.sync,
        events: RULES_EVENTS,
        read: async (signal) => (await deps.client.listRules({ signal })).rules,
        onSuccess: adoptDocuments,
        onError: (error) => {
            const current = store.getState();
            if (current.status.kind !== "ready") {
                store.setState(
                    {
                        ...current,
                        status: {
                            kind: "error",
                            error: happyAgentUserError(error).message,
                        },
                    },
                    true,
                );
            }
            return (
                error instanceof HappyAgentApiError &&
                (error.status === 404 || error.status === 501)
            );
        },
    });

    const updateRuleItem = (
        ruleId: HappyAgentRuleId,
        updater: (item: HappyAgentRuleItem) => HappyAgentRuleItem,
    ): HappyAgentRuleItem | undefined => {
        const current = store.getState();
        if (current.status.kind !== "ready") return undefined;
        const previousRules = current.status.rules;
        let updatedItem: HappyAgentRuleItem | undefined;
        const rules = previousRules.map((item) => {
            if (item.id !== ruleId) return item;
            const next = updater(item);
            updatedItem = deepEqual(item, next) ? item : next;
            return updatedItem;
        });
        if (updatedItem === undefined) return undefined;
        if (rules.every((rule, index) => rule === previousRules[index])) return updatedItem;
        store.setState(
            {
                ...current,
                status: { kind: "ready", rules },
            },
            true,
        );
        return updatedItem;
    };

    return {
        get: () => store.getState(),
        subscribe: (listener) => reader.subscribe(store.subscribe, listener),
        ruleSelect(ruleId) {
            if (reader.isDisposed()) return;
            const current = store.getState();
            if (current.selectedRuleId === ruleId) return;
            store.setState({ ...current, selectedRuleId: ruleId }, true);
        },
        ruleDraftUpdate(ruleId, content) {
            if (reader.isDisposed()) return;
            if (pendingMutations.get(ruleId)?.content !== content) {
                pendingMutations.delete(ruleId);
            }
            updateRuleItem(ruleId, (item) => {
                const { saveError: _saveError, ...rest } = item;
                return {
                    ...rest,
                    draft: content,
                    dirty: content !== item.storedContent,
                    bytes: byteLength(content),
                };
            });
        },
        ruleRevert(ruleId) {
            if (reader.isDisposed()) return;
            const current = store.getState();
            if (current.status.kind !== "ready") return;
            const target = current.status.rules.find((item) => item.id === ruleId);
            if (target === undefined || target.saving) return;
            pendingMutations.delete(ruleId);
            updateRuleItem(ruleId, (item) => {
                const { saveError: _saveError, ...rest } = item;
                return {
                    ...rest,
                    draft: item.storedContent,
                    dirty: false,
                    bytes: byteLength(item.storedContent),
                };
            });
        },
        ruleSave(ruleId) {
            if (reader.isDisposed()) return;
            const current = store.getState();
            if (current.status.kind !== "ready") return;
            const target = current.status.rules.find((item) => item.id === ruleId);
            if (target === undefined || target.saving || !target.dirty) return;
            const submitted = target.draft;
            const existing = pendingMutations.get(ruleId);
            const mutationId =
                existing !== undefined && existing.content === submitted
                    ? existing.mutationId
                    : nextMutationId();
            pendingMutations.set(ruleId, { content: submitted, mutationId });

            // Abort any pre-save read so a stale response cannot land over our write.
            reader.invalidateInFlight();
            updateRuleItem(ruleId, (item) => {
                const { saveError: _saveError, ...rest } = item;
                return { ...rest, saving: true };
            });

            const mutation = reader.mutationBegin();
            void deps.client
                .putRule(target.id, { content: submitted, mutationId }, { signal: mutation.signal })
                .then(
                    (response) => {
                        mutation.finish();
                        if (reader.isDisposed() || mutation.signal.aborted) return;
                        if (pendingMutations.get(ruleId)?.mutationId === mutationId) {
                            pendingMutations.delete(ruleId);
                        }
                        const savedDoc = response.rule;
                        updateRuleItem(ruleId, (item) => {
                            const draft = item.draft === submitted ? savedDoc.content : item.draft;
                            const { saveError: _saveError, ...rest } = item;
                            return {
                                ...rest,
                                exists: savedDoc.exists,
                                storedContent: savedDoc.content,
                                draft,
                                dirty: draft !== savedDoc.content,
                                bytes: byteLength(draft),
                                saving: false,
                                error: savedDoc.error,
                            };
                        });
                    },
                    (error: unknown) => {
                        mutation.finish();
                        if (reader.isDisposed() || mutation.signal.aborted) return;
                        updateRuleItem(ruleId, (item) => ({
                            ...item,
                            saving: false,
                            saveError: happyAgentUserError(error).message,
                        }));
                    },
                );
        },
        [Symbol.dispose]() {
            pendingMutations.clear();
            reader.dispose();
        },
    };
}

export const happyAgentRulesStoreNoop: HappyAgentRulesStore = {
    get: () => INITIAL,
    subscribe: () => () => undefined,
    ruleSelect: () => undefined,
    ruleDraftUpdate: () => undefined,
    ruleSave: () => undefined,
    ruleRevert: () => undefined,
    [Symbol.dispose]: () => undefined,
};
