import type {
    HappyAgentAttentionSnapshot,
    HappyAgentAttentionStore,
    HappyAgentSidebarPinsSnapshot,
    HappyAgentSidebarPinsStore,
    ProjectsVisibilitySnapshot,
    ProjectsVisibilityStore,
} from "happy-desktop-state";
import type {
    HappyAgentDirectoryEntry,
    HappyAgentDirectorySnapshot,
    HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";
import { happyAgentNotifyingConversations } from "./happyAgentListed";

/** The rail and Dock count the same listed conversations, excluding muted and hidden bots. */
export function happyAgentEntryUnreadCount(
    entry: HappyAgentDirectoryEntry,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    pins: HappyAgentSidebarPinsSnapshot,
): number {
    let count = 0;
    for (const conversation of happyAgentNotifyingConversations(entry, visibility, attention, pins))
        if (conversation.unread) count += 1;
    return count;
}

export function happyAgentDirectoryUnreadCount(
    snapshot: HappyAgentDirectorySnapshot,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    pins: HappyAgentSidebarPinsSnapshot,
): number {
    let count = 0;
    for (const entry of snapshot.happyAgents)
        count += happyAgentEntryUnreadCount(entry, visibility, attention, pins);
    return count;
}

/** Reconciles the Dock when the directory, listing visibility, attention choices, or pins change. */
export function dockUnreadPublish(
    directory: HappyAgentDirectoryStore,
    projectsVisibility: ProjectsVisibilityStore,
    attention: HappyAgentAttentionStore,
    pins: HappyAgentSidebarPinsStore,
    report: (count: number) => void,
): () => void {
    let published: number | undefined;
    const publish = (): void => {
        const count = happyAgentDirectoryUnreadCount(
            directory.get(),
            projectsVisibility.get(),
            attention.get(),
            pins.get(),
        );
        if (count === published) return;
        published = count;
        report(count);
    };
    const directoryUnsubscribe = directory.subscribe(publish);
    const visibilityUnsubscribe = projectsVisibility.subscribe(publish);
    const attentionUnsubscribe = attention.subscribe(publish);
    const pinsUnsubscribe = pins.subscribe(publish);
    publish();
    return () => {
        directoryUnsubscribe();
        visibilityUnsubscribe();
        attentionUnsubscribe();
        pinsUnsubscribe();
    };
}
