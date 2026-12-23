import {
    happyAgentBotAttention,
    happyAgentBotSubtasks,
    happyAgentSidebarPins,
    happyAgentSidebarSections,
    happyAgentSidebarTree,
    projectsVisibilityConnection,
    type HappyAgentAttentionSnapshot,
    type ConversationSummary,
    type HappyAgentSidebarPinsSnapshot,
    type HappyAgentSidebarProject,
    type ProjectsVisibilitySnapshot,
} from "happy-desktop-state";
import type {
    HappyAgentDirectoryEntry,
    HappyAgentDirectorySnapshot,
} from "./happyAgentDirectoryStore";

/**
 * The conversations this window's sidebar lists for one Happy Agent: its bots
 * the reader has not hidden with the subtasks nested under them at any depth,
 * everything pinned, Recents, and — unless the reader hid the Projects
 * section — every session in its projects and their worktrees.
 *
 * It is the one answer to "is this on screen" for everything that speaks for
 * the window as a whole: the connection rail's spinner and dot, the Dock's
 * count, and the completion chime. A conversation the sidebar does not list is
 * silent in all of them, in both directions; a hidden bot and its subtasks, or
 * a session in a hidden project, can neither raise those signals nor clear them. Its own unread state
 * stays exactly as the host keeps it, so listing it again brings it back as it
 * was.
 *
 * A folded row's children still count, as a folded project's worktrees always
 * have: folding tidies the list, it does not take work out of the window.
 *
 * Each conversation appears once. A worktree a bot's subtask works in is listed
 * as that subtask, never among the projects, so it is read the same way here:
 * under its bot, whether or not projects are shown, and not at all when its bot
 * is hidden.
 */
export function happyAgentListedConversations(
    entry: HappyAgentDirectoryEntry,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    pins: HappyAgentSidebarPinsSnapshot,
): readonly ConversationSummary[] {
    const listed = new Map<string, ConversationSummary>();
    const add = (conversation: ConversationSummary): void => {
        if (!listed.has(conversation.id)) listed.set(conversation.id, conversation);
    };
    const bots = entry.bots.filter(
        (bot) => happyAgentBotAttention(attention, entry.id, bot.id) !== "hidden",
    );
    for (const bot of bots) add(bot.conversation);
    for (const subtask of happyAgentBotSubtasks(bots)) add(subtask.conversation);
    // The sidebar's own arrangement, which leaves out every worktree a subtask
    // owns, a hidden bot's included: that subtask is where it is shown.
    const { pinned, projects, recents } = happyAgentSidebarSections(
        happyAgentSidebarTree(entry),
        happyAgentSidebarPins(pins, entry.id),
    );
    const worktreesAdd = (worktrees: HappyAgentSidebarProject["worktrees"]): void => {
        for (const worktree of worktrees)
            for (const conversation of worktree.conversations) add(conversation);
    };
    const projectAdd = ({ project, worktrees }: HappyAgentSidebarProject): void => {
        for (const conversation of project.conversations) add(conversation);
        worktreesAdd(worktrees);
    };
    for (const row of pinned) {
        if (row.kind === "project") projectAdd(row);
        else add(row.conversation);
    }
    if (recents) {
        for (const conversation of recents.conversations) add(conversation);
        worktreesAdd(recents.worktrees);
    }
    if (!projectsVisibilityConnection(visibility, entry.id).projectsHidden)
        for (const project of projects) projectAdd(project);
    return [...listed.values()];
}

/**
 * The one notification eligibility path used by the Dock, rail, and completion
 * chime: what is listed, less a muted bot's whole tree, which the sidebar keeps
 * on screen but draws quiet.
 */
export function happyAgentNotifyingConversations(
    entry: HappyAgentDirectoryEntry,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    pins: HappyAgentSidebarPinsSnapshot,
): readonly ConversationSummary[] {
    const quietBots = entry.bots.filter(
        (bot) => happyAgentBotAttention(attention, entry.id, bot.id) !== "normal",
    );
    const quiet = new Set([
        ...quietBots.map((bot) => bot.conversation.id),
        ...happyAgentBotSubtasks(quietBots).map((task) => task.conversation.id),
    ]);
    return happyAgentListedConversations(entry, visibility, attention, pins).filter(
        (conversation) => !quiet.has(conversation.id),
    );
}

/**
 * Whether one session belongs to this window's notification set right now. The
 * chime asks only about top-level sessions, since a delegated run never reports
 * a finish to it, so a listed subtask still finishes silently.
 */
export function happyAgentDirectoryNotifies(
    snapshot: HappyAgentDirectorySnapshot,
    visibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    pins: HappyAgentSidebarPinsSnapshot,
    happyAgentId: string,
    sessionId: string,
): boolean {
    const entry = snapshot.happyAgents.find((candidate) => candidate.id === happyAgentId);
    if (!entry) return false;
    return happyAgentNotifyingConversations(entry, visibility, attention, pins).some(
        (conversation) => conversation.id === sessionId,
    );
}
