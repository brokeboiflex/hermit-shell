import type { ReactNode } from "react";
import { DesktopMobileSetup } from "../../src/DesktopMobileSetup";
import { LocalOnboardingScreen } from "../../src/LocalOnboardingScreen";
import type {
    MobileDirectConnectorState,
    MobileDirectRemoval,
} from "../../src/MobileDirectConnection";
import {
    HappyAgentMobileSettings,
    type HappyAgentMobileSettingsProps,
} from "../../src/pages/settings/HappyAgentMobileSettings";
import {
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
} from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { DialogScreen } from "../specimenDialog";
import { devices, direct, relayWaiting } from "./mobilePairingFixtures";
import {
    directSectionSpecimen,
    mobileLinkSpecimen,
    pairingOptionsSpecimen,
    setupPairingOptions,
    type PairingVariant,
} from "./mobilePairingSpecimens";

/** The page plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-021";

const noop = () => undefined;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General" },
    { icon: "users", id: "account", label: "Account" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference" },
    { group: "Advanced", icon: "code", id: "debug", label: "Dev tools" },
];

/** The window Happy opens at, and the smallest one it allows. */
const defaultWindow = { width: 1100, height: 760 } as const;
const minimumWindow = { width: 720, height: 640 } as const;

interface SettingsState {
    readonly direct: MobileDirectConnectorState;
    /** This Happy Agent has no direct connection: no direct section. */
    readonly directSectionOff?: boolean;
    readonly pairing?: PairingVariant;
    readonly relay?: Partial<HappyAgentMobileSettingsProps>;
    readonly removal?: MobileDirectRemoval;
    readonly unavailable?: string;
}

/**
 * What a screen shows: Settings › Mobile access in a state, drawn by
 * `settingsView`, or any other finished view.
 */
type ScreenView =
    | { readonly kind: "settings"; readonly state: SettingsState }
    | { readonly kind: "view"; readonly node: ReactNode };

function settings(state: SettingsState): ScreenView {
    return { kind: "settings", state };
}

function view(node: ReactNode): ScreenView {
    return { kind: "view", node };
}

/**
 * Whether the screen's state includes a stock dialog (pairing a phone,
 * removing one), which covers the whole window: its specimen opens it from a
 * trigger, as `DialogScreen` does, instead of every such screen mounting its
 * dialog over the page at once.
 */
function settingsDialog(state: SettingsState): boolean {
    return state.pairing !== undefined || state.removal !== undefined;
}

/** Settings › Mobile access in `props`' state, its dialog drawn only while `open`. */
function settingsView(props: SettingsState, open: boolean, close: () => void) {
    return (
        <HappyAgentSettingsShell
            activeCategoryId="mobile-access"
            categories={categories}
            description="This Hermit Agent's connection to your phones"
            onCategorySelect={noop}
            onClose={noop}
            title="Mobile access"
        >
            <HappyAgentMobileSettings
                configured={false}
                {...(props.directSectionOff
                    ? {}
                    : {
                          direct: directSectionSpecimen(props.direct, {
                              ...(props.removal && open ? { removal: props.removal } : {}),
                              onRemoveCancel: close,
                              ...(props.unavailable ? { unavailable: props.unavailable } : {}),
                          }),
                      })}
                onDisconnect={noop}
                onPairingOptionsClose={close}
                onPairingOptionsOpen={noop}
                {...(props.pairing && open
                    ? {
                          pairingOptions: pairingOptionsSpecimen("dialog", {
                              ...props.pairing,
                              ...(props.unavailable ? { unavailable: props.unavailable } : {}),
                          }),
                      }
                    : {})}
                status={props.pairing ? "pairing" : "disconnected"}
                {...(props.unavailable ? { unavailable: props.unavailable } : {})}
                {...props.relay}
            />
        </HappyAgentSettingsShell>
    );
}

function setup(variant: PairingVariant) {
    return (
        <DesktopMobileSetup
            appearance="dark"
            onboarding
            onContinue={noop}
            onSkip={noop}
            pairingOptions={setupPairingOptions(variant)}
            step={{ kind: "link", phase: { kind: "checking" } }}
        />
    );
}

function remote(variant: PairingVariant) {
    return (
        <LocalOnboardingScreen
            appearance="dark"
            happyMobilePairingOptions={setupPairingOptions(variant)}
            onAssistantsContinue={noop}
            onConnectRetry={noop}
            onHappyMobileConnect={noop}
            onHappyMobileSkip={noop}
            showSteps
            view={{ kind: "happy-mobile-pairing" }}
        />
    );
}

/** Holds a window-fixed dialog inside its own viewport rather than the workbench's. */
function contained(children: ReactNode) {
    return (
        <div
            style={{
                display: "flex",
                height: "100%",
                position: "relative",
                transform: "translateZ(0)",
                width: "100%",
            }}
        >
            {children}
        </div>
    );
}

const settingsScreens: readonly {
    readonly id: string;
    readonly label: string;
    readonly render: () => ScreenView;
}[] = [
    {
        id: "idle",
        label: "Connect a phone, relay and direct sections",
        render: () => settings({ direct: direct.closed }),
    },
    {
        id: "method-relay",
        label: "Direct | Relay · Relay picked",
        render: () =>
            settings({
                direct: direct.closed,
                directSectionOff: true,
                pairing: { direct: direct.closed, relay: relayWaiting, method: "relay" },
            }),
    },
    {
        id: "method-direct",
        label: "Direct | Relay · Direct, the default",
        render: () =>
            settings({
                direct: direct.closed,
                pairing: { direct: direct.waiting, relay: relayWaiting, method: "direct" },
            }),
    },
    {
        id: "link-intro",
        label: "Link a phone · get the app",
        render: () => view(mobileLinkSpecimen({ categories, step: { kind: "intro" } })),
    },
    {
        id: "link-relay",
        label: "Link a phone · Relay code",
        render: () =>
            view(
                mobileLinkSpecimen({
                    categories,
                    step: { kind: "link", phase: { kind: "checking" } },
                    pairing: { direct: direct.closed, relay: relayWaiting, method: "relay" },
                }),
            ),
    },
    {
        id: "link-direct",
        label: "Link a phone · Direct code",
        render: () =>
            view(
                mobileLinkSpecimen({
                    categories,
                    step: { kind: "link", phase: { kind: "checking" } },
                    pairing: { direct: direct.waiting, relay: relayWaiting, method: "direct" },
                }),
            ),
    },
    {
        id: "link-direct-failed",
        label: "Link a phone · direct pairing failed",
        render: () =>
            view(
                mobileLinkSpecimen({
                    categories,
                    step: { kind: "link", phase: { kind: "checking" } },
                    pairing: { direct: direct.failed, relay: relayWaiting, method: "direct" },
                }),
            ),
    },
    {
        id: "link-relay-failed",
        label: "Link a phone · relay failed",
        render: () =>
            view(
                mobileLinkSpecimen({
                    categories,
                    step: {
                        kind: "link",
                        phase: { kind: "failed", message: "Hermit couldn't reach its server." },
                    },
                    pairing: {
                        direct: direct.closed,
                        relay: { kind: "failed", message: "Hermit couldn't reach its server." },
                        method: "relay",
                    },
                }),
            ),
    },
    {
        id: "link-verifying",
        label: "Link a phone · emoji step",
        render: () =>
            view(
                mobileLinkSpecimen({
                    categories,
                    step: { kind: "link", phase: { kind: "checking" } },
                    pairing: {
                        direct: direct.phoneConfirmed,
                        relay: relayWaiting,
                        method: "direct",
                    },
                }),
            ),
    },
    {
        id: "link-completed",
        label: "Link a phone · paired directly, Done",
        render: () =>
            view(
                mobileLinkSpecimen({
                    categories,
                    step: { kind: "link", phase: { kind: "checking" } },
                    pairing: { direct: direct.completed, relay: relayWaiting, method: "direct" },
                }),
            ),
    },
    {
        id: "link-connected",
        label: "Link a phone · linked through the relay",
        render: () =>
            view(mobileLinkSpecimen({ categories, step: { kind: "connected", online: true } })),
    },
    {
        id: "codes",
        label: "Both codes, side by side",
        render: () =>
            settings({
                direct: direct.waiting,
                pairing: { direct: direct.waiting, relay: relayWaiting },
            }),
    },
    {
        id: "phone-connected",
        label: "Phone connected, verifying…",
        render: () =>
            settings({
                direct: direct.connected,
                pairing: { direct: direct.connected, relay: relayWaiting },
            }),
    },
    {
        id: "verifying",
        label: "Emoji step · nobody confirmed",
        render: () =>
            settings({
                direct: direct.verifying,
                pairing: { direct: direct.verifying, relay: relayWaiting },
            }),
    },
    {
        id: "phone-confirmed",
        label: "Emoji step · phone confirmed",
        render: () =>
            settings({
                direct: direct.phoneConfirmed,
                pairing: { direct: direct.phoneConfirmed, relay: relayWaiting },
            }),
    },
    {
        id: "desktop-confirmed",
        label: "Emoji step · waiting for the phone",
        render: () =>
            settings({
                direct: direct.desktopConfirmed,
                pairing: { direct: direct.desktopConfirmed, relay: relayWaiting },
            }),
    },
    {
        id: "completed",
        label: "Direct pairing completed",
        render: () =>
            settings({
                direct: direct.completed,
                pairing: { direct: direct.completed, relay: relayWaiting },
            }),
    },
    {
        id: "rejected",
        label: "Rejected by the phone",
        render: () =>
            settings({
                direct: direct.rejected,
                pairing: { direct: direct.rejected, relay: relayWaiting },
            }),
    },
    {
        id: "cancelled",
        label: "Cancelled on this computer",
        render: () =>
            settings({
                direct: direct.cancelled,
                pairing: { direct: direct.cancelled, relay: relayWaiting },
            }),
    },
    {
        id: "expired",
        label: "Verification timed out",
        render: () =>
            settings({
                direct: direct.expiredVerifying,
                pairing: { direct: direct.expiredVerifying, relay: relayWaiting },
            }),
    },
    {
        id: "code-expired",
        label: "Direct code expired before a scan",
        render: () =>
            settings({
                direct: direct.expiredBeforeScan,
                pairing: { direct: direct.expiredBeforeScan, relay: relayWaiting },
            }),
    },
    {
        id: "failed",
        label: "Direct pairing failed",
        render: () =>
            settings({
                direct: direct.failed,
                pairing: { direct: direct.failed, relay: relayWaiting },
            }),
    },
    {
        id: "relay-failed",
        label: "Relay failed, direct unaffected",
        render: () =>
            settings({
                direct: direct.waiting,
                pairing: {
                    direct: direct.waiting,
                    relay: { kind: "failed", message: "Hermit couldn't reach its server." },
                },
            }),
    },
    {
        id: "relay-connected",
        label: "Relay already linked; direct pairs another phone",
        render: () =>
            settings({
                direct: direct.waiting,
                pairing: { direct: direct.waiting, relay: { kind: "connected" } },
                relay: { configured: true, status: "connected" },
            }),
    },
    {
        id: "paired-devices",
        label: "Phones paired directly",
        render: () => settings({ direct: direct.paired }),
    },
    {
        id: "remove-confirm",
        label: "Remove a directly paired phone",
        render: () =>
            settings({
                direct: direct.paired,
                removal: { deviceId: devices[0]?.id ?? "", pending: false },
            }),
    },
    {
        id: "direct-disabled",
        label: "Direct connection disabled",
        render: () =>
            settings({
                direct: direct.disabled,
                pairing: { direct: direct.disabled, relay: relayWaiting },
            }),
    },
    {
        id: "direct-starting",
        label: "Direct socket opening",
        render: () =>
            settings({
                direct: direct.starting,
                pairing: { direct: direct.starting, relay: relayWaiting },
            }),
    },
    {
        id: "direct-socket-failed",
        label: "Direct socket failed",
        render: () =>
            settings({
                direct: direct.socketFailed,
                pairing: { direct: direct.socketFailed, relay: relayWaiting },
            }),
    },
    {
        id: "older-agent",
        label: "Older Hermit Agent (404)",
        render: () =>
            settings({
                direct: direct.unsupported,
                pairing: { direct: direct.unsupported, relay: relayWaiting },
            }),
    },
    {
        id: "unavailable",
        label: "Hermit Agent reconnecting",
        render: () =>
            settings({
                direct: direct.paired,
                unavailable: "Hermit Agent is reconnecting. Actions return when it is back.",
            }),
    },
];

const setupScreens: readonly {
    readonly id: string;
    readonly label: string;
    readonly render: () => ScreenView;
}[] = [
    {
        id: "setup-codes",
        label: "Onboarding · both codes",
        render: () => view(setup({ direct: direct.waiting, relay: relayWaiting })),
    },
    {
        id: "setup-method-relay",
        label: "Onboarding · Relay | Direct, Relay",
        render: () => view(setup({ direct: direct.closed, relay: relayWaiting, method: "relay" })),
    },
    {
        id: "setup-method-direct",
        label: "Onboarding · Relay | Direct, Direct",
        render: () =>
            view(setup({ direct: direct.waiting, relay: relayWaiting, method: "direct" })),
    },
    {
        id: "setup-verifying",
        label: "Onboarding · emoji step",
        render: () => view(setup({ direct: direct.phoneConfirmed, relay: relayWaiting })),
    },
    {
        id: "setup-relay-failed",
        label: "Onboarding · relay failed, direct code shown",
        render: () =>
            view(
                setup({
                    direct: direct.waiting,
                    relay: { kind: "failed", message: "Hermit couldn't reach its server." },
                }),
            ),
    },
    {
        id: "setup-older-agent",
        label: "Onboarding · older Hermit Agent",
        render: () => view(setup({ direct: direct.unsupported, relay: relayWaiting })),
    },
    {
        id: "setup-completed",
        label: "Onboarding · paired directly, Continue",
        render: () => view(setup({ direct: direct.completed, relay: relayWaiting })),
    },
    {
        id: "remote-codes",
        label: "Remote onboarding · both codes",
        render: () => view(remote({ direct: direct.waiting, relay: relayWaiting })),
    },
];

/** Settings screens also shown in the dark appearance, at the window Happy opens at. */
const darkSettingsScreens = new Set(["link-relay", "link-direct"]);

/** Settings screens also shown at the smallest window, where the codes stack. */
const narrowSettingsScreens = new Set([
    "method-relay",
    "method-direct",
    "link-intro",
    "link-relay",
    "link-direct",
    "codes",
    "verifying",
    "older-agent",
    "paired-devices",
]);

/**
 * One screen at `window`, pinned to `mode`: a window-sized frame, or, when its
 * state includes a dialog, the frame with the dialog closed under an outline
 * trigger that opens it over the whole window.
 */
function screenSpecimen(props: {
    readonly detail: string;
    readonly label: string;
    readonly mode: "dark" | "light";
    readonly number: string;
    readonly screen: string;
    readonly view: ScreenView;
    readonly window: { readonly width: number; readonly height: number };
}) {
    const shown = props.view;
    if (shown.kind === "settings" && settingsDialog(shown.state))
        return (
            <Specimen
                detail={props.detail}
                key={props.screen}
                label={props.label}
                number={props.number}
            >
                <DialogScreen window={props.window}>
                    {(open, close) => (
                        <ThemeScope mode={props.mode}>
                            {contained(settingsView(shown.state, open, close))}
                        </ThemeScope>
                    )}
                </DialogScreen>
            </Specimen>
        );
    return (
        <FullScreenSpecimen
            detail={props.detail}
            key={props.screen}
            label={props.label}
            number={props.number}
            screen={props.screen}
            window={props.window}
        >
            <ThemeScope mode={props.mode}>
                {contained(
                    shown.kind === "settings" ? settingsView(shown.state, false, noop) : shown.node,
                )}
            </ThemeScope>
        </FullScreenSpecimen>
    );
}

export function MobilePairingFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Pairing a phone with both methods side by side, in Settings › Mobile access and in first-run setup. Each viewport is named for `pnpm blueprint:screens`."
            title="Mobile pairing flow"
        >
            {[defaultWindow, minimumWindow].flatMap((window) =>
                settingsScreens.flatMap((screen, index) => {
                    // The smallest window shows the screens whose layout changes in it.
                    if (window === minimumWindow && !narrowSettingsScreens.has(screen.id))
                        return [];
                    const number = String(index + 1).padStart(2, "0");
                    const size = `${String(window.width)}x${String(window.height)}`;
                    return [
                        screenSpecimen({
                            detail: `${String(window.width)} × ${String(window.height)}`,
                            label: screen.label,
                            mode: "light",
                            number,
                            screen: `${number}-${screen.id}-${size}`,
                            view: screen.render(),
                            window,
                        }),
                    ];
                }),
            )}
            {settingsScreens.flatMap((screen, index) => {
                if (!darkSettingsScreens.has(screen.id)) return [];
                const number = String(index + 1).padStart(2, "0");
                const size = `${String(defaultWindow.width)}x${String(defaultWindow.height)}`;
                return [
                    screenSpecimen({
                        detail: `${String(defaultWindow.width)} × ${String(defaultWindow.height)} · dark`,
                        label: `${screen.label} · dark appearance`,
                        mode: "dark",
                        number,
                        screen: `${number}-${screen.id}-dark-${size}`,
                        view: screen.render(),
                        window: defaultWindow,
                    }),
                ];
            })}
            {[defaultWindow, minimumWindow].flatMap((window) =>
                setupScreens.map((screen, index) => {
                    const number = String(settingsScreens.length + index + 1).padStart(2, "0");
                    const size = `${String(window.width)}x${String(window.height)}`;
                    return screenSpecimen({
                        detail: `${String(window.width)} × ${String(window.height)}`,
                        label: screen.label,
                        mode: "dark",
                        number,
                        screen: `${number}-${screen.id}-${size}`,
                        view: screen.render(),
                        window,
                    });
                }),
            )}
        </ComponentPage>
    );
}
