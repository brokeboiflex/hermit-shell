import { useSyncExternalStore } from "react";
import {
    happyAgentConfigImportsStoreNoop,
    type HappyAgentClockStore,
    type HappyAgentConfigImportsStatus,
    type HappyAgentConfigImportsStore,
} from "happy-desktop-state";
import {
    HappyAgentConfigImportsSettings,
    type HappyAgentConfigImportsSettingsState,
} from "happy-desktop-ui";

const noSubscribe = () => () => undefined;
const clockStopped = () => 0;

/**
 * Settings › Imported settings for one Happy Agent. Its subscription to that
 * Happy Agent's imports reads them afresh as the category opens; the window
 * follows them as well, for its apply-error toast, so `config.updated` is
 * followed either way. It owns its own clock, for "Last synced 5 minutes ago".
 */
export function AppConfigImportsSettings(props: {
    /** Absent while there is no Happy Agent to ask. */
    readonly configImports?: HappyAgentConfigImportsStore;
    /** Absent while there is no Happy Agent, when nothing shown is timed. */
    readonly clock?: HappyAgentClockStore;
    readonly unavailable?: string;
    online(): boolean;
}) {
    const store = props.configImports ?? happyAgentConfigImportsStoreNoop;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const now = useSyncExternalStore(
        props.clock?.subscribe ?? noSubscribe,
        props.clock?.get ?? clockStopped,
        props.clock?.get ?? clockStopped,
    );
    return (
        <HappyAgentConfigImportsSettings
            controlsSupported={snapshot.controlsSupported}
            imports={appConfigImportsProject(snapshot.status)}
            now={now}
            onInstructionsSourceChange={(source) => {
                if (props.online()) store.instructionsSourceUpdate(source);
            }}
            onSourceEnabledChange={(source, enabled) => {
                if (props.online()) store.sourceEnabledUpdate(source, enabled);
            }}
            onSync={() => {
                if (props.online()) store.importsSync();
            }}
            saving={snapshot.saving}
            syncing={snapshot.syncing}
            {...(snapshot.saveError ? { saveError: snapshot.saveError.message } : {})}
            {...(snapshot.syncError ? { syncError: snapshot.syncError.message } : {})}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

/** The Happy Agent's import status as the page shows it. */
function appConfigImportsProject(
    status: HappyAgentConfigImportsStatus,
): HappyAgentConfigImportsSettingsState {
    if (status.kind !== "ready") return status;
    const { imports } = status;
    return {
        kind: "ready",
        ...(imports.syncedAt === undefined ? {} : { syncedAt: imports.syncedAt }),
        ...(imports.applyError === null ? {} : { applyError: imports.applyError }),
        instructionsSource: imports.instructionsSource,
        sources: imports.sources.map((source) => ({
            source: source.source,
            label: source.label,
            found: source.found,
            enabled: source.enabled,
            mcpServers: source.mcpServers,
            instructions: source.instructions,
            instructionsFile: source.instructionsFile,
            skills: source.skills,
            ...(source.skillsImported === undefined
                ? {}
                : { skillsImported: source.skillsImported }),
            skipped: source.skipped,
            ...(source.error === null ? {} : { error: source.error }),
        })),
    };
}
