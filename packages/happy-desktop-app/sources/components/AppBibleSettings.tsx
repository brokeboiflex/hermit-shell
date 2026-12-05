import { useSyncExternalStore } from "react";
import {
    happyAgentBibleStoreNoop,
    type HappyAgentBibleSnapshot,
    type HappyAgentBibleStatus,
    type HappyAgentBibleStore,
    type HappyAgentChiefOfStaffRequest,
    type HappyAgentClockStore,
    type HappyAgentTaskId,
} from "happy-desktop-state";
import {
    HappyAgentBibleSettings,
    type HappyAgentBibleSettingsState,
    type HappyAgentBibleStatusView,
} from "happy-desktop-ui";

const noSubscribe = () => () => undefined;
const clockStopped = () => 0;

/**
 * Settings › Bible for one Happy Agent. It owns the one subscription to that
 * Happy Agent's Bible, which is what starts the read and the following, so
 * both last exactly as long as the category is on screen; and its own clock,
 * for "last synced 5 minutes ago".
 *
 * The repository URL is passed on as it was typed: what a usable one is, the
 * Happy Agent says.
 */
export function AppBibleSettings(props: {
    /** Absent where this Happy Agent keeps no Bible. */
    readonly bible?: HappyAgentBibleStore;
    /** Absent while there is no Happy Agent, when nothing shown is timed. */
    readonly clock?: HappyAgentClockStore;
    readonly unavailable?: string;
    online(): boolean;
    /** Opens the task whose agent is merging; absent where tasks cannot be opened from here. */
    readonly onTaskOpen?: (taskId: HappyAgentTaskId) => void;
    /** Writes a request into the Chief of Staff's draft and opens it; absent where there is none. */
    readonly chiefOfStaffAsk?: (request: HappyAgentChiefOfStaffRequest) => Promise<void>;
}) {
    const bible = props.bible ?? happyAgentBibleStoreNoop;
    const snapshot = useSyncExternalStore(bible.subscribe, bible.get, bible.get);
    const now = useSyncExternalStore(
        props.clock?.subscribe ?? noSubscribe,
        props.clock?.get ?? clockStopped,
        props.clock?.get ?? clockStopped,
    );
    const mergeTaskId =
        snapshot.bible.kind === "ready" && snapshot.bible.status.state === "merging"
            ? snapshot.bible.status.mergeTaskId
            : null;
    const taskOpen = props.onTaskOpen;
    const ask = props.chiefOfStaffAsk;
    const { remote } = snapshot;
    return (
        <HappyAgentBibleSettings
            bible={
                props.bible === undefined && props.unavailable === undefined
                    ? { kind: "unsupported" }
                    : appBibleSettingsProject(snapshot)
            }
            now={now}
            remote={remote.draft}
            {...(remote.pending === null ? {} : { remotePending: remote.pending })}
            {...(remote.error === null ? {} : { remoteError: remote.error })}
            onRemoteChange={(value) => bible.remoteUpdate(value)}
            onConnect={() => {
                if (props.online()) bible.remoteConnect();
            }}
            onDisconnect={() => {
                if (props.online()) bible.remoteDisconnect();
            }}
            {...(mergeTaskId !== null && taskOpen
                ? { onMergeTaskOpen: () => taskOpen(mergeTaskId) }
                : {})}
            {...(ask
                ? {
                      onFailureAssist: () => {
                          const request = syncFailureRequest(bible.get());
                          return request ? ask(request) : Promise.resolve();
                      },
                  }
                : {})}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

function appBibleSettingsProject(snapshot: HappyAgentBibleSnapshot): HappyAgentBibleSettingsState {
    const read = snapshot.bible;
    if (read.kind !== "ready") return read;
    return { kind: "ready", bible: appBibleStatusView(read.status) };
}

/** The request a failed sync hands the Chief of Staff, in the Happy Agent's own words. */
function syncFailureRequest(
    snapshot: HappyAgentBibleSnapshot,
): HappyAgentChiefOfStaffRequest | undefined {
    const read = snapshot.bible;
    if (read.kind !== "ready" || read.status.state !== "failed" || read.status.remote === null)
        return undefined;
    return {
        kind: "bibleSyncFailed",
        remote: read.status.remote,
        folder: read.status.path,
        message: read.status.error ?? "The last sync stopped without saying why.",
    };
}

/** The Happy Agent's status as the Bible's pages show it. */
export function appBibleStatusView(status: HappyAgentBibleStatus): HappyAgentBibleStatusView {
    return {
        ...(status.remote === null ? {} : { remote: status.remote }),
        folder: status.path,
        state: status.state,
        ...(status.syncedAt === null ? {} : { syncedAt: status.syncedAt }),
        ...(status.error === null ? {} : { error: status.error }),
        skipped: status.skipped,
    };
}
