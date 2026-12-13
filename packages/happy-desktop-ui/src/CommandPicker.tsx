import { useCallback, type CSSProperties } from "react";
import type { ComposerCommand } from "happy-desktop-state";
import { Command, CommandGroup, CommandItem, CommandList } from "./components/ui/command";
import { Icon, type IconName } from "./Icon";

export type CommandPickerItem = {
    id: string;
    /** How the command is typed, e.g. `/model`. */
    slash: string;
    /** What it does, in a few words. */
    description: string;
    icon: IconName;
};

export type CommandPickerProps = {
    items: readonly CommandPickerItem[];
    /** The highlighted row; the owner moves it with the arrow keys. */
    activeId?: string;
    /** The pointer travelled over another row, which the owner highlights in turn. */
    onActiveChange?: (id: string) => void;
    /** Section heading above the rows (default "Commands"). */
    label?: string;
    onSelect: (id: string) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-152 CommandPicker — the slash-command list for the composer, on shadcn's
 * Command (cmdk), used as its docs use it: one CommandGroup under a heading,
 * one CommandItem per command with its glyph, the command, and what it does
 * in muted ink. No search field of its own (the draft is the query) and no
 * scrim; the composer hosts it.
 *
 * Props only — the owner filters, highlights, and commits. cmdk is therefore
 * told not to filter (`shouldFilter={false}`), its selection is the owner's
 * `activeId` (`value`), which cmdk's own pointer handling must not move
 * (`disablePointerSelection`): keys go to the composer's textarea, never into
 * this list, and Enter is the owner's to dispatch. Pointer travel over a row
 * asks the owner to highlight it (`onActiveChange`), so hovering highlights the
 * row under the pointer as stock cmdk does. A click on a row selects it.
 */
export function CommandPicker(props: CommandPickerProps) {
    // Focus stays in the composer textarea while the owner moves this visual
    // highlight. Attach a stable ref only to the active row so each keyboard
    // move brings that row into the nearest visible part of the scrollport
    // without moving DOM focus away from the draft. (cmdk scrolls only after
    // its own key handling, which never runs here.)
    const activeRowRef = useCallback((element: HTMLDivElement | null) => {
        element?.scrollIntoView({ block: "nearest" });
    }, []);
    const label = props.label ?? "Commands";
    return (
        <Command
            className={props.className}
            data-happy-desktop-ui="command-picker"
            data-testid={props["data-testid"]}
            disablePointerSelection
            label={label}
            shouldFilter={false}
            style={props.style}
            value={props.activeId ?? ""}
        >
            <CommandList data-happy-desktop-ui="command-picker-list" label={label}>
                <CommandGroup data-happy-desktop-ui="command-picker-group" heading={label}>
                    {props.items.map((item) => {
                        const active = item.id === props.activeId;
                        return (
                            <CommandItem
                                data-active={active ? "" : undefined}
                                data-command-id={item.id}
                                data-happy-desktop-ui="command-picker-row"
                                key={item.id}
                                // cmdk owns onPointerMove. Pointer travel, not
                                // pointer presence: a list that scrolled under a
                                // resting cursor has not been pointed at.
                                onPointerMoveCapture={() => {
                                    if (!active) props.onActiveChange?.(item.id);
                                }}
                                onSelect={() => props.onSelect(item.id)}
                                ref={active ? activeRowRef : undefined}
                                value={item.id}
                            >
                                <Icon name={item.icon} />
                                <span
                                    className="shrink-0 whitespace-nowrap"
                                    data-happy-desktop-ui="command-picker-slash"
                                >
                                    {item.slash}
                                </span>
                                <span
                                    className="min-w-0 flex-1 truncate text-muted-foreground"
                                    data-happy-desktop-ui="command-picker-description"
                                >
                                    {item.description}
                                </span>
                            </CommandItem>
                        );
                    })}
                </CommandGroup>
            </CommandList>
        </Command>
    );
}

type CommandMeta = { description: string; icon: IconName };

/**
 * How each Happy Agent session command reads in the picker. A command the composer offers
 * but this table does not know still appears, wearing its own label.
 */
const COMMAND_META: Record<string, CommandMeta> = {
    model: { description: "Choose the model and provider", icon: "spark" },
    effort: { description: "Change the reasoning level", icon: "zap" },
    permissions: {
        description: "Choose filesystem and shell access",
        icon: "shield",
    },
    fast: { description: "Toggle fastest inference", icon: "zap" },
    usage: { description: "Token usage for the session", icon: "clock" },
    tasks: { description: "Show the session task list", icon: "tasks" },
    agents: { description: "Monitor delegated subagents", icon: "users" },
    goal: { description: "Show the persistent goal", icon: "star" },
    ps: { description: "List running background terminals", icon: "terminal" },
    compact: {
        description: "Summarize older messages to free context",
        icon: "filter",
    },
    abort: { description: "Stop the current response", icon: "close" },
};

/** Presents the composer's supported commands as picker rows, in the order given. */
export function commandPickerItems(
    commands: readonly ComposerCommand[],
): readonly CommandPickerItem[] {
    return commands.map((command) => {
        const meta = COMMAND_META[command.id];
        return {
            id: command.id,
            slash: command.label.startsWith("/") ? command.label : `/${command.id}`,
            description: command.description ?? meta?.description ?? "",
            icon: meta?.icon ?? "spark",
        };
    });
}
