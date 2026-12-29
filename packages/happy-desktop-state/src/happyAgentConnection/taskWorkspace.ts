import type { Agent, Project, Task, TaskMembership, Workspace } from "@slopus/happy-agent-client";

/**
 * The built-in project every conversation outside a repository is filed in. A daemon has none
 * until its home folder is first registered, and an archived one takes no conversation.
 */
export function homeProjectOf(projects: readonly Project[]): Project | undefined {
    return projects.find(
        (project) => project.avatar?.kind === "home" && project.status === "active",
    );
}

/**
 * A daemon task's workspace, with what the daemon says of the task to this reader alone: whether
 * they may archive it, and what is unread in it, both of which differ between teammates.
 */
export type TaskWorkspace = Workspace & {
    readonly canArchive: boolean;
    readonly unread: NonNullable<TaskMembership["unread"]> | null;
};

/** A held workspace as the task's it is. Every one of kind `task` was made by `taskWorkspaceProject`. */
export function taskWorkspaceOf(workspace: Workspace | undefined): TaskWorkspace | undefined {
    return workspace?.kind === "task" ? (workspace as TaskWorkspace) : undefined;
}

/**
 * A daemon task as the dedicated workspace it is, filed under Home.
 *
 * The daemon keeps one kind of conversation apart from every other: a task, which a bot, a
 * phone, or the daemon itself starts, in a folder of its own. This app has no such thing. To it
 * that conversation is a session started outside any project, so its workspace joins Home's,
 * marked by its `kind` as holding that one conversation. The daemon states the same record at
 * `GET /v0/workspaces/:workspaceId`, except that it leaves `projectId` and `parentId` unset.
 *
 * The task's own fields travel on it, `version` included: it is the task's version that
 * guards renaming and archiving. `undefined` before the daemon has listed Home.
 */
export function taskWorkspaceProject(
    task: Task,
    membership: TaskMembership,
    projects: readonly Project[],
    /** The agents already held for it, which move by versions of their own. */
    agents: Agent[] = [task.agent],
): TaskWorkspace | undefined {
    const home = homeProjectOf(projects);
    if (home === undefined) return undefined;
    return {
        agents,
        archivedAt: task.archivedAt,
        base: null,
        canArchive: task.canArchive === true,
        compute: task.compute,
        createdAt: task.createdAt,
        creatorAgentId: task.creatorAgentId,
        git: null,
        id: task.workspaceId,
        initialization: { attempt: 1, error: null, status: "ready" },
        kind: "task",
        name: task.name,
        nameSource: "user",
        orderKey: task.id,
        parentId: home.id,
        projectId: home.id,
        status: task.status,
        taskId: task.id,
        unread: membership.unread ?? null,
        updatedAt: task.updatedAt,
        version: task.version,
    };
}

/** The workspaces of every task the reader has joined, archived ones included. */
export function taskWorkspacesProject(
    tasks: readonly Task[],
    memberships: readonly TaskMembership[],
    projects: readonly Project[],
): readonly TaskWorkspace[] {
    const joined = new Map(memberships.map((membership) => [membership.taskId, membership]));
    return tasks.flatMap((task) => {
        const membership = joined.get(task.id);
        return membership === undefined
            ? []
            : (taskWorkspaceProject(task, membership, projects) ?? []);
    });
}
