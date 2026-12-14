import {
    Banner,
    DeviceMap,
    HappyAgentSettingsSection,
    HappyAgentSettingsShell,
    type DeviceMapComputerLink,
    type DeviceMapComputerTile,
    type DeviceMapLinkNotice,
    type DeviceMapLinkWant,
    type DeviceMapPairPreview,
    type DeviceMapPhoneLink,
    type DeviceMapPhoneTile,
    type DeviceMapProps,
    type DeviceMapState,
    type HappyAgentSettingsCategory,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-356";

const NOW = 1_795_000_000_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const noop = () => undefined;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access" },
    { icon: "link", id: "devices", label: "Devices" },
];

const selfMac: DeviceMapComputerTile = {
    kind: "computer",
    id: "mac",
    nodeId: "mac",
    self: true,
    name: "Steve’s Mac",
    platform: "darwin",
    status: "online",
    since: NOW - 3 * HOUR,
    wakeable: false,
    removable: false,
    fromSettingsFile: false,
    directlyLinked: false,
    reportedByPhones: ["Steve’s iPhone"],
};

const gamingPcOnline: DeviceMapComputerTile = {
    kind: "computer",
    id: "pc",
    nodeId: "pc",
    self: false,
    name: "Gaming PC",
    platform: "win32",
    status: "online",
    since: NOW - 24 * MINUTE,
    wakeable: true,
    removable: true,
    fromSettingsFile: false,
    directlyLinked: true,
    reportedByPhones: ["Steve’s iPhone"],
};

const gamingPcOffline: DeviceMapComputerTile = {
    ...gamingPcOnline,
    name: "Workshop Windows PC",
    status: "offline",
    since: NOW - 3 * MINUTE,
};

const macMiniOnline: DeviceMapComputerTile = {
    kind: "computer",
    id: "mini",
    nodeId: "mini",
    self: false,
    name: "Mac mini",
    platform: "darwin",
    status: "online",
    since: NOW - 2 * HOUR,
    wakeable: true,
    removable: true,
    fromSettingsFile: false,
    directlyLinked: true,
    reportedByPhones: ["Steve’s iPhone"],
};

const linuxServerOnline: DeviceMapComputerTile = {
    kind: "computer",
    id: "nas",
    nodeId: "nas",
    self: false,
    name: "Studio Server",
    platform: "linux",
    status: "online",
    since: NOW - 5 * HOUR,
    wakeable: true,
    removable: false,
    fromSettingsFile: true,
    directlyLinked: true,
    reportedByPhones: [],
};

const unlinkedStudioPc: DeviceMapComputerTile = {
    kind: "computer",
    id: "studio",
    nodeId: "studio",
    self: false,
    name: "Studio PC",
    platform: "win32",
    status: "unknown",
    since: null,
    wakeable: false,
    removable: false,
    fromSettingsFile: false,
    directlyLinked: false,
    reportedByPhones: ["Steve’s iPhone"],
};

const iphone: DeviceMapPhoneTile = {
    kind: "phone",
    id: "phone:p-iphone",
    phoneId: "p-iphone",
    selfDeviceId: "dv-iphone-mac",
    name: "Steve’s iPhone",
    platform: "ios",
    computerNodeIds: ["mac", "pc", "mini", "studio"],
};

const androidElsewhere: DeviceMapPhoneTile = {
    kind: "phone",
    id: "phone:p-android",
    phoneId: "p-android",
    selfDeviceId: null,
    name: "Pixel 9",
    platform: "android",
    computerNodeIds: ["studio"],
};

const fullMeshLinks: readonly DeviceMapComputerLink[] = [
    {
        kind: "computer",
        key: "mac\0pc",
        a: "mac",
        b: "pc",
        aControlsB: true,
        bControlsA: true,
        current: "both",
        pending: null,
    },
    {
        kind: "computer",
        key: "mac\0mini",
        a: "mac",
        b: "mini",
        aControlsB: true,
        bControlsA: false,
        current: "aControlsB",
        pending: null,
    },
    {
        kind: "computer",
        key: "mini\0pc",
        a: "mini",
        b: "pc",
        aControlsB: true,
        bControlsA: true,
        current: "both",
        pending: null,
    },
];

const fullPhoneLinks: readonly DeviceMapPhoneLink[] = [
    {
        kind: "phone",
        key: "phone:p-iphone\0mac",
        phoneTileId: "phone:p-iphone",
        computerNodeId: "mac",
        removableHere: true,
        selfDeviceId: "dv-iphone-mac",
    },
    {
        kind: "phone",
        key: "phone:p-iphone\0pc",
        phoneTileId: "phone:p-iphone",
        computerNodeId: "pc",
        removableHere: false,
        selfDeviceId: null,
    },
    {
        kind: "phone",
        key: "phone:p-iphone\0mini",
        phoneTileId: "phone:p-iphone",
        computerNodeId: "mini",
        removableHere: false,
        selfDeviceId: null,
    },
];

const connectedMeshState: Extract<DeviceMapState, { kind: "ready" }> = {
    kind: "ready",
    linkable: true,
    self: selfMac,
    phones: [iphone],
    computers: [gamingPcOnline, macMiniOnline],
    unlinked: [unlinkedStudioPc, androidElsewhere],
    computerLinks: fullMeshLinks,
    phoneLinks: fullPhoneLinks,
    inReachNodeIds: ["mac", "pc", "mini"],
};

const pendingState: Extract<DeviceMapState, { kind: "ready" }> = {
    kind: "ready",
    linkable: true,
    self: selfMac,
    phones: [iphone],
    computers: [gamingPcOffline, macMiniOnline],
    unlinked: [],
    computerLinks: [
        {
            kind: "computer",
            key: "mac\0pc",
            a: "mac",
            b: "pc",
            aControlsB: true,
            bControlsA: true,
            current: "both",
            pending: { want: "bControlsA", waitingFor: ["pc"] },
        },
        {
            kind: "computer",
            key: "mac\0mini",
            a: "mac",
            b: "mini",
            aControlsB: true,
            bControlsA: true,
            current: "both",
            pending: null,
        },
    ],
    phoneLinks: [
        {
            kind: "phone",
            key: "phone:p-iphone\0mac",
            phoneTileId: "phone:p-iphone",
            computerNodeId: "mac",
            removableHere: true,
            selfDeviceId: "dv-iphone-mac",
        },
    ],
    inReachNodeIds: ["mac", "pc", "mini"],
};

const fourComputerState: Extract<DeviceMapState, { kind: "ready" }> = {
    kind: "ready",
    linkable: true,
    self: selfMac,
    phones: [iphone],
    computers: [gamingPcOnline, macMiniOnline, linuxServerOnline],
    unlinked: [],
    computerLinks: [
        ...fullMeshLinks,
        {
            kind: "computer",
            key: "mac\0nas",
            a: "mac",
            b: "nas",
            aControlsB: true,
            bControlsA: false,
            current: "aControlsB",
            pending: null,
        },
        {
            kind: "computer",
            key: "nas\0pc",
            a: "nas",
            b: "pc",
            aControlsB: false,
            bControlsA: true,
            current: "bControlsA",
            pending: null,
        },
    ],
    phoneLinks: fullPhoneLinks,
    inReachNodeIds: ["mac", "pc", "mini", "nas"],
};

const workLaptopOnline: DeviceMapComputerTile = {
    kind: "computer",
    id: "work",
    nodeId: "work",
    self: false,
    name: "Work MacBook",
    platform: "darwin",
    status: "online",
    since: NOW - 40 * MINUTE,
    wakeable: false,
    removable: true,
    fromSettingsFile: false,
    directlyLinked: true,
    reportedByPhones: ["Work iPhone"],
};

const renderBoxOnline: DeviceMapComputerTile = {
    kind: "computer",
    id: "render",
    nodeId: "render",
    self: false,
    name: "Render Node C",
    platform: "linux",
    status: "online",
    since: NOW - 4 * HOUR,
    wakeable: true,
    removable: true,
    fromSettingsFile: false,
    directlyLinked: true,
    reportedByPhones: ["Steve’s iPhone", "Pixel 9"],
};

const workPhone: DeviceMapPhoneTile = {
    kind: "phone",
    id: "phone:p-work",
    phoneId: "p-work",
    selfDeviceId: null,
    name: "Work iPhone",
    platform: "ios",
    computerNodeIds: ["mac", "work"],
};

const pixelLinked: DeviceMapPhoneTile = {
    kind: "phone",
    id: "phone:p-pixel",
    phoneId: "p-pixel",
    selfDeviceId: null,
    name: "Pixel 9",
    platform: "android",
    computerNodeIds: ["mac", "render"],
};

const crowdedSixThreeState: Extract<DeviceMapState, { kind: "ready" }> = {
    kind: "ready",
    linkable: true,
    self: selfMac,
    phones: [iphone, workPhone, pixelLinked],
    computers: [
        gamingPcOffline,
        macMiniOnline,
        linuxServerOnline,
        workLaptopOnline,
        renderBoxOnline,
    ],
    unlinked: [],
    computerLinks: [
        ...fullMeshLinks,
        {
            kind: "computer",
            key: "mac\0nas",
            a: "mac",
            b: "nas",
            aControlsB: true,
            bControlsA: false,
            current: "aControlsB",
            pending: null,
        },
        {
            kind: "computer",
            key: "mac\0work",
            a: "mac",
            b: "work",
            aControlsB: true,
            bControlsA: true,
            current: "both",
            pending: null,
        },
        {
            kind: "computer",
            key: "mac\0render",
            a: "mac",
            b: "render",
            aControlsB: true,
            bControlsA: false,
            current: "aControlsB",
            pending: null,
        },
        {
            kind: "computer",
            key: "nas\0render",
            a: "nas",
            b: "render",
            aControlsB: false,
            bControlsA: true,
            current: "bControlsA",
            pending: null,
        },
    ],
    phoneLinks: [
        ...fullPhoneLinks,
        {
            kind: "phone",
            key: "phone:p-work\0mac",
            phoneTileId: "phone:p-work",
            computerNodeId: "mac",
            removableHere: false,
            selfDeviceId: null,
        },
        {
            kind: "phone",
            key: "phone:p-work\0work",
            phoneTileId: "phone:p-work",
            computerNodeId: "work",
            removableHere: false,
            selfDeviceId: null,
        },
        {
            kind: "phone",
            key: "phone:p-pixel\0mac",
            phoneTileId: "phone:p-pixel",
            computerNodeId: "mac",
            removableHere: false,
            selfDeviceId: null,
        },
        {
            kind: "phone",
            key: "phone:p-pixel\0render",
            phoneTileId: "phone:p-pixel",
            computerNodeId: "render",
            removableHere: false,
            selfDeviceId: null,
        },
    ],
    inReachNodeIds: ["mac", "pc", "mini", "nas", "work", "render"],
};

function fixturePreview(a: string, b: string, want: DeviceMapLinkWant): DeviceMapPairPreview {
    if (a === "mac" && b === "studio") {
        return { kind: "outOfReach", actors: ["Steve’s iPhone", "Studio PC"] };
    }
    if (a === "mac" && b === "pc" && want === "both") return { kind: "unchanged" };
    if (a === "mac" && b === "mini" && want === "aControlsB") return { kind: "unchanged" };
    if (a === "mini" && b === "pc" && want === "both") return { kind: "unchanged" };
    if (b === "pc" && want === "bControlsA") {
        return { kind: "pending", waitingNames: ["Gaming PC"] };
    }
    return { kind: "done" };
}

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly state: DeviceMapState;
    readonly unavailable?: string;
    readonly notices?: readonly DeviceMapLinkNotice[];
    readonly initialOpenPair?: DeviceMapProps["initialOpenPair"];
    readonly initialOpenTileId?: string;
    readonly height?: number;
    readonly windowWidth?: number;
    readonly containerWidth?: number;
}

const screens: readonly Screen[] = [
    {
        name: "loading",
        label: "Loading",
        detail: "Space reserved with skeleton tiles; no spinner jump",
        state: { kind: "loading" },
    },
    {
        name: "only-this-device",
        label: "Only this device",
        detail: "This computer at the centre with an Add a device call to action",
        state: {
            kind: "ready",
            linkable: true,
            self: selfMac,
            phones: [],
            computers: [],
            unlinked: [],
            computerLinks: [],
            phoneLinks: [],
            inReachNodeIds: ["mac"],
        },
    },
    {
        name: "connected-and-unlinked",
        label: "Connected map with Not linked strip",
        detail: "Phone above, computers in a ring, both-ways and one-way arrows, plus unlinked devices below",
        state: connectedMeshState,
        height: 880,
    },
    {
        name: "multi-anchor",
        label: "Four computers (distinct edge anchors)",
        detail: "Multiple arrows meeting one tile edge each get their own anchor",
        state: fourComputerState,
        height: 900,
    },
    {
        name: "pending",
        label: "Pending change (dashed arrow)",
        detail: "Offline Gaming PC shows a dashed arrow with clock waiting for it to come online",
        state: pendingState,
    },
    {
        name: "cannot-link",
        label: "Agent cannot link (read-only)",
        detail: "Read-only map notice when the daemon lacks meshPairing capability",
        state: { ...connectedMeshState, linkable: false, unlinked: [] },
    },
    {
        name: "unsupported",
        label: "Agent without mesh",
        detail: "Older daemon that does not serve the mesh API",
        state: { kind: "unsupported" },
    },
    {
        name: "unreachable",
        label: "Agent unreachable",
        detail: "Unavailable banner shown above the map; all actions disabled",
        state: connectedMeshState,
        unavailable: "This computer’s Hermit Agent is reconnecting.",
        height: 920,
    },
    {
        name: "failed-change",
        label: "Failed link change",
        detail: "Reason with Try again and Cancel actions",
        state: connectedMeshState,
        notices: [
            {
                kind: "failed",
                key: "mini\0pc",
                a: "mini",
                b: "pc",
                want: "both",
                message:
                    "Gaming PC could not reach Mac mini on the local network. Check that both computers are on the same network or Tailscale.",
            },
        ],
        height: 960,
    },
    {
        name: "out-of-reach",
        label: "Out of reach notice",
        detail: "Names where to make the change when this desktop has no reach over an end",
        state: connectedMeshState,
        notices: [
            {
                kind: "outOfReach",
                key: "mac\0studio",
                a: "mac",
                b: "studio",
                want: "both",
                message: "Change this on Steve’s iPhone or on Studio PC.",
            },
        ],
        height: 960,
    },
    {
        name: "crowded-six-computers-three-phones",
        label: "Crowded (6 computers + 3 phones)",
        detail: "Three phones above and five other computers around this Mac without overlap",
        state: crowdedSixThreeState,
        height: 920,
    },
    {
        name: "window-760",
        label: "760px window (6 computers + 3 phones)",
        detail: "Long names like Workshop Windows PC and Render Node C stay readable at 760px",
        state: crowdedSixThreeState,
        windowWidth: 760,
        height: 1120,
    },
    {
        name: "narrow-480",
        label: "Narrow stage (480px, 6 computers + 3 phones)",
        detail: "Side slots omitted and rows wrapped cleanly when the stage is 480px wide",
        state: crowdedSixThreeState,
        height: 1180,
        containerWidth: 512,
    },
];

export function DeviceMapPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Visual map of who controls whom across computers and phones, with distinct arrow anchors, pending dashed arrows, outside-the-flow strip, pair popovers, and tile settings."
            title="DeviceMap"
        >
            {screens.map((screen, index) => {
                const number = String(index + 1).padStart(2, "0");
                const width = screen.windowWidth ?? 1100;
                const height = screen.height ?? 760;
                return (
                    <FullScreenSpecimen
                        detail={screen.detail}
                        key={screen.name}
                        label={`${screen.label} ${width} × ${height}`}
                        number={number}
                        screen={`${number}-${screen.name}`}
                        window={{ width, height }}
                    >
                        <HappyAgentSettingsShell
                            activeCategoryId="devices"
                            categories={categories}
                            description="This computer, your phones, and who controls whom"
                            onCategorySelect={noop}
                            onClose={noop}
                            title="Devices"
                        >
                            {screen.unavailable ? (
                                <Banner title="Hermit Agent unavailable" tone="neutral">
                                    {screen.unavailable}
                                </Banner>
                            ) : null}
                            <HappyAgentSettingsSection rows="cards" title="Device map">
                                <div
                                    style={
                                        screen.containerWidth
                                            ? { width: `${screen.containerWidth}px` }
                                            : undefined
                                    }
                                >
                                    <DeviceMap
                                        {...(screen.initialOpenPair
                                            ? { initialOpenPair: screen.initialOpenPair }
                                            : {})}
                                        {...(screen.initialOpenTileId
                                            ? { initialOpenTileId: screen.initialOpenTileId }
                                            : {})}
                                        {...(screen.notices ? { notices: screen.notices } : {})}
                                        now={NOW}
                                        onAddDeviceOpen={noop}
                                        onDeviceUnlinkAll={noop}
                                        onDeviceWake={noop}
                                        onLinkWantDismiss={noop}
                                        onLinkWantRequest={noop}
                                        onLinkWantRetry={noop}
                                        onPhoneRemoveRequest={noop}
                                        previewComputerPair={fixturePreview}
                                        state={screen.state}
                                        {...(screen.unavailable === undefined
                                            ? {}
                                            : { unavailable: screen.unavailable })}
                                    />
                                </div>
                            </HappyAgentSettingsSection>
                        </HappyAgentSettingsShell>
                    </FullScreenSpecimen>
                );
            })}
        </ComponentPage>
    );
}
