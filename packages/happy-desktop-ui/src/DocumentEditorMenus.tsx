import {
    type DefaultSuggestionItem,
    LinkToolbarExtension,
    SideMenuExtension,
    SuggestionMenu,
} from "@blocknote/core/extensions";
import {
    type DefaultReactSuggestionItem,
    type LinkToolbarProps,
    type SuggestionMenuProps,
    useBlockNoteEditor,
    useEditorState,
    useExtension,
    useExtensionState,
} from "@blocknote/react";
import {
    BoldIcon,
    CheckIcon,
    CodeIcon,
    ExternalLinkIcon,
    GripVerticalIcon,
    Heading1Icon,
    Heading2Icon,
    Heading3Icon,
    ItalicIcon,
    LinkIcon,
    ListIcon,
    ListOrderedIcon,
    ListTodoIcon,
    type LucideIcon,
    PencilIcon,
    PlusIcon,
    SeparatorHorizontalIcon,
    SquareCodeIcon,
    StrikethroughIcon,
    TextQuoteIcon,
    TypeIcon,
    XIcon,
} from "lucide-react";
import { useState, type MouseEvent, type ReactElement, type ReactNode } from "react";
import { Button } from "./components/ui/button";
import { ButtonGroup } from "./components/ui/button-group";
import { Card, CardContent } from "./components/ui/card";
import { Command, CommandItem, CommandList } from "./components/ui/command";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from "./components/ui/input-group";
import { Kbd } from "./components/ui/kbd";
import { ToggleGroup, ToggleGroupItem } from "./components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "./components/ui/tooltip";
import { commandShortcut, type KeyboardShortcut } from "./keyboardShortcut";

/*
 * The editor's own menus, as stock shadcn compositions. BlockNote positions
 * them and says what they act on; everything the reader sees and presses is
 * here, with lucide glyphs.
 */

/** A slash-menu entry: one kind of block, with its glyph. */
export type DocumentSlashMenuItem = DefaultReactSuggestionItem & { readonly key: string };

/**
 * The blocks the slash menu offers, in order, under the house's names. Only
 * blocks a Markdown copy of the document can hold are offered.
 */
const SLASH_BLOCKS: readonly {
    readonly key: string;
    readonly title: string;
    readonly icon: LucideIcon;
    readonly aliases: readonly string[];
}[] = [
    { key: "paragraph", title: "Text", icon: TypeIcon, aliases: ["paragraph", "p"] },
    { key: "heading", title: "Heading 1", icon: Heading1Icon, aliases: ["h1", "title"] },
    { key: "heading_2", title: "Heading 2", icon: Heading2Icon, aliases: ["h2", "subtitle"] },
    { key: "heading_3", title: "Heading 3", icon: Heading3Icon, aliases: ["h3"] },
    {
        key: "bullet_list",
        title: "Bulleted list",
        icon: ListIcon,
        aliases: ["ul", "bullet", "list"],
    },
    {
        key: "numbered_list",
        title: "Numbered list",
        icon: ListOrderedIcon,
        aliases: ["ol", "numbered", "list"],
    },
    {
        key: "check_list",
        title: "Checklist",
        icon: ListTodoIcon,
        aliases: ["todo", "task", "checkbox"],
    },
    { key: "quote", title: "Quote", icon: TextQuoteIcon, aliases: ["blockquote"] },
    { key: "code_block", title: "Code", icon: SquareCodeIcon, aliases: ["code block", "pre"] },
    {
        key: "divider",
        title: "Divider",
        icon: SeparatorHorizontalIcon,
        aliases: ["hr", "rule", "line"],
    },
];

/** The slash menu's entries, made from BlockNote's own block actions. */
export function documentSlashMenuItems(
    defaults: readonly DefaultSuggestionItem[],
): DocumentSlashMenuItem[] {
    return SLASH_BLOCKS.flatMap((block) => {
        const action = defaults.find((item) => item.key === block.key);
        if (action === undefined) return [];
        const Glyph = block.icon;
        return [
            {
                key: block.key,
                title: block.title,
                aliases: [...block.aliases],
                onItemClick: action.onItemClick,
                icon: <Glyph />,
            },
        ];
    });
}

/** Pressing a menu or bar control never takes the caret or the selection out of the text. */
function caretKeep(event: MouseEvent) {
    event.preventDefault();
}

/**
 * The menu `/` opens at the caret: the kinds of block to turn this line into.
 *
 * shadcn's Command filling a Card edge to edge (the card example's full-bleed
 * content: `pt-0` on the card, `-mb-(--card-spacing) px-0` on its content), so
 * the menu is one popover surface inside the card's ring. The caret stays in
 * the text, where the block is made, so the arrow keys reach BlockNote, which
 * says which entry is selected; the Command shows that entry rather than
 * tracking its own.
 */
export function DocumentSlashMenu(props: SuggestionMenuProps<DocumentSlashMenuItem>) {
    const selected =
        props.selectedIndex === undefined ? "" : (props.items[props.selectedIndex]?.key ?? "");
    return (
        <Card className="w-56 pt-0" data-happy-desktop-ui="document-editor-slash-menu" size="sm">
            <CardContent className="-mb-(--card-spacing) px-0">
                <Command
                    /* The editor names this menu as the one it controls. */
                    id="bn-suggestion-menu"
                    shouldFilter={false}
                    value={selected}
                >
                    <CommandList>
                        {props.items.map((item, index) => (
                            <CommandItem
                                key={item.key}
                                onMouseDown={caretKeep}
                                onSelect={() => props.onItemClick?.(item)}
                                ref={(element: HTMLDivElement | null) => {
                                    if (element === null) return;
                                    // The editor points assistive technology at the
                                    // active entry by BlockNote's own id for it.
                                    element.id = `bn-suggestion-menu-item-${String(index)}`;
                                    if (index === props.selectedIndex)
                                        element.scrollIntoView({ block: "nearest" });
                                }}
                                value={item.key}
                            >
                                {item.icon}
                                <span>{item.title}</span>
                            </CommandItem>
                        ))}
                    </CommandList>
                </Command>
            </CardContent>
        </Card>
    );
}

/** A control's name, and its chord when it has one, in a stock Tooltip. */
function Tip(props: {
    label: string;
    shortcut?: KeyboardShortcut;
    side?: "top" | "bottom";
    trigger: ReactElement;
    children: ReactNode;
}) {
    return (
        <Tooltip>
            <TooltipTrigger render={props.trigger}>{props.children}</TooltipTrigger>
            <TooltipContent side={props.side ?? "top"}>
                {props.label}
                {props.shortcut ? <Kbd>{props.shortcut.caps}</Kbd> : null}
            </TooltipContent>
        </Tooltip>
    );
}

/** A floating bar over the text: one raised card. */
function Bar(props: { children: ReactNode; testId: string }) {
    return (
        <Card data-happy-desktop-ui="document-editor-bar" data-testid={props.testId} size="sm">
            <CardContent className="flex items-center gap-2">{props.children}</CardContent>
        </Card>
    );
}

function LinkField(props: {
    initial: string;
    onApply: (url: string) => void;
    onCancel: () => void;
}) {
    const [url, setUrl] = useState(props.initial);
    const apply = () => {
        const trimmed = url.trim();
        if (trimmed.length > 0) props.onApply(trimmed);
    };
    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                apply();
            }}
        >
            <InputGroup className="w-60">
                <InputGroupInput
                    aria-label="Link address"
                    autoFocus
                    data-testid="document-editor-link-field"
                    onChange={(event) => setUrl(event.currentTarget.value)}
                    onKeyDown={(event) => {
                        if (event.key !== "Escape") return;
                        event.preventDefault();
                        event.stopPropagation();
                        props.onCancel();
                    }}
                    placeholder="Paste or type a link"
                    spellCheck={false}
                    type="url"
                    value={url}
                />
                <InputGroupAddon align="inline-end">
                    <Tip
                        label="Apply link"
                        side="bottom"
                        trigger={
                            <InputGroupButton
                                aria-label="Apply link"
                                onClick={apply}
                                onMouseDown={caretKeep}
                                size="icon-xs"
                            />
                        }
                    >
                        <CheckIcon />
                    </Tip>
                </InputGroupAddon>
            </InputGroup>
        </form>
    );
}

const TEXT_STYLES = [
    { style: "bold", icon: BoldIcon, label: "Bold", shortcut: commandShortcut("b") },
    { style: "italic", icon: ItalicIcon, label: "Italic", shortcut: commandShortcut("i") },
    {
        style: "strike",
        icon: StrikethroughIcon,
        label: "Strikethrough",
        shortcut: commandShortcut("s", { shift: true }),
    },
    { style: "code", icon: CodeIcon, label: "Code", shortcut: commandShortcut("e") },
] as const satisfies readonly {
    style: string;
    icon: LucideIcon;
    label: string;
    shortcut: KeyboardShortcut;
}[];

const LINK_SHORTCUT = commandShortcut("k");

type TextStyle = (typeof TEXT_STYLES)[number]["style"];

/**
 * The bar over selected text: bold, italic, struck through, code, and a link.
 * A stock ToggleGroup, as its demo draws the same marks; each mark is pressed
 * while the selection carries it.
 */
export function DocumentFormattingToolbar() {
    const editor = useBlockNoteEditor();
    const state = useEditorState({
        editor,
        selector: ({ editor: current }) => {
            const active = current.getActiveStyles() as Partial<Record<TextStyle, boolean>>;
            return {
                bold: active.bold === true,
                italic: active.italic === true,
                strike: active.strike === true,
                code: active.code === true,
                link: current.getSelectedLinkUrl() ?? "",
            };
        },
    });
    const [linking, setLinking] = useState(false);
    if (linking)
        return (
            <Bar testId="document-editor-formatting-bar">
                <LinkField
                    initial={state.link}
                    onApply={(url) => {
                        editor.createLink(url);
                        setLinking(false);
                        editor.focus();
                    }}
                    onCancel={() => {
                        setLinking(false);
                        editor.focus();
                    }}
                />
            </Bar>
        );
    const pressed = [
        ...TEXT_STYLES.filter((entry) => state[entry.style]).map((entry) => entry.style),
        ...(state.link.length > 0 ? ["link"] : []),
    ];
    return (
        <Bar testId="document-editor-formatting-bar">
            <ToggleGroup
                aria-label="Text style"
                multiple
                size="sm"
                value={pressed}
                variant="outline"
            >
                {TEXT_STYLES.map((entry) => {
                    const Glyph = entry.icon;
                    return (
                        <Tip
                            key={entry.style}
                            label={entry.label}
                            shortcut={entry.shortcut}
                            trigger={
                                <ToggleGroupItem
                                    aria-keyshortcuts={entry.shortcut.aria}
                                    aria-label={entry.label}
                                    data-testid={`document-editor-${entry.style}`}
                                    onClick={() => editor.toggleStyles({ [entry.style]: true })}
                                    onMouseDown={caretKeep}
                                    value={entry.style}
                                />
                            }
                        >
                            <Glyph />
                        </Tip>
                    );
                })}
                <Tip
                    label="Link"
                    shortcut={LINK_SHORTCUT}
                    trigger={
                        <ToggleGroupItem
                            aria-keyshortcuts={LINK_SHORTCUT.aria}
                            aria-label="Link"
                            data-testid="document-editor-link"
                            onClick={() => setLinking(true)}
                            onMouseDown={caretKeep}
                            value="link"
                        />
                    }
                >
                    <LinkIcon />
                </Tip>
            </ToggleGroup>
        </Bar>
    );
}

/** The bar over a link the caret is in or the pointer rests on: where it goes, and what to do with it. */
export function DocumentLinkToolbar(props: LinkToolbarProps) {
    const editor = useBlockNoteEditor();
    const links = useExtension(LinkToolbarExtension);
    const [editing, setEditing] = useState(false);
    if (editing)
        return (
            <Bar testId="document-editor-link-bar">
                <LinkField
                    initial={props.url}
                    onApply={(url) => {
                        links.editLink(url, props.text, props.range.from);
                        setEditing(false);
                        props.setToolbarPositionFrozen?.(false);
                        props.setToolbarOpen?.(false);
                        editor.focus();
                    }}
                    onCancel={() => {
                        setEditing(false);
                        props.setToolbarPositionFrozen?.(false);
                        editor.focus();
                    }}
                />
            </Bar>
        );
    return (
        <Bar testId="document-editor-link-bar">
            <Button
                className="max-w-60"
                nativeButton={false}
                render={<a href={props.url} rel="noreferrer" target="_blank" title={props.url} />}
                size="sm"
                variant="link"
            >
                <span className="truncate">{props.url}</span>
            </Button>
            <ButtonGroup aria-label="Link">
                <Tip
                    label="Open link"
                    trigger={
                        <Button
                            aria-label="Open link"
                            onClick={() => window.open(props.url, "_blank", "noopener,noreferrer")}
                            onMouseDown={caretKeep}
                            size="icon-sm"
                            variant="outline"
                        />
                    }
                >
                    <ExternalLinkIcon />
                </Tip>
                <Tip
                    label="Edit link"
                    trigger={
                        <Button
                            aria-label="Edit link"
                            onClick={() => {
                                props.setToolbarPositionFrozen?.(true);
                                setEditing(true);
                            }}
                            onMouseDown={caretKeep}
                            size="icon-sm"
                            variant="outline"
                        />
                    }
                >
                    <PencilIcon />
                </Tip>
                <Tip
                    label="Remove link"
                    trigger={
                        <Button
                            aria-label="Remove link"
                            onClick={() => {
                                links.deleteLink(props.range.from);
                                props.setToolbarOpen?.(false);
                            }}
                            onMouseDown={caretKeep}
                            size="icon-sm"
                            variant="outline"
                        />
                    }
                >
                    <XIcon />
                </Tip>
            </ButtonGroup>
        </Bar>
    );
}

/**
 * Beside the block under the pointer: + to add a block below it, and a handle
 * to drag it somewhere else.
 */
export function DocumentSideMenu() {
    const editor = useBlockNoteEditor();
    const sideMenu = useExtension(SideMenuExtension);
    const suggestionMenu = useExtension(SuggestionMenu);
    const block = useExtensionState(SideMenuExtension, { selector: (state) => state?.block });
    if (block === undefined) return null;
    const add = () => {
        // An empty line becomes the new block; otherwise one is made below it.
        const empty = Array.isArray(block.content) && block.content.length === 0;
        const target = empty
            ? block
            : editor.insertBlocks([{ type: "paragraph" }], block, "after")[0];
        if (target === undefined) return;
        editor.setTextCursorPosition(target);
        suggestionMenu.openSuggestionMenu("/");
    };
    return (
        <div className="flex items-center pr-1" data-happy-desktop-ui="document-editor-side-menu">
            <Button
                aria-label="Add a block"
                data-testid="document-editor-add-block"
                onClick={add}
                size="icon-xs"
                variant="ghost"
            >
                <PlusIcon />
            </Button>
            <Button
                aria-label="Drag to move"
                data-testid="document-editor-drag-block"
                draggable
                onDragEnd={sideMenu.blockDragEnd}
                onDragStart={(event) => sideMenu.blockDragStart(event, block)}
                size="icon-xs"
                variant="ghost"
            >
                <GripVerticalIcon />
            </Button>
        </div>
    );
}
