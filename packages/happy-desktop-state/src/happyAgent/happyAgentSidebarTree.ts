import type { ConversationSummary } from "../conversation/conversationSummary.js";
import { happyAgentBotSubtasks } from "./happyAgentBotSubtasks.js";
import type {
    HappyAgentProjectGroup,
    HappyAgentWorktreeGroup,
} from "./happyAgentProjectGroupProject.js";
import type { HappyAgentSidebarPin } from "./happyAgentSidebarPinsStore.js";
import type { HappyAgentBot } from "./happyAgentTypes.js";

/** One project as the sidebar lists it: the project row, then its own worktree rows. */
export interface HappyAgentSidebarProject {
    readonly project: HappyAgentProjectGroup;
    readonly worktrees: readonly HappyAgentWorktreeGroup[];
}

/**
 * The folders of a project that each belong to one session. Only Home has any.
 * Their sessions are listed beside the project's own, never under a row for the
 * folder, and each is opened in its folder.
 */
export function happyAgentConversationFolders(
    project: HappyAgentProjectGroup,
): readonly HappyAgentWorktreeGroup[] {
    return project.worktrees.filter((worktree) => worktree.conversationOnly);
}

/**
 * One Happy Agent's bots and projects, as every surface that describes "what is
 * in the window" reads them: the sidebar, which arranges the projects into its
 * sections with `happyAgentSidebarSections`, and voice, which names the
 * projects themselves.
 *
 * Bots are the host's top-level roots in catalog order; their subtasks are
 * descendants listed under them, never roots of their own. Projects keep the
 * host's arrangement, and a worktree one of those subtasks works in is listed
 * once, as that subtask under its bot, so the project leaves it out. So it does
 * a folder that is one session's own, which is listed as that session.
 */
export interface HappyAgentSidebarTree {
    readonly bots: readonly HappyAgentBot[];
    readonly projects: readonly HappyAgentSidebarProject[];
}

export interface HappyAgentSidebarTreeInput {
    readonly bots: readonly HappyAgentBot[];
    readonly projects: readonly HappyAgentProjectGroup[];
}

const treeCache = new WeakMap<
    readonly HappyAgentProjectGroup[],
    WeakMap<readonly HappyAgentBot[], HappyAgentSidebarTree>
>();

/** Memoized by the two input arrays, which the list keeps stable across unrelated ticks. */
export function happyAgentSidebarTree(entry: HappyAgentSidebarTreeInput): HappyAgentSidebarTree {
    let byBots = treeCache.get(entry.projects);
    const cached = byBots?.get(entry.bots);
    if (cached) return cached;
    const subtaskWorkspaceIds = new Set(
        happyAgentBotSubtasks(entry.bots).map((task) => task.workspaceId),
    );
    const tree: HappyAgentSidebarTree = {
        bots: entry.bots,
        projects: entry.projects.map((project) => ({
            project,
            worktrees: project.worktrees.filter(
                (worktree) => !worktree.conversationOnly && !subtaskWorkspaceIds.has(worktree.id),
            ),
        })),
    };
    if (!byBots) {
        byBots = new WeakMap();
        treeCache.set(entry.projects, byBots);
    }
    byBots.set(entry.bots, tree);
    return tree;
}

/** One pinned row: a project with everything under it, or a single session. */
export type HappyAgentSidebarPinned =
    | ({ readonly kind: "project" } & HappyAgentSidebarProject)
    | {
          readonly kind: "session";
          readonly conversation: ConversationSummary;
          /** Where the session is filed, and so the group it is opened in. */
          readonly project: HappyAgentProjectGroup;
          readonly worktree?: HappyAgentWorktreeGroup;
      };

/**
 * How the sidebar arranges the projects of one Happy Agent. Everything is
 * listed exactly once: a pinned row leaves the section it came from, and Home —
 * the catch-all project every session outside a repository is filed in — is
 * never a project row, because its sessions are what Recents lists.
 */
export interface HappyAgentSidebarSections {
    /** What the reader pinned, in their own order. A pin whose row is gone is left out. */
    readonly pinned: readonly HappyAgentSidebarPinned[];
    readonly projects: readonly HappyAgentSidebarProject[];
    /** Absent until the host has listed Home. */
    readonly recents?: {
        readonly home: HappyAgentProjectGroup;
        /**
         * Newest-started first. A session keeps its place while it works:
         * ordering by activity would move rows nobody touched.
         */
        readonly conversations: readonly ConversationSummary[];
        readonly worktrees: readonly HappyAgentWorktreeGroup[];
    };
}

const sectionsCache = new WeakMap<
    HappyAgentSidebarTree,
    WeakMap<readonly HappyAgentSidebarPin[], HappyAgentSidebarSections>
>();

/** Memoized by the tree and the pins, both of which keep their identity while unchanged. */
export function happyAgentSidebarSections(
    tree: HappyAgentSidebarTree,
    pins: readonly HappyAgentSidebarPin[],
): HappyAgentSidebarSections {
    let byPins = sectionsCache.get(tree);
    const cached = byPins?.get(pins);
    if (cached) return cached;
    const pinnedSessionIds = new Set(
        pins.flatMap((pin) => (pin.kind === "session" ? [pin.id] : [])),
    );
    const pinnedProjectIds = new Set(
        pins.flatMap((pin) => (pin.kind === "project" ? [pin.id] : [])),
    );
    const unpinned = <Group extends { readonly conversations: readonly ConversationSummary[] }>(
        group: Group,
    ): Group =>
        group.conversations.some((conversation) => pinnedSessionIds.has(conversation.id))
            ? {
                  ...group,
                  conversations: group.conversations.filter(
                      (conversation) => !pinnedSessionIds.has(conversation.id),
                  ),
              }
            : group;
    const sessions = new Map<string, HappyAgentSidebarPinned>();
    const projects = new Map<string, HappyAgentSidebarProject>();
    let recents: HappyAgentSidebarSections["recents"];
    for (const { project, worktrees } of tree.projects) {
        const folders = happyAgentConversationFolders(project);
        for (const conversation of project.conversations)
            if (pinnedSessionIds.has(conversation.id))
                sessions.set(conversation.id, { kind: "session", conversation, project });
        for (const worktree of [...worktrees, ...folders])
            for (const conversation of worktree.conversations)
                if (pinnedSessionIds.has(conversation.id))
                    sessions.set(conversation.id, {
                        kind: "session",
                        conversation,
                        project,
                        worktree,
                    });
        if (project.kind === "home")
            recents = {
                home: project,
                conversations: [
                    ...unpinned(project).conversations,
                    ...folders.flatMap((folder) => unpinned(folder).conversations),
                ].sort(
                    (left, right) =>
                        (right.createdAt ?? 0) - (left.createdAt ?? 0) ||
                        (left.id < right.id ? 1 : -1),
                ),
                worktrees: worktrees.map(unpinned),
            };
        else
            projects.set(project.id, {
                project: unpinned(project),
                worktrees: worktrees.map(unpinned),
            });
    }
    const sections: HappyAgentSidebarSections = {
        pinned: pins.flatMap((pin): readonly HappyAgentSidebarPinned[] => {
            if (pin.kind === "session") {
                const session = sessions.get(pin.id);
                return session === undefined ? [] : [session];
            }
            const project = projects.get(pin.id);
            return project === undefined ? [] : [{ kind: "project", ...project }];
        }),
        projects: [...projects.values()].filter(({ project }) => !pinnedProjectIds.has(project.id)),
        ...(recents === undefined ? {} : { recents }),
    };
    if (!byPins) {
        byPins = new WeakMap();
        sectionsCache.set(tree, byPins);
    }
    byPins.set(pins, sections);
    return sections;
}

/**
 * A group's tabs in the order the workspace records. Tabs it has no position
 * for follow in the order they arrived, so one opened this instant lands at the
 * end of the strip instead of appearing somewhere in the middle of it.
 */
export function happyAgentTabsOrdered<Item extends { readonly id: string }>(
    items: readonly Item[],
    order: readonly string[],
): Item[] {
    const remaining = new Map(items.map((item) => [item.id, item]));
    const placed = order.flatMap((id) => {
        const item = remaining.get(id);
        if (!item) return [];
        remaining.delete(id);
        return [item];
    });
    return [...placed, ...remaining.values()];
}
