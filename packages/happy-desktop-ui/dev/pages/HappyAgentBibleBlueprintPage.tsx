import {
    HappyAgentBiblePage,
    type FileTreeNode,
    type HappyAgentBibleAdditionView,
    type HappyAgentBibleFileView,
    type HappyAgentBibleNoteView,
    type HappyAgentBiblePageState,
} from "../../src";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { DialogScreen } from "../specimenDialog";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-356";

const noop = () => undefined;

/** A fixed reference time, so every "5 minutes ago" photographs the same. */
const NOW = 1_795_000_000_000;
const MINUTE = 60_000;

const photoUrl = new URL("../assets/crop-landscape.webp", import.meta.url).href;

const synced: HappyAgentBiblePageState = {
    kind: "connected",
    state: "synced",
    syncedAt: NOW - 5 * MINUTE,
};

const file = (path: string): FileTreeNode => ({
    id: path,
    kind: "file",
    name: path.slice(path.lastIndexOf("/") + 1),
});

/** A Bible as an agent following its RULES.md might keep it, with two folders open. */
const tree: readonly FileTreeNode[] = [
    {
        id: "decisions",
        kind: "directory",
        name: "decisions",
        expanded: false,
    },
    {
        id: "files",
        kind: "directory",
        name: "files",
        expanded: true,
        children: [file("files/kitchen-plan.webp"), file("files/lease-2026.pdf")],
    },
    {
        id: "inbox",
        kind: "directory",
        name: "inbox",
        expanded: true,
        children: [file("inbox/call-with-the-accountant.md"), file("inbox/wifi-password.md")],
    },
    { id: "notes", kind: "directory", name: "notes", expanded: false },
    { id: "people", kind: "directory", name: "people", expanded: false },
    file("README.md"),
    file("RULES.md"),
];

const NOTE = `# Call with the accountant

Moved the quarterly call to **Thursday at 10:00**.

- Bring the receipts folder from \`files/receipts/2026-q3\`
- Ask about the home office deduction
- Ask whether the Gaming PC counts as equipment

> Agents: file this under \`people/accountant.md\` and add the date to \`decisions/\`.
`;

const noteOpen: HappyAgentBibleFileView = {
    kind: "text",
    path: "inbox/call-with-the-accountant.md",
    value: NOTE,
    dirty: false,
    saving: false,
};

const noteEdited: HappyAgentBibleFileView = {
    ...noteOpen,
    value: `${NOTE}- Ask about the pension contribution limit\n`,
    dirty: true,
};

const imageOpen: HappyAgentBibleFileView = {
    kind: "bytes",
    path: "files/kitchen-plan.webp",
    size: 184_320,
    url: photoUrl,
};

const archiveOpen: HappyAgentBibleFileView = {
    kind: "bytes",
    path: "files/tax-return-2025.zip",
    size: 4_718_592,
};

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly bible: HappyAgentBiblePageState;
    readonly nodes?: readonly FileTreeNode[];
    readonly treeLoading?: boolean;
    readonly treeError?: string;
    readonly file?: HappyAgentBibleFileView;
    readonly note?: HappyAgentBibleNoteView;
    readonly additions?: readonly HappyAgentBibleAdditionView[];
    readonly unavailable?: string;
    readonly mergeOpen?: boolean;
    /** Also shown at the Electron minimum window. */
    readonly narrow?: boolean;
}

const screens: readonly Screen[] = [
    {
        name: "loading",
        label: "Reading",
        detail: "Before the Hermit Agent has said where the Bible stands",
        bible: { kind: "loading" },
    },
    {
        name: "loading-unavailable",
        label: "Unreachable before it answered",
        detail: "Nothing is known yet, so the page says only where the connection stands",
        bible: { kind: "loading" },
        unavailable: "This Hermit Agent is still connecting.",
        narrow: true,
    },
    {
        name: "disconnected",
        label: "No Bible connected",
        detail: "Points to Settings › Bible",
        bible: { kind: "disconnected" },
        narrow: true,
    },
    {
        name: "unsupported",
        label: "Hermit Agent without a Bible",
        detail: "Reached by its address; the sidebar has no row then",
        bible: { kind: "unsupported" },
    },
    {
        name: "cloning",
        label: "Cloning",
        detail: "The folder is not made yet, and the tree says so",
        bible: { kind: "connected", state: "cloning" },
        treeError: "The Bible has not been cloned yet.",
    },
    {
        name: "tree-loading",
        label: "Reading the folder",
        detail: "The tree’s own loading state",
        bible: synced,
        treeLoading: true,
    },
    {
        name: "nothing-open",
        label: "Tree, nothing open",
        detail: "Two folders open; the foot says how to add files",
        bible: synced,
        nodes: tree,
        narrow: true,
    },
    {
        name: "note",
        label: "A note, read",
        detail: "Markdown opens as the document; Source edits it",
        bible: synced,
        nodes: tree,
        file: noteOpen,
        narrow: true,
    },
    {
        name: "new-note-source",
        label: "A new note, to be written",
        detail: "Made here, it opens on its source",
        bible: synced,
        nodes: tree,
        file: { ...noteOpen, value: "# Call with the accountant\n\n", created: true },
    },
    {
        name: "note-edited",
        label: "A note with edits",
        detail: "Revert and Save; Command-S saves too",
        bible: synced,
        nodes: tree,
        file: { ...noteEdited, created: true },
    },
    {
        name: "note-saving",
        label: "Saving",
        detail: "Save carries its own spinner",
        bible: synced,
        nodes: tree,
        file: { ...noteEdited, created: true, saving: true },
    },
    {
        name: "note-changed",
        label: "Changed elsewhere while edited",
        detail: "An agent or another computer wrote it; the edits stay",
        bible: synced,
        nodes: tree,
        file: { ...noteEdited, created: true, changed: true },
        narrow: true,
    },
    {
        name: "note-conflict",
        label: "Save refused",
        detail: "The compare-and-swap found a newer version; saving again keeps these edits",
        bible: synced,
        nodes: tree,
        file: {
            ...noteEdited,
            created: true,
            saveError:
                "This note changed while you were editing it. Save again to keep your version, or revert to see the new one.",
        },
    },
    {
        name: "image",
        label: "A picture",
        detail: "The shared image viewer",
        bible: synced,
        nodes: tree,
        file: imageOpen,
    },
    {
        name: "binary",
        label: "A file with no preview",
        detail: "Its facts, and why it is not shown",
        bible: synced,
        nodes: tree,
        file: archiveOpen,
    },
    {
        name: "new-note",
        label: "New note",
        detail: "The title names the file in the inbox",
        bible: synced,
        nodes: tree,
        note: { title: "Call with the accountant", pending: false },
        narrow: true,
    },
    {
        name: "new-note-taken",
        label: "New note, name taken",
        detail: "The inbox already has one",
        bible: synced,
        nodes: tree,
        note: {
            title: "WiFi password",
            pending: false,
            error: "The inbox already has a note called wifi-password.md. Choose another title.",
        },
    },
    {
        name: "adding",
        label: "Adding files",
        detail: "The foot counts them; nothing moves",
        bible: synced,
        nodes: tree,
        additions: [
            { id: 1, name: "receipt-0412.jpg", status: "adding" },
            { id: 2, name: "receipt-0413.jpg", status: "adding" },
        ],
    },
    {
        name: "added",
        label: "File added",
        detail: "Where it landed",
        bible: synced,
        nodes: tree,
        additions: [
            { id: 1, name: "receipt-0412.jpg", status: "added", detail: "inbox/receipt-0412.jpg" },
        ],
    },
    {
        name: "too-big",
        label: "A file over 50 MB",
        detail: "Refused before it is sent, with what to do instead",
        bible: synced,
        nodes: tree,
        additions: [
            {
                id: 1,
                name: "take-3.mov",
                status: "failed",
                detail: "take-3.mov is over 50 MB, so the Bible won’t sync it. Keep it where it is and save a note that says where it is.",
            },
        ],
        narrow: true,
    },
    {
        name: "merging",
        label: "Merging",
        detail: "The header opens the merge task",
        bible: { kind: "connected", state: "merging", syncedAt: NOW - 3 * MINUTE },
        nodes: tree,
        file: noteOpen,
        mergeOpen: true,
    },
    {
        name: "failed",
        label: "Sync failed",
        detail: "The Hermit Agent’s sentence in the foot, See why in the header; the files stay browsable",
        bible: {
            kind: "connected",
            state: "failed",
            error: "Could not push to https://github.com/you/bible.git: fatal: could not read Username for 'https://github.com': terminal prompts disabled",
        },
        nodes: tree,
        narrow: true,
    },
    {
        name: "skipped",
        label: "Files too big to sync",
        detail: "The foot counts them; Settings › Bible lists them",
        bible: { ...synced, skipped: 2 },
        nodes: tree,
    },
    {
        name: "unavailable",
        label: "Hermit Agent unreachable",
        detail: "The foot says why; adding, writing and saving wait for the connection",
        bible: synced,
        nodes: tree,
        file: noteOpen,
        unavailable: "This Hermit Agent is reconnecting.",
        narrow: true,
    },
];

const windows = [
    { width: 1100, height: 760, narrow: false },
    { width: 720, height: 640, narrow: true },
] as const;

export function HappyAgentBibleBlueprintPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Bible"
            summary="The person’s Bible: its folders, the open note or file, editing a note, new notes and files added to the inbox, and how syncing stands."
        >
            {windows.flatMap((window) =>
                screens
                    .filter((screen) => !window.narrow || screen.narrow)
                    .map((screen, index) => {
                        const number = String(index + 1).padStart(2, "0");
                        /* A new note is asked for in a stock dialog, which covers the
                           whole window: it opens from a trigger over the screen. */
                        const bible = (open: boolean, close: () => void) => (
                            <HappyAgentBiblePage
                                additions={screen.additions ?? []}
                                bible={screen.bible}
                                nodes={screen.nodes ?? []}
                                now={NOW}
                                onAdditionDismiss={noop}
                                onDirectoryMoreLoad={noop}
                                onDirectoryToggle={noop}
                                onFileClose={noop}
                                onFileOpen={noop}
                                onFileRevert={noop}
                                onFileSave={noop}
                                onFileTextChange={noop}
                                onFilesAdd={noop}
                                onNoteClose={close}
                                onNoteOpen={noop}
                                onNoteSubmit={close}
                                onNoteTitleChange={noop}
                                onSettingsOpen={noop}
                                {...(screen.mergeOpen ? { onMergeTaskOpen: noop } : {})}
                                {...(screen.treeLoading ? { treeLoading: true } : {})}
                                {...(screen.treeError ? { treeError: screen.treeError } : {})}
                                {...(screen.file ? { file: screen.file } : {})}
                                {...(screen.note && open ? { note: screen.note } : {})}
                                {...(screen.unavailable ? { unavailable: screen.unavailable } : {})}
                            />
                        );
                        return screen.note ? (
                            <Specimen
                                detail={screen.detail}
                                key={`${screen.name}-${window.width}`}
                                label={`${screen.label} ${window.width} × ${window.height}`}
                                number={number}
                                stage="app"
                            >
                                <DialogScreen
                                    window={{ width: window.width, height: window.height }}
                                >
                                    {bible}
                                </DialogScreen>
                            </Specimen>
                        ) : (
                            <FullScreenSpecimen
                                detail={screen.detail}
                                key={`${screen.name}-${window.width}`}
                                label={`${screen.label} ${window.width} × ${window.height}`}
                                number={number}
                                screen={`${number}-${screen.name}-${window.width}x${window.height}`}
                                window={{ width: window.width, height: window.height }}
                            >
                                <div style={{ display: "flex", height: "100%" }}>
                                    {bible(false, noop)}
                                </div>
                            </FullScreenSpecimen>
                        );
                    }),
            )}
        </ComponentPage>
    );
}
