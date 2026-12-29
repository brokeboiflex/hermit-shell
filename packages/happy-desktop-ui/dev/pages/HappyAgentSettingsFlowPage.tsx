import type { ReactNode } from "react";
import { useTheme } from "shadcn-theme-provider";
import {
    GptLiveSettings,
    GptLiveVoiceSettings,
    HappyAgentConnectionSettingsSection,
    HappyAgentConfigImportsSettings,
    HappyAgentDebugLogPanel,
    HappyAgentDebugSettings,
    HappyAgentExperimentalSettings,
    HappyAgentFileTierSettings,
    HappyAgentGeneralSettings,
    HappyAgentMobileSettings,
    HappyAgentProfileSettings,
    HappyAgentProfilerSettings,
    HappyAgentProviderSettings,
    HappyAgentRulesSettings,
    HappyAgentSecretSettings,
    HappyAgentSettingsShell,
    HappyAgentSkillsSettings,
    HappyAgentStateSettings,
    HappyAgentSurfaceSettings,
    HappyAgentUsageSettings,
    type HappyAgentSettingsCategory,
} from "../../src";
import { themePaletteOf } from "../../src/themes";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    configImportsReady,
    fileTierRows,
    providers,
    rulesDocuments,
    secrets,
    settingsDefaultModel,
    settingsMenus,
    skillsCatalogFolders,
    skillsCatalogItems,
    skillsCatalogScopes,
    usageAccounts,
    usageHistoryRecent,
    usageHistoryYear,
    usageNow,
    voiceController,
    voiceControllerMenus,
} from "./happyAgentSettingsFixtures";
import { direct } from "./mobilePairingFixtures";
import { directSectionSpecimen } from "./mobilePairingSpecimens";

/** The component plan this page documents. */
export const componentNumber = "P-012f";

/** Every category the settings window lists, in the app's order. */
const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General" },
    { icon: "users", id: "account", label: "Account" },
    { icon: "bell", id: "sharing", label: "Notifications" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access" },
    { icon: "link", id: "devices", label: "Devices" },
    { icon: "call", id: "voice", label: "Voice" },
    { group: "Agents", icon: "doc", id: "rules", label: "Rules" },
    { group: "Agents", icon: "spark", id: "skills", label: "Skills" },
    { group: "Agents", icon: "import", id: "imports", label: "Imported settings" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference" },
    { group: "Agents", icon: "zap", id: "usage", label: "Usage" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets" },
    { group: "Advanced", icon: "file-diff", id: "file-tiers", label: "File tiers" },
    { group: "Advanced", icon: "zap", id: "experimental", label: "Experimental" },
    { group: "Advanced", icon: "code", id: "debug", label: "Dev tools" },
];

/** The app's category descriptions, keyed like the categories. */
const descriptions: Record<string, string> = {
    experimental: "Features still being built",
    voice: "Voice calls, controller and prompt",
    debug: "Live state, debuggers and renderer profiles",
    general: "Appearance, behavior and new-session defaults",
    sharing: "Which of other people’s docs, lists and calendars come to you",
    "mobile-access": "Use Hermit on your phone with this computer",
    devices: "This computer and the ones linked with it",
    account: "Your name, email and photo",
    "file-tiers": "Which changed files are listed apart",
    rules: "Master instructions, security policy, and per-harness rule files",
    skills: "Master global skills and per-CLI skills",
    imports: "MCP servers, instructions and skills from other coding agents",
    secrets: "Environment variables for agents",
    providers: "The models agents run on, and the accounts behind them",
    usage: "What each provider account has spent",
};

const noop = () => undefined;
const diagnosticsPath = () =>
    Promise.resolve("~/Library/Application Support/Happy/desktop/diagnostics/raw-state.txt");
const WINDOW = { width: 1100, height: 760 } as const;

/** One settings category in the settings window, at the review window size. */
function Screen(props: { number: string; screen: string; id: string; children: ReactNode }) {
    const category = categories.find((entry) => entry.id === props.id)!;
    return (
        <FullScreenSpecimen
            detail={descriptions[props.id] ?? ""}
            label={`Settings — ${category.label}`}
            number={props.number}
            screen={props.screen}
            window={WINDOW}
        >
            <HappyAgentSettingsShell
                activeCategoryId={props.id}
                categories={categories}
                description={descriptions[props.id]}
                onCategorySelect={noop}
                onClose={noop}
                title={category.label}
            >
                {props.children}
            </HappyAgentSettingsShell>
        </FullScreenSpecimen>
    );
}

function General(props: { pickerOpen?: boolean }) {
    // Drives the Blueprint's own ThemeProvider, so Mode and Theme can be tried here.
    const theme = useTheme();
    return (
        <HappyAgentGeneralSettings
            agent={{
                availableVersion: "0.3.1",
                installedVersion: "0.3.0",
                managed: true,
                message: "Hermit Agent 0.3.1 is ready to install.",
                operation: "idle",
                readyVersion: "0.3.1",
                runningVersion: "0.3.0",
                runtime: "ready",
                updateAvailable: true,
                versions: [
                    { downloaded: true, prerelease: false, version: "0.3.1" },
                    { downloaded: false, prerelease: true, version: "0.3.1-rc.2" },
                    { downloaded: true, prerelease: false, version: "0.3.0" },
                ],
            }}
            appearance={theme.mode}
            defaultAccessMenus={settingsMenus("claude", "anthropic/opus-5-5")}
            {...settingsDefaultModel(props.pickerOpen === true)}
            onAppearanceChange={theme.setMode}
            onPaletteChange={theme.setPalette}
            palette={themePaletteOf(theme.palette)}
            statusBar={{
                themeShown: true,
                keepAwakeShown: false,
                onThemeShownChange: noop,
                onKeepAwakeShownChange: noop,
            }}
            keepAwake="agent"
            onKeepAwakeChange={noop}
            completionSound="focused"
            onCompletionSoundChange={noop}
            onAgentCheck={noop}
            onAgentRestart={noop}
            onAgentUpgrade={noop}
            onAgentVersionSelect={noop}
            onPreviewUpdatesChange={noop}
            previewUpdatesEnabled={false}
            onUsageAnalyticsChange={noop}
            usageAnalyticsEnabled
            onDefaultEffortChange={noop}
            onPermissionModeChange={noop}
            newSessionStart="default"
            onNewSessionStartChange={noop}
            onScrollbarVisibilityChange={noop}
            onLinkOpenPlacementChange={noop}
            linkOpenPlacement="panel"
            onTitleShimmerChange={noop}
            onProjectsHiddenChange={noop}
            projectsHidden={false}
            scrollbarVisibility="automatic"
            avatarsAnimated={false}
            onAvatarsAnimatedChange={noop}
            chatWallpaper="none"
            chatWallpaperSync
            onChatWallpaperSyncChange={noop}
            onChatWallpaperChange={noop}
            titleShimmerEnabled
        />
    );
}

/**
 * Scrolls the settings body that holds the open default model picker so its
 * trigger sits in the middle of the window, with the menu beside it. The
 * General page has one model control, the default model's.
 */
function scrollToOpenPicker(node: HTMLDivElement | null) {
    const trigger = node?.querySelector<HTMLElement>(
        '[data-happy-desktop-ui="composer-model-control-trigger"]',
    );
    const body = trigger?.closest<HTMLElement>("[data-scrollbar-viewport]");
    if (!trigger || !body) return;
    const offset = trigger.getBoundingClientRect().top - body.getBoundingClientRect().top;
    body.scrollTop += offset - body.clientHeight / 2;
}

export function HappyAgentSettingsFlowPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Every settings category once, in the order the window lists them, at one review window size."
            title="Hermit Agent settings flow"
            width={WINDOW.width + 96}
        >
            <Screen id="general" number="01" screen="01-general">
                <General />
            </Screen>
            <Screen id="general" number="01b" screen="01b-general-new-sessions">
                <div ref={scrollToOpenPicker} style={{ display: "contents" }}>
                    <General />
                </div>
            </Screen>
            <Screen id="general" number="02" screen="02-general-model-picker">
                {/* The default model row is far below the window's first screenful,
                    so its open picker would hang outside this specimen: the
                    settings body starts scrolled to it. */}
                <div ref={scrollToOpenPicker} style={{ display: "contents" }}>
                    <General pickerOpen />
                </div>
            </Screen>
            <Screen id="sharing" number="03" screen="03-sharing">
                <HappyAgentConnectionSettingsSection connectionLabel="This Mac">
                    <HappyAgentSurfaceSettings
                        autoJoinEnabled
                        connectionLabel="This Mac"
                        onAutoJoinChange={noop}
                        status="ready"
                    />
                </HappyAgentConnectionSettingsSection>
                <HappyAgentConnectionSettingsSection connectionLabel="Design team">
                    <HappyAgentSurfaceSettings
                        autoJoinEnabled={false}
                        connectionLabel="Design team"
                        onAutoJoinChange={noop}
                        status="ready"
                    />
                </HappyAgentConnectionSettingsSection>
            </Screen>
            <Screen id="account" number="04" screen="04-account">
                <HappyAgentProfileSettings
                    email="steve@korshakov.com"
                    name="Steve Korshakov"
                    onEmailChange={noop}
                    onNameChange={noop}
                    onPhotoChoose={noop}
                    onPhotoCropCancel={noop}
                    onPhotoCropConfirm={noop}
                    onPhotoRemove={noop}
                    onRevert={noop}
                    onSave={noop}
                />
            </Screen>
            <Screen id="file-tiers" number="05" screen="05-file-tiers">
                <HappyAgentFileTierSettings
                    onTierAdd={noop}
                    onTierMove={noop}
                    onTierNameChange={noop}
                    onTierPatternsChange={noop}
                    onTierRemove={noop}
                    tiers={fileTierRows}
                />
            </Screen>
            <Screen id="rules" number="06a" screen="06a-rules">
                <HappyAgentRulesSettings
                    importedInstructions={{
                        summary: "Hermit also imports ~/.claude/CLAUDE.md from Claude Code.",
                        onOpenImports: noop,
                    }}
                    onRuleChange={noop}
                    onRuleRevert={noop}
                    onRuleSave={noop}
                    onRuleSelect={noop}
                    selectedRuleId="master"
                    state={{ kind: "ready", rules: rulesDocuments }}
                />
            </Screen>
            <Screen id="skills" number="06b" screen="06b-skills">
                <HappyAgentSkillsSettings
                    onScopeCliSyncChange={noop}
                    onScopeSelect={noop}
                    onSkillCliSyncChange={noop}
                    onSkillEnabledChange={noop}
                    onSkillFolderAdd={noop}
                    onSkillFolderRemove={noop}
                    onSkillPreviewClose={noop}
                    onSkillPreviewOpen={noop}
                    selectedScopeId="master"
                    state={{
                        kind: "ready",
                        scopes: skillsCatalogScopes,
                        cliSyncSupported: true,
                        skills: skillsCatalogItems,
                        folders: skillsCatalogFolders,
                        foldersEditable: true,
                    }}
                />
            </Screen>
            <Screen id="skills" number="06b2" screen="06b2-skills-cli">
                <HappyAgentSkillsSettings
                    onScopeCliSyncChange={noop}
                    onScopeSelect={noop}
                    onSkillCliSyncChange={noop}
                    onSkillEnabledChange={noop}
                    onSkillFolderAdd={noop}
                    onSkillFolderRemove={noop}
                    onSkillPreviewClose={noop}
                    onSkillPreviewOpen={noop}
                    selectedScopeId="claude_code"
                    state={{
                        kind: "ready",
                        scopes: skillsCatalogScopes,
                        cliSyncSupported: true,
                        skills: skillsCatalogItems,
                        folders: skillsCatalogFolders,
                        foldersEditable: true,
                    }}
                />
            </Screen>
            <Screen id="imports" number="06c" screen="06c-imports">
                <HappyAgentConfigImportsSettings
                    controlsSupported
                    imports={configImportsReady}
                    now={usageNow}
                    onInstructionsSourceChange={noop}
                    onSourceEnabledChange={noop}
                    onSync={noop}
                />
            </Screen>
            <Screen id="secrets" number="07" screen="07-secrets">
                <HappyAgentSecretSettings
                    onSecretCreate={() => Promise.resolve()}
                    secrets={secrets}
                />
            </Screen>
            <Screen id="providers" number="08" screen="08-providers">
                <HappyAgentProviderSettings
                    onModelEnabledChange={noop}
                    onProviderEnabledChange={noop}
                    providers={providers}
                />
            </Screen>
            <Screen id="providers" number="08b" screen="08b-providers-cli">
                <HappyAgentProviderSettings
                    initialRuntimeId="codex_cli"
                    onModelEnabledChange={noop}
                    onProviderEnabledChange={noop}
                    providers={providers}
                />
            </Screen>
            <Screen id="usage" number="09" screen="09-usage">
                <HappyAgentUsageSettings
                    currentTime={usageNow}
                    history={usageHistoryYear}
                    providers={usageAccounts}
                />
            </Screen>
            <Screen id="usage" number="09b" screen="09b-usage-recent">
                <HappyAgentUsageSettings
                    currentTime={usageNow}
                    history={usageHistoryRecent}
                    providers={usageAccounts}
                />
            </Screen>
            <Screen id="usage" number="09c" screen="09c-usage-no-history">
                <HappyAgentUsageSettings currentTime={usageNow} providers={usageAccounts} />
            </Screen>
            <Screen id="voice" number="10" screen="10-voice">
                <GptLiveSettings
                    accountId="subscription"
                    accounts={[
                        {
                            id: "subscription",
                            label: "Codex subscription",
                            providerId: "codex",
                            kind: "subscription",
                        },
                        { id: "api", label: "OpenAI API", providerId: "openai", kind: "api" },
                    ]}
                    accountsVisible
                    enabled
                    onAccountSelect={noop}
                    onEnabledChange={noop}
                />
                <GptLiveVoiceSettings
                    controller={voiceController}
                    controllerMenus={voiceControllerMenus}
                    fastMode={false}
                    onControllerEffortChange={noop}
                    onFastModeChange={noop}
                    onPromptCancel={noop}
                    onPromptChange={noop}
                    onPromptDefaultCopy={noop}
                    onPromptReset={noop}
                    onPromptSave={noop}
                    prompt={
                        "You are Hermit's voice. Answer what the window already shows.\nHand anything that needs work to the controller."
                    }
                    promptCustom={false}
                    promptEditing={false}
                />
            </Screen>
            <Screen id="mobile-access" number="11" screen="11-mobile-access">
                <HappyAgentMobileSettings
                    configured
                    direct={directSectionSpecimen(direct.paired)}
                    onDisconnect={noop}
                    onPairingOptionsOpen={noop}
                    status="connected"
                />
            </Screen>
            <Screen id="mobile-access" number="12" screen="12-mobile-access-unlinked">
                <HappyAgentMobileSettings
                    configured={false}
                    direct={directSectionSpecimen(direct.closed)}
                    onDisconnect={noop}
                    onPairingOptionsOpen={noop}
                    status="disconnected"
                />
            </Screen>
            <Screen id="mobile-access" number="15" screen="15-mobile-access-pairing-off">
                <HappyAgentMobileSettings
                    configured={false}
                    onDisconnect={noop}
                    onPairingOptionsOpen={noop}
                    pairingOff
                    status="disabled"
                />
            </Screen>
            <Screen id="experimental" number="13" screen="13-experimental">
                <HappyAgentExperimentalSettings
                    features={[
                        { id: "inbox", label: "Inbox", enabled: true },
                        { id: "voice", label: "Voice calls", enabled: false },
                    ]}
                    onFeatureChange={noop}
                />
            </Screen>
            <Screen id="debug" number="14" screen="14-dev-tools">
                <HappyAgentStateSettings
                    onPathWrite={diagnosticsPath}
                    documents={[
                        {
                            description: "The model catalog and what a new session starts on",
                            id: "models",
                            label: "Models",
                            value: '{\n  "type": "ready"\n}',
                        },
                        {
                            description: "Desktop appearance mode",
                            id: "appearance",
                            label: "Appearance",
                            value: '{\n  "mode": "system"\n}',
                        },
                    ]}
                />
                <HappyAgentDebugLogPanel
                    onPathWrite={diagnosticsPath}
                    discardedEntries={0}
                    entries={[
                        {
                            detail: '{\n  "previous": "reconnecting",\n  "next": "live"\n}',
                            id: 1,
                            level: "info",
                            message: "Connection state changed: reconnecting → live",
                            occurredAt: 1_700_000_000_000,
                            source: "connection",
                        },
                    ]}
                />
                <HappyAgentDebugSettings
                    daemon={{ status: "running", url: "ws://127.0.0.1:62701/happy-agent" }}
                    daemonConnected
                    main={{ status: "stopped" }}
                    onAllStart={noop}
                    onAllStop={noop}
                    onDaemonStart={noop}
                    onDaemonStop={noop}
                    onMainStart={noop}
                    onMainStop={noop}
                    onRendererStart={noop}
                    onRendererStop={noop}
                    renderer={{ status: "stopped" }}
                    supported
                />
                <HappyAgentProfilerSettings
                    capabilities={{
                        liveDebuggerAttach: true,
                        nativeTrace: true,
                        processMetrics: true,
                        reactAttribution: true,
                        reactDevtoolsProfiling: true,
                        rendererMetrics: true,
                    }}
                    onStart={noop}
                    onStop={noop}
                    status="stopped"
                    supported
                />
            </Screen>
        </ComponentPage>
    );
}
