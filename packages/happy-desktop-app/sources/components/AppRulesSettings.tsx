import { useSyncExternalStore } from "react";
import {
    happyAgentConfigImportsStoreNoop,
    happyAgentRulesStoreNoop,
    isHappyAgentRuleId,
    type HappyAgentConfigImports,
    type HappyAgentConfigImportsStore,
    type HappyAgentRulesStatus,
    type HappyAgentRulesStore,
} from "happy-desktop-state";
import { HappyAgentRulesSettings, type HappyAgentRulesSettingsState } from "happy-desktop-ui";

/**
 * Settings › Rules for one Happy Agent. Subscribes while the category is open
 * and projects Master rules (`AGENTS.md`, `SECURITY.md`) above each harness's
 * native rules file (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`).
 */
export function AppRulesSettings(props: {
    readonly rules?: HappyAgentRulesStore;
    readonly configImports?: HappyAgentConfigImportsStore;
    readonly onOpenImports?: () => void;
    readonly unavailable?: string;
    online(): boolean;
}) {
    const store = props.rules ?? happyAgentRulesStoreNoop;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const importsStore = props.configImports ?? happyAgentConfigImportsStoreNoop;
    const importsSnapshot = useSyncExternalStore(
        importsStore.subscribe,
        importsStore.get,
        importsStore.get,
    );
    const importedInstructions =
        importsSnapshot.status.kind === "ready"
            ? {
                  summary: importedInstructionsSummary(importsSnapshot.status.imports),
                  ...(props.onOpenImports ? { onOpenImports: props.onOpenImports } : {}),
              }
            : undefined;

    return (
        <HappyAgentRulesSettings
            {...(importedInstructions === undefined ? {} : { importedInstructions })}
            onRuleChange={(ruleId, value) => {
                if (isHappyAgentRuleId(ruleId)) store.ruleDraftUpdate(ruleId, value);
            }}
            onRuleRevert={(ruleId) => {
                if (isHappyAgentRuleId(ruleId)) store.ruleRevert(ruleId);
            }}
            onRuleSave={(ruleId) => {
                if (props.online() && isHappyAgentRuleId(ruleId)) store.ruleSave(ruleId);
            }}
            onRuleSelect={(ruleId) => {
                if (isHappyAgentRuleId(ruleId)) store.ruleSelect(ruleId);
            }}
            selectedRuleId={snapshot.selectedRuleId}
            state={projectRulesState(snapshot.status, props.unavailable)}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

function importedInstructionsSummary(imports: HappyAgentConfigImports): string {
    if (imports.instructionsSource === "none") {
        return "Hermit is set not to import instructions from other coding agents.";
    }
    if (imports.instructionsSource === "auto") {
        const active = imports.sources.find((source) => source.instructions);
        if (active) {
            return `Hermit also imports ${active.label}’s ${active.instructionsFile ?? "instructions"} (Automatic).`;
        }
        return "Hermit automatically imports instructions from the first enabled coding agent that has one.";
    }
    const chosen = imports.sources.find((source) => source.source === imports.instructionsSource);
    if (!chosen) {
        return "The coding agent selected for imported instructions is not available on this computer.";
    }
    if (!chosen.enabled) {
        return `${chosen.label} is turned off, so Hermit imports no instructions from it.`;
    }
    if (chosen.instructions) {
        return `Hermit also imports ${chosen.label}’s ${chosen.instructionsFile ?? "instructions"}.`;
    }
    if (chosen.instructionsFile === null) {
        return `${chosen.label} has no global instructions file on this computer.`;
    }
    return `${chosen.label}’s ${chosen.instructionsFile} was not imported.`;
}

function projectRulesState(
    status: HappyAgentRulesStatus,
    unavailable: string | undefined,
): HappyAgentRulesSettingsState {
    if (status.kind === "loading") return { kind: "loading" };
    if (status.kind === "error") return { kind: "error", message: status.error };
    return {
        kind: "ready",
        rules: status.rules.map((rule) => ({
            id: rule.id,
            scope: rule.scope,
            label: rule.label,
            description: rule.description,
            displayPath: rule.displayPath,
            fileName: rule.fileName,
            harnessId: rule.harnessId,
            exists: rule.exists,
            value: rule.draft,
            dirty: rule.dirty,
            saving: rule.saving,
            error: rule.error,
            ...(rule.saveError === undefined ? {} : { saveError: rule.saveError }),
            bytes: rule.bytes,
            maximumBytes: rule.maxBytes,
            ...(unavailable === undefined
                ? {}
                : {
                      saveDisabled: true,
                      saveDisabledReason: unavailable,
                  }),
        })),
    };
}
