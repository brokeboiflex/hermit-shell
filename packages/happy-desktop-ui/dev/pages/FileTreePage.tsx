import { FileTree, type FileTreeNode } from "../../src/FileTree";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-052";

const sampleNodes: FileTreeNode[] = [
    {
        id: "src/",
        name: "src",
        kind: "directory",
        expanded: true,
        children: [
            {
                id: "src/components/",
                name: "components",
                kind: "directory",
                expanded: true,
                hasMore: true,
                children: [
                    {
                        id: "src/components/FileTree.tsx",
                        name: "FileTree.tsx",
                        kind: "file",
                        gitStatus: "added",
                    },
                    {
                        id: "src/components/Sidebar.tsx",
                        name: "Sidebar.tsx",
                        kind: "file",
                        gitStatus: "modified",
                    },
                    {
                        id: "src/components/legacy.tsx",
                        name: "legacy.tsx",
                        kind: "file",
                        gitStatus: "deleted",
                    },
                ],
            },
            { id: "src/index.ts", name: "index.ts", kind: "file", gitStatus: "modified" },
            { id: "src/theme.css", name: "theme.css", kind: "file" },
            { id: "src/logo.svg", name: "logo.svg", kind: "file" },
            { id: "src/notes.md", name: "notes.md", kind: "file", gitStatus: "renamed" },
        ],
    },
    {
        id: "tests/",
        name: "tests",
        kind: "directory",
        expanded: true,
        loading: true,
    },
    { id: "deploy.sh", name: "deploy.sh", kind: "file" },
    { id: "package.json", name: "package.json", kind: "file", gitStatus: "modified" },
    { id: ".env.local", name: ".env.local", kind: "file", gitStatus: "untracked" },
    { id: "dist/", name: "dist", kind: "directory", gitStatus: "ignored" },
    { id: "README.md", name: "README.md", kind: "file" },
];

const collapsedNodes: FileTreeNode[] = [
    { id: ".git/", name: ".git", kind: "directory" },
    { id: "node_modules/", name: "node_modules", kind: "directory", gitStatus: "ignored" },
    { id: "src/", name: "src", kind: "directory", gitStatus: "modified" },
    { id: "package.json", name: "package.json", kind: "file" },
];

/** Enough rows that drawing all of them would be the wrong thing to do. */
const manyNodes: FileTreeNode[] = Array.from({ length: 2000 }, (_, index) => ({
    id: `src/module-${String(index)}.ts`,
    name: `module-${String(index)}.ts`,
    kind: "file" as const,
}));

/**
 * A tree fills the element it is put in and scrolls itself, as a sidebar does,
 * so each specimen gives it the height of the panel it stands for.
 */
function frame(children: ReturnType<typeof FileTree>, height: number) {
    return (
        <div
            className="flex w-80 flex-col overflow-hidden rounded-lg border"
            style={{ height: `${String(height)}px` }}
        >
            {children}
        </div>
    );
}

export function FileTreePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A props-only file/folder explorer in the shape of shadcn's sidebar-11 block: 32px SidebarMenuButton rows, chevron disclosure for directories, 24px-per-level indentation, file-type icons resolved from each name, git-status decorations, selection, and a 'Show more' paging affordance."
            title="FileTree"
        >
            <Specimen
                detail="32px rows · 24px indent · git decorations · selection · paging · per-directory loading"
                label="Materialized tree"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {frame(
                        <FileTree
                            nodes={sampleNodes}
                            onLoadMore={() => {}}
                            onSelect={() => {}}
                            onToggle={() => {}}
                            selectedId="src/index.ts"
                        />,
                        560,
                    )}
                    <DimensionRule label="320 px panel · 32 px row · 24 px indent per level" />
                </div>
            </Specimen>

            <Specimen
                detail="Collapsed directories waiting to disclose; ignored entries dimmed"
                label="Collapsed roots"
                number="02"
                stage="surface"
            >
                {frame(<FileTree nodes={collapsedNodes} onToggle={() => {}} />, 160)}
            </Specimen>

            <Specimen
                detail="Owns its own scrolling and draws only the rows on screen; 2,000 rows, ~24 in the DOM"
                label="Virtualized"
                number="03"
                stage="surface"
            >
                {frame(<FileTree nodes={manyNodes} onSelect={() => {}} virtualize />, 320)}
            </Specimen>

            <Specimen detail="Initial load" label="Loading" number="04" stage="surface">
                {frame(<FileTree loading nodes={[]} />, 200)}
            </Specimen>

            <Specimen detail="Nothing to show" label="Empty" number="05" stage="surface">
                {frame(<FileTree nodes={[]} />, 160)}
            </Specimen>
        </ComponentPage>
    );
}
