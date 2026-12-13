import { FileIcon } from "lucide-react";
import { Fragment, useState } from "react";
import { Banner } from "../../Banner";
import type { BadgeVariant } from "../../Badge";
import { Button } from "../../Button";
import { Card, CardContent } from "../../components/ui/card";
import {
    Item,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { relativeTime } from "../../relativeTime";
import { TextField } from "../../TextField";
import { systemMonitorBytes } from "../surfaces/systemMonitorFormat";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

/** Where the Bible stands on this computer. */
export type HappyAgentBibleSyncState =
    | "disconnected"
    | "cloning"
    | "syncing"
    | "synced"
    | "merging"
    | "failed";

/** A file over 50 MB that stays on this computer, out of the repository. */
export interface HappyAgentBibleSkippedFile {
    /** Relative to the Bible folder. */
    readonly path: string;
    readonly size: number;
}

/** The Bible on this computer, as the page shows it. */
export interface HappyAgentBibleStatusView {
    /** The repository URL. Absent while no repository is connected. */
    readonly remote?: string;
    /** The Bible folder on this computer, whether or not it exists yet. */
    readonly folder: string;
    readonly state: HappyAgentBibleSyncState;
    /** When this copy last came to match the repository, in epoch milliseconds. */
    readonly syncedAt?: number;
    /** What stopped the last sync, in a sentence to act on. */
    readonly error?: string;
    readonly skipped: readonly HappyAgentBibleSkippedFile[];
}

/** What is known of the Bible on this computer. */
export type HappyAgentBibleSettingsState =
    | { readonly kind: "loading" }
    /** The Happy Agent on this computer keeps no Bible. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    | { readonly kind: "ready"; readonly bible: HappyAgentBibleStatusView };

export interface HappyAgentBibleSettingsProps {
    readonly bible: HappyAgentBibleSettingsState;
    /** The reference time "synced 5 minutes ago" is drawn against (epoch ms). */
    readonly now: number;
    /** The repository URL typed so far, before it is connected. */
    readonly remote: string;
    /** A connect or a disconnect on its way. */
    readonly remotePending?: "connect" | "disconnect";
    /** Why the last connect or disconnect was refused. */
    readonly remoteError?: string;
    /** Why actions cannot currently reach this Happy Agent. */
    readonly unavailable?: string;
    onRemoteChange(value: string): void;
    onConnect(): void;
    onDisconnect(): void;
    /** Opens the task whose agent is merging; absent where there is none to open. */
    onMergeTaskOpen?(): void;
    /**
     * Hands a failed sync to the Chief of Staff, and rejects when the Chief
     * of Staff cannot be asked. Absent where there is none to ask.
     */
    onFailureAssist?(): Promise<void>;
}

const STATE_LABELS: Record<HappyAgentBibleSyncState, string> = {
    disconnected: "Not connected",
    cloning: "Cloning",
    syncing: "Syncing",
    synced: "Synced",
    merging: "Merging",
    failed: "Failed",
};

const STATE_VARIANTS: Record<HappyAgentBibleSyncState, BadgeVariant> = {
    disconnected: "neutral",
    cloning: "info",
    syncing: "info",
    synced: "success",
    merging: "warning",
    failed: "danger",
};

/**
 * The Happy Agent's sentence about a failed sync, closed so another can
 * follow it: git's own reason, which it quotes, often ends without a stop.
 */
export function happyAgentBibleErrorSentence(error: string | undefined): string {
    const text = (error ?? "The last sync stopped.").trim();
    return /[.!?…]["'’”)]?$/u.test(text) ? text : `${text}.`;
}

/** What the state means, in one or two sentences. */
function stateText(bible: HappyAgentBibleStatusView, now: number): string {
    switch (bible.state) {
        case "disconnected":
            return "Connect a repository to keep your notes and files in sync on every computer.";
        case "cloning":
            return "Making the first copy of the repository on this computer.";
        case "syncing":
            return "Saving changes and exchanging them with the repository.";
        case "synced":
            return bible.syncedAt === undefined
                ? "Up to date."
                : `Up to date. Last synced ${relativeTime(bible.syncedAt, now)}.`;
        case "merging":
            return "Changes from two computers conflict. An agent is merging them in a task, and syncing resumes when it is done.";
        case "failed":
            return `${happyAgentBibleErrorSentence(bible.error)} It is tried again at the next change, or within a minute.`;
    }
}

/**
 * C-355 HappyAgentBibleSettings — the Bible category: the repository this
 * computer's Bible syncs with, connecting or disconnecting it, where its
 * folder is, how syncing stands, and the files too big to sync.
 *
 * Props only. The repository URL is typed here and handed to the Happy Agent
 * as typed; whether it can be used is the Happy Agent's to say.
 */
export function HappyAgentBibleSettings(props: HappyAgentBibleSettingsProps) {
    const { bible } = props;
    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Hermit Agent unavailable">
                    {props.unavailable}
                </Banner>
            ) : null}
            {bible.kind === "ready" ? (
                <BibleReady {...props} bible={bible.bible} />
            ) : (
                <HappyAgentSettingsSection rows="cards">
                    {bible.kind === "loading" ? (
                        <HappyAgentSettingsPending label="Reading the Bible…" />
                    ) : bible.kind === "unsupported" ? (
                        <EmptyState
                            description="The Hermit Agent on this computer can’t keep a Bible yet. Update it to sync your notes and files between your computers."
                            icon="repository"
                            size="inline"
                            title="The Bible needs a newer Hermit Agent"
                        />
                    ) : (
                        <Banner tone="danger" title="Bible unavailable">
                            {bible.message}
                        </Banner>
                    )}
                </HappyAgentSettingsSection>
            )}
        </>
    );
}

function BibleReady(
    props: Omit<HappyAgentBibleSettingsProps, "bible"> & {
        readonly bible: HappyAgentBibleStatusView;
    },
) {
    const { bible } = props;
    // Asking the Chief of Staff is this row's own short errand: a refused one
    // takes the button away rather than leaving one that leads nowhere.
    const [asking, setAsking] = useState<"idle" | "pending" | "refused">("idle");
    const assist =
        bible.state === "failed" && asking !== "refused" ? props.onFailureAssist : undefined;
    const blocked = props.unavailable !== undefined || props.remotePending !== undefined;
    const connectable = props.remote.trim() !== "" && !blocked;
    return (
        <>
            <HappyAgentSettingsSection title="Repository">
                {bible.remote === undefined ? (
                    <FormRow
                        control={
                            <div className="flex min-w-0 items-start gap-2">
                                <TextField
                                    aria-label="Repository URL"
                                    autoComplete="off"
                                    className="min-w-0 flex-1"
                                    disabled={blocked}
                                    onSubmit={() => {
                                        if (connectable) props.onConnect();
                                    }}
                                    onValueChange={props.onRemoteChange}
                                    placeholder="git@github.com:you/bible.git"
                                    size="medium"
                                    spellCheck={false}
                                    value={props.remote}
                                    {...(props.remoteError === undefined
                                        ? {}
                                        : { error: props.remoteError })}
                                />
                                <Button
                                    disabled={!connectable}
                                    loading={props.remotePending === "connect"}
                                    onClick={props.onConnect}
                                    size="medium"
                                    title={props.unavailable}
                                    variant="primary"
                                >
                                    Connect
                                </Button>
                            </div>
                        }
                        description="A git repository this computer can already reach with its own sign-in. An empty one gets a RULES.md that tells agents how to keep it."
                        label="Repository URL"
                        layout="stacked"
                    />
                ) : (
                    <FormRow
                        control={
                            <Button
                                disabled={blocked}
                                loading={props.remotePending === "disconnect"}
                                onClick={props.onDisconnect}
                                size="small"
                                title={props.unavailable}
                                variant="secondary"
                            >
                                Disconnect
                            </Button>
                        }
                        description={bible.remote}
                        label="Repository"
                    />
                )}
                {bible.remote !== undefined && props.remoteError !== undefined ? (
                    <Banner tone="danger" title="Not disconnected">
                        {props.remoteError}
                    </Banner>
                ) : null}
                <FormRow
                    control={null}
                    description={
                        bible.remote === undefined
                            ? `The Bible will be cloned into ${bible.folder}.`
                            : `${bible.folder}. Disconnecting stops syncing and leaves the folder where it is.`
                    }
                    label="Folder"
                />
                {bible.remote === undefined ? null : (
                    // What to do when syncing cannot sign in: git's own words
                    // are in Status, and the remedy is always this one.
                    <FormRow
                        control={null}
                        description="Syncing signs in the way git on this computer does, with its credential helper or SSH key, and stores no password. If it can’t sign in, make git clone of this URL work in a terminal without a password prompt; syncing then resumes on its own."
                        label="Sign-in"
                    />
                )}
            </HappyAgentSettingsSection>
            <HappyAgentSettingsSection title="Sync">
                <FormRow
                    control={
                        <div className="flex items-center gap-3">
                            {assist ? (
                                <Button
                                    disabled={asking === "pending"}
                                    onClick={() => {
                                        setAsking("pending");
                                        assist().then(
                                            () => setAsking("idle"),
                                            () => setAsking("refused"),
                                        );
                                    }}
                                    size="small"
                                    variant="ghost"
                                >
                                    Ask Chief of Staff
                                </Button>
                            ) : null}
                            {bible.state === "merging" && props.onMergeTaskOpen ? (
                                <Button
                                    onClick={() => props.onMergeTaskOpen?.()}
                                    size="small"
                                    variant="secondary"
                                >
                                    Open task
                                </Button>
                            ) : null}
                            <HappyAgentSettingsStatus
                                label={STATE_LABELS[bible.state]}
                                variant={STATE_VARIANTS[bible.state]}
                            />
                        </div>
                    }
                    description={stateText(bible, props.now)}
                    label="Status"
                />
            </HappyAgentSettingsSection>
            {bible.skipped.length === 0 ? null : (
                <HappyAgentSettingsSection
                    description="Files over 50 MB stay on this computer and are not synced. Keep each where it is and save a note in the Bible that says where."
                    rows="cards"
                    title="Not synced"
                >
                    <Card>
                        <CardContent>
                            <ItemGroup aria-label="Files not synced">
                                {bible.skipped.map((file, index) => (
                                    <Fragment key={file.path}>
                                        {index > 0 ? <ItemSeparator /> : null}
                                        <Item role="listitem" size="sm">
                                            <ItemMedia variant="icon">
                                                <FileIcon />
                                            </ItemMedia>
                                            <ItemContent className="min-w-0">
                                                <ItemTitle className="max-w-full" title={file.path}>
                                                    <span className="truncate font-mono">
                                                        {file.path}
                                                    </span>
                                                </ItemTitle>
                                            </ItemContent>
                                            <ItemContent className="flex-none">
                                                <ItemDescription>
                                                    <span className="tabular-nums">
                                                        {systemMonitorBytes(file.size)}
                                                    </span>
                                                </ItemDescription>
                                            </ItemContent>
                                        </Item>
                                    </Fragment>
                                ))}
                            </ItemGroup>
                        </CardContent>
                    </Card>
                </HappyAgentSettingsSection>
            )}
        </>
    );
}
