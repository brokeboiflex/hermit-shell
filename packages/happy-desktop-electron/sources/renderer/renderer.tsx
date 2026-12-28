import { useSyncExternalStore, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider, useTheme, type ThemeMode } from "shadcn-theme-provider";
import { RouterProvider } from "@tanstack/react-router";
import {
    DesktopStartupScreen,
    appMobileRelayFromLink,
    appMobileRelayFromOnboarding,
    useAppMobilePairingOptions,
    happyAgentHistoryCreate,
    happyAgentWelcomeSlides,
    happyAgentRouterConversationOpen,
    happyAgentRouterGroupOpen,
    happyAgentRouterGroupForget,
    happyAgentRouterHappyLinkOpen,
    happyAgentRouterSettingsOpen,
    happyAgentRouterSettingsVisible,
    happyAgentRouterSubtasksForget,
    happyAgentRouterCreate,
    happyAgentRouterConnectionChanged,
    reactFrameSubscribe,
    chatWallpaperImageShrink,
    type AppHappyAgentDaemonStore,
    type AppHappyAgentUpdateStore,
    type AppHappyAgentReleaseNotesStore,
    type AppHappyAgentUpdate,
    type AppHappyAgentDebugStore,
    type AppHappyAgentProfilerStore,
    type HappyAgentRouter,
} from "happy-desktop-app";
import {
    HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
    appearanceStoreCreate,
    appearanceStoreOwnedCreate,
    chatWallpaperSyncCreate,
    CHAT_WALLPAPER_SYNCED_IMAGE_MAX_LENGTH,
    type ChatWallpaperSync,
    keepAwakeStoreOwnedCreate,
    type KeepAwakeStore,
    commandPaletteStoreCreate,
    experimentsStoreCreate,
    mobilePairingMethodDefault,
    mobilePairingMethodStoreCreate,
    projectsVisibilityStoreOwnedCreate,
    happyAgentSidebarPinsStoreOwnedCreate,
    statusBarStoreCreate,
    usageDisplayStoreCreate,
    usageDisplayStoreNoop,
    gptLiveStoreCreate,
    gptLiveExperimentsConnect,
    titleShimmerStoreOwnedCreate,
    welcomeStoreCreate,
    happyAgentNavigationOrderStoreCreate,
    happyAgentSidebarCollapseStoreCreate,
    happyAgentSidebarVisibilityStoreCreate,
    happyAgentSettingsStoreOwnedCreate,
    happyAgentAttentionConnection,
    happyAgentAttentionStoreOwnedCreate,
    happyAgentClockStoreCreate,
    happyLinkInboxStoreCreate,
    parseHappyUrl,
    serverSessionsStoreCreate,
    serverSourceHostCreate,
    happyAgentMobileConnectorStoreUnfollowed,
    type AppearanceStore,
    type HappyAgentClockStore,
    type HappyLinkInboxStore,
    type HappyAgentAttentionStore,
    type HappyAgentCompletionSound,
    type CommandPaletteStore,
    type ExperimentsStore,
    type MobilePairingMethodStore,
    type ProjectsVisibilityStore,
    type HappyAgentSidebarPinsStore,
    type StatusBarStore,
    type UsageDisplayStore,
    type UsageAnalyticsStore,
    type GptLiveStore,
    type WelcomeStore,
    type HappyAgentNavigationOrderStore,
    type HappyAgentSidebarCollapseStore,
    type HappyAgentSidebarVisibilityStore,
    type HappyAgentSettingsStore,
    type TitleShimmerStore,
    type HappyAgentWindowStore,
    type HappyAgentModelPreferencePersistence,
    type HappyAgentSessionId,
} from "happy-desktop-state";
import {
    CodeHighlightWorkers,
    LocalOnboardingScreen,
    localOnboardingStage,
    type OnboardingStage,
    SetupHandoff,
    SetupPage,
    ThemeScope,
    UsageMeasureContext,
    themeOptions,
    Toasts,
    toastDismiss,
    happyAgentConfigImportsApplyErrorToastShow,
    WelcomeScreen,
    ZoomIndicator,
    ConnectionShell,
    HappyLinkNoticeDialog,
    ConnectionSurface,
    happyAgentSurfaceBackdropsPreload,
    type BrowserContentRenderer,
    type HtmlPreviewRenderer,
    type LivePerformanceStore,
    type MediaWindowOpener,
    type MenuItem,
} from "happy-desktop-ui";
import {
    happyArtifactPartition,
    happyHtmlPreviewPartition,
    mediaPreviewView,
    type DesktopConfig,
    type DesktopGuestKeyEvent,
    type DesktopRuntimeSnapshot,
    type DesktopUpdateSnapshot,
    type HappyDesktopBridge,
} from "../shared/desktopContract";
import { desktopStartRequestFromValues, desktopStartupValues } from "./desktopStartupModel";
import { dockUnreadPublish, happyAgentEntryUnreadCount } from "./dockUnread";
import { appHooksPublish, type AppHooksPublisher } from "./appHooks";
import { happyAgentListedConversations } from "./happyAgentListed";
import { completionChimePlay, completionChimeWanted } from "./completionChime";
import { desktopAttentionPersistence } from "./desktopAttention";
import { happyAgentDirectoryAgentWorking, keepAwakePublish } from "./keepAwake";
import { desktopRuntimeStoreCreate, type DesktopRuntimeStore } from "./runtimeStore";
import {
    localOnboardingReachedStage,
    localOnboardingStoreCreate,
    localOnboardingView,
    type LocalOnboardingStore,
    type LocalOnboardingViewSnapshot,
} from "./localOnboardingStore";
import {
    LOCAL_HAPPY_AGENT_ID,
    happyAgentDirectoryStoreCreate,
    type HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";
import { happyAgentDirectoryLinkTarget } from "./happyAgentDirectoryLinkTarget";
import { happyShareLinkClicksRoute } from "./happyShareLinkClicks";
import { startupValuesStoreCreate, type StartupValuesStore } from "./startupValuesStore";
import { browserDevBridgeCreate } from "./browserDevBridge";
import { localWebBuild } from "./localWebBuild";
import {
    localWebUpdateStoreCreate,
    type LocalWebUpdateSnapshot,
    type LocalWebUpdateStore,
} from "./localWebUpdateStore";
import { surfaceWindowStateStoreCreate, windowStateStoreCreate } from "./windowStateStore";
import { DesktopBrowserView } from "./desktopBrowserView";
import { DesktopHtmlPreviewView } from "./desktopHtmlPreviewView";
import { desktopPreferencesCreate } from "./desktopPreferences";
import { desktopHistoryPersistence } from "./desktopHistory";
import { desktopConnectionUiCreate, type DesktopConnectionUi } from "./desktopConnectionUi";
import { desktopConnectionPreferencesCreate } from "./desktopConnectionPreferences";
import { desktopModelPreferencesCreate } from "./desktopModelPreferences";
import { desktopDebugStoreCreate } from "./desktopDebugStore";
import { desktopRowHeightCheckInstall } from "./desktopRowHeightCheck";
import { desktopProfilerStoreCreate } from "./desktopProfilerStore";
import { desktopMetricsStoreCreate } from "./desktopMetricsStore";
import { desktopDaemonStoreCreate } from "./desktopDaemonStore";
import { desktopAgentReleaseNotesStoreCreate } from "./desktopAgentReleaseNotesStore";
import { desktopExperimentsPersistence } from "./desktopExperiments";
import {
    desktopProjectsVisibilityPersistence,
    desktopProjectsVisibilityLegacyConsume,
} from "./desktopProjectsVisibility";
import { desktopSidebarPinsPersistence } from "./desktopSidebarPins";
import { desktopStatusBarPersistence } from "./desktopStatusBar";
import { desktopUsageDisplayPersistence } from "./desktopUsageDisplay";
import { desktopAvatarsAnimated } from "./desktopAvatarsAnimated";
import { desktopChatWallpaper } from "./desktopChatWallpaper";
import { desktopPowerSavingCreate, type DesktopPowerSaving } from "./desktopPowerSaving";
import { desktopGptLivePersistence } from "./desktopGptLive";
import { desktopGptLiveRuntimeCreate } from "./desktopGptLiveRuntime";
import { desktopWelcomePersistence } from "./desktopWelcome";
import { desktopNavigationOrderPersistence } from "./desktopNavigationOrder";
import { desktopSidebarCollapsePersistence } from "./desktopSidebarCollapse";
import { DesktopBootGate, desktopBootSkip } from "./DesktopBootGate";
import { desktopAnalyticsCreate, desktopOs } from "./desktopAnalytics";
import { desktopAgentUpdateStoreCreate } from "./desktopAgentUpdateStore";
import {
    DesktopAgentBrokenGate,
    desktopAgentBrokenStoreCreate,
    type DesktopAgentBrokenStore,
} from "./desktopAgentBroken";
import {
    DesktopMediaPreviewWindow,
    desktopMediaPreviewEscapeBind,
    desktopMediaPreviewStoreCreate,
} from "./desktopMediaPreview";

/**
 * Hands one workspace file to the shell to show in a window of its own. The
 * shell decides whether the address is one of its Happy Agents' and refuses otherwise,
 * so a failure here is reported rather than retried against another route.
 */
function desktopMediaWindowOpen(bridge: HappyDesktopBridge): MediaWindowOpener {
    return (request) => {
        void bridge.mediaPreviewOpen(request.url).catch((error: unknown) => {
            console.error("Could not open the file in its own window.", error);
        });
    };
}

declare const __HAPPY_RENDERER_VERSION__: string;

const DESKTOP_OS_NAMES = { linux: "Linux", mac: "macOS", win: "Windows" } as const;

/** What a bug report says about this window: the renderer's version and the OS it runs on. */
function desktopBugReportHost(bridge: HappyDesktopBridge): {
    readonly desktopVersion: string;
    readonly os: string;
} {
    const os = DESKTOP_OS_NAMES[desktopOs()];
    const osVersion = bridge.system?.osVersion;
    return {
        desktopVersion: __HAPPY_RENDERER_VERSION__,
        os: osVersion ? `${os} ${osVersion}` : os,
    };
}

/**
 * Opens one HTTPS address in the machine's own browser.
 *
 * The shell routes every `window.open` from this window into an embedded
 * browser tab, which needs a workspace behind it; a page reached from
 * somewhere with no workspace — the surface a new bot is made on — has
 * nowhere to open. The shell's door to the machine's browser accepts only
 * HTTPS, so anything else is refused here rather than sent somewhere else.
 */
function desktopExternalLinkOpen(bridge: HappyDesktopBridge): (url: string) => void {
    return (url) => {
        let parsed: URL;
        try {
            parsed = new URL(url);
        } catch {
            return;
        }
        if (parsed.protocol !== "https:") return;
        void bridge.externalUrlOpen(parsed.href).catch((error: unknown) => {
            console.error("Could not open the link in the browser.", error);
        });
    };
}

const desktopBrowserContentRender: BrowserContentRenderer = (props) => (
    <DesktopBrowserView {...props} />
);

const desktopHtmlPreviewRender: HtmlPreviewRenderer = (props) => (
    <DesktopHtmlPreviewView
        {...props}
        canvas="paper"
        partition={happyHtmlPreviewPartition}
        popups={false}
    />
);

const desktopArtifactPageRender: HtmlPreviewRenderer = (props) => (
    <DesktopHtmlPreviewView {...props} canvas="none" partition={happyArtifactPartition} popups />
);

function desktopAction(operation: Promise<void>): void {
    void operation.catch(() => undefined);
}

const COMPLETION_SOUND_MENU_PREFIX = "completion-sound:";
const COMPLETION_SOUND_CHOICES: readonly {
    readonly sound: HappyAgentCompletionSound;
    readonly label: string;
}[] = [
    { sound: "always", label: "Always" },
    { sound: "focused", label: "When focused" },
    { sound: "never", label: "Never" },
];

/** A connection tile's menu: when that connection chimes, with the current choice checked. */
function completionSoundMenuItems(current: HappyAgentCompletionSound): MenuItem[] {
    return [
        { kind: "label", label: "Completion sound" },
        ...COMPLETION_SOUND_CHOICES.map(
            ({ sound, label }): MenuItem => ({
                kind: "item",
                id: `${COMPLETION_SOUND_MENU_PREFIX}${sound}`,
                label,
                ...(sound === current ? { icon: "check" as const } : {}),
            }),
        ),
    ];
}

function completionSoundOf(actionId: string): HappyAgentCompletionSound | undefined {
    return COMPLETION_SOUND_CHOICES.find(
        ({ sound }) => actionId === `${COMPLETION_SOUND_MENU_PREFIX}${sound}`,
    )?.sound;
}

/**
 * Publishes the ThemeProvider's mode to Chromium as its colour scheme source.
 * Electron applies it process-wide, which is the boundary shared by browser
 * guests, HTML previews, and the separate media-preview window. A ref callback
 * on the root scope: React calls it on mount and again whenever the mode it
 * closes over changes, and only a changed mode crosses to the shell.
 */
let nativeAppearancePublished: ThemeMode | undefined;
function nativeAppearancePublish(bridge: HappyDesktopBridge, mode: ThemeMode) {
    return () => {
        if (mode === nativeAppearancePublished) return;
        nativeAppearancePublished = mode;
        bridge.appearanceSet(mode);
    };
}

interface WorkspaceUpdate {
    readonly action: "install" | "refresh";
    readonly snapshot: AppHappyAgentUpdate;
}

function workspaceUpdate(
    native: DesktopUpdateSnapshot,
    hosted: LocalWebUpdateSnapshot,
): WorkspaceUpdate | undefined {
    if (
        native.status === "available" ||
        native.status === "downloading" ||
        native.status === "downloaded"
    )
        return {
            action: "install",
            snapshot: {
                action: "restart",
                ...(native.availableVersion ? { version: native.availableVersion } : {}),
                ...(native.message ? { detail: native.message } : {}),
                status: native.status,
            },
        };
    if (hosted.status !== "available") return undefined;
    const version =
        hosted.version !== localWebBuild?.version
            ? hosted.version
            : `build ${hosted.buildId.slice(0, 7)}`;
    return {
        action: "refresh",
        snapshot: { action: "refresh", status: "downloaded", version },
    };
}

function ChoosingScreen(props: {
    bridge: HappyDesktopBridge;
    update: DesktopUpdateSnapshot;
    values: StartupValuesStore;
}) {
    const values = useSyncExternalStore(props.values.subscribe, props.values.get, props.values.get);
    return (
        <DesktopStartupScreen
            onChange={props.values.change}
            onInstallUpdate={() => desktopAction(props.bridge.updateInstall())}
            onSubmit={() =>
                desktopAction(props.bridge.runtimeStart(desktopStartRequestFromValues(values)))
            }
            phase="choosing"
            update={props.update}
            values={values}
        />
    );
}

/**
 * Mounts the local workspace under its router once a connection exists. The
 * router owns which conversation is open, so the stores of a new connection are
 * handed to it as route context rather than as props to a screen.
 */
/**
 * Renders the whole desktop tree under the ThemeProvider (shadcn-theme-provider),
 * which owns light, dark or system and the colour palette and puts `.dark` on
 * `<html>`, and in the window's other appearance settings. The store outlives
 * every daemon connection and every startup phase, so the startup screens and
 * the workspace are one themed subtree rather than two.
 */
function DesktopAppearance(props: {
    appearance: AppearanceStore;
    /** The window's bridge, which hears the mode; absent in a window that may not set it. */
    bridge?: HappyDesktopBridge;
    /** The machine's power saving, which holds animated avatars still while it lasts. */
    powerSaving?: DesktopPowerSaving;
    usageDisplay?: UsageDisplayStore;
    children: ReactNode;
}) {
    return (
        <ThemeProvider {...themeOptions}>
            <DesktopAppearanceScope {...props} />
        </ThemeProvider>
    );
}

function DesktopAppearanceScope(props: {
    appearance: AppearanceStore;
    bridge?: HappyDesktopBridge;
    powerSaving?: DesktopPowerSaving;
    usageDisplay?: UsageDisplayStore;
    children: ReactNode;
}) {
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    const powerSaving = useSyncExternalStore(
        props.powerSaving?.subscribe ?? powerSavingNever.subscribe,
        props.powerSaving?.get ?? powerSavingNever.get,
        props.powerSaving?.get ?? powerSavingNever.get,
    );
    const usageDisplay = props.usageDisplay ?? usageDisplayStoreNoop;
    const usageMeasure = useSyncExternalStore(
        usageDisplay.subscribe,
        () => usageDisplay.get().measure,
        () => usageDisplay.get().measure,
    );
    const theme = useTheme();
    return (
        <ThemeScope
            avatarsAnimated={appearance.avatarsAnimated && !powerSaving}
            chatWallpaper={appearance.chatWallpaper}
            chatWallpaperImage={appearance.chatWallpaperImage}
            ref={props.bridge ? nativeAppearancePublish(props.bridge, theme.mode) : undefined}
            scheme={theme.resolvedMode}
            scrollbarVisibility={appearance.scrollbarVisibility}
        >
            <UsageMeasureContext value={usageMeasure}>{props.children}</UsageMeasureContext>
        </ThemeScope>
    );
}

/** A window without a shell to ask is never saving power. */
const powerSavingNever: DesktopPowerSaving = { get: () => false, subscribe: () => () => {} };

/**
 * Mounts the workspace router as soon as this window has a Happy Agent directory to
 * render. Which Happy Agent is on screen — and whether it has connected yet — is the
 * directory's business and the URL's, not this boundary's, so a machine that is
 * still connecting no longer holds the whole window on a startup screen.
 */
function HappyAgentBoundary(props: {
    appearance: AppearanceStore;
    commandPalette: CommandPaletteStore;
    daemon?: AppHappyAgentDaemonStore;
    /** The local agent's update card; supplied with `daemon`, to the local surface only. */
    agentUpdate?: AppHappyAgentUpdateStore;
    /** What is new in the local agent's offered version; supplied with `daemon`. */
    agentReleaseNotes?: AppHappyAgentReleaseNotesStore;
    debug?: AppHappyAgentDebugStore;
    performance?: LivePerformanceStore;
    profiler?: AppHappyAgentProfilerStore;
    connectionOnboarding?: boolean;
    bridge: HappyDesktopBridge;
    browserContent?: BrowserContentRenderer;
    htmlPreview?: HtmlPreviewRenderer;
    artifactPage?: HtmlPreviewRenderer;
    mediaWindow?: MediaWindowOpener;
    experiments: ExperimentsStore;
    mobilePairingMethod: MobilePairingMethodStore;
    projectsVisibility: ProjectsVisibilityStore;
    sidebarPins: HappyAgentSidebarPinsStore;
    statusBar: StatusBarStore;
    usageDisplay: UsageDisplayStore;
    keepAwake: KeepAwakeStore;
    platform: "desktop" | "web";
    gptLive: GptLiveStore;
    usageAnalytics: UsageAnalyticsStore;
    router: HappyAgentRouter;
    navigationOrder: HappyAgentNavigationOrderStore;
    sidebarCollapse: HappyAgentSidebarCollapseStore;
    sidebarVisibility: HappyAgentSidebarVisibilityStore;
    attention: HappyAgentAttentionStore;
    happyAgents: HappyAgentDirectoryStore;
    settings: HappyAgentSettingsStore;
    titleShimmer: TitleShimmerStore;
    update?: WorkspaceUpdate;
    windowState: HappyAgentWindowStore;
}) {
    const update = props.update;
    return (
        <RouterProvider
            context={{
                appearance: props.appearance,
                browserContent: props.browserContent,
                // A development window says which checkout it came from; the
                // packaged product supplies nothing and shows nothing.
                buildIdentity: props.bridge.buildIdentity,
                bugReportHost: desktopBugReportHost(props.bridge),
                commandPalette: props.commandPalette,
                connectionOnboarding: props.connectionOnboarding,
                ...(props.daemon ? { daemon: props.daemon } : {}),
                ...(props.agentUpdate ? { agentUpdate: props.agentUpdate } : {}),
                ...(props.agentReleaseNotes ? { agentReleaseNotes: props.agentReleaseNotes } : {}),
                debug: props.debug,
                ...(props.performance ? { performance: props.performance } : {}),
                profiler: props.profiler,
                htmlPreview: props.htmlPreview,
                artifactPage: props.artifactPage,
                mediaWindow: props.mediaWindow,
                // Only the packaged shell has a door to the machine's browser;
                // a browser tab opens a link the way it opens any link.
                ...(props.platform === "desktop"
                    ? { externalLinkOpen: desktopExternalLinkOpen(props.bridge) }
                    : {}),
                ...(update
                    ? {
                          onUpdateApply: () => {
                              if (update.action === "install")
                                  desktopAction(props.bridge.updateInstall());
                              else window.location.reload();
                          },
                          update: update.snapshot,
                      }
                    : {}),
                experiments: props.experiments,
                mobilePairingMethod: props.mobilePairingMethod,
                projectsVisibility: props.projectsVisibility,
                sidebarPins: props.sidebarPins,
                statusBar: props.statusBar,
                usageDisplay: props.usageDisplay,
                gptLive: props.gptLive,
                usageAnalytics: props.usageAnalytics,
                keepAwake: props.keepAwake,
                navigationOrder: props.navigationOrder,
                sidebarCollapse: props.sidebarCollapse,
                sidebarVisibility: props.sidebarVisibility,
                attention: props.attention,
                platform: props.platform,
                happyAgents: props.happyAgents,
                settings: props.settings,
                titleShimmer: props.titleShimmer,
                windowState: props.windowState,
            }}
            router={props.router}
        />
    );
}

/**
 * First-run setup, while there is any of it left to do.
 *
 * Within local mode it does own the whole window until the machine can actually
 * run Happy Agent and the person has answered the questions that follow, so the
 * workspace below is never mounted against a machine that is not ready. Which
 * stage is on is the main process's answer, so a restart, an interrupted
 * install, or a Happy Agent that disappeared resumes here rather than in a remembered
 * position.
 */
function DesktopOnboardingGate(props: {
    bridge: HappyDesktopBridge;
    children: ReactNode;
    clock: HappyAgentClockStore;
    experiments: ExperimentsStore;
    happyAgents: HappyAgentDirectoryStore;
    mobilePairingMethod: MobilePairingMethodStore;
    platform: "desktop" | "web";
    store: LocalOnboardingStore;
}) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    // The machine being set up, once its Happy Agent has said who it is.
    const node = useSyncExternalStore(
        reactFrameSubscribe(props.happyAgents),
        () =>
            props.happyAgents.get().happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                ?.node,
        () =>
            props.happyAgents.get().happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                ?.node,
    );
    // The window's mode, for the setup backdrop's light or dark sky.
    const theme = useTheme();
    const methodSnapshot = useSyncExternalStore(
        props.mobilePairingMethod.subscribe,
        props.mobilePairingMethod.get,
        props.mobilePairingMethod.get,
    );
    const method = methodSnapshot.method;
    const view = snapshot.onboarding ? localOnboardingView(snapshot) : undefined;
    const linkPhase =
        view?.kind === "happy-mobile-desktop" && view.step.kind === "link"
            ? view.step.phase
            : undefined;
    // Linking offers both methods; the direct connector is read only while Direct shows.
    const linking = linkPhase !== undefined || view?.kind === "happy-mobile-pairing";
    const pairingOptions = useAppMobilePairingOptions({
        layout: "setup",
        method,
        // Choosing Direct asks for a direct code.
        onMethodSelect: (next) => {
            if (next === "direct") props.store.happyMobileDirect().pairingOpen();
            props.mobilePairingMethod.methodSelect(next, "onboarding");
        },
        relay: linkPhase
            ? appMobileRelayFromLink(linkPhase)
            : snapshot.happyMobile
              ? appMobileRelayFromOnboarding(snapshot.happyMobile)
              : { kind: "starting" },
        onRelayRetry: () => props.store.happyMobileConnect(),
        direct:
            linking && method === "direct"
                ? props.store.happyMobileDirect()
                : happyAgentMobileConnectorStoreUnfollowed,
        clock: props.clock,
        online: () => true,
    });
    // Nothing has answered yet, so nothing is known to be owed. On an ordinary
    // launch the boot cover holds the window meanwhile; a first launch spends
    // that time on the welcome.
    if (!snapshot.onboarding) return null;
    const reached = localOnboardingReachedStage(snapshot);
    const current = view ? localOnboardingStage(view) : undefined;
    const order: readonly OnboardingStage[] = [
        "setup",
        "subscriptions",
        "sandbox",
        "get-app",
        "connect-phone",
    ];
    const behind = (stage: OnboardingStage) =>
        current !== undefined && order.indexOf(stage) < order.indexOf(current);
    // Back to Setup or Subscriptions from any later step, and, while Setup is
    // being looked at again, forward to where the sequence actually stands —
    // which is what that page's Continue does too. Subscriptions revisited
    // offers no jump ahead: its own Continue is held until a sign-in works.
    const forward =
        view?.kind === "agent-ready" && reached && reached !== "setup" ? reached : undefined;
    const selectable: readonly OnboardingStage[] = [
        ...(["setup", "subscriptions"] as const).filter(behind),
        ...(forward ? [forward] : []),
    ];
    // The interface is the final onboarding step. Keep the sidebar (+) usable
    // while Chief of Staff's unsent draft is being prepared in the background.
    if (!view || view.kind === "finishing")
        return (
            <SetupHandoff
                error={view?.message}
                busy={view?.busy}
                onRetry={() => props.store.chiefOfStaffSetup()}
            >
                {props.children}
            </SetupHandoff>
        );
    return (
        <LocalOnboardingScreen
            appearance={theme.mode}
            {...(node
                ? {
                      node: {
                          name: node.name,
                          // The installation names no ID of its own, so its
                          // placeholder is picked by the name it goes by.
                          placeholderSeed: node.name,
                          ...(node.avatar ? { imageUrl: node.avatar.url } : {}),
                      },
                  }
                : {})}
            showSteps
            onAssistantsContinue={() => props.store.assistantsContinue()}
            onSandboxSetup={() => props.store.sandboxSetup()}
            {...(snapshot.onboarding.sandboxStep ? { sandboxStep: true } : {})}
            onConnectRetry={() => props.store.connectRetry()}
            onAgentUpdate={() => props.store.agentUpdate()}
            onHappyMobileConnect={() => props.store.happyMobileConnect()}
            onHappyMobileSkip={() => props.store.happyMobileSkip()}
            happyMobilePairingOptions={pairingOptions}
            onStageSelect={(stage) => {
                if (stage === forward) props.store.assistantsContinue();
                else if (stage === "setup" || stage === "subscriptions")
                    props.store.stepBack(stage);
            }}
            selectableStages={selectable}
            onAssistantSignIn={(id) => props.store.assistantSignIn(id)}
            onAssistantInstall={(id) => props.store.assistantInstall(id)}
            onAssistantConnectCancel={(id) => props.store.assistantConnectCancel(id)}
            onClaudeTokenSubmit={(token) => props.store.claudeSetupTokenSave(token)}
            onClaudeTokenReset={() => props.store.claudeSetupTokenReset()}
            onExternalOpen={
                props.platform === "desktop"
                    ? desktopExternalLinkOpen(props.bridge)
                    : (url) => window.open(url, "_blank", "noopener,noreferrer")
            }
            view={view}
        />
    );
}

/**
 * What Happy says for itself before it has been set up, in the order it says it.
 *
 * The words live here rather than in the component because they are the product
 * talking, not a layout: `WelcomeScreen` owns the centred column, the slideshow,
 * and the button, and this is the only place that decides what any of it means.
 * The order is the value hierarchy, not a feature tour. The mark names the
 * category and carries the whole summary: the whole team and every AI in one
 * open-source app, on desktop and on mobile. The next two slides
 * make the differentiators concrete — the team inside the live session first,
 * then every agent mixed in one harness. Open source and being yours to change
 * close the deck with who controls the product.
 */

/** True while the runtime is working on, or running, this machine's own Happy Agent. */
/** Counts setup's pairing codes down. It ticks only while one is on screen. */
const onboardingClock = happyAgentClockStoreCreate();

function desktopLocalPhase(snapshot: DesktopRuntimeSnapshot): boolean {
    if (snapshot.phase === "choosing" || snapshot.phase === "off") return false;
    if (snapshot.phase === "ready") return snapshot.mode === "local";
    return snapshot.request.mode === "local";
}

/**
 * Whether first-run setup holds this machine's surface, read the way
 * `DesktopOnboardingGate` decides it. Chief of Staff's handoff is the
 * workspace, so it no longer counts.
 */
function desktopLocalSetupShown(snapshot: LocalOnboardingViewSnapshot): boolean {
    if (!snapshot.runtime || !desktopLocalPhase(snapshot.runtime) || !snapshot.onboarding)
        return false;
    const view = localOnboardingView(snapshot);
    return view !== undefined && view.kind !== "finishing";
}

interface DesktopRendererProps {
    connectionUis: ReadonlyMap<string, DesktopConnectionUi>;
    appearance: AppearanceStore;
    commandPalette: CommandPaletteStore;
    daemon?: AppHappyAgentDaemonStore;
    debug: AppHappyAgentDebugStore;
    performance?: LivePerformanceStore;
    profiler: AppHappyAgentProfilerStore;
    onboarding: LocalOnboardingStore;
    browserContent?: BrowserContentRenderer;
    htmlPreview?: HtmlPreviewRenderer;
    artifactPage?: HtmlPreviewRenderer;
    mediaWindow?: MediaWindowOpener;
    bridge: HappyDesktopBridge;
    experiments: ExperimentsStore;
    mobilePairingMethod: MobilePairingMethodStore;
    projectsVisibility: ProjectsVisibilityStore;
    sidebarPins: HappyAgentSidebarPinsStore;
    statusBar: StatusBarStore;
    usageDisplay: UsageDisplayStore;
    gptLive: GptLiveStore;
    usageAnalytics: UsageAnalyticsStore;
    keepAwake: KeepAwakeStore;
    navigationOrder: HappyAgentNavigationOrderStore;
    sidebarCollapse: HappyAgentSidebarCollapseStore;
    sidebarVisibility: HappyAgentSidebarVisibilityStore;
    attention: HappyAgentAttentionStore;
    platform: "desktop" | "web";
    happyAgentRouter: HappyAgentRouter;
    happyAgents: HappyAgentDirectoryStore;
    settings: HappyAgentSettingsStore;
    titleShimmer: TitleShimmerStore;
    startupValues: StartupValuesStore;
    store: DesktopRuntimeStore;
    welcome: WelcomeStore;
    localWebUpdate: LocalWebUpdateStore;
    windowState: HappyAgentWindowStore;
    /**
     * What each connection surface lays out against: the window itself, or
     * the closed-inset arrangement while the connection rail owns the left edge.
     */
    surfaceWindowState: HappyAgentWindowStore;
    /** The local agent's update as the footer card tells it, held until it is connected again. */
    agentUpdate: AppHappyAgentUpdateStore;
    /** What is new in the local agent's offered version, read once a newer one is known. */
    agentReleaseNotes: AppHappyAgentReleaseNotesStore;
    /** Whether the local Happy Agent is broken badly enough to own the whole window. */
    agentBroken: DesktopAgentBrokenStore;
}

/**
 * The desktop's own screens: choosing where Happy should run, the startup and
 * failure states of that choice, and the workspace once a machine is connected.
 * First-run setup is layered over this rather than built into it, so the choice
 * itself is always reachable.
 */
function DesktopRenderer(props: DesktopRendererProps) {
    const welcome = useSyncExternalStore(
        props.welcome.subscribe,
        props.welcome.get,
        props.welcome.get,
    );
    // The window's mode, which the welcome's corner button cycles.
    const theme = useTheme();
    // A first launch opens on the welcome itself. It needs nothing from the
    // machine, so it is not held behind the boot cover while the main process
    // works out what this machine still owes. Entering setup acknowledges it and
    // enables the renderer-owned automatic download and launch.
    if (!welcome.welcomeAcknowledged)
        return (
            <WelcomeScreen
                appearance={theme.mode}
                backdrop={{ kind: "sky" }}
                onAction={() => {
                    desktopBootSkip();
                    props.onboarding.agentSetupBegin();
                    props.welcome.welcomeAcknowledge();
                }}
                onAppearanceChange={theme.setMode}
                slides={happyAgentWelcomeSlides}
            />
        );
    return (
        // Outside every screen below, so one mark spans the whole run-up to a
        // workspace instead of being unmounted and remounted as the window moves
        // between the screens that boot crosses.
        <DesktopBootGate
            onboarding={props.onboarding}
            happyAgents={props.happyAgents}
            runtime={props.store}
        >
            <DesktopScreens {...props} />
        </DesktopBootGate>
    );
}

function DesktopScreens(props: DesktopRendererProps) {
    const directory = useSyncExternalStore(
        reactFrameSubscribe(props.happyAgents),
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const sidebarVisibility = useSyncExternalStore(
        props.sidebarVisibility.subscribe,
        props.sidebarVisibility.get,
        props.sidebarVisibility.get,
    );
    const projectsVisibility = useSyncExternalStore(
        props.projectsVisibility.subscribe,
        props.projectsVisibility.get,
        props.projectsVisibility.get,
    );
    const sidebarPins = useSyncExternalStore(
        props.sidebarPins.subscribe,
        props.sidebarPins.get,
        props.sidebarPins.get,
    );
    const attention = useSyncExternalStore(
        props.attention.subscribe,
        props.attention.get,
        props.attention.get,
    );
    // Only which machine a voice call points into: the call's transcript moves
    // many times a second and must not re-render the shell.
    const voiceFocusConnectionId = useSyncExternalStore(
        props.gptLive.subscribe,
        () => props.gptLive.get().voiceFocus?.target.connectionId,
        () => props.gptLive.get().voiceFocus?.target.connectionId,
    );
    // Only whether setup holds the window: its download progress moves many
    // times a second and must not re-render the shell either.
    const localSetupShown = useSyncExternalStore(
        props.onboarding.subscribe,
        () => desktopLocalSetupShown(props.onboarding.get()),
        () => desktopLocalSetupShown(props.onboarding.get()),
    );
    // First-run setup owns the window. With no other machine to switch to, the
    // rail would only offer Home and a "+" beside it, so it stays away until
    // setup hands over to the workspace.
    const railHidden =
        sidebarVisibility.hidden ||
        (localSetupShown &&
            directory.happyAgents.every((entry) => entry.id === LOCAL_HAPPY_AGENT_ID));
    const activeId = directory.activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID;
    const main = props.connectionUis.get(LOCAL_HAPPY_AGENT_ID);
    const surfaceWindowState = props.surfaceWindowState;
    // An update of the local daemon does not take the window: the shell stays
    // usable, and the update is told on a card in the local sidebar's footer.
    // A local Happy Agent that is broken does take it: every machine reaches
    // this window through it, so nothing in the layout would work.
    return (
        <DesktopAgentBrokenGate store={props.agentBroken}>
            <ConnectionShell
                items={directory.happyAgents.map((entry) => {
                    // Muted bots remain listed and working; hidden bots leave this set.
                    const listed = happyAgentListedConversations(
                        entry,
                        projectsVisibility,
                        attention,
                        sidebarPins,
                    );
                    return {
                        id: entry.id,
                        // The rail names a machine the way its own daemon does. The
                        // host's roster name stands in until that daemon has answered.
                        label: entry.node?.name ?? entry.label,
                        local: entry.id === LOCAL_HAPPY_AGENT_ID,
                        status: entry.status,
                        working: listed.some((conversation) => conversation.activity === "running"),
                        unread:
                            happyAgentEntryUnreadCount(
                                entry,
                                projectsVisibility,
                                attention,
                                sidebarPins,
                            ) > 0,
                        ...(entry.node?.avatar ? { avatar: entry.node.avatar } : {}),
                        // A call pointing into a machine not on screen is said on its
                        // rail button, the one place that machine is visible.
                        ...(voiceFocusConnectionId === entry.id && entry.id !== activeId
                            ? { voiceFocus: true }
                            : {}),
                    };
                })}
                selectedId={activeId}
                onSelect={props.happyAgents.happyAgentActivate}
                itemMenuItems={(item) =>
                    completionSoundMenuItems(
                        happyAgentAttentionConnection(attention, item.id).completionSound,
                    )
                }
                onItemMenuSelect={(id, actionId) => {
                    const sound = completionSoundOf(actionId);
                    if (sound) props.attention.completionSoundUpdate(id, sound);
                }}
                onReorder={
                    directory.happyAgents.some(
                        (entry) =>
                            entry.id === LOCAL_HAPPY_AGENT_ID && entry.status === "connected",
                    )
                        ? props.happyAgents.happyAgentReorder
                        : undefined
                }
                reordering={directory.reordering}
                reorderError={directory.reorderError}
                windowControls={props.platform === "desktop"}
                collapsed={railHidden}
                error={directory.error}
            >
                <ConnectionSurface
                    key={LOCAL_HAPPY_AGENT_ID}
                    active={activeId === LOCAL_HAPPY_AGENT_ID}
                >
                    <DesktopLocalScreens
                        {...props}
                        happyAgents={main?.directory ?? props.happyAgents}
                        windowState={surfaceWindowState}
                    />
                </ConnectionSurface>
                {directory.happyAgents
                    .filter((entry) => entry.id !== LOCAL_HAPPY_AGENT_ID)
                    .map((entry) => {
                        const ui = props.connectionUis.get(entry.id);
                        if (!ui) return null;
                        return (
                            <ConnectionSurface key={entry.id} active={activeId === entry.id}>
                                <HappyAgentBoundary
                                    appearance={props.appearance}
                                    bridge={props.bridge}
                                    browserContent={props.browserContent}
                                    commandPalette={ui.commandPalette}
                                    connectionOnboarding
                                    experiments={props.experiments}
                                    mobilePairingMethod={props.mobilePairingMethod}
                                    projectsVisibility={props.projectsVisibility}
                                    sidebarPins={props.sidebarPins}
                                    statusBar={props.statusBar}
                                    usageDisplay={props.usageDisplay}
                                    gptLive={props.gptLive}
                                    usageAnalytics={props.usageAnalytics}
                                    keepAwake={props.keepAwake}
                                    htmlPreview={props.htmlPreview}
                                    artifactPage={props.artifactPage}
                                    mediaWindow={props.mediaWindow}
                                    navigationOrder={ui.navigationOrder}
                                    sidebarCollapse={ui.sidebarCollapse}
                                    sidebarVisibility={ui.sidebarVisibility}
                                    attention={props.attention}
                                    platform={props.platform}
                                    router={ui.router}
                                    happyAgents={ui.directory}
                                    settings={ui.settings}
                                    titleShimmer={props.titleShimmer}
                                    windowState={surfaceWindowState}
                                />
                            </ConnectionSurface>
                        );
                    })}
            </ConnectionShell>
        </DesktopAgentBrokenGate>
    );
}

function DesktopLocalScreens(props: DesktopRendererProps) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const hostedUpdate = useSyncExternalStore(
        props.localWebUpdate.subscribe,
        props.localWebUpdate.get,
        props.localWebUpdate.get,
    );
    const content = (
        <DesktopProtocolGate
            // A runtime that is still choosing, starting, or failing answers for
            // itself, and those screens are the more actionable ones: a version
            // gap learned from an earlier connection must not talk over the
            // reason this one is not up. The gate stays mounted across that so
            // the workspace below it is never rebuilt by the change.
            ready={snapshot?.phase === "ready"}
            happyAgents={props.happyAgents}
            {...(props.daemon ? { daemon: props.daemon } : {})}
        >
            <DesktopRuntimeContent {...props} hostedUpdate={hostedUpdate} snapshot={snapshot} />
        </DesktopProtocolGate>
    );
    // Local setup gates the workspace until this machine can run Happy Agent.
    const gated =
        !snapshot || !desktopLocalPhase(snapshot) ? (
            content
        ) : (
            <DesktopOnboardingGate
                bridge={props.bridge}
                clock={onboardingClock}
                experiments={props.experiments}
                happyAgents={props.happyAgents}
                mobilePairingMethod={props.mobilePairingMethod}
                platform={props.platform}
                store={props.onboarding}
            >
                {content}
            </DesktopOnboardingGate>
        );
    return gated;
}

/**
 * The window when this build and the host's Happy Agent cannot read each other.
 *
 * Every other unavailability in Happy belongs beside the Happy Agent it affects, and
 * this one deliberately does not. A version gap is not a connection that might
 * come back: the daemon is up, answering, and speaking a protocol this build has
 * no code for, so nothing behind this screen would work and nothing anyone does
 * in it would change that. Waiting is not one of the options, which is why it is
 * not shown as a state to wait in.
 *
 * It is the host alone. A node with the same gap is one machine of several
 * whose work is missing while the rest of the app still does its job, so that
 * stays a notice beside that node.
 */
function DesktopProtocolGate(props: {
    children: ReactNode;
    daemon?: AppHappyAgentDaemonStore;
    /** False while the runtime still owns the window with a screen of its own. */
    ready: boolean;
    happyAgents: HappyAgentDirectoryStore;
}) {
    const directory = useSyncExternalStore(
        reactFrameSubscribe(props.happyAgents),
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const daemonStore = props.daemon ?? unavailableDaemonStore;
    const daemon = useSyncExternalStore(daemonStore.subscribe, daemonStore.get, daemonStore.get);
    const mismatch = props.ready
        ? directory.happyAgents.find((happyAgent) => happyAgent.id === LOCAL_HAPPY_AGENT_ID)
              ?.protocolMismatch
        : undefined;
    if (!mismatch) return <>{props.children}</>;
    const upgrading = daemon.operation === "upgrading";
    return (
        <SetupPage
            {...(daemon.updateAvailable || upgrading
                ? {
                      action: {
                          busy: upgrading,
                          label: upgrading
                              ? "Updating Hermit Agent…"
                              : `Update to ${daemon.availableVersion ?? "latest"}`,
                          onSelect: daemonStore.daemonUpgrade,
                      },
                  }
                : {})}
            copy={`${mismatch.message} ${
                !daemon.managed
                    ? "This daemon is supplied by an external development environment; update it there and reconnect."
                    : daemon.error
                      ? `Hermit could not check for its update: ${daemon.error}`
                      : daemon.updateAvailable || upgrading
                        ? "Install the verified update to reconnect with the current protocol."
                        : "Hermit is checking for a compatible update automatically."
            }`}
            data-testid="desktop-protocol-screen"
            scene="owl"
            title="Hermit Agent is out of date"
        />
    );
}

const unavailableDaemonSnapshot = {
    install: { phase: "idle" },
    managed: false,
    operation: "idle",
    runtime: "stopped",
    updateAvailable: false,
    versions: [],
} as const;
const unavailableDaemonStore: AppHappyAgentDaemonStore = {
    daemonCheck: () => undefined,
    daemonInstall: () => undefined,
    daemonInstallDismiss: () => undefined,
    daemonInstallKill: () => undefined,
    daemonRestart: () => undefined,
    daemonUpgrade: () => undefined,
    daemonVersionSelect: () => undefined,
    get: () => unavailableDaemonSnapshot,
    subscribe: () => () => undefined,
};

/**
 * This computer's place in the rail while it runs no Happy Agent. Nothing is
 * started until the person asks for it here.
 */
function DesktopLocalOffScreen(props: { onboarding: LocalOnboardingStore }) {
    const setup = useSyncExternalStore(
        props.onboarding.subscribe,
        props.onboarding.get,
        props.onboarding.get,
    );
    return (
        <SetupPage
            action={{
                busy: setup.pending === true,
                label: "Set up this computer",
                onSelect: () => props.onboarding.agentSetupBegin(),
            }}
            copy="Set up Hermit Agent to run agents on this computer's files and tools."
            data-testid="desktop-local-off-screen"
            scene="cloud-variation"
            {...(setup.failure ? { status: { label: setup.failure.message } } : {})}
            title="Hermit Agent isn't running here"
        />
    );
}

function DesktopRuntimeContent(
    props: DesktopRendererProps & {
        hostedUpdate: LocalWebUpdateSnapshot;
        snapshot: DesktopRuntimeSnapshot | undefined;
    },
) {
    const { hostedUpdate, snapshot } = props;
    const directory = useSyncExternalStore(
        reactFrameSubscribe(props.happyAgents),
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const materialized = directory.happyAgents.some((entry) => entry.session !== undefined);
    if (snapshot?.phase === "off") return <DesktopLocalOffScreen onboarding={props.onboarding} />;
    if (!snapshot && !materialized)
        return (
            <DesktopStartupScreen
                message="Reading desktop settings…"
                onChange={() => undefined}
                onSubmit={() => undefined}
                phase="starting"
                values={desktopStartupValues()}
            />
        );
    if (snapshot?.phase === "choosing" && !materialized)
        return (
            <ChoosingScreen
                bridge={props.bridge}
                update={snapshot.update}
                values={props.startupValues}
            />
        );
    if (snapshot?.phase === "starting" && !materialized)
        return (
            <DesktopStartupScreen
                message={snapshot.message}
                onChange={() => undefined}
                onInstallUpdate={() => desktopAction(props.bridge.updateInstall())}
                onSubmit={() => undefined}
                phase="starting"
                update={snapshot.update}
                values={desktopStartupValues(snapshot.request)}
            />
        );
    if (snapshot?.phase === "error" && !materialized)
        return (
            <DesktopStartupScreen
                error={snapshot.message}
                onChange={() => undefined}
                onInstallUpdate={() => desktopAction(props.bridge.updateInstall())}
                onRetry={
                    snapshot.retryable
                        ? () => desktopAction(props.bridge.runtimeRetry())
                        : undefined
                }
                onSubmit={() => undefined}
                phase="error"
                update={snapshot.update}
                values={desktopStartupValues(snapshot.request)}
            />
        );

    return (
        <HappyAgentBoundary
            appearance={props.appearance}
            bridge={props.bridge}
            commandPalette={props.commandPalette}
            {...(props.daemon
                ? {
                      agentReleaseNotes: props.agentReleaseNotes,
                      agentUpdate: props.agentUpdate,
                      daemon: props.daemon,
                  }
                : {})}
            debug={props.debug}
            {...(props.performance ? { performance: props.performance } : {})}
            profiler={props.profiler}
            browserContent={props.browserContent}
            htmlPreview={props.htmlPreview}
            artifactPage={props.artifactPage}
            mediaWindow={props.mediaWindow}
            experiments={props.experiments}
            mobilePairingMethod={props.mobilePairingMethod}
            projectsVisibility={props.projectsVisibility}
            sidebarPins={props.sidebarPins}
            statusBar={props.statusBar}
            usageDisplay={props.usageDisplay}
            keepAwake={props.keepAwake}
            gptLive={props.gptLive}
            usageAnalytics={props.usageAnalytics}
            navigationOrder={props.navigationOrder}
            sidebarCollapse={props.sidebarCollapse}
            sidebarVisibility={props.sidebarVisibility}
            attention={props.attention}
            platform={props.platform}
            router={props.happyAgentRouter}
            happyAgents={props.happyAgents}
            settings={props.settings}
            titleShimmer={props.titleShimmer}
            update={snapshot ? workspaceUpdate(snapshot.update, hostedUpdate) : undefined}
            windowState={props.windowState}
        />
    );
}

// Browser-local dev mode is signalled by a CSP-safe meta tag the dev server
// injects (an inline script would be blocked by the page's script-src policy).
const browserLocal =
    document.querySelector('meta[name="happy-browser-local"]')?.getAttribute("content") === "1";
const bridge = window.happyDesktop ?? (browserLocal ? browserDevBridgeCreate() : undefined);
desktopRowHeightCheckInstall();
const root = createRoot(document.getElementById("root")!);
// A todo list is laid over a picture; fetching and decoding both of them now
// means opening a list paints its background with it instead of a frame later.
happyAgentSurfaceBackdropsPreload();

/* The View menu owns zooming, so `bridge` is the only thing that hears of it.
   What is counted is how many times zoom was asked for, not what it came to:
   the count is the React key, so pressing ⌘0 twice at 100% shows the read-out
   twice, where keying on the percentage would remount nothing the second time
   and leave the fade to finish silently. Zero asks is a cold start, which shows
   nothing. The percentage is written in the same tick as the count. */
let zoomAsks = 0;
let zoomPercent = 100;
const zoomSubscribe = (listener: () => void) => {
    if (!bridge) return () => {};
    return bridge.zoomSubscribe((percent) => {
        zoomAsks += 1;
        zoomPercent = percent;
        listener();
    });
};

/** Why a Happy link from outside was not opened, centered over everything else. */
function DesktopHappyLinkNotice(props: { store: HappyLinkInboxStore }): ReactNode {
    const { notice } = useSyncExternalStore(
        props.store.subscribe,
        props.store.get,
        props.store.get,
    );
    if (!notice) return null;
    return <HappyLinkNoticeDialog onClose={props.store.noticeDismiss} view={notice} />;
}

/* The traffic lights do not zoom with the page, so the safe area reserved for
   them is divided by the page's zoom. That zoom outlives a reload (a renderer
   update, ⌘R, another window of this origin) while the View menu reports only
   its own steps, so it is read from the window itself: the page fills the
   whole window, whose width is in screen points and whose viewport is in CSS
   pixels.

   It is read only when it can have changed: at load, and when the device pixel
   ratio — the screen's scale times the zoom — moves. Never on resize: the
   browser delivers the window's new width and its new viewport separately, so
   a resize read one against the other's old value and kept that wrong zoom
   until the next resize, which after a full-screen change or a dragged edge
   put the sidebar toggle over the lights. A zoom step leaves the window as it
   is, so its width is current whenever the ratio moves. */
const windowZoomApply = () => {
    const viewport = window.visualViewport?.width ?? window.innerWidth;
    if (!(viewport > 0) || !(window.outerWidth > 0)) return;
    const zoom = Math.round((window.outerWidth / viewport) * 1000) / 1000;
    document.documentElement.style.setProperty("--happy-window-zoom", String(zoom));
};
const windowZoomWatch = () => {
    windowZoomApply();
    matchMedia(`(resolution: ${String(window.devicePixelRatio)}dppx)`).addEventListener(
        "change",
        windowZoomWatch,
        { once: true },
    );
};
windowZoomWatch();

function DesktopZoomIndicator(): ReactNode {
    const asks = useSyncExternalStore(zoomSubscribe, () => zoomAsks);
    return asks === 0 ? undefined : <ZoomIndicator key={asks} percent={zoomPercent} />;
}
// The preview window is this same document, launched with the reduced bridge and
// loaded with the view it should mount. Deciding it here rather than after a
// round trip means the first frame is already the file instead of the whole
// application appearing for a beat.
const mediaPreviewBridge =
    new URLSearchParams(location.search).get(mediaPreviewView.key) === mediaPreviewView.value
        ? window.happyMediaPreview
        : undefined;
if (mediaPreviewBridge) {
    const previewBridge = mediaPreviewBridge;
    desktopMediaPreviewEscapeBind(previewBridge);
    root.render(
        <DesktopAppearance appearance={appearanceStoreCreate()}>
            <DesktopMediaPreviewWindow store={desktopMediaPreviewStoreCreate(previewBridge)} />
        </DesktopAppearance>,
    );
} else if (bridge) {
    const desktopBridge = bridge;
    const guestKeyUnsubscribe = desktopBridge.guestKeySubscribe((input: DesktopGuestKeyEvent) => {
        window.dispatchEvent(
            new KeyboardEvent(input.type, {
                altKey: input.altKey,
                bubbles: true,
                cancelable: true,
                code: input.code,
                ctrlKey: input.ctrlKey,
                isComposing: input.isComposing,
                key: input.key,
                location: input.location,
                metaKey: input.metaKey,
                repeat: input.repeat,
                shiftKey: input.shiftKey,
            }),
        );
    });
    window.addEventListener("unload", guestKeyUnsubscribe, { once: true });
    /** Window-owned stores shared by every independently retained connection UI. */
    interface DesktopShellStores {
        readonly appearance: AppearanceStore;
        /** Shares the appearance's chat wallpaper through every connected Hermit Agent. */
        readonly chatWallpaperSync: ChatWallpaperSync;
        readonly powerSaving: DesktopPowerSaving;
        readonly daemon?: AppHappyAgentDaemonStore;
    }
    let shell: DesktopShellStores | undefined;
    /** Registrations outside React live until the window closes, including across daemon restarts. */
    const appDisposers: (() => void)[] = [];
    const appDispose = (): void => {
        for (const dispose of appDisposers.splice(0)) dispose();
    };
    window.addEventListener("unload", appDispose, { once: true });
    let latestConfig: DesktopConfig | undefined;
    let configReceive: ((config: DesktopConfig) => void) | undefined;
    // Subscribe before the initial IPC read. An event wins over an older reply.
    const configUnsubscribe = desktopBridge.desktopConfigSubscribe?.((config) => {
        latestConfig = config;
        configReceive?.(config);
    });
    if (configUnsubscribe) appDisposers.push(configUnsubscribe);
    const start = (initial: DesktopConfig): void => {
        const config = latestConfig ?? initial;
        const runtimeStore = desktopRuntimeStoreCreate(desktopBridge);
        // Whether this machine's owner has been welcomed. Acknowledging this
        // deck enters machine setup; it does not wait for machine work to finish.
        const welcome = welcomeStoreCreate(desktopWelcomePersistence());
        // The local router outlives any single daemon connection, so it is created
        // here and the session store navigates through it when a conversation it
        // created should be opened.
        const happyAgentHistory = happyAgentHistoryCreate({
            persistence: desktopHistoryPersistence(),
        });
        const happyAgentRouter = happyAgentRouterCreate(happyAgentHistory);
        // The shell's Back and Forward arrive as a direction and are walked here.
        appDisposers.push(
            desktopBridge.navigationStepSubscribe((step) => {
                const history = activeRouter().history;
                if (step.direction === "back") history.back();
                else history.forward();
            }),
        );
        // Chromium acts on macOS side buttons after mouseup, before auxclick is
        // guaranteed to arrive. Claim them in capture so only our stack moves.
        const sideButtonWalk = (event: MouseEvent): void => {
            if (event.button !== 3 && event.button !== 4) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            const history = activeRouter().history;
            if (event.button === 3) history.back();
            else history.forward();
        };
        window.addEventListener("mouseup", sideButtonWalk, { capture: true });
        appDisposers.push(() =>
            window.removeEventListener("mouseup", sideButtonWalk, { capture: true }),
        );
        // Scrollbar behavior, title motion, and model choices share one durable desktop
        // document. The adapter keeps its current value synchronous so writes
        // from any product store preserve changes already made by the others.
        const preferences = desktopPreferencesCreate(desktopBridge, config);
        let appearanceReceive: ((config: DesktopConfig) => void) | undefined;
        // Appearance is chosen for the window and shared by all connection UIs.
        // Mode and palette are the ThemeProvider's, kept in the window's storage.
        shell ??= ((): DesktopShellStores => {
            // Made right after the appearance, whose output it receives.
            let wallpaperSync: ChatWallpaperSync | undefined;
            const { store: created, writer } = appearanceStoreOwnedCreate({
                scrollbarVisibility: preferences.initialScrollbarVisibility,
                avatarsAnimated: desktopAvatarsAnimated.read(),
                chatWallpaper: desktopChatWallpaper.read(),
                chatWallpaperImage: desktopChatWallpaper.imageRead(),
                chatWallpaperSync: desktopChatWallpaper.syncRead(),
                onOutput: (output) => {
                    if (output.type === "chatWallpaperSelected")
                        wallpaperSync?.wallpaperChosen(output.wallpaper, output.image);
                    else wallpaperSync?.enabledUpdate(output.enabled);
                },
            });
            const initialAppearance = created.get();
            wallpaperSync = chatWallpaperSyncCreate({
                enabled: initialAppearance.chatWallpaperSync,
                initial:
                    initialAppearance.chatWallpaper === "custom" &&
                    initialAppearance.chatWallpaperImage !== undefined
                        ? { wallpaper: "custom", image: initialAppearance.chatWallpaperImage }
                        : { wallpaper: initialAppearance.chatWallpaper },
                persistence: desktopChatWallpaper.syncPersistence,
                imageShrink: (image) =>
                    chatWallpaperImageShrink(image, CHAT_WALLPAPER_SYNCED_IMAGE_MAX_LENGTH),
                received: (choice) => writer.chatWallpaperReceived(choice),
            });
            appearanceReceive = (next) =>
                writer.configReceived({ scrollbarVisibility: next.scrollbarVisibility });
            // Keep the last values this window wrote or adopted so an unrelated
            // appearance change never clobbers another window's storage write.
            let wallpaperKept = initialAppearance.chatWallpaper;
            let wallpaperSyncKept = initialAppearance.chatWallpaperSync;
            let wallpaperImageKept = initialAppearance.chatWallpaperImage;
            created.subscribe(() => {
                const snapshot = created.get();
                preferences.scrollbarVisibilityChanged(snapshot.scrollbarVisibility);
                if (snapshot.avatarsAnimated !== desktopAvatarsAnimated.read())
                    desktopAvatarsAnimated.write(snapshot.avatarsAnimated);
                if (snapshot.chatWallpaperImage !== wallpaperImageKept) {
                    wallpaperImageKept = snapshot.chatWallpaperImage;
                    if (wallpaperImageKept !== undefined)
                        desktopChatWallpaper.imageWrite(wallpaperImageKept);
                }
                if (snapshot.chatWallpaper !== wallpaperKept) {
                    wallpaperKept = snapshot.chatWallpaper;
                    desktopChatWallpaper.write(wallpaperKept);
                }
                if (snapshot.chatWallpaperSync !== wallpaperSyncKept) {
                    wallpaperSyncKept = snapshot.chatWallpaperSync;
                    desktopChatWallpaper.syncWrite(wallpaperSyncKept);
                }
            });
            appDisposers.push(
                desktopChatWallpaper.subscribe((change) => {
                    if (change === "sync") {
                        const nextSync = desktopChatWallpaper.syncRead();
                        wallpaperSyncKept = nextSync;
                        writer.chatWallpaperSyncReceived(nextSync);
                        wallpaperSync?.enabledUpdate(nextSync);
                        return;
                    }
                    if (change === "wallpaper") {
                        const nextWallpaper = desktopChatWallpaper.read();
                        const nextImage = desktopChatWallpaper.imageRead();
                        if (nextWallpaper === "custom" && nextImage === undefined) return;
                        wallpaperKept = nextWallpaper;
                        if (nextWallpaper === "custom") wallpaperImageKept = nextImage;
                        writer.chatWallpaperReceived(
                            nextWallpaper === "custom"
                                ? { wallpaper: "custom", image: nextImage }
                                : { wallpaper: nextWallpaper },
                        );
                        return;
                    }
                    wallpaperSync?.persistedChoiceReload();
                }),
            );
            const store = browserLocal ? undefined : desktopDaemonStoreCreate(desktopBridge);
            return {
                appearance: created,
                chatWallpaperSync: wallpaperSync,
                powerSaving: desktopPowerSavingCreate(desktopBridge),
                ...(store ? { daemon: store } : {}),
            };
        })();
        const { appearance, chatWallpaperSync, daemon, powerSaving } = shell;
        const debug = desktopDebugStoreCreate(desktopBridge);
        const livePerformance = desktopBridge.debugMetricsEnabled
            ? desktopMetricsStoreCreate()
            : undefined;
        const profiler = desktopProfilerStoreCreate(desktopBridge);
        // The main connection keeps the existing desktop defaults. Remote UIs
        // receive their own settings and model preference persistence below.
        const {
            store: settings,
            modelPreferencesChanged,
            settingsReceived,
        } = happyAgentSettingsStoreOwnedCreate(preferences.initialSettings);
        appDisposers.push(settings.subscribe(() => preferences.settingsChanged(settings.get())));
        // How the reader arranged the sidebar's pinned rows. It is the window's
        // Those rows are window chrome whether or not any machine is reachable,
        // so the arrangement must outlive every connection this window makes.
        const navigationOrder = happyAgentNavigationOrderStoreCreate(
            desktopNavigationOrderPersistence(),
        );
        // Which projects the reader folded shut, kept beside that arrangement
        // and for the same reason: a fold is about this window's
        // sidebar, so no machine coming or going may undo it.
        const sidebarCollapse = happyAgentSidebarCollapseStoreCreate(
            desktopSidebarCollapsePersistence(),
        );
        // Whether the window's left side — sidebar and connection rail — is
        // folded away. Also the window's own: switching machines does not
        // bring the sidebar back, and the rail beside it goes with it.
        const sidebarVisibility = happyAgentSidebarVisibilityStoreCreate();
        // Which bots the person muted or hid and when each connection chimes.
        // Each connection's Happy Agent keeps them as the person's own user
        // settings, followed below as every connection opens; the window keeps
        // the last of them it knew, and its unsent changes, so a machine going
        // offline and coming back finds every choice where it was left.
        const { store: attention, connectionFollow: attentionFollow } =
            happyAgentAttentionStoreOwnedCreate({ persistence: desktopAttentionPersistence() });
        // Whether this window offers the features that are not finished yet. It
        // is kept beside the arrangement above and for the same reason: it says
        // what this installation shows, so no machine has a say in it.
        const experiments = experimentsStoreCreate(desktopExperimentsPersistence());
        // Which way the open pairing page shows: what the person picked on
        // it, else this computer's default. Nothing is kept between pages.
        const mobilePairingMethod = mobilePairingMethodStoreCreate({
            defaultMethod: mobilePairingMethodDefault(desktopOs()),
            onOutput: (output) => analytics.mobilePairingMethodSelected(output),
        });
        // Each authenticated daemon owns project visibility, like bot attention.
        const { store: projectsVisibility, connectionFollow: projectsVisibilityFollow } =
            projectsVisibilityStoreOwnedCreate({
                persistence: desktopProjectsVisibilityPersistence(),
                legacyLocal: {
                    connectionId: LOCAL_HAPPY_AGENT_ID,
                    consume: desktopProjectsVisibilityLegacyConsume,
                },
            });
        // What each person pinned in the sidebar is kept by the daemon too, so it
        // follows them to another window.
        const { store: sidebarPins, connectionFollow: sidebarPinsFollow } =
            happyAgentSidebarPinsStoreOwnedCreate({
                persistence: desktopSidebarPinsPersistence(),
            });
        // Which optional controls the status bar shows: the window's own choice.
        const statusBar = statusBarStoreCreate(desktopStatusBarPersistence());
        const usageDisplay = usageDisplayStoreCreate(desktopUsageDisplayPersistence());
        // Active-title motion is also this window's own choice. The store keeps
        // the product default in memory and writes only after the reader changes
        // the switch, so untouched installations follow future defaults.
        const { store: titleShimmer, preferenceReceived: titleShimmerReceived } =
            titleShimmerStoreOwnedCreate(preferences.titleShimmerPersistence);
        // What the command palette is currently showing and asking. It is this
        // window's transient view state, so it is created here beside the other
        // window-lifetime stores and deliberately given nothing to persist: an
        // open palette is a question in progress, not a place to come back to.
        const commandPalette = commandPaletteStoreCreate();
        const connectionUis = new Map<string, DesktopConnectionUi>();
        const modelPreferences = new Map<
            string,
            ReturnType<typeof desktopModelPreferencesCreate>
        >();
        const preferencesFor = (id: string): HappyAgentModelPreferencePersistence => {
            let value = modelPreferences.get(id);
            if (!value) {
                value = desktopModelPreferencesCreate(
                    id,
                    id === LOCAL_HAPPY_AGENT_ID
                        ? preferences.preferencePersistence
                        : desktopConnectionPreferencesCreate(id),
                );
                modelPreferences.set(id, value);
            }
            return value.preferences;
        };
        // Every Happy Agent in this window, each with its own product stores. The router is
        // told to resolve its address again whenever the set of connected Happy Agents
        // changes, so a machine that connects after the URL already named it opens
        // the addressed conversation without the reader navigating twice.
        // The Chief of Staff adds and removes team servers; the shell signs in
        // to each one and holds every token, so this window never sees one. A
        // shell that cannot sign in to team servers offers none of it.
        const serverSignInBegin = desktopBridge.serverSignInBegin;
        const serverSignInFinish = desktopBridge.serverSignInFinish;
        const serverSignInCancel = desktopBridge.serverSignInCancel;
        const serverSessionsGet = desktopBridge.serverSessionsGet;
        const serverSessionsSubscribe = desktopBridge.serverSessionsSubscribe;
        const serverHost =
            serverSignInBegin &&
            serverSignInFinish &&
            serverSignInCancel &&
            serverSessionsGet &&
            serverSessionsSubscribe
                ? {
                      source: serverSourceHostCreate({
                          signInBegin: serverSignInBegin,
                          signInFinish: serverSignInFinish,
                          signInCancel: serverSignInCancel,
                      }),
                      sessions: serverSessionsStoreCreate({
                          get: serverSessionsGet,
                          subscribe: serverSessionsSubscribe,
                      }),
                  }
                : undefined;
        if (serverHost) appDisposers.push(() => serverHost.sessions[Symbol.dispose]());
        // Made once the directory exists, below; the directory's own events reach it from then.
        let appHooks: AppHooksPublisher | undefined;
        const happyAgents = happyAgentDirectoryStoreCreate(desktopBridge, runtimeStore, {
            // Asked for only after the window is up, by when the inbox is.
            happyLinkReceive: (url) => happyLinkInbox.linkReceive(url),
            ...(serverHost
                ? { servers: serverHost.source, serverSessions: serverHost.sessions }
                : {}),
            attentionFollow(id, source) {
                preferencesFor(id);
                const attentionStop = attentionFollow(id, source);
                const projectsVisibilityStop = projectsVisibilityFollow(id, source);
                const sidebarPinsStop = sidebarPinsFollow(id, source);
                const modelStop = modelPreferences.get(id)?.connectionFollow(source);
                const chatWallpaperStop = chatWallpaperSync.connectionFollow(id, source);
                return () => {
                    attentionStop();
                    projectsVisibilityStop();
                    sidebarPinsStop();
                    modelStop?.();
                    chatWallpaperStop();
                };
            },
            conversationOpen: (happyAgentId, location) =>
                happyAgentRouterConversationOpen(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    happyAgentId,
                    location,
                ),
            groupOpen: (happyAgentId, groupId) =>
                happyAgentRouterGroupOpen(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    happyAgentId,
                    groupId,
                ),
            groupForget: (happyAgentId, groupId) =>
                happyAgentRouterGroupForget(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    happyAgentId,
                    groupId,
                ),
            activity: (happyAgentId, activity) => {
                analytics.activity(happyAgentId, activity);
                appHooks?.activity(happyAgentId, activity);
            },
            // Reported through `analytics`, which is made once the directory exists.
            mobilePairingObserve: (happyAgentId) =>
                analytics.mobilePairingObserve(happyAgentId, mobilePairingMethod),
            subtasksForget: (happyAgentId, removed, open) =>
                happyAgentRouterSubtasksForget(
                    connectionUis.get(happyAgentId)?.router ?? happyAgentRouter,
                    happyAgentId,
                    removed,
                    open,
                ),
            modelPreferencePersistence: preferencesFor,
            // Remote connections ride through the local daemon, so a local
            // restart must degrade the local surface alone rather than pruning
            // the remotes off the rail the instant the daemon reports an empty
            // registry on its way back up.
            ...(daemon ? { localRestarting: () => daemon.get().install.phase !== "idle" } : {}),
            // A shell is told which background it is drawing on when it starts and
            // never hears about it again, so every terminal takes the appearance
            // showing at the moment it is opened and keeps it: the `.dark` class
            // the ThemeProvider keeps on the document root.
            terminalColorScheme: () =>
                document.documentElement.classList.contains("dark") ? "dark" : "light",
            // One toast per connection: a newer failure takes the place of the
            // one before, and one that clears or is taken back (its connection
            // left the window, local mode was turned off, or its Hermit Agent
            // no longer imports) takes it away. Another machine's names that
            // machine. Its action opens the page that shows it, on that
            // connection.
            configImportsApplyNotice: (happyAgentId, output) => {
                const toastId = configImportsApplyToastId(happyAgentId);
                if (output.type !== "importsApplyFailed") {
                    toastDismiss(toastId);
                    return;
                }
                // The page on screen already says it in its alert, so the
                // toast would only repeat it, and one still up from an older
                // failure is out of date. Leaving the page later tells nothing.
                if (configImportsSettingsShown() === happyAgentId) {
                    toastDismiss(toastId);
                    return;
                }
                const local = happyAgentId === LOCAL_HAPPY_AGENT_ID;
                const entry = happyAgents
                    .get()
                    .happyAgents.find((candidate) => candidate.id === happyAgentId);
                // Another machine the window does not list cannot be named or opened.
                if (!local && entry === undefined) return;
                happyAgentConfigImportsApplyErrorToastShow({
                    id: toastId,
                    message: output.message,
                    // The name the rail shows it under.
                    ...(local || entry === undefined
                        ? {}
                        : { connectionName: entry.node?.name ?? entry.label }),
                    onSettingsOpen: () => {
                        // A connection that left the window has no settings to
                        // open, and another's are never opened in its place.
                        const target = connectionUis.get(happyAgentId)?.router;
                        if (target === undefined) return;
                        happyAgents.happyAgentActivate(happyAgentId);
                        happyAgentRouterSettingsOpen(target, "imports");
                    },
                });
            },
            sessionStarted: (happyAgentId, sessionId) =>
                appHooks?.sessionStarted(happyAgentId, sessionId),
            questionAsked: (happyAgentId, question) =>
                appHooks?.questionAsked(happyAgentId, question),
            usageLimitReset: (happyAgentId, reset) =>
                appHooks?.usageLimitReset(happyAgentId, reset),
            sessionFinished: (happyAgentId, sessionId, stillCurrent, outcome, failure) => {
                appHooks?.sessionFinished(happyAgentId, sessionId, outcome, failure);
                completionChimePlay(
                    () =>
                        stillCurrent() &&
                        completionChimeWanted({
                            attention: attention.get(),
                            projectsVisibility: projectsVisibility.get(),
                            sidebarPins: sidebarPins.get(),
                            directory: happyAgents.get(),
                            happyAgentId,
                            sessionId,
                            windowFocused: document.hasFocus(),
                        }),
                );
            },
        });
        // What this window reports about how it is used, read from the same
        // directory the sidebar reads. Development windows send nothing.
        const analytics = desktopAnalyticsCreate({
            development: browserLocal || desktopBridge.buildIdentity !== undefined,
            happyAgents,
            ...(desktopBridge.system ? { system: desktopBridge.system } : {}),
            doNotTrack: desktopBridge.doNotTrack === true,
        });
        appDisposers.push(analytics.dispose);
        analytics.appOpened();
        const windowState = windowStateStoreCreate(desktopBridge);
        const gptLive = gptLiveStoreCreate(
            desktopGptLivePersistence(),
            desktopGptLiveRuntimeCreate({
                bridge: desktopBridge,
                directory: happyAgents,
                connectionUis,
            }),
            experiments,
            // Voice settings and calls both belong to the local host, even while
            // the window is looking at a remote machine's work.
            () =>
                happyAgents
                    .get()
                    .happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                    ?.session?.voiceSettings.get().promptRevision ?? 0,
        );
        appDisposers.push(gptLiveExperimentsConnect(gptLive, experiments));
        appDisposers.push(() => gptLive[Symbol.dispose]());
        // What the surfaces lay out against: the window itself, or the
        // closed-inset arrangement while the rail owns the window's left edge.
        const surfaceWindowState = surfaceWindowStateStoreCreate({
            windowState,
            sidebarVisibility,
            happyAgents,
        });
        // The update card outlives the main process's report of the update
        // until this window has reconnected and read the catalog again.
        const agentUpdate = analytics.agentUpdateObserve(
            desktopAgentUpdateStoreCreate({
                daemon: daemon ?? unavailableDaemonStore,
                happyAgents,
            }),
        );
        const agentReleaseNotes = desktopAgentReleaseNotesStoreCreate({
            daemon: daemon ?? unavailableDaemonStore,
            fetch: (url, init) => fetch(url, init),
        });
        const agentBroken = analytics.agentBrokenObserve(
            desktopAgentBrokenStoreCreate({
                daemon: daemon ?? unavailableDaemonStore,
                happyAgents,
                runtime: runtimeStore,
            }),
        );
        function activeRouter(): HappyAgentRouter {
            return (
                connectionUis.get(happyAgents.get().activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID)
                    ?.router ?? happyAgentRouter
            );
        }
        /** The one apply-error toast a connection shows, so a newer one replaces it. */
        function configImportsApplyToastId(happyAgentId: string): string {
            return `config-imports-apply:${happyAgentId}`;
        }
        /**
         * The connection whose Settings › Imported settings is on screen: the
         * one shown, while its own router is on that category.
         */
        function configImportsSettingsShown(): string | undefined {
            const shown = happyAgents.get().activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID;
            const router = connectionUis.get(shown)?.router;
            return router !== undefined && happyAgentRouterSettingsVisible(router, "imports")
                ? shown
                : undefined;
        }
        // Native first-run setup retains its lifetime, while mobile pairing uses
        // the same local connection store and transport as the workspace.
        const onboardingStore = localOnboardingStoreCreate(desktopBridge, {
            agentSetupActive: welcome.get().welcomeAcknowledged,
            // A vendor's sign-in page opens in the person's own browser.
            externalOpen: desktopExternalLinkOpen(desktopBridge),
            chiefOfStaff: {
                get: () => {
                    const entry = happyAgents
                        .get()
                        .happyAgents.find((candidate) => candidate.id === LOCAL_HAPPY_AGENT_ID);
                    return entry?.status === "connected" ? entry.session?.workspace : undefined;
                },
                subscribe: happyAgents.subscribe,
            },
            chiefOfStaffPrepare: async () => {
                const session = happyAgents
                    .get()
                    .happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)?.session;
                const bot = session?.workspace
                    .get()
                    .list.bots.find((entry) => entry.systemKey === "chief_of_staff");
                if (!session || !bot)
                    throw new Error("Chief of Staff is not available yet. Try again.");
                const location = await session.workspace.sessionLocationRead(
                    bot.conversation.id as HappyAgentSessionId,
                );
                if (!location) throw new Error(`${bot.name}'s conversation is not available yet.`);
                await session.workspace.draftAppend(
                    location.sessionId,
                    "Help me get started with Hermit. Let’s choose one project or create a new one, " +
                        "then make one small change together. Ask before looking for local projects " +
                        "or changing anything.",
                );
                return () =>
                    happyAgentRouterConversationOpen(
                        connectionUis.get(LOCAL_HAPPY_AGENT_ID)?.router ?? happyAgentRouter,
                        LOCAL_HAPPY_AGENT_ID,
                        location,
                    );
            },
            localConnected: {
                get: () =>
                    happyAgents.get().happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                        ?.status === "connected",
                subscribe: happyAgents.subscribe,
            },
            // Mobile setup is offered with the connection itself, not once the
            // workspace loads, so a slow or failing catalog cannot hold it back.
            happyMobile: {
                get: () =>
                    happyAgents.get().happyAgents.find((entry) => entry.id === LOCAL_HAPPY_AGENT_ID)
                        ?.setup?.onboarding.mobile,
                subscribe: happyAgents.subscribe,
            },
        });
        const uisReconcile = (): void => {
            const entries = happyAgents.get().happyAgents;
            for (const entry of entries) {
                if (connectionUis.has(entry.id)) continue;
                connectionUis.set(
                    entry.id,
                    desktopConnectionUiCreate({
                        id: entry.id,
                        directory: happyAgents,
                        preferences: preferencesFor(entry.id),
                        sidebarVisibility,
                        ...(entry.id === LOCAL_HAPPY_AGENT_ID
                            ? {
                                  main: {
                                      router: happyAgentRouter,
                                      settings,
                                      modelPreferencesChanged,
                                      commandPalette,
                                      navigationOrder,
                                      sidebarCollapse,
                                  },
                              }
                            : {}),
                    }),
                );
            }
            for (const [id, ui] of connectionUis) {
                if (entries.some((entry) => entry.id === id)) continue;
                ui.dispose();
                connectionUis.delete(id);
            }
        };
        appDisposers.push(happyAgents.subscribe(uisReconcile));
        uisReconcile();
        appDisposers.push(() => {
            for (const ui of connectionUis.values()) ui.dispose();
            connectionUis.clear();
        });
        // A connection's Imported settings page says its apply error in its
        // own alert, so that connection's toast, still up as the page comes on
        // screen by whatever way, is taken away. Leaving the page brings it
        // back no more than any other change does: the failure was told. Every
        // connection's router is followed for where it is, after the UIs above
        // have been reconciled, and the directory for which one is shown.
        let configImportsPageShown: string | undefined;
        const configImportsPageCheck = (): void => {
            const shown = configImportsSettingsShown();
            if (shown === configImportsPageShown) return;
            configImportsPageShown = shown;
            if (shown !== undefined) toastDismiss(configImportsApplyToastId(shown));
        };
        const configImportsRouterStops = new Map<HappyAgentRouter, () => void>();
        const configImportsRoutersFollow = (): void => {
            const routers = new Set([...connectionUis.values()].map((ui) => ui.router));
            for (const [router, stop] of configImportsRouterStops) {
                if (routers.has(router)) continue;
                stop();
                configImportsRouterStops.delete(router);
            }
            for (const router of routers)
                if (!configImportsRouterStops.has(router))
                    configImportsRouterStops.set(
                        router,
                        router.subscribe("onResolved", configImportsPageCheck),
                    );
            configImportsPageCheck();
        };
        appDisposers.push(happyAgents.subscribe(configImportsRoutersFollow));
        configImportsRoutersFollow();
        appDisposers.push(() => {
            for (const stop of configImportsRouterStops.values()) stop();
            configImportsRouterStops.clear();
        });
        // A Happy link from a browser or another app opens only on the connection
        // whose instance it names. It waits while that one is not live yet and
        // never falls back to the one on screen.
        const happyLinkInbox = happyLinkInboxStoreCreate({
            resolve: (instanceId) => happyAgentDirectoryLinkTarget(happyAgents.get(), instanceId),
            open(id, url) {
                happyAgents.happyAgentActivate(id);
                happyAgentRouterHappyLinkOpen(
                    connectionUis.get(id)?.router ?? happyAgentRouter,
                    url,
                    id,
                );
            },
        });
        appDisposers.push(() => happyLinkInbox[Symbol.dispose]());
        appDisposers.push(happyAgents.subscribe(happyLinkInbox.targetsChange));
        // A Happy link the reader followed in an artifact or HTML preview page
        // opens on the Happy Agent on screen, as the same link in a message
        // does. One that names an instance is a page's word about where it
        // goes, so it opens only on that instance, the way a link from outside
        // the app does.
        const happyLinkUnsubscribe = desktopBridge.happyLinkOpenSubscribe?.((url) => {
            if (parseHappyUrl(url)?.instanceId !== undefined) happyLinkInbox.linkReceive(url);
            else happyAgentRouterHappyLinkOpen(activeRouter(), url);
        });
        if (happyLinkUnsubscribe) appDisposers.push(happyLinkUnsubscribe);
        // A share link clicked anywhere in the window opens in the app.
        appDisposers.push(happyShareLinkClicksRoute(document, happyLinkInbox.linkReceive));
        const happyLinksTake = async (): Promise<void> => {
            const take = desktopBridge.happyLinkExternalTake;
            if (!take) return;
            for (let url = await take(); url !== undefined; url = await take())
                happyLinkInbox.linkReceive(url);
        };
        const happyLinksReceived = desktopBridge.happyLinkExternalSubscribe?.(() => {
            void happyLinksTake().catch(() => undefined);
        });
        if (happyLinksReceived) appDisposers.push(happyLinksReceived);
        // A link that opened Happy waited in the shell for this window.
        void happyLinksTake().catch(() => undefined);
        let materialized = "";
        appDisposers.push(
            happyAgents.subscribe(() => {
                const current = happyAgents
                    .get()
                    .happyAgents.map(
                        (happyAgent) => `${happyAgent.id}:${happyAgent.session ? "up" : "down"}`,
                    )
                    .join(",");
                if (current === materialized) return;
                materialized = current;
                void happyAgentRouterConnectionChanged(happyAgentRouter);
            }),
        );
        // What is waiting for the person is a fact about the whole window, not
        // about the screen that happens to be open, so the Dock is marked from
        // the same directory the sidebar reads rather than from any one Happy Agent.
        appDisposers.push(
            dockUnreadPublish(happyAgents, projectsVisibility, attention, sidebarPins, (count) =>
                desktopBridge.dockUnreadSet(count),
            ),
        );
        // The person's app hooks hear about the same conversations the Dock counts; the
        // shell, not this window, decides from its own file whether any command runs.
        const appHooksPublisher = appHooksPublish({
            directory: happyAgents,
            projectsVisibility,
            attention,
            sidebarPins,
            fire: (event) => desktopBridge.appHookFire(event),
        });
        appHooks = appHooksPublisher;
        appDisposers.push(() => {
            appHooks = undefined;
            appHooksPublisher.dispose();
        });
        // Whether this computer is held out of sleep is likewise a fact about
        // the whole window: the choice is the window's, and what the agents are
        // doing is read from the same directory. The choice is remembered in the
        // desktop document beside the appearance; the resolved answer goes to
        // the shell, which is the only thing that can act on it.
        const { store: keepAwake, modeReceived: keepAwakeReceived } = keepAwakeStoreOwnedCreate({
            ...(preferences.initialKeepAwake === undefined
                ? {}
                : { mode: preferences.initialKeepAwake }),
            agentWorking: {
                get: () => happyAgentDirectoryAgentWorking(happyAgents.get()),
                subscribe: happyAgents.subscribe,
            },
        });
        appDisposers.push(
            keepAwake.subscribe(() => preferences.keepAwakeChanged(keepAwake.get().mode)),
        );
        appDisposers.push(keepAwakePublish(keepAwake, desktopBridge));
        configReceive = (next) => {
            preferences.configReceived(next, (settings) => {
                appearanceReceive?.(next);
                settingsReceived(settings);
                titleShimmerReceived(next.titleShimmerEnabled);
                keepAwakeReceived(next.keepAwake ?? "agent");
            });
        };
        // This window renders the Happy Agent tree directly rather than through `App`, so
        // it has to start the highlighting pool itself: without this the file
        // viewer and every diff in the primary desktop surface tokenize on the
        // main thread, which is exactly where a large file must not be parsed.
        root.render(
            <DesktopAppearance
                appearance={appearance}
                bridge={desktopBridge}
                powerSaving={powerSaving}
                usageDisplay={usageDisplay}
            >
                <DesktopZoomIndicator />
                <DesktopHappyLinkNotice store={happyLinkInbox} />
                <CodeHighlightWorkers>
                    <DesktopRenderer
                        connectionUis={connectionUis}
                        appearance={appearance}
                        commandPalette={commandPalette}
                        {...(daemon ? { daemon } : {})}
                        debug={debug}
                        {...(livePerformance ? { performance: livePerformance } : {})}
                        profiler={profiler}
                        onboarding={analytics.onboardingObserve(onboardingStore, welcome)}
                        browserContent={browserLocal ? undefined : desktopBrowserContentRender}
                        htmlPreview={browserLocal ? undefined : desktopHtmlPreviewRender}
                        artifactPage={browserLocal ? undefined : desktopArtifactPageRender}
                        bridge={desktopBridge}
                        mediaWindow={
                            browserLocal ? undefined : desktopMediaWindowOpen(desktopBridge)
                        }
                        experiments={experiments}
                        mobilePairingMethod={mobilePairingMethod}
                        projectsVisibility={projectsVisibility}
                        sidebarPins={sidebarPins}
                        statusBar={statusBar}
                        usageDisplay={usageDisplay}
                        gptLive={gptLive}
                        usageAnalytics={analytics.preference}
                        keepAwake={keepAwake}
                        navigationOrder={navigationOrder}
                        sidebarCollapse={sidebarCollapse}
                        sidebarVisibility={sidebarVisibility}
                        attention={attention}
                        // Only the Electron window hides its title bar; the browser
                        // development server renders the same tree with web chrome.
                        platform={browserLocal ? "web" : "desktop"}
                        happyAgentRouter={happyAgentRouter}
                        happyAgents={happyAgents}
                        localWebUpdate={localWebUpdateStoreCreate(localWebBuild)}
                        settings={settings}
                        titleShimmer={titleShimmer}
                        startupValues={startupValuesStoreCreate()}
                        store={runtimeStore}
                        welcome={welcome}
                        windowState={windowState}
                        surfaceWindowState={surfaceWindowState}
                        agentUpdate={agentUpdate}
                        agentReleaseNotes={agentReleaseNotes}
                        agentBroken={agentBroken}
                    />
                </CodeHighlightWorkers>
                {/* The window's one toast region, inside its appearance so toasts
                    take its light or dark; last, so its empty frame sits after
                    the workspace and moves nothing. */}
                <Toasts />
            </DesktopAppearance>,
        );
    };
    void desktopBridge.desktopConfigGet().then(start, (error: unknown) => {
        console.error("Could not read desktop preferences.", error);
        start({
            defaultEffort: HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
            defaultPermissionMode: "auto",
            modelPreferences: [],
            scrollbarVisibility: "automatic",
            version: 1,
        });
    });
}
