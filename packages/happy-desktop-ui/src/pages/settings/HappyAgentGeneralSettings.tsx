import { CircleAlertIcon, WifiOffIcon } from "lucide-react";
import { use, useId, useSyncExternalStore, type ReactNode } from "react";
import type {
    ChatWallpaper,
    HappyAgentCompletionSound,
    HappyAgentMenusSnapshot,
    HappyAgentNewSessionStart,
    HappyAgentPermissionMode,
} from "happy-desktop-state";
import { ChatWallpaperPicker } from "../../ChatWallpaperPicker";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import { ButtonGroup } from "../../components/ui/button-group";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldLabel,
    FieldTitle,
} from "../../components/ui/field";
import { Spinner } from "../../components/ui/spinner";
import { Switch } from "../../components/ui/switch";
import { ComposerModelControl, type ComposerModelControlProps } from "../../ComposerModelControl";
import { HappyAgentSessionControls } from "../../HappyAgentSessionControls";
import { SegmentedControl } from "../../SegmentedControl";
import { Select, type SelectOption } from "../../Select";
import { SIDEBAR_KEEP_AWAKE_OPTIONS, type SidebarKeepAwakeMode } from "../../SidebarKeepAwakeMenu";
import type { ThemeMode, ThemePalette } from "../../themes";
import { CustomThemeContext } from "../../WallpaperArt";
import {
    wallpaperShaderBlocked,
    wallpaperShaderBlockedSubscribe,
    wallpaperShaderUnblock,
} from "../../wallpaperShader";
import { HappyAgentProductAnalyticsSettings } from "./HappyAgentProductAnalyticsSettings";
import { HappyAgentSettingsPendingInline } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentThemeSettings } from "./HappyAgentThemeSettings";

/** The window's mode: shadcn-theme-provider's light, dark, or following the system. */
export type HappyAgentAppearanceChoice = ThemeMode;
export type HappyAgentScrollbarVisibilityChoice = "always" | "automatic";
/** Where a clicked web link opens: the side panel's browser tab, or the machine's browser. */
export type HappyAgentLinkOpenPlacementChoice = "panel" | "browser";

export type HappyAgentGeneralSettingsProps = {
    /** The window's mode, as the ThemeProvider has it. */
    appearance: HappyAgentAppearanceChoice;
    /** The window's colour palette, as the ThemeProvider has it. */
    palette: ThemePalette;
    scrollbarVisibility: HappyAgentScrollbarVisibilityChoice;
    linkOpenPlacement: HappyAgentLinkOpenPlacementChoice;
    /**
     * The model and effort a new session starts on, in the composer's own model
     * pill; while `newSessionStart` is `lastStarted`, starting a new session
     * replaces both with that session's. Its account headers are read-only: a
     * new session runs on the account last picked in a model menu. Absent once
     * the catalog failed.
     */
    defaultModel?: ComposerModelControlProps;
    /** Whether a new session follows the last one started or stays on the default model. */
    newSessionStart: HappyAgentNewSessionStart;
    onNewSessionStartChange: (start: HappyAgentNewSessionStart) => void;
    /**
     * The default model's menus, whose access list the composer's own access
     * picker shows; absent until the catalog is read.
     */
    defaultAccessMenus?: HappyAgentMenusSnapshot;
    /** Set while the catalog is still being read, so the pickers say so. */
    loading?: boolean;
    error?: string;
    /** Why daemon-backed defaults cannot currently be changed. Appearance remains local. */
    unavailable?: string;
    /** Whether active session, project, and workspace titles shimmer. */
    titleShimmerEnabled: boolean;
    /**
     * Animated avatars: placeholders move as their shaders instead of showing
     * their stills. Absent where the host keeps no such choice, which offers
     * no control.
     */
    avatarsAnimated?: boolean;
    onAvatarsAnimatedChange?: (animated: boolean) => void;
    /**
     * The picture behind every chat. Absent where the host keeps no such
     * choice, which offers no control.
     */
    chatWallpaper?: ChatWallpaper;
    /** The person's own picture, as an image URL, once they have chosen one. */
    chatWallpaperImage?: string;
    onChatWallpaperChange?: (wallpaper: ChatWallpaper) => void;
    /** A picture file chosen as the wallpaper; absent where the host keeps no picture. */
    onChatWallpaperImageChoose?: (file: File) => void;
    /**
     * Sync wallpaper: the chat wallpaper is shared with the person's other
     * devices through their Hermit Agents. Absent where the host shares
     * nothing, which offers no control.
     */
    chatWallpaperSync?: boolean;
    onChatWallpaperSyncChange?: (enabled: boolean) => void;
    /**
     * Whether the sidebar leaves out every connection's Projects section. Absent
     * where the host keeps no such choice, which offers no control.
     */
    projectsHidden?: boolean;
    onProjectsHiddenChange?: (hidden: boolean) => void;
    /** "Show in status bar" switches; absent where the host keeps no such choice. */
    statusBar?: {
        themeShown: boolean;
        keepAwakeShown: boolean;
        onThemeShownChange: (shown: boolean) => void;
        onKeepAwakeShownChange: (shown: boolean) => void;
    };
    /** When the computer is kept from sleeping; absent where the host cannot. */
    keepAwake?: SidebarKeepAwakeMode;
    onKeepAwakeChange?: (mode: SidebarKeepAwakeMode) => void;
    /**
     * When this connection chimes for a finished conversation. Absent where the
     * host plays no sound, which offers no control.
     */
    completionSound?: HappyAgentCompletionSound;
    onCompletionSoundChange?: (sound: HappyAgentCompletionSound) => void;
    /** Whether this window sends product analytics events. Absent where the host sends none. */
    usageAnalyticsEnabled?: boolean;
    /** The host refused to keep the last analytics choice. */
    usageAnalyticsSaveFailed?: boolean;
    onUsageAnalyticsChange?: (enabled: boolean) => void;
    /** Absent where the host does not manage updates. */
    previewUpdatesEnabled?: boolean;
    onPreviewUpdatesChange?: (enabled: boolean) => void;
    /** Application updates download automatically; only a completed download can be applied. */
    desktopUpdate?: {
        action: "refresh" | "restart";
        detail?: string;
        status: "available" | "downloading" | "downloaded";
        version?: string;
    };
    onDesktopUpdateApply?: () => void;
    /** The managed Happy Agent installation, absent outside the native desktop shell. */
    agent?: {
        availableVersion?: string;
        error?: string;
        installedVersion?: string;
        managed: boolean;
        message?: string;
        operation: "idle" | "checking" | "downloading" | "upgrading";
        runningVersion?: string;
        runtime: "stopped" | "starting" | "ready";
        updateAvailable: boolean;
        /**
         * A newer version already downloaded and waiting on the person. Its
         * presence turns the offer from "fetch this" into "stop the agent and
         * run it", which is the only half of an update anyone has to decide.
         */
        readyVersion?: string;
        /** Every version that can be run, newest first; empty before the first check. */
        versions: readonly {
            downloaded: boolean;
            prerelease: boolean;
            version: string;
        }[];
    };
    onAppearanceChange: (appearance: HappyAgentAppearanceChoice) => void;
    onPaletteChange: (palette: ThemePalette) => void;
    onScrollbarVisibilityChange: (visibility: HappyAgentScrollbarVisibilityChoice) => void;
    onLinkOpenPlacementChange: (placement: HappyAgentLinkOpenPlacementChoice) => void;
    onTitleShimmerChange: (enabled: boolean) => void;
    onPermissionModeChange: (mode: HappyAgentPermissionMode) => void;
    onAgentCheck?: () => void;
    onAgentUpgrade?: () => void;
    onAgentVersionSelect?: (version: string) => void;
    /** Drains and restarts the agent on the version it is already running. */
    onAgentRestart?: () => void;
};

const keepAwakeOptions = SIDEBAR_KEEP_AWAKE_OPTIONS.map(({ mode, label }) => ({
    value: mode,
    label,
}));

/** One settings row built directly from stock Field parts. */
function SettingsField(props: {
    label: string;
    description?: string;
    htmlFor?: string;
    orientation?: "horizontal" | "vertical";
    control: ReactNode;
}) {
    const orientation = props.orientation ?? "horizontal";
    const label = props.htmlFor ? (
        <FieldLabel htmlFor={props.htmlFor}>{props.label}</FieldLabel>
    ) : (
        <FieldTitle>{props.label}</FieldTitle>
    );
    return (
        <Field data-happy-desktop-ui="form-row" orientation={orientation}>
            {props.description ? (
                <FieldContent>
                    {label}
                    <FieldDescription>{props.description}</FieldDescription>
                </FieldContent>
            ) : (
                label
            )}
            <div
                className={
                    orientation === "vertical"
                        ? "flex min-w-0 flex-1"
                        : "flex shrink-0 items-center self-center"
                }
            >
                {props.control}
            </div>
        </Field>
    );
}

function StatusBarField(props: {
    idPrefix: string;
    name: string;
    label: string;
    shown: boolean;
    onChange: (shown: boolean) => void;
}) {
    const controlId = `${props.idPrefix}-status-bar-${props.name}`;
    return (
        <SettingsField
            control={
                <Switch
                    aria-label={`Show ${props.name} in status bar`}
                    checked={props.shown}
                    id={controlId}
                    onCheckedChange={props.onChange}
                    size="sm"
                />
            }
            htmlFor={controlId}
            label={props.label}
        />
    );
}

const scrollbarSegments = [
    { value: "automatic", label: "Automatic" },
    { value: "always", label: "Always visible" },
];

const completionSoundSegments = [
    { value: "always", label: "Always" },
    { value: "focused", label: "When focused" },
    { value: "never", label: "Never" },
];

const newSessionStartSegments = [
    { value: "lastStarted", label: "Last session" },
    { value: "default", label: "Default model" },
];

const linkOpenSegments = [
    { value: "panel", label: "Side panel" },
    { value: "browser", label: "Browser" },
];

/**
 * The General category: how the window looks, and what a new session on this
 * machine starts with. The model list is the daemon's catalog, so the picker
 * names one model rather than a per-provider matrix of defaults — the providers
 * already decide which models exist.
 */
export function HappyAgentGeneralSettings(props: HappyAgentGeneralSettingsProps) {
    const custom = use(CustomThemeContext);
    const shaderBlocked = useSyncExternalStore(
        wallpaperShaderBlockedSubscribe,
        () =>
            custom.theme?.wallpaper.style === "shader" &&
            wallpaperShaderBlocked(custom.theme.wallpaper.source),
        () => false,
    );
    const customWallpaperActive = custom.theme !== null && custom.theme.wallpaper.style !== "none";
    const idPrefix = useId();
    const wallpaperSyncId = `${idPrefix}-chat-wallpaper-sync`;
    const shimmerId = `${idPrefix}-title-shimmer`;
    const avatarsId = `${idPrefix}-avatars-animated`;
    const projectsId = `${idPrefix}-projects-hidden`;
    const keepAwakeId = `${idPrefix}-keep-awake`;
    const previewUpdatesId = `${idPrefix}-preview-updates`;
    return (
        <>
            {props.error ? (
                <Alert variant="destructive">
                    <CircleAlertIcon />
                    <AlertTitle>Models unavailable</AlertTitle>
                    <AlertDescription>{props.error}</AlertDescription>
                </Alert>
            ) : null}
            {props.unavailable ? (
                <Alert role="status">
                    <WifiOffIcon />
                    <AlertTitle>Hermit Agent reconnecting</AlertTitle>
                    <AlertDescription>{props.unavailable}</AlertDescription>
                </Alert>
            ) : null}
            <HappyAgentSettingsSection title="Appearance">
                <HappyAgentThemeSettings
                    customThemeName={custom.theme?.name}
                    mode={props.appearance}
                    onModeChange={props.onAppearanceChange}
                    onPaletteChange={(next) => {
                        if (custom.theme) custom.remove?.();
                        props.onPaletteChange(next);
                    }}
                    palette={props.palette}
                />
                {custom.theme && custom.remove ? (
                    <SettingsField
                        control={
                            <div className="flex items-center gap-2">
                                {shaderBlocked && custom.theme.wallpaper.style === "shader" ? (
                                    <Button
                                        onClick={() => {
                                            if (custom.theme?.wallpaper.style === "shader")
                                                wallpaperShaderUnblock(
                                                    custom.theme.wallpaper.source,
                                                );
                                        }}
                                        size="sm"
                                        type="button"
                                        variant="outline"
                                    >
                                        Run shader
                                    </Button>
                                ) : null}
                                <Button
                                    onClick={custom.remove}
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                >
                                    Remove
                                </Button>
                            </div>
                        }
                        description={
                            shaderBlocked
                                ? `Active custom theme: ${custom.theme.name} (shader paused after graphics error)`
                                : `Active custom theme: ${custom.theme.name}`
                        }
                        label="Custom theme"
                    />
                ) : null}
                {props.statusBar ? (
                    <StatusBarField
                        idPrefix={idPrefix}
                        label="Mode switch in status bar"
                        name="theme"
                        onChange={props.statusBar.onThemeShownChange}
                        shown={props.statusBar.themeShown}
                    />
                ) : null}
                {props.chatWallpaper && props.onChatWallpaperChange && !customWallpaperActive ? (
                    <SettingsField
                        control={
                            <ChatWallpaperPicker
                                aria-label="Chat wallpaper"
                                image={props.chatWallpaperImage}
                                onChange={props.onChatWallpaperChange}
                                onImageChoose={props.onChatWallpaperImageChoose}
                                value={props.chatWallpaper}
                            />
                        }
                        description={
                            props.chatWallpaperSync === true && props.onChatWallpaperSyncChange
                                ? "Shown behind every chat on this computer and your synced devices"
                                : "Shown behind every chat on this computer"
                        }
                        label="Chat wallpaper"
                        orientation="vertical"
                    />
                ) : null}
                {props.chatWallpaper &&
                props.onChatWallpaperSyncChange &&
                !customWallpaperActive ? (
                    <SettingsField
                        control={
                            <Switch
                                aria-label="Sync wallpaper"
                                checked={props.chatWallpaperSync === true}
                                id={wallpaperSyncId}
                                onCheckedChange={props.onChatWallpaperSyncChange}
                                size="sm"
                            />
                        }
                        description="Use the same wallpaper on your other computers and your phone"
                        htmlFor={wallpaperSyncId}
                        label="Sync wallpaper"
                    />
                ) : null}
                <SettingsField
                    control={
                        <SegmentedControl
                            onChange={(value) =>
                                props.onScrollbarVisibilityChange(
                                    value as HappyAgentScrollbarVisibilityChoice,
                                )
                            }
                            segments={scrollbarSegments}
                            size="small"
                            value={props.scrollbarVisibility}
                        />
                    }
                    description="Automatic hides them two seconds after scrolling stops"
                    label="Scrollbars"
                />
                <SettingsField
                    control={
                        <Switch
                            aria-label="Shimmer active titles"
                            checked={props.titleShimmerEnabled}
                            id={shimmerId}
                            onCheckedChange={props.onTitleShimmerChange}
                            size="sm"
                        />
                    }
                    description="Animate running session, project, and workspace names"
                    htmlFor={shimmerId}
                    label="Shimmer active titles"
                />
                {props.onAvatarsAnimatedChange ? (
                    <SettingsField
                        control={
                            <Switch
                                aria-label="Animated avatars"
                                checked={props.avatarsAnimated === true}
                                id={avatarsId}
                                onCheckedChange={props.onAvatarsAnimatedChange}
                                size="sm"
                            />
                        }
                        description="Avatars without a picture move. Uses more CPU, GPU, and battery."
                        htmlFor={avatarsId}
                        label="Animated avatars"
                    />
                ) : null}
                {props.onProjectsHiddenChange ? (
                    <SettingsField
                        control={
                            <Switch
                                aria-label="Hide projects"
                                checked={props.projectsHidden === true}
                                id={projectsId}
                                onCheckedChange={props.onProjectsHiddenChange}
                                size="sm"
                            />
                        }
                        description="Leave Projects out of the sidebar on every connection. Bots and tasks stay."
                        htmlFor={projectsId}
                        label="Hide projects"
                    />
                ) : null}
            </HappyAgentSettingsSection>
            {props.keepAwake && props.onKeepAwakeChange ? (
                <HappyAgentSettingsSection title="Keep awake">
                    <SettingsField
                        control={
                            <div className="w-70">
                                <Select
                                    aria-label="Keep computer awake"
                                    fullWidth
                                    id={keepAwakeId}
                                    onValueChange={(value) =>
                                        props.onKeepAwakeChange?.(value as SidebarKeepAwakeMode)
                                    }
                                    options={keepAwakeOptions}
                                    size="small"
                                    value={props.keepAwake}
                                />
                            </div>
                        }
                        description="Only agents on this computer count. The display can still sleep."
                        htmlFor={keepAwakeId}
                        label="Keep computer awake"
                    />
                    {props.statusBar ? (
                        <StatusBarField
                            idPrefix={idPrefix}
                            label="Keep-awake switch in status bar"
                            name="keep-awake"
                            onChange={props.statusBar.onKeepAwakeShownChange}
                            shown={props.statusBar.keepAwakeShown}
                        />
                    ) : null}
                </HappyAgentSettingsSection>
            ) : null}
            {props.completionSound && props.onCompletionSoundChange ? (
                <HappyAgentSettingsSection title="Sound">
                    <SettingsField
                        control={
                            <SegmentedControl
                                aria-label="Completion sound"
                                onChange={(value) =>
                                    props.onCompletionSoundChange?.(
                                        value as HappyAgentCompletionSound,
                                    )
                                }
                                segments={completionSoundSegments}
                                size="small"
                                value={props.completionSound}
                            />
                        }
                        description="Plays when a conversation finishes. Saved per connection."
                        label="Completion sound"
                    />
                </HappyAgentSettingsSection>
            ) : null}
            <HappyAgentSettingsSection title="Links">
                <SettingsField
                    control={
                        <SegmentedControl
                            aria-label="Open links in"
                            onChange={(value) =>
                                props.onLinkOpenPlacementChange(
                                    value as HappyAgentLinkOpenPlacementChoice,
                                )
                            }
                            segments={linkOpenSegments}
                            size="small"
                            value={props.linkOpenPlacement}
                        />
                    }
                    description="A link's own menu can always open it the other way"
                    label="Open links in"
                />
            </HappyAgentSettingsSection>
            <HappyAgentSettingsSection
                description="Saved to your account, so they follow you across devices."
                title="New sessions"
            >
                <SettingsField
                    control={
                        <SegmentedControl
                            aria-label="New sessions start on"
                            data-testid="happy-agent-settings-new-session-start"
                            disabled={props.unavailable !== undefined}
                            onChange={(value) =>
                                props.onNewSessionStartChange(value as HappyAgentNewSessionStart)
                            }
                            segments={newSessionStartSegments}
                            size="small"
                            value={props.newSessionStart}
                        />
                    }
                    description={
                        props.newSessionStart === "lastStarted"
                            ? "The model and effort of the last session you started"
                            : "The model and effort chosen below"
                    }
                    label="New sessions start on"
                />
                <SettingsField
                    control={
                        props.loading ? (
                            <HappyAgentSettingsPendingInline label="Reading the model catalog…" />
                        ) : props.defaultModel ? (
                            <ComposerModelControl
                                {...props.defaultModel}
                                data-testid="happy-agent-settings-default-model"
                                disabled={
                                    props.defaultModel.disabled === true ||
                                    props.unavailable !== undefined
                                }
                            />
                        ) : null
                    }
                    description={
                        props.newSessionStart === "lastStarted"
                            ? "Follows the last session you started, on the account you last picked"
                            : "Runs on the account you last picked in a chat"
                    }
                    label="Default model"
                />
                <SettingsField
                    control={
                        <HappyAgentSessionControls
                            data-testid="happy-agent-settings-default-access"
                            disabled={
                                props.defaultAccessMenus === undefined ||
                                props.unavailable !== undefined
                            }
                            fields={["permission"]}
                            menus={props.defaultAccessMenus}
                            onEffortChange={() => undefined}
                            onModelChange={() => undefined}
                            onPermissionModeChange={props.onPermissionModeChange}
                            onServiceTierChange={() => undefined}
                            variant="ghost"
                        />
                    }
                    description="What a new session may do without asking"
                    label="Default access mode"
                />
            </HappyAgentSettingsSection>
            {props.agent || props.onPreviewUpdatesChange || props.desktopUpdate ? (
                <HappyAgentSettingsSection title="Hermit Agent">
                    {props.agent ? (
                        <HappyAgentVersionRow
                            agent={props.agent}
                            {...(props.onAgentCheck ? { onAgentCheck: props.onAgentCheck } : {})}
                            {...(props.onAgentRestart
                                ? { onAgentRestart: props.onAgentRestart }
                                : {})}
                            {...(props.onAgentUpgrade
                                ? { onAgentUpgrade: props.onAgentUpgrade }
                                : {})}
                            {...(props.onAgentVersionSelect
                                ? { onAgentVersionSelect: props.onAgentVersionSelect }
                                : {})}
                        />
                    ) : null}
                    {props.desktopUpdate ? (
                        <SettingsField
                            control={
                                <div className="flex items-center gap-3 text-sm">
                                    <span aria-live="polite" role="status">
                                        {props.desktopUpdate.status === "downloaded"
                                            ? `Ready to ${props.desktopUpdate.action}`
                                            : props.desktopUpdate.status === "downloading"
                                              ? `Downloading${props.desktopUpdate.detail ? ` · ${props.desktopUpdate.detail}` : "…"}`
                                              : "Ready to download"}
                                    </span>
                                    {props.desktopUpdate.status === "downloaded" &&
                                    props.onDesktopUpdateApply ? (
                                        <Button
                                            onClick={props.onDesktopUpdateApply}
                                            size="sm"
                                            variant="secondary"
                                        >
                                            {props.desktopUpdate.action === "refresh"
                                                ? "Refresh"
                                                : "Restart"}
                                        </Button>
                                    ) : null}
                                </div>
                            }
                            description={
                                props.desktopUpdate.version
                                    ? `Version ${props.desktopUpdate.version} · Updates download automatically.`
                                    : "Updates download automatically."
                            }
                            label="Desktop update"
                        />
                    ) : null}
                    {props.onPreviewUpdatesChange ? (
                        <SettingsField
                            control={
                                <Switch
                                    aria-label="Preview updates"
                                    checked={props.previewUpdatesEnabled === true}
                                    id={previewUpdatesId}
                                    onCheckedChange={props.onPreviewUpdatesChange}
                                    size="sm"
                                />
                            }
                            description="Offer preview Desktop and Hermit Agent releases. Turning this off never downgrades."
                            htmlFor={previewUpdatesId}
                            label="Preview updates"
                        />
                    ) : null}
                </HappyAgentSettingsSection>
            ) : null}
            {props.usageAnalyticsEnabled !== undefined && props.onUsageAnalyticsChange ? (
                <HappyAgentProductAnalyticsSettings
                    enabled={props.usageAnalyticsEnabled}
                    {...(props.usageAnalyticsSaveFailed ? { saveFailed: true } : {})}
                    onChange={props.onUsageAnalyticsChange}
                />
            ) : null}
        </>
    );
}

type HappyAgentAgent = NonNullable<HappyAgentGeneralSettingsProps["agent"]>;

/**
 * The Hermit Agent's version: a stock vertical Field whose words lead and whose
 * controls (the version Select, then the update, check and restart buttons as
 * a ButtonGroup) wrap under them, so the row fits any width.
 */
function HappyAgentVersionRow(props: {
    readonly agent: HappyAgentAgent;
    readonly onAgentCheck?: () => void;
    readonly onAgentRestart?: () => void;
    readonly onAgentUpgrade?: () => void;
    readonly onAgentVersionSelect?: (version: string) => void;
}) {
    const { agent } = props;
    const versionId = useId();
    const picker = agent.managed && props.onAgentVersionSelect !== undefined;
    const check = agent.managed && props.onAgentCheck !== undefined;
    const restart = agent.managed && props.onAgentRestart !== undefined;
    const description = `${agentRuntimeLabel(agent.runtime, agent.runningVersion)}. ${agentDescription(agent)} Switching or restarting lets running work finish first.`;
    return (
        <Field data-happy-desktop-ui="form-row">
            <FieldContent>
                {picker ? (
                    <FieldLabel htmlFor={versionId}>Version</FieldLabel>
                ) : (
                    <FieldTitle>Version</FieldTitle>
                )}
                <FieldDescription>{description}</FieldDescription>
            </FieldContent>
            <div className="flex flex-wrap items-center gap-2">
                {/* Downloading says so right here and nowhere else. It interrupts
                    nobody, so it gets a line in the row it belongs to rather than
                    the window. */}
                {agent.managed &&
                (agent.operation === "checking" || agent.operation === "downloading") ? (
                    <HappyAgentSettingsPendingInline
                        label={agent.operation === "checking" ? "Checking…" : "Downloading…"}
                    />
                ) : null}
                {picker ? (
                    <div className="w-56">
                        <Select
                            aria-label="Hermit Agent version"
                            disabled={agent.operation !== "idle" || agent.versions.length === 0}
                            fullWidth
                            id={versionId}
                            onValueChange={(version) => props.onAgentVersionSelect?.(version)}
                            options={agentVersionOptions(agent.versions, agent.availableVersion)}
                            placeholder={
                                agent.versions.length === 0
                                    ? "No versions read yet"
                                    : "Choose a version"
                            }
                            size="small"
                            value={agent.installedVersion}
                        />
                    </div>
                ) : (
                    <span className="font-mono text-sm">
                        {!agent.managed
                            ? "External"
                            : agent.installedVersion
                              ? `v${agent.installedVersion}`
                              : "Not installed"}
                    </span>
                )}
                {agent.managed && agent.updateAvailable && props.onAgentUpgrade ? (
                    <Button
                        disabled={agent.operation === "upgrading"}
                        onClick={props.onAgentUpgrade}
                        size="sm"
                        variant="secondary"
                    >
                        {agent.operation === "upgrading" ? (
                            <Spinner data-icon="inline-start" />
                        ) : null}
                        {/* "Install" once the bytes are already here, which is the
                            ordinary case: the fetch happened on its own, and what is
                            left to agree to is the interruption. */}
                        {agent.readyVersion
                            ? `Install v${agent.readyVersion}`
                            : agent.availableVersion
                              ? `Update to ${agent.availableVersion}`
                              : "Update"}
                    </Button>
                ) : null}
                {check || restart ? (
                    <ButtonGroup aria-label="Hermit Agent">
                        {check ? (
                            <Button
                                disabled={agent.operation !== "idle"}
                                onClick={props.onAgentCheck}
                                size="sm"
                                variant="secondary"
                            >
                                Check for updates
                            </Button>
                        ) : null}
                        {restart ? (
                            <Button
                                disabled={agent.operation !== "idle"}
                                onClick={props.onAgentRestart}
                                size="sm"
                                variant="secondary"
                            >
                                Restart
                            </Button>
                        ) : null}
                    </ButtonGroup>
                ) : null}
            </div>
        </Field>
    );
}

/**
 * The picker's rows. Each says what choosing it would cost — a version already
 * on this machine starts immediately, anything else is a download — and which
 * one the automatic check considers current.
 */
function agentVersionOptions(
    versions: NonNullable<HappyAgentGeneralSettingsProps["agent"]>["versions"],
    latestVersion: string | undefined,
): SelectOption[] {
    return versions.map((entry) => {
        const notes = [
            entry.version === latestVersion ? "Latest" : undefined,
            entry.prerelease ? "Pre-release" : undefined,
            entry.downloaded ? "Downloaded" : undefined,
        ].filter((note) => note !== undefined);
        return {
            label:
                notes.length > 0 ? `v${entry.version} · ${notes.join(" · ")}` : `v${entry.version}`,
            value: entry.version,
        };
    });
}

function agentDescription(agent: NonNullable<HappyAgentGeneralSettingsProps["agent"]>): string {
    if (!agent.managed) return "This daemon is supplied by an external development environment.";
    if (agent.error)
        return `Hermit Agent reported: ${agent.error} Update checks continue automatically.`;
    return (
        agent.message ??
        (agent.updateAvailable ? "A newer verified release is ready." : "Up to date.")
    );
}

function agentRuntimeLabel(
    runtime: NonNullable<HappyAgentGeneralSettingsProps["agent"]>["runtime"],
    runningVersion: string | undefined,
): string {
    switch (runtime) {
        case "ready":
            return runningVersion ? `Running · v${runningVersion}` : "Running";
        case "starting":
            return "Starting";
        case "stopped":
            return "Stopped";
    }
}
