import {
    HappyAgentDevicesSettings,
    HappyAgentSettingsShell,
    type HappyAgentDevice,
    type HappyAgentDeviceAdding,
    type HappyAgentDeviceDetails,
    type HappyAgentDeviceRemoval,
    type HappyAgentDevicesState,
    type HappyAgentLinkedDevice,
    type HappyAgentSettingsCategory,
    type HappyAgentTransfer,
    type HappyAgentTransfersState,
} from "../../src";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { DialogScreen } from "../specimenDialog";
import { deviceCodeFixture } from "./happyAgentDeviceFixtures";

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
};

const pcDetails: HappyAgentDeviceDetails = {
    platform: "win32",
    hostname: "GAMING-PC",
    processor: { model: "AMD Ryzen 9 7950X", cores: 32 },
    memoryBytes: 64 * GIB,
    graphics: [{ name: "NVIDIA GeForce RTX 4090", memoryBytes: 25_757_220_864 }],
    comfyui: {
        version: "0.46.0",
        models: [
            { kind: "checkpoints", total: 12, truncated: false },
            { kind: "loras", total: 30, truncated: false },
            { kind: "vae", total: 1, truncated: false },
        ],
    },
};

const nasDetails: HappyAgentDeviceDetails = {
    platform: "linux",
    hostname: "nas",
    processor: { model: "Intel N100", cores: 4 },
    memoryBytes: 16 * GIB,
    graphics: [],
};

const self: HappyAgentDevice = {
    name: "Steve’s Mac",
    since: NOW - 3 * HOUR,
    details: macDetails,
};

/** Linked with a code, so it can be removed here. */
const pcOnline: HappyAgentLinkedDevice = {
    id: "pc",
    name: "Gaming PC",
    online: true,
    since: NOW - 42 * MINUTE,
    wakeable: true,
    removable: true,
    details: pcDetails,
};

const pcOffline: HappyAgentLinkedDevice = { ...pcOnline, online: false, since: NOW - 26 * HOUR };

/** Written into the settings file by hand: it shows a lock where Remove would be. */
const nasOnline: HappyAgentLinkedDevice = {
    id: "nas",
    name: "NAS",
    online: true,
    since: NOW - 9 * DAY,
    wakeable: true,
    removable: false,
    fromSettingsFile: true,
    details: nasDetails,
};

/** Offline with nothing known: it never connected, so no wake signal can be aimed at it. */
const neverSeen: HappyAgentLinkedDevice = {
    id: "studio",
    name: "studio",
    online: false,
    wakeable: false,
    removable: false,
    fromSettingsFile: true,
};

/**
 * A computer in the first moment after its code was entered: listed, but its
 * link is not up and it has not described itself. It is called by its ID.
 */
const justLinked: HappyAgentLinkedDevice = {
    id: "gaming-pc-k3f9x2",
    name: "gaming-pc-k3f9x2",
    online: false,
    wakeable: false,
    removable: true,
};

/** Online, but it reported no connection a wake signal can reach. */
const laptopNoWake: HappyAgentLinkedDevice = {
    id: "laptop",
    name: "Travel laptop",
    online: true,
    since: NOW - 5 * MINUTE,
    wakeable: false,
    removable: true,
    details: {
        platform: "darwin",
        hostname: "travel-laptop.local",
        processor: { model: "Apple M3", cores: 8 },
        memoryBytes: 16 * GIB,
        graphics: [{ name: "Apple M3" }],
    },
};

const longNames: HappyAgentLinkedDevice = {
    id: "render-farm-workstation-basement-rack-2",
    name: "Render farm workstation in the basement rack, second shelf from the top, the loud one",
    online: false,
    since: NOW - 4 * DAY,
    wakeable: true,
    removable: true,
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
        comfyui: {
            version: "0.46.0-nightly.20261128.build.7f3c9a1b2d4e5f60718293a4b5c6d7e8",
            models: [
                { kind: "checkpoints", total: 214, truncated: true },
                { kind: "loras", total: 1280, truncated: true },
                { kind: "upscale_models", total: 3, truncated: false },
                { kind: "style_models", total: 2, truncated: false },
            ],
        },
    },
};

/**
 * One computer in every state its row can take. Every row is the same size:
 * a wake starting, ending or failing, the computer coming online, or one that
 * was just linked describing itself, moves nothing under it.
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
                "Only the owner of this Hermit Agent may wake a computer. Ask them to do it, or to make you an owner.",
        },
    },
    { ...pcOffline, id: "unwakeable", wakeable: false },
    { ...pcOnline, id: "online" },
    { ...pcOnline, id: "from-settings-file", removable: false, fromSettingsFile: true },
    { ...justLinked, id: "just-linked" },
];

const MIB = 1024 ** 2;

/** What the Happy Agent's transfer record carries, named as a person sees it. */
function transfer(
    id: string,
    rest: Omit<HappyAgentTransfer, "id" | "computer" | "direction" | "source" | "name"> &
        Partial<Pick<HappyAgentTransfer, "computer" | "direction" | "source" | "name">>,
): HappyAgentTransfer {
    return {
        id,
        computer: "Gaming PC",
        direction: "incoming",
        source: "C:\\Users\\steve\\ComfyUI\\output\\portraits",
        name: "portraits",
        ...rest,
    };
}

const moving = transfer("moving", {
    status: "moving",
    destination: "/Users/steve/Pictures/portraits",
    filesDone: 7,
    filesFailed: 0,
    filesTotal: 24,
    bytesDone: 612 * MIB,
    bytesTotal: 2 * GIB,
    at: NOW - 3 * MINUTE,
});

const sending = transfer("sending", {
    direction: "outgoing",
    computer: "NAS",
    name: "reference-photos.zip",
    source: "/Users/steve/Documents/reference-photos.zip",
    status: "moving",
    filesDone: 0,
    filesFailed: 0,
    filesTotal: 1,
    bytesDone: 38 * MIB,
    bytesTotal: 480 * MIB,
    at: NOW - 40_000,
});

const queued = transfer("queued", {
    direction: "outgoing",
    name: "workflow.json",
    source: "/Users/steve/Documents/workflow.json",
    status: "queued",
    filesDone: 0,
    filesFailed: 0,
    filesTotal: 0,
    bytesDone: 0,
    bytesTotal: 0,
    at: NOW - 5_000,
});

const paused = transfer("paused", {
    name: "checkpoints",
    source: "D:\\models\\checkpoints",
    status: "waiting",
    reason: "Gaming PC went offline.",
    filesDone: 2,
    filesFailed: 0,
    filesTotal: 9,
    bytesDone: 9 * GIB,
    bytesTotal: 41 * GIB,
    at: NOW - 20 * MINUTE,
});

const done = transfer("done", {
    name: "portraits",
    status: "completed",
    destination: "/Users/steve/Pictures/portraits",
    filesDone: 24,
    filesFailed: 0,
    filesTotal: 24,
    bytesDone: 2 * GIB,
    bytesTotal: 2 * GIB,
    at: NOW - 8 * MINUTE,
});

const doneWithFailures = transfer("done-failures", {
    name: "renders",
    status: "completed",
    filesDone: 40,
    filesFailed: 2,
    filesTotal: 40,
    bytesDone: 3 * GIB,
    bytesTotal: 3 * GIB,
    at: NOW - 50 * MINUTE,
});

const failed = transfer("failed", {
    direction: "outgoing",
    computer: "NAS",
    name: "reference-photos.zip",
    source: "/Users/steve/Documents/reference-photos.zip",
    status: "failed",
    reason: "NAS has no room for 480 MB at /volume1/incoming: 112 MB is free.",
    filesDone: 0,
    filesFailed: 1,
    filesTotal: 1,
    bytesDone: 0,
    bytesTotal: 480 * MIB,
    at: NOW - 2 * HOUR,
});

const cancelled = transfer("cancelled", {
    name: "checkpoints",
    source: "D:\\models\\checkpoints",
    status: "cancelled",
    reason: "Cancelled on request.",
    filesDone: 3,
    filesFailed: 0,
    filesTotal: 9,
    bytesDone: 12 * GIB,
    bytesTotal: 41 * GIB,
    at: NOW - 3 * HOUR,
});

const longTransfer = transfer("long", {
    computer:
        "Render farm workstation in the basement rack, second shelf from the top, the loud one",
    name: "final-delivery-2026-11-28-client-review-round-three-with-every-alternate-crop-and-colour-grade.zip",
    source: "C:\\Users\\steve\\Projects\\Clients\\Example Studio\\Deliveries\\final-delivery-2026-11-28-client-review-round-three-with-every-alternate-crop-and-colour-grade.zip",
    destination:
        "/Users/steve/Downloads/final-delivery-2026-11-28-client-review-round-three-with-every-alternate-crop-and-colour-grade.zip",
    status: "failed",
    reason: "The other computer closed the connection while sending part 7 of 12, after it had waited for the disk to catch up for longer than the Hermit Agent is willing to wait.",
    filesDone: 1,
    filesFailed: 1,
    filesTotal: 1,
    bytesDone: 3 * GIB,
    bytesTotal: 9 * GIB,
    at: NOW - 26 * HOUR,
});

const longMoving = transfer("long-moving", {
    computer: longTransfer.computer,
    name: longTransfer.name,
    source: longTransfer.source,
    status: "moving",
    filesDone: 1,
    filesFailed: 0,
    filesTotal: 3,
    bytesDone: 3 * GIB,
    bytesTotal: 27 * GIB,
    at: NOW - MINUTE,
});

/** Three moving, then the ten most recent that ended, as the store hands them over. */
const manyTransfers: readonly HappyAgentTransfer[] = [
    sending,
    moving,
    paused,
    ...Array.from({ length: 10 }, (_, index): HappyAgentTransfer => {
        const base = [done, doneWithFailures, failed, cancelled][index % 4]!;
        return { ...base, id: `recent-${index}`, at: NOW - (index + 1) * 2 * HOUR };
    }),
];

const ready = (transfers: readonly HappyAgentTransfer[]): HappyAgentTransfersState => ({
    kind: "ready",
    transfers,
});

const codeOnShow: HappyAgentDeviceAdding = {
    side: "show",
    shown: {
        status: "open",
        code: deviceCodeFixture(139),
        expiresAt: NOW + 10 * MINUTE,
        localOnly: false,
        cancelling: false,
    },
    code: "",
    entered: { status: "idle" },
};

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly devices: HappyAgentDevicesState;
    readonly unavailable?: string;
    readonly adding?: HappyAgentDeviceAdding;
    readonly removal?: HappyAgentDeviceRemoval;
    /** Absent: the Happy Agent keeps no transfers, and the group is left out. */
    readonly transfers?: HappyAgentTransfersState;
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
        label: "Hermit Agent without devices",
        detail: "Its health does not report the capability",
        devices: { kind: "unsupported" },
    },
    {
        name: "read-failed",
        label: "Read failed",
        detail: "The list could not be read; it is asked for again by itself",
        devices: { kind: "read-failed", message: "The Hermit Agent did not answer. Trying again." },
    },
    {
        name: "empty",
        label: "No linked computers",
        detail: "Add a device is the first row; the empty state under it leads to it",
        devices: { kind: "ready", self, linked: [], linkable: true },
        narrow: true,
    },
    {
        name: "one-online",
        label: "One linked computer, online",
        detail: "Add a device has not moved; the Wake button's place is held, empty",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
    },
    {
        name: "just-linked",
        label: "A computer the moment it is linked",
        detail: "Listed before its link is up or it has described itself, at its final size",
        devices: { kind: "ready", self, linked: [justLinked, nasOnline], linkable: true },
        narrow: true,
        height: 900,
    },
    {
        name: "mixed",
        label: "Online and offline",
        detail: "Remove where the Hermit Agent can; a lock on the two from the settings file",
        devices: {
            kind: "ready",
            self,
            linked: [laptopNoWake, nasOnline, pcOffline, neverSeen],
            linkable: true,
        },
        narrow: true,
        height: 1160,
    },
    {
        name: "wake-pending",
        label: "Wake on its way",
        detail: "The button works; the row stays offline",
        devices: {
            kind: "ready",
            self,
            linked: [nasOnline, { ...pcOffline, wake: { status: "pending" } }],
            linkable: true,
        },
        height: 820,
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
            linkable: true,
        },
        height: 820,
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
            linkable: true,
        },
        narrow: true,
        height: 820,
    },
    {
        name: "unavailable",
        label: "Hermit Agent unreachable",
        detail: "What is known stays; adding, removing and waking wait for the connection",
        devices: { kind: "ready", self, linked: [nasOnline, pcOffline], linkable: true },
        unavailable: "This computer’s Hermit Agent is reconnecting.",
        height: 900,
    },
    {
        name: "long-names",
        label: "Long names and many graphics cards",
        detail: "Names end in an ellipsis; lists wrap inside the row",
        devices: { kind: "ready", self, linked: [longNames], linkable: true },
        narrow: true,
        height: 960,
    },
    {
        name: "every-state",
        label: "One computer in every state",
        detail: "Every row is the same size",
        devices: { kind: "ready", linked: everyState, linkable: true },
        narrow: true,
        height: 1760,
    },
    {
        name: "without-linking",
        label: "Hermit Agent that cannot link",
        detail: "It lists and wakes; Add device and Remove are left out, not shown broken",
        devices: { kind: "ready", self, linked: [nasOnline, pcOffline] },
        narrow: true,
        height: 820,
    },
    {
        name: "empty-without-linking",
        label: "No linked computers, and no linking",
        detail: "The empty state alone, as before",
        devices: { kind: "ready", self, linked: [] },
    },
    {
        name: "comfyui",
        label: "Computers that offer ComfyUI",
        detail: "The Images line says so with counts; this computer, which has none, says it is not available",
        devices: { kind: "ready", self, linked: [pcOnline, nasOnline], linkable: true },
        narrow: true,
        height: 760,
    },
    {
        name: "comfyui-truncated",
        label: "ComfyUI with long lists",
        detail: "A list that was cut short, and a kind with no word of its own, end in “and more”",
        devices: { kind: "ready", self, linked: [longNames], linkable: true },
        height: 960,
    },
    {
        name: "transfers-loading",
        label: "Transfers, reading",
        detail: "The group is there as soon as the Hermit Agent says it keeps transfers",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: { kind: "loading" },
        height: 900,
    },
    {
        name: "transfers-read-failed",
        label: "Transfers, read failed",
        detail: "It is asked for again by itself",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: {
            kind: "read-failed",
            message: "The Hermit Agent did not answer. Trying again.",
        },
        height: 900,
    },
    {
        name: "transfers-empty",
        label: "No transfers yet",
        detail: "Agents start transfers; there is nothing to start here",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: ready([]),
        narrow: true,
        height: 900,
    },
    {
        name: "transfers-unsupported",
        label: "Hermit Agent without transfers",
        detail: "No capability, no group: the page is as it was",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        height: 900,
    },
    {
        name: "transfers-running",
        label: "Transfers moving",
        detail: "Coming and going, waiting to start, paused: each with Cancel, in one row size",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: ready([queued, sending, moving, paused]),
        narrow: true,
        height: 1240,
    },
    {
        name: "transfers-ended",
        label: "Transfers that ended",
        detail: "Done, done with two files failed, failed with the reason, cancelled; Cancel’s place is held",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: ready([moving, done, doneWithFailures, failed, cancelled]),
        narrow: true,
        height: 1360,
    },
    {
        name: "transfers-cancel-pending",
        label: "Cancel on its way",
        detail: "The button works and the row says so; nothing moves",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: ready([{ ...moving, cancel: { status: "pending" } }, done]),
        height: 900,
    },
    {
        name: "transfers-cancel-failed",
        label: "Cancel refused",
        detail: "The reason in the Hermit Agent’s words; Cancel can be tried again",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: ready([
            {
                ...moving,
                cancel: {
                    status: "failed",
                    message: "Only the owner of this Hermit Agent may cancel a transfer.",
                },
            },
            done,
        ]),
        narrow: true,
        height: 900,
    },
    {
        name: "transfers-long",
        label: "Long names and a long reason",
        detail: "Names end in an ellipsis, the reason in two lines, the full path on hover",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: ready([longMoving, longTransfer]),
        narrow: true,
        height: 1000,
    },
    {
        name: "transfers-many",
        label: "Many transfers",
        detail: "Three moving, then the ten most recent; older ones are not kept",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: ready(manyTransfers),
        narrow: true,
        height: 2400,
    },
    {
        name: "transfers-unavailable",
        label: "Transfers, Hermit Agent unreachable",
        detail: "Cancel waits for the connection",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        transfers: ready([moving, done]),
        unavailable: "This computer’s Hermit Agent is reconnecting.",
        height: 900,
    },
    {
        name: "add-show",
        label: "Add device, before a code",
        detail: "The dialog over the page; nothing is asked of the Hermit Agent yet",
        devices: { kind: "ready", self, linked: [], linkable: true },
        adding: { side: "show", shown: { status: "idle" }, code: "", entered: { status: "idle" } },
        narrow: true,
    },
    {
        name: "add-code",
        label: "Add device, code on show",
        detail: "The same card, the same size",
        devices: { kind: "ready", self, linked: [], linkable: true },
        adding: codeOnShow,
        narrow: true,
    },
    {
        name: "add-joined",
        label: "Add device, the other computer joined",
        detail: "The list behind gained its row; the dialog names it from that list",
        devices: { kind: "ready", self, linked: [pcOnline], linkable: true },
        adding: { ...codeOnShow, shown: { status: "joined", names: ["Gaming PC"] } },
        narrow: true,
    },
    {
        name: "add-enter-failed",
        label: "Add device, a code that was refused",
        detail: "The reason in plain words, and the Chief of Staff",
        devices: { kind: "ready", self, linked: [], linkable: true },
        adding: {
            side: "enter",
            shown: { status: "idle" },
            code: deviceCodeFixture(139),
            entered: {
                status: "failed",
                failure: {
                    reason: "unreachable",
                    message:
                        "The other device could not be reached at 100.72.10.5:24780, 192.168.1.20:24780. Check that both devices are on the same network or on Tailscale, and that a firewall is not blocking it.",
                },
            },
        },
        narrow: true,
    },
    {
        name: "remove-confirm",
        label: "Remove, asking",
        detail: "What stops and what stays",
        devices: { kind: "ready", self, linked: [nasOnline, pcOffline], linkable: true },
        removal: { name: "Gaming PC", state: { status: "confirming" } },
        narrow: true,
        height: 820,
    },
    {
        name: "remove-failed",
        label: "Remove, refused",
        detail: "The computer stays listed; the card has not changed size",
        devices: { kind: "ready", self, linked: [nasOnline, pcOffline], linkable: true },
        removal: {
            name: "Gaming PC",
            state: {
                status: "failed",
                failure: { reason: "failed", message: "Node pc could not be removed." },
            },
        },
        narrow: true,
        height: 820,
    },
    {
        name: "remove-untold",
        label: "Removed, but the other computer was not told",
        detail: "Gone from the list here; what is left to do there",
        devices: { kind: "ready", self, linked: [nasOnline], linkable: true },
        removal: { name: "Gaming PC", state: { status: "untold", outcome: "unreachable" } },
        narrow: true,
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
            summary="This computer and the ones linked with it: what each offers, whether it is online, waking one that is asleep, adding one with a code, and removing one."
        >
            {windows.flatMap((window) =>
                screens
                    .filter((screen) => !window.narrow || screen.narrow)
                    .map((screen, index) => {
                        const height = Math.max(window.height, screen.height ?? 0);
                        const number = String(index + 1).padStart(2, "0");
                        /* Adding and removing are stock dialogs, which cover the whole
                           window: those screens open them from a trigger. */
                        const page = (open: boolean, close: () => void) => (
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
                                    onDeviceAddAssist={asked}
                                    onDeviceAddClose={close}
                                    onDeviceRemoveAssist={asked}
                                    onDeviceRemoveClose={close}
                                    onDeviceWake={noop}
                                    onTransferCancel={noop}
                                    {...(screen.transfers ? { transfers: screen.transfers } : {})}
                                    onWakeAssist={asked}
                                    {...(screen.adding && open ? { adding: screen.adding } : {})}
                                    {...(screen.removal && open ? { removal: screen.removal } : {})}
                                    {...(screen.unavailable === undefined
                                        ? {}
                                        : { unavailable: screen.unavailable })}
                                />
                            </HappyAgentSettingsShell>
                        );
                        return screen.adding || screen.removal ? (
                            <Specimen
                                detail={screen.detail}
                                key={`${screen.name}-${window.width}`}
                                label={`${screen.label} ${window.width} × ${height}`}
                                number={number}
                                stage="app"
                            >
                                <DialogScreen window={{ width: window.width, height }}>
                                    {page}
                                </DialogScreen>
                            </Specimen>
                        ) : (
                            <FullScreenSpecimen
                                detail={screen.detail}
                                key={`${screen.name}-${window.width}`}
                                label={`${screen.label} ${window.width} × ${height}`}
                                number={number}
                                screen={`${number}-${screen.name}-${window.width}x${window.height}`}
                                window={{ width: window.width, height }}
                            >
                                {page(false, noop)}
                            </FullScreenSpecimen>
                        );
                    }),
            )}
        </ComponentPage>
    );
}
