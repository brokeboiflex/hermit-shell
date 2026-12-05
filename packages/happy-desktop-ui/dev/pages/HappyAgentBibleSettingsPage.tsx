import {
    HappyAgentBibleSettings,
    HappyAgentSettingsShell,
    type HappyAgentBibleSettingsState,
    type HappyAgentBibleStatusView,
    type HappyAgentSettingsCategory,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-355";

const noop = () => undefined;
const asked = () => Promise.resolve();

/** A fixed reference time, so every "5 minutes ago" photographs the same. */
const NOW = 1_795_000_000_000;
const MINUTE = 60_000;
const MIB = 1024 ** 2;

const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General" },
    { icon: "users", id: "account", label: "Account" },
    { icon: "bell", id: "sharing", label: "Notifications" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access" },
    { icon: "link", id: "devices", label: "Devices" },
    { icon: "repository", id: "bible", label: "Bible" },
    { icon: "call", id: "voice", label: "Voice" },
    { group: "Agents", icon: "doc", id: "instructions", label: "Instructions" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference" },
];

const description = "Your notes and files, in one repository every agent on every computer uses";

const FOLDER = "/Users/steve/Happy/Bible";
const REMOTE = "git@github.com:steve/bible.git";

const disconnected: HappyAgentBibleStatusView = {
    folder: FOLDER,
    state: "disconnected",
    skipped: [],
};

const synced: HappyAgentBibleStatusView = {
    remote: REMOTE,
    folder: FOLDER,
    state: "synced",
    syncedAt: NOW - 5 * MINUTE,
    skipped: [],
};

const ready = (bible: HappyAgentBibleStatusView): HappyAgentBibleSettingsState => ({
    kind: "ready",
    bible,
});

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly bible: HappyAgentBibleSettingsState;
    readonly remote?: string;
    readonly remotePending?: "connect" | "disconnect";
    readonly remoteError?: string;
    readonly unavailable?: string;
    /** Offers Open task while merging. */
    readonly mergeOpen?: boolean;
    /** Also shown at the Electron minimum window. */
    readonly narrow?: boolean;
    readonly height?: number;
}

const screens: readonly Screen[] = [
    {
        name: "loading",
        label: "Reading",
        detail: "Before the first answer",
        bible: { kind: "loading" },
    },
    {
        name: "unsupported",
        label: "Hermit Agent without a Bible",
        detail: "Its health does not report the capability; the category is not listed then",
        bible: { kind: "unsupported" },
    },
    {
        name: "read-failed",
        label: "Read failed",
        detail: "It is asked for again by itself",
        bible: { kind: "read-failed", message: "The Hermit Agent did not answer. Trying again." },
    },
    {
        name: "disconnected",
        label: "Not connected",
        detail: "The field, Connect, and where the Bible will be cloned",
        bible: ready(disconnected),
        narrow: true,
    },
    {
        name: "connecting",
        label: "Connecting",
        detail: "The typed URL on its way to the Hermit Agent",
        bible: ready(disconnected),
        remote: REMOTE,
        remotePending: "connect",
    },
    {
        name: "connect-refused",
        label: "A URL the Hermit Agent refused",
        detail: "Its own sentence under the field",
        bible: ready(disconnected),
        remote: "https://steve:hunter2@github.com/steve/bible.git",
        remoteError:
            "The repository URL must not carry a user name or password. Sign in with git’s credential helper instead.",
        narrow: true,
    },
    {
        name: "cloning",
        label: "Cloning",
        detail: "The first copy is being made",
        bible: ready({ ...synced, state: "cloning", syncedAt: undefined }),
    },
    {
        name: "syncing",
        label: "Syncing",
        detail: "Committing, fetching, rebasing or pushing",
        bible: ready({ ...synced, state: "syncing" }),
    },
    {
        name: "synced",
        label: "Synced",
        detail: "Up to date, and since when",
        bible: ready(synced),
        narrow: true,
    },
    {
        name: "failed",
        label: "Sync failed to sign in",
        detail: "The Hermit Agent’s sentence, naming git’s own reason; Sign-in says what to do",
        bible: ready({
            ...synced,
            state: "failed",
            error: "Could not push to git@github.com:steve/bible.git: git@github.com: Permission denied (publickey).",
        }),
        narrow: true,
    },
    {
        name: "folder-taken",
        label: "Folder holds something else",
        detail: "The folder is never touched; the sentence says to move it away",
        bible: ready({
            ...synced,
            state: "failed",
            syncedAt: undefined,
            error: `${FOLDER} already holds files that are not this repository. Move them somewhere else to clone the Bible there.`,
        }),
    },
    {
        name: "merging",
        label: "Merging",
        detail: "An agent merges a conflict in a task, which opens from here",
        bible: ready({ ...synced, state: "merging" }),
        mergeOpen: true,
        narrow: true,
    },
    {
        name: "skipped",
        label: "Files too big to sync",
        detail: "Paths end in an ellipsis; sizes stay whole",
        bible: ready({
            ...synced,
            skipped: [
                { path: "files/raw/take-3.mov", size: 700 * MIB },
                { path: "files/models/flux-dev-fp16.safetensors", size: 23_800 * MIB },
                {
                    path: "projects/2026/client-review/round-three/every-alternate-crop-and-colour-grade-final-final.psd",
                    size: 81 * MIB,
                },
            ],
        }),
        narrow: true,
        height: 900,
    },
    {
        name: "disconnecting",
        label: "Disconnecting",
        detail: "The folder and its files stay where they are",
        bible: ready(synced),
        remotePending: "disconnect",
    },
    {
        name: "disconnect-refused",
        label: "Disconnect refused",
        detail: "Its reason under the repository",
        bible: ready(synced),
        remoteError: "Only the owner of this Hermit Agent may change the Bible.",
    },
    {
        name: "unavailable",
        label: "Hermit Agent unreachable",
        detail: "What is known stays; changes wait for the connection",
        bible: ready(synced),
        unavailable: "This computer’s Hermit Agent is reconnecting.",
    },
];

const windows = [
    { width: 1100, height: 760, narrow: false },
    { width: 720, height: 640, narrow: true },
] as const;

export function HappyAgentBibleSettingsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Bible settings"
            summary="The repository this computer’s Bible syncs with: connecting and disconnecting it, where its folder is, how syncing stands, and the files too big to sync."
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
                                    activeCategoryId="bible"
                                    categories={categories}
                                    description={description}
                                    onCategorySelect={noop}
                                    onClose={noop}
                                    title="Bible"
                                >
                                    <HappyAgentBibleSettings
                                        bible={screen.bible}
                                        now={NOW}
                                        onConnect={noop}
                                        onDisconnect={noop}
                                        onFailureAssist={asked}
                                        onRemoteChange={noop}
                                        remote={screen.remote ?? ""}
                                        {...(screen.mergeOpen ? { onMergeTaskOpen: noop } : {})}
                                        {...(screen.remotePending
                                            ? { remotePending: screen.remotePending }
                                            : {})}
                                        {...(screen.remoteError
                                            ? { remoteError: screen.remoteError }
                                            : {})}
                                        {...(screen.unavailable
                                            ? { unavailable: screen.unavailable }
                                            : {})}
                                    />
                                </HappyAgentSettingsShell>
                            </FullScreenSpecimen>
                        );
                    }),
            )}
        </ComponentPage>
    );
}
