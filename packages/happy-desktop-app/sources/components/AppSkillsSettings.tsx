import { useSyncExternalStore } from "react";
import {
    happyAgentSkillsCatalogStoreNoop,
    type HappyAgentSkillsCatalogStatus,
    type HappyAgentSkillsCatalogStore,
} from "happy-desktop-state";
import { HappyAgentSkillsSettings, type HappyAgentSkillsSettingsState } from "happy-desktop-ui";

/**
 * Settings › Skills for one Happy Agent. Subscribes while the category is open
 * so Master skills (`~/.agents/skills`), per-CLI skills, and CLI-to-CLI skill
 * syncing stay current live.
 */
export function AppSkillsSettings(props: {
    readonly skillsCatalog?: HappyAgentSkillsCatalogStore;
    readonly unavailable?: string;
    online(): boolean;
}) {
    const store = props.skillsCatalog ?? happyAgentSkillsCatalogStoreNoop;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);

    return (
        <HappyAgentSkillsSettings
            folderMutating={snapshot.folderMutating}
            onScopeCliSyncChange={(scopeId, syncAcrossClis) => {
                if (props.online()) store.scopeCliSyncUpdate(scopeId, syncAcrossClis);
            }}
            onScopeSelect={(scopeId) => store.scopeSelect(scopeId)}
            onSkillCliSyncChange={(key, syncedAcrossClis) => {
                if (props.online()) store.skillCliSyncUpdate(key, syncedAcrossClis);
            }}
            onSkillEnabledChange={(key, enabled) => {
                if (props.online()) store.skillEnabledUpdate(key, enabled);
            }}
            onSkillFolderAdd={(path) => {
                if (props.online()) store.skillFolderAdd(path);
            }}
            onSkillFolderRemove={(path) => {
                if (props.online()) store.skillFolderRemove(path);
            }}
            onSkillPreviewClose={() => store.skillPreviewClose()}
            onSkillPreviewOpen={(key) => store.skillPreviewOpen(key)}
            savingKeys={snapshot.savingKeys}
            selectedScopeId={snapshot.selectedScopeId}
            state={projectSkillsState(snapshot.status)}
            syncingScopeIds={snapshot.syncingScopeIds}
            syncingSkillKeys={snapshot.syncingSkillKeys}
            {...(snapshot.mutationError === undefined
                ? {}
                : { mutationError: snapshot.mutationError })}
            {...(snapshot.preview === undefined ? {} : { preview: snapshot.preview })}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

function projectSkillsState(status: HappyAgentSkillsCatalogStatus): HappyAgentSkillsSettingsState {
    if (status.kind !== "ready") return status;
    return {
        kind: "ready",
        scopes: status.scopes,
        cliSyncSupported: status.cliSyncSupported,
        skills: status.skills,
        folders: status.folders,
        foldersEditable: status.foldersEditable,
    };
}
