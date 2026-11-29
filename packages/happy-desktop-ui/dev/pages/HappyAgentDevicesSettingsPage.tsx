import {
    HappyAgentDevicesSettings,
    HappyAgentSettingsShell,
    type HappyAgentDevice,
    type HappyAgentDeviceDetails,
    type HappyAgentDevicesState,
    type HappyAgentLinkedDevice,
    type HappyAgentSettingsCategory,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-352";

const noop = () => undefined;
const asked = () => Promise.resolve();

/** A fixed reference time, so every "2 hours ago" photographs the same. */
const NOW = 1_795_000_000_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const GIB = 1024 ** 3;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General" },
    { icon: "users", id: "account", label: "Account" },
    { icon: "bell", id: "sharing", label: "Notifications" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access" },
    { icon: "link", id: "devices", label: "Devices" },
    { icon: "call", id: "voice", label: "Voice" },
    { group: "Agents", icon: "doc", id: "instructions", label: "Instructions" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference" },
];

const description = "This computer and the ones linked with it";

const macDetails: HappyAgentDeviceDetails = {
    platform: "darwin",
    hostname: "steves-mac.local",
    processor: { model: "Apple M4 Pro", cores: 14 },
    memoryBytes: 64 * GIB,
    graphics: [{ name: "Apple M4 Pro" }],
    services: [],
};

const pcDetails: HappyAgentDeviceDetails = {
    platform: "win32",
    hostname: "GAMING-PC",
    processor: { model: "AMD Ryzen 9 7950X", cores: 32 },
    memoryBytes: 64 * GIB,
    graphics: [{ name: "NVIDIA GeForce RTX 4090", memoryBytes: 25_757_220_864 }],
    services: [],
};

const nasDetails: HappyAgentDeviceDetails = {
    platform: "linux",
    hostname: "nas",
    processor: { model: "Intel N100", cores: 4 },
    memoryBytes: 16 * GIB,
    graphics: [],
    services: [],
};

const self: HappyAgentDevice = {
    name: "Steve’s Mac",
    since: NOW - 3 * HOUR,
    details: macDetails,
};

const pcOnline: HappyAgentLinkedDevice = {
    id: "pc",
    name: "Gaming PC",
    online: true,
    since: NOW - 42 * MINUTE,
    wakeable: true,
    details: pcDetails,
};

const pcOffline: HappyAgentLinkedDevice = { ...pcOnline, online: false, since: NOW - 26 * HOUR };

const nasOnline: HappyAgentLinkedDevice = {
    id: "nas",
    name: "NAS",
    online: true,
    since: NOW - 9 * DAY,
    wakeable: true,
    details: nasDetails,
};

/** Offline with nothing known: it never connected, so no wake signal can be aimed at it. */
const neverSeen: HappyAgentLinkedDevice = {
    id: "studio",
    name: "studio",
    online: false,
    wakeable: false,
};

/** Online, but it reported no connection a wake signal can reach. */
const laptopNoWake: HappyAgentLinkedDevice = {
    id: "laptop",
    name: "Travel laptop",
    online: true,
    since: NOW - 5 * MINUTE,
    wakeable: false,
    details: {
        platform: "darwin",
        hostname: "travel-laptop.local",
        processor: { model: "Apple M3", cores: 8 },
        memoryBytes: 16 * GIB,
        graphics: [{ name: "Apple M3" }],
        services: [],
    },
};

const longNames: HappyAgentLinkedDevice = {
    id: "render-farm-workstation-basement-rack-2",
    name: "Render farm workstation in the basement rack, second shelf from the top, the loud one",
    online: false,
    since: NOW - 4 * DAY,
    wakeable: true,
    wake: {
        status: "sent",
        senders: [
            { name: "Steve’s Mac", self: true },
            { name: "Network storage in the hallway cupboard", self: false },
        ],
    },
    details: {
        platform: "linux",
        hostname: "render-farm-workstation-basement-rack-2.internal.example-studio-network.lan",
        processor: {
            model: "AMD Ryzen Threadripper PRO 7995WX 96-Cores with a very long marketing name",
            cores: 192,
        },
        memoryBytes: 512 * GIB,
        graphics: [
            { name: "NVIDIA RTX 6000 Ada Generation", memoryBytes: 48 * GIB },
            { name: "NVIDIA RTX 6000 Ada Generation", memoryBytes: 48 * GIB },
            { name: "NVIDIA GeForce RTX 4090", memoryBytes: 25_757_220_864 },
            { name: "NVIDIA GeForce RTX 4090", memoryBytes: 25_757_220_864 },
            {
                name: "AMD Radeon Pro W7900 with an unusually long product name",
                memoryBytes: 48 * GIB,
            },
            { name: "ASPEED Graphics Family" },
        ],
        services: ["ComfyUI", "Model library"],
    },
};

/**
 * One computer in every state its row can take. Every row is the same size:
 * a wake starting, ending or failing, or the computer coming online, moves
 * nothing under it.
 */
const everyState: readonly HappyAgentLinkedDevice[] = [
    { ...pcOffline, id: "idle" },
    { ...pcOffline, id: "pending", wake: { status: "pending" } },
    {
        ...pcOffline,
        id: "sent",
        wake: { status: "sent", senders: [{ name: "NAS", self: false }] },
    },
    { ...pcOffline, id: "unsent", wake: { status: "unsent", reason: "no_node_on_subnet" } },
    {
        ...pcOffline,
        id: "failed",
        wake: {
            status: "failed",
            message:
                "Only the owner of this Happy Agent may wake a computer. Ask them to do it, or to make you an owner.",
        },
    },
    { ...pcOffline, id: "unwakeable", wakeable: false },
    { ...pcOnline, id: "online" },
];

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly devices: HappyAgentDevicesState;
    readonly unavailable?: string;
    /** Also shown at the Electron minimum window. */
    readonly narrow?: boolean;
    readonly height?: number;
}

const screens: readonly Screen[] = [
    {
        name: "loading",
        label: "Reading",
        detail: "Before the first answer",
        devices: { kind: "loading" },
    },
    {
        name: "unsupported",
        label: "Happy Agent without devices",
        detail: "Its health does not report the capability",
        devices: { kind: "unsupported" },
    },
    {
        name: "read-failed",
        label: "Read failed",
        detail: "The list could not be read; it is asked for again by itself",
        devices: { kind: "read-failed", message: "The Happy Agent did not answer. Trying again." },
    },
    {
        name: "empty",
        label: "No linked computers",
        detail: "This computer alone, and what linking gives",
        devices: { kind: "ready", self, linked: [] },
        narrow: true,
    },
    {
        name: "one-online",
        label: "One linked computer, online",
        detail: "The Wake button's place is held, empty",
        devices: { kind: "ready", self, linked: [pcOnline] },
    },
    {
        name: "mixed",
        label: "Online and offline",
        detail: "One to wake, one that cannot be, one never seen",
        devices: { kind: "ready", self, linked: [laptopNoWake, nasOnline, pcOffline, neverSeen] },
        narrow: true,
        height: 1040,
    },
    {
        name: "wake-pending",
        label: "Wake on its way",
        detail: "The button works; the row stays offline",
        devices: {
            kind: "ready",
            self,
            linked: [nasOnline, { ...pcOffline, wake: { status: "pending" } }],
        },
    },
    {
        name: "wake-sent",
        label: "Wake signal sent",
        detail: "Says who sent it; online only when the link is back",
        devices: {
            kind: "ready",
            self,
            linked: [
                nasOnline,
                {
                    ...pcOffline,
                    wake: { status: "sent", senders: [{ name: "NAS", self: false }] },
                },
            ],
        },
    },
    {
        name: "wake-failed",
        label: "Wake not sent",
        detail: "The reason, and the Chief of Staff as the way out",
        devices: {
            kind: "ready",
            self,
            linked: [
                nasOnline,
                { ...pcOffline, wake: { status: "unsent", reason: "no_node_on_subnet" } },
            ],
        },
        narrow: true,
    },
    {
        name: "unavailable",
        label: "Happy Agent unreachable",
        detail: "What is known stays; waking waits for the connection",
        devices: { kind: "ready", self, linked: [nasOnline, pcOffline] },
        unavailable: "This computer’s Happy Agent is reconnecting.",
    },
    {
        name: "long-names",
        label: "Long names and many graphics cards",
        detail: "Names end in an ellipsis; lists wrap inside the row",
        devices: { kind: "ready", self, linked: [longNames] },
        narrow: true,
        height: 900,
    },
    {
        name: "every-state",
        label: "One computer in every state",
        detail: "Every row is the same size",
        devices: { kind: "ready", linked: everyState },
        narrow: true,
        height: 1320,
    },
];

const windows = [
    { width: 1100, height: 760, narrow: false },
    { width: 720, height: 640, narrow: true },
] as const;

export function HappyAgentDevicesSettingsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Devices settings"
            summary="This computer and the ones linked with it: what each offers, whether it is online, and waking one that is asleep."
        >
            {windows.flatMap((window) =>
                screens
                    .filter((screen) => !window.narrow || screen.narrow)
                    .map((screen, index) => {
                        const height = Math.max(window.height, screen.height ?? 0);
                        const number = String(index + 1).padStart(2, "0");
                        return (
                            <FullScreenSpecimen
                                detail={screen.detail}
                                key={`${screen.name}-${window.width}`}
                                label={`${screen.label} ${window.width} × ${height}`}
                                number={number}
                                screen={`${number}-${screen.name}-${window.width}x${window.height}`}
                                window={{ width: window.width, height }}
                            >
                                <HappyAgentSettingsShell
                                    activeCategoryId="devices"
                                    categories={categories}
                                    description={description}
                                    onCategorySelect={noop}
                                    onClose={noop}
                                    title="Devices"
                                >
                                    <HappyAgentDevicesSettings
                                        devices={screen.devices}
                                        now={NOW}
                                        onDeviceWake={noop}
                                        onWakeAssist={asked}
                                        {...(screen.unavailable === undefined
                                            ? {}
                                            : { unavailable: screen.unavailable })}
                                    />
                                </HappyAgentSettingsShell>
                            </FullScreenSpecimen>
                        );
                    }),
            )}
        </ComponentPage>
    );
}
