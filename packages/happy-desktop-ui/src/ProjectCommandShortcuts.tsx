import type {
    HappyAgentCommandShortcutId,
    HappyAgentCommandShortcutsSnapshot,
} from "happy-desktop-state";
import { PlusIcon, TerminalIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import { FieldGroup } from "./components/ui/field";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import { Spinner } from "./components/ui/spinner";
import { MenuButton } from "./MenuButton";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { TextField } from "./TextField";
import { WindowOverlay } from "./WindowOverlay";

export interface ProjectCommandShortcutsProps {
    readonly snapshot: HappyAgentCommandShortcutsSnapshot;
    readonly unavailable?: string;
    readonly onCreate: () => void;
    readonly onEdit: (id: HappyAgentCommandShortcutId) => void;
    readonly onRemove: (id: HappyAgentCommandShortcutId) => void;
    readonly onRun: (id: HappyAgentCommandShortcutId) => void;
    readonly onNameChange: (name: string) => void;
    readonly onCommandChange: (command: string) => void;
    readonly onSave: () => void;
    readonly onEditorClose: () => void;
}

/**
 * A workspace's task-file commands and their editor; execution and persistence
 * belong to the caller. Composed as shadcn's Item docs compose a list: a
 * heading row with a ghost add Button, then one Item per command (terminal
 * glyph, name, the command itself, and ItemActions holding Run and the
 * edit/remove menu). The editor is a stock Dialog (Modal) with a FieldGroup.
 */
export function ProjectCommandShortcuts(props: ProjectCommandShortcutsProps) {
    const { shortcuts, draft, problem } = props.snapshot;
    return (
        <section
            aria-label={
                props.unavailable ? `Project shortcuts. ${props.unavailable}` : "Project shortcuts"
            }
            className="flex min-w-0 flex-col gap-1"
            data-happy-desktop-ui="project-command-shortcuts"
        >
            <div className="flex min-h-7 items-center justify-between gap-2 px-(--happy-panel-row-padding) text-sm text-muted-foreground">
                <span>Shortcuts</span>
                <Button
                    aria-label="Add shortcut"
                    onClick={props.onCreate}
                    size="icon-sm"
                    variant="ghost"
                >
                    <PlusIcon />
                </Button>
            </div>
            {problem ? (
                <p className="px-(--happy-panel-row-padding) text-xs text-muted-foreground">
                    {problem}
                </p>
            ) : null}
            <ItemGroup>
                {shortcuts.map((shortcut) => (
                    <Item key={shortcut.id} size="sm">
                        <ItemMedia variant="icon">
                            <TerminalIcon />
                        </ItemMedia>
                        <ItemContent className="min-w-0">
                            <ItemTitle>{shortcut.name}</ItemTitle>
                            <ItemDescription title={shortcut.command}>
                                {shortcut.command}
                            </ItemDescription>
                        </ItemContent>
                        <ItemActions>
                            <Button
                                aria-label={`Run ${shortcut.name}`}
                                disabled={props.unavailable !== undefined}
                                onClick={() => props.onRun(shortcut.id)}
                                size="sm"
                                title={props.unavailable ?? shortcut.command}
                                variant="outline"
                            >
                                Run
                            </Button>
                            <MenuButton
                                align="end"
                                icon="more"
                                items={[
                                    {
                                        kind: "item",
                                        id: "edit",
                                        label: "Edit shortcut",
                                        icon: "edit",
                                    },
                                    {
                                        kind: "item",
                                        id: "remove",
                                        label: "Remove shortcut",
                                        icon: "trash",
                                        danger: true,
                                    },
                                ]}
                                label={`Options for ${shortcut.name}`}
                                onSelect={(id) =>
                                    id === "edit"
                                        ? props.onEdit(shortcut.id)
                                        : props.onRemove(shortcut.id)
                                }
                                overlay
                                size="small"
                                variant="ghost"
                            />
                        </ItemActions>
                    </Item>
                ))}
                {shortcuts.length === 0 ? (
                    <Item size="sm">
                        <ItemMedia variant="icon">
                            <TerminalIcon />
                        </ItemMedia>
                        <ItemContent>
                            <ItemTitle>No shortcuts yet</ItemTitle>
                            <ItemDescription>Save a command to run it from here.</ItemDescription>
                        </ItemContent>
                        <ItemActions>
                            <Button onClick={props.onCreate} size="sm" variant="outline">
                                Add
                            </Button>
                        </ItemActions>
                    </Item>
                ) : null}
            </ItemGroup>
            {draft ? (
                <WindowOverlay>
                    <ModalOverlay onEscape={props.onEditorClose}>
                        <Modal
                            title={draft.id ? "Edit shortcut" : "Add shortcut"}
                            onClose={props.onEditorClose}
                            footer={
                                <>
                                    <Button onClick={props.onEditorClose} variant="outline">
                                        Cancel
                                    </Button>
                                    <Button disabled={draft.saving} onClick={props.onSave}>
                                        {draft.saving ? <Spinner data-icon="inline-start" /> : null}
                                        Save shortcut
                                    </Button>
                                </>
                            }
                        >
                            <FieldGroup>
                                <TextField
                                    autoFocus
                                    fullWidth
                                    label="Name"
                                    placeholder="Launch app"
                                    value={draft.name}
                                    onValueChange={props.onNameChange}
                                />
                                <TextField
                                    fullWidth
                                    label="Command"
                                    placeholder="pnpm dev"
                                    multiline
                                    rows={4}
                                    value={draft.command}
                                    onValueChange={props.onCommandChange}
                                    error={draft.error}
                                    hint="Saved in .vscode/tasks.json. Runs in the active workspace; output opens in a terminal."
                                />
                            </FieldGroup>
                        </Modal>
                    </ModalOverlay>
                </WindowOverlay>
            ) : null}
        </section>
    );
}
