import {
    useCallback,
    useLayoutEffect,
    useRef,
    useState,
    type ChangeEvent,
    type ClipboardEvent as ReactClipboardEvent,
    type ComponentProps,
    type CSSProperties,
    type DragEvent as ReactDragEvent,
    type FormEvent,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
} from "react";
import type { HappyAgentMessageDelivery } from "happy-desktop-state";
import { ArrowUpIcon, PaperclipIcon, PlusIcon, SmileIcon, SquareIcon, XIcon } from "lucide-react";
import { AudienceToggle, type AudienceValue } from "./AudienceToggle";
import type { CommandPickerItem } from "./CommandPicker";
import { Avatar, type ToneName } from "./Avatar";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import {
    Combobox,
    ComboboxChipsInput,
    ComboboxCollection,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxGroup,
    ComboboxItem,
    ComboboxLabel,
    ComboboxList,
    useComboboxAnchor,
} from "./components/ui/combobox";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupText,
    InputGroupTextarea,
} from "./components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "./components/ui/popover";
import { Spinner } from "./components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "./components/ui/tooltip";
import { KeyCap } from "./Badge";
import { SEND_QUEUE_SHORTCUT, SEND_STEER_SHORTCUT } from "./keyboardShortcut";
import { ScrollArea } from "./Scrollbar";
import {
    ComposerAttachmentPreviews,
    type ComposerAttachmentPreview,
    type ComposerAttachmentPreviewsProps,
} from "./ComposerAttachmentPreviews";
import {
    composerDraftEdit,
    composerDraftMarkdown,
    composerDraftParse,
    composerDraftReplace,
    composerTagAfter,
    composerTagBefore,
    composerTagsCovered,
    type ComposerDraft,
} from "./composerDraft";
import { ComposerMentionLayer } from "./ComposerMentionLayer";
import { ConfirmPopover } from "./ConfirmPopover";
import { EmojiPicker, type EmojiItem } from "./EmojiPicker";
import { Icon, type IconName } from "./Icon";
import { focusUnlessWritingElsewhere, useFocusOnType } from "./useFocusOnType";
/* ---- ContextChips ----------------------------------------------------- */
export type ContextKind = "file" | "run";
export type ContextItem = {
    detail?: string;
    id: string;
    kind: ContextKind;
    label: string;
};
export type ContextChipsProps = {
    className?: string;
    "data-testid"?: string;
    items: ContextItem[];
    label?: string;
    onRemove?: (id: string) => void;
    readOnly?: boolean;
    style?: CSSProperties;
};
const kindIcons: Record<ContextKind, IconName> = {
    file: "doc",
    run: "play",
};
/**
 * Attached context for the composer: one stock Badge per item, with its kind
 * glyph leading as badge-example's "Icon Left" marks it, and a ghost icon
 * Button beside it that removes it.
 */
export function ContextChips(props: ContextChipsProps) {
    return (
        <div
            className={["flex flex-wrap items-center gap-1.5", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="context-chips"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.label ? (
                <span
                    className="text-xs font-medium text-muted-foreground"
                    data-happy-desktop-ui="context-chips-label"
                >
                    {props.label}
                </span>
            ) : null}
            {props.items.map((item) => (
                <span
                    className="inline-flex items-center"
                    data-happy-desktop-ui="context-chips-chip"
                    data-kind={item.kind}
                    key={item.id}
                >
                    <Badge variant="secondary">
                        <Icon data-icon="inline-start" name={kindIcons[item.kind]} />
                        <span data-happy-desktop-ui="context-chips-text">{item.label}</span>
                        {item.detail ? (
                            <span
                                className="text-muted-foreground"
                                data-happy-desktop-ui="context-chips-detail"
                            >
                                {item.detail}
                            </span>
                        ) : null}
                    </Badge>
                    {!props.readOnly && props.onRemove ? (
                        <Button
                            aria-label={`Remove ${item.label}`}
                            data-happy-desktop-ui="context-chips-remove"
                            onClick={() => props.onRemove?.(item.id)}
                            size="icon-xs"
                            variant="ghost"
                        >
                            <XIcon />
                        </Button>
                    ) : null}
                </span>
            ))}
        </div>
    );
}
/* ---- MentionPicker ----------------------------------------------------- */
export type Mentionable = {
    description?: string;
    /** A glyph for what it is, in place of the initials. */
    icon?: IconName;
    id: string;
    /** Their profile photo, for a person who has one. */
    imageUrl?: string;
    initials: string;
    /**
     * The Markdown choosing it stands for, such as `[Name](happy://users/…)`,
     * shown in the draft as `@Name`; `@` and its name when absent.
     */
    insertion?: string;
    name: string;
    /** A person rather than an agent, a chat, or a file: pictured round. */
    person?: boolean;
    status?: "ready" | "working";
    tone?: ToneName;
};
export type MentionPickerProps = {
    /** The pointer or the arrow keys moved the highlight onto another row. */
    onActiveChange?: (id: string) => void;
    className?: string;
    "data-testid"?: string;
    /** Visible heading for the picker (default "Mentions"). */
    label?: string;
    /** Exactly the candidates to show; whoever owns the query decides them. */
    mentions?: Mentionable[];
    onSelect: (mention: Mentionable) => void;
    /** The token these candidates answer, named in the empty state. */
    query: string;
    style?: CSSProperties;
};

/** One row of the `/` or `@` picker; the combobox's items are these. */
type PickerItem =
    | { readonly kind: "command"; readonly id: string; readonly command: CommandPickerItem }
    | { readonly kind: "mention"; readonly id: string; readonly mention: Mentionable };

/** The picker's one titled group, in the shape the combobox docs group items. */
type PickerGroup = { readonly value: string; readonly items: readonly PickerItem[] };

const pickerItemLabel = (item: PickerItem) =>
    item.kind === "command" ? item.command.slash : item.mention.name;
const pickerItemSame = (a: PickerItem, b: PickerItem) => a.kind === b.kind && a.id === b.id;

/** A mention candidate's row: its glyph or Avatar, its name, and what it is in muted ink. */
function MentionRow(props: { readonly mention: Mentionable }) {
    const mention = props.mention;
    return (
        <>
            {mention.icon ? (
                <Icon name={mention.icon} />
            ) : (
                <Avatar
                    imageUrl={mention.imageUrl}
                    initials={mention.initials}
                    size="xs"
                    tone={mention.tone}
                    type={mention.person ? "human" : "agent"}
                />
            )}
            <span className="truncate" data-happy-desktop-ui="mention-picker-name">
                {mention.name}
            </span>
            {mention.description ? (
                <span
                    className="min-w-0 flex-1 truncate text-muted-foreground"
                    data-happy-desktop-ui="mention-picker-description"
                >
                    {mention.description}
                </span>
            ) : null}
            {mention.status ? (
                <Badge className="ml-auto" variant="outline">
                    {mention.status === "working" ? <Spinner data-icon="inline-start" /> : null}
                    {mention.status}
                </Badge>
            ) : null}
        </>
    );
}

/** A slash command's row: its glyph, the command, and what it does in muted ink. */
function CommandRow(props: { readonly command: CommandPickerItem }) {
    return (
        <>
            <Icon name={props.command.icon} />
            <span
                className="shrink-0 whitespace-nowrap"
                data-happy-desktop-ui="command-picker-slash"
            >
                {props.command.slash}
            </span>
            <span
                className="min-w-0 flex-1 truncate text-muted-foreground"
                data-happy-desktop-ui="command-picker-description"
            >
                {props.command.description}
            </span>
        </>
    );
}

/** The picker's list: one ComboboxGroup under its ComboboxLabel, as the combobox docs group items. */
function PickerList() {
    return (
        <ComboboxList>
            {(group: PickerGroup) => (
                <ComboboxGroup items={[...group.items]} key={group.value}>
                    <ComboboxLabel>{group.value}</ComboboxLabel>
                    <ComboboxCollection>
                        {(item: PickerItem) => (
                            <ComboboxItem
                                data-command-id={item.kind === "command" ? item.id : undefined}
                                data-happy-desktop-ui={
                                    item.kind === "command"
                                        ? "command-picker-row"
                                        : "mention-picker-row"
                                }
                                data-mention-id={item.kind === "mention" ? item.id : undefined}
                                key={`${item.kind}:${item.id}`}
                                value={item}
                            >
                                {item.kind === "command" ? (
                                    <CommandRow command={item.command} />
                                ) : (
                                    <MentionRow mention={item.mention} />
                                )}
                            </ComboboxItem>
                        )}
                    </ComboboxCollection>
                </ComboboxGroup>
            )}
        </ComboboxList>
    );
}

function filterMentions(mentions: Mentionable[], query: string) {
    const needle = query.trim().toLowerCase();
    return needle
        ? mentions.filter((mention) => mention.name.toLowerCase().includes(needle))
        : mentions;
}

const mentionItems = (mentions: readonly Mentionable[]): PickerItem[] =>
    mentions.map((mention) => ({ kind: "mention", id: mention.id, mention }));

/**
 * The mention candidates it is given, standalone: the stock Combobox list the
 * composer's `@` picker shows, rendered inline (Base UI's `inline` combobox)
 * so it can stand on a page by itself. The composer itself does not use it;
 * it hangs the same rows from its draft in a ComboboxContent.
 *
 * Props only — the owner filters and commits.
 */
export function MentionPicker(props: MentionPickerProps) {
    const candidates = props.mentions ?? [];
    const label = props.label ?? "Mentions";
    const groups: PickerGroup[] =
        candidates.length === 0 ? [] : [{ value: label, items: mentionItems(candidates) }];
    return (
        <div
            aria-label={label}
            className={props.className}
            data-happy-desktop-ui="mention-picker"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <Combobox<PickerItem>
                autoHighlight
                filter={null}
                inline
                isItemEqualToValue={pickerItemSame}
                itemToStringLabel={pickerItemLabel}
                items={groups}
                onItemHighlighted={(item) => {
                    if (item) props.onActiveChange?.(item.id);
                }}
                onValueChange={(item) => {
                    if (item?.kind === "mention") props.onSelect(item.mention);
                }}
                open
                value={null}
            >
                <ComboboxEmpty data-happy-desktop-ui="mention-picker-empty">
                    No mentions match “{props.query}”
                </ComboboxEmpty>
                {candidates.length > 0 ? <PickerList /> : null}
            </Combobox>
        </div>
    );
}
/* ---- Composer ----------------------------------------------------------- */
export type ComposerProps = {
    /** Native file-picker accept filter, used with `onAttachmentsSelect`. */
    attachmentAccept?: string;
    /** Allows more than one file in the native picker. */
    attachmentMultiple?: boolean;
    /** Draft files rendered as compact previews above the text. */
    attachmentPreviews?: readonly ComposerAttachmentPreview[];
    /**
     * Current message destination. Supplying it (with `onAudienceChange`)
     * renders the People/Agents toggle and enables Shift+Tab switching.
     */
    audience?: AudienceValue;
    className?: string;
    /** Short companion for `hint`, shown only when the toolbar needs to compact. */
    compactHint?: string;
    /**
     * Native plugin composer contribution triggers. The composer retains this
     * integration point while those controls are temporarily withheld.
     */
    contributions?: ReactNode;
    contextItems?: ContextItem[];
    /**
     * Slash commands offered for the current draft, already filtered by the
     * owner. Supplying them (with `onCommandSelect`) opens the command list
     * and gives the arrow keys, Enter, and Tab to it.
     */
    commands?: readonly CommandPickerItem[];
    /** Chooses a command from the list; the owner may invoke it or expand it in the draft. */
    onCommandSelect?: (id: string) => void;
    "data-testid"?: string;
    disabled?: boolean;
    /**
     * Makes this composer the last resort for content the surface has no other
     * home for: a character typed — or a Cmd/Ctrl+V pasted — while no control
     * that wants it has focus moves focus here and lands in the draft, and files
     * dragged anywhere over the window that nothing else answers are attached
     * here rather than opened by the browser. Only the composer the reader is
     * currently writing into may claim any of that, so an owner that mounts more
     * than one composer at a time turns it on for exactly one of them.
     */
    focusOnType?: boolean;
    /**
     * What this composer is currently writing into. Whenever the value changes
     * the caret is put in the draft, so arriving somewhere new — a conversation
     * just opened, a workspace just made — is already somewhere to type.
     *
     * It is the identity of the destination rather than a "focus now" flag,
     * because the same composer stays mounted across the move: what changed is
     * the only thing that can say a move happened at all. An owner that never
     * wants the caret taken leaves it out, and one that mounts two composers
     * gives it to whichever of them is being written into.
     */
    focusKey?: string;
    /** e.g. "Enter to send · @ to hand off to an agent" */
    hint?: string;
    /** Opens a host-owned attachment browser. Takes precedence over the native picker. */
    onAttachFile?: () => void;
    /** Called for toggle clicks and Shift+Tab with the next audience. */
    onAudienceChange?: (audience: AudienceValue) => void;
    /** Receives files picked, pasted into the draft, or dropped onto the composer. */
    onAttachmentsSelect?: (files: File[]) => void;
    /** Opens one of the draft's media previews in the full-window viewer. */
    onAttachmentPreviewOpen?: ComposerAttachmentPreviewsProps["onOpen"];
    onContextRemove?: (id: string) => void;
    /** Called after an emoji is selected. Unicode emoji are also inserted into the draft. */
    onEmojiSelect?: (emoji: EmojiItem) => void;
    /** Reports browser focus transitions of the editable text control. */
    onFocusChange?: (focused: boolean) => void;
    /** Called when a mention is inserted from the picker. */
    onMentionSelect?: (mention: Mentionable) => void;
    /**
     * Mention candidates. Passing an array — even an empty one — is what makes
     * this composer a mentioning one: the `@` action, the token detection, and
     * the picker all follow the prop being present rather than the list having
     * anything in it, so a list that is still being searched cannot take the
     * affordance away.
     */
    mentions?: Mentionable[];
    /**
     * The active `@` token when the owner detects it and searches for the
     * candidates itself. Supplying it turns off the local name filter: the list
     * already answers this token, and matching it again here would throw away
     * everything the search matched some other way than by substring.
     */
    mentionQuery?: string;
    /** Visible heading above the mention candidates (default "Mentions"). */
    mentionPickerLabel?: string;
    /** Optional controlled accessory rendered at the leading side of the composer toolbar. */
    leadingControl?: ReactNode;
    /** Optional controlled model-selection control, rendered in the composer toolbar. */
    modelControl?: ReactNode;
    /** Optional controlled accessory rendered below the composer card. */
    footerControl?: ReactNode;
    /**
     * Sends the draft. Enter and the send control queue it: written while the
     * agent works, it waits for the running turn and gets a turn of its own.
     * Cmd+Enter (Ctrl+Enter) steers it into the running turn instead.
     */
    onSend: (delivery: HappyAgentMessageDelivery) => unknown;
    /**
     * Ends the agent's current inference. With `running`, it takes over the send
     * control while the draft is empty; typing gives the control back to sending,
     * because a message written during a run queues behind it rather than stopping it.
     * Escape in the text control calls it too, whatever the draft holds.
     */
    onStop?: () => void;
    /**
     * Stops the agents this conversation delegated to. Offered while
     * `subagentsRunning` and not `running`: the same circle then stays a stop
     * control after the conversation's own turn has ended, and asks before
     * calling this. While `running`, Stop is `onStop` exactly as before.
     */
    onSubagentsStop?: () => void;
    /**
     * The draft as Markdown. In a mentioning composer each mention in it, a
     * `[Name](happy://…)` link, reads `@Name` in the textarea on a tint, and
     * goes back to its link in every value handed out.
     */
    onValueChange: (value: string) => void;
    placeholder?: string;
    /** Keeps the composer geometry stable while the current send is being acknowledged. */
    pending?: boolean;
    /** True while the agent is producing a reply, which is what `onStop` ends. */
    running?: boolean;
    /** True while agents this conversation delegated to are still working. */
    subagentsRunning?: boolean;
    /** Emoji available to the composer's searchable picker. */
    emoji?: EmojiItem[];
    /** Emoji ids rendered in the picker's recent section. */
    recentEmoji?: string[];
    /** Overrides the text-only send check when attached context is sendable. */
    sendEnabled?: boolean;
    /**
     * Keeps the local draft editable while withholding the network submission.
     * This is distinct from `disabled`, which closes the whole composer.
     */
    submitDisabled?: boolean;
    style?: CSSProperties;
    value: string;
};

/** A draft with no mentions in it. */
const NO_TAGS: ComposerDraft["tags"] = [];

/**
 * How many deleted mentions undo can still bring back as mentions. Past this
 * the oldest come back as their words.
 */
const TAG_MEMORY = 32;

/**
 * The edits that put back words the draft held before, rather than typing new
 * ones: an `@Name` they bring back is the mention it was, not text.
 */
const RECALLING_INPUT = new Set([
    "historyUndo",
    "historyRedo",
    "insertFromPaste",
    "insertFromDrop",
]);

/**
 * Points inside the input group that already belong to something: a control, a
 * link, an editable area, an attachment whose name stays selectable, or a
 * popup that owns its own pointer and keyboard interaction. Everything else in
 * the group is the draft's own dead space.
 */
const SURFACE_CLAIMED_TARGETS =
    '[data-happy-desktop-ui="composer-popover"], [data-happy-desktop-ui="composer-emoji-popover"], [data-happy-desktop-ui="composer-stop-popover"], [data-happy-desktop-ui="context-chips-chip"], [data-happy-desktop-ui="composer-attachment"], [data-slot="scroll-area-scrollbar"], button, input, textarea, select, a, [contenteditable], [tabindex]:not([data-happy-desktop-ui="composer-input"]), [role="button"], [role="combobox"], [role="listbox"], [role="option"], [role="menu"], [role="menuitem"]';

/**
 * Below the input group the composer stops being one input surface. The footer
 * row carries the session's own controls and agent-authored status text, which
 * stays selectable and never hands the caret to the draft.
 */
const FOOTER_TARGETS =
    '[data-happy-desktop-ui="composer-audience"], [data-happy-desktop-ui="composer-footer"]';

/**
 * Whether a drag in flight is carrying files. `types` is the only thing a drag
 * lets anyone read before it is dropped — the items themselves stay sealed until
 * then — so it is what decides whether the composer offers itself as the
 * destination. Dragging a selection of text, including one inside the draft,
 * carries no files and is left entirely to the browser.
 */
function dragCarriesFiles(transfer: DataTransfer | null): boolean {
    return transfer !== null && Array.from(transfer.types).includes("Files");
}

/** How many frames `composerTypingFocusAtEnd` waits for the draft to arrive. */
const DRAFT_ARRIVAL_FRAMES = 60;

/**
 * Puts the caret at the end of the draft in the composer that claims typing —
 * the one the reader is writing into — once that draft ends with `tail`. For a
 * control outside the conversation that has just added text to its draft: the
 * store's write reaches the textarea a frame or more later, so this waits for
 * it rather than placing the caret in the text it is about to replace.
 */
export function composerTypingFocusAtEnd(tail: string): void {
    let frames = 0;
    const settle = () => {
        const control = document.querySelector<HTMLTextAreaElement>("textarea[data-claims-typing]");
        // A draft that already held the text is left as it was, so the last
        // frame takes the caret to the end whatever the draft ends with.
        if (control && (control.value.endsWith(tail) || frames === DRAFT_ARRIVAL_FRAMES - 1)) {
            control.focus();
            control.setSelectionRange(control.value.length, control.value.length);
            return;
        }
        if (++frames < DRAFT_ARRIVAL_FRAMES) requestAnimationFrame(settle);
    };
    settle();
}

/** The handlers the stock Combobox input merges with its own, typed for the textarea it renders. */
type DraftInputProps = Partial<ComponentProps<typeof ComboboxChipsInput>>;

/**
 * Message composer: shadcn's input-group-demo prompt box. A stock InputGroup
 * holds the draft — an InputGroupTextarea that grows with its text up to eight
 * lines and then scrolls — the attachments above it in a block-start addon,
 * and the action row below it in a block-end addon: attach, mention and emoji
 * InputGroupButtons, the owner's model control, and the round send (or stop)
 * button.
 *
 * The `/` command and `@` mention pickers are shadcn's Combobox: the draft is
 * the combobox's input (Base UI's Combobox.Input rendering the stock
 * InputGroupTextarea, as the stock ComboboxInput renders its InputGroupInput)
 * and ComboboxContent hangs above the InputGroup, as wide as it. The combobox
 * owns the highlight and the arrow keys, Enter and pointer choice while a list
 * is open; every other key stays the draft's.
 */
export function Composer(props: ComposerProps) {
    const composerEl = useRef<HTMLDivElement>(null);
    const pickerEl = useRef<HTMLDivElement>(null);
    const anchor = useComboboxAnchor();
    const fileInputEl = useRef<HTMLInputElement>(null);
    const textareaEl = useRef<HTMLTextAreaElement>(null);
    const textareaAttach = useCallback((element: HTMLTextAreaElement | null) => {
        textareaEl.current = element;
        const targetWindow = element?.ownerDocument.defaultView;
        if (!element || !targetWindow) return;
        const blockSize = element.style.getPropertyValue("block-size");
        const blockSizePriority = element.style.getPropertyPriority("block-size");
        const fieldSizing = element.style.getPropertyValue("field-sizing");
        const fieldSizingPriority = element.style.getPropertyPriority("field-sizing");
        let releaseFrame: number | undefined;
        const sizingRelease = () => {
            if (releaseFrame === undefined) return;
            targetWindow.cancelAnimationFrame(releaseFrame);
            releaseFrame = undefined;
            element.style.setProperty("block-size", blockSize, blockSizePriority);
            element.style.setProperty("field-sizing", fieldSizing, fieldSizingPriority);
        };
        const sizingHold = () => {
            /* Chromium's content-sized textarea can move the sibling
             * transcript's native scroll offset while deleting its final
             * character, before `input` and despite unchanged final geometry.
             * Hold the committed box through the native edit; the
             * resulting draft resumes ordinary content sizing before React
             * handles it. No transcript render or scroll correction is needed. */
            element.style.blockSize = targetWindow.getComputedStyle(element).blockSize;
            element.style.setProperty("field-sizing", "fixed");
            if (releaseFrame !== undefined) targetWindow.cancelAnimationFrame(releaseFrame);
            // A canceled beforeinput has no input event to release the hold.
            releaseFrame = targetWindow.requestAnimationFrame(sizingRelease);
        };
        element.addEventListener("beforeinput", sizingHold);
        element.addEventListener("input", sizingRelease);
        return () => {
            element.removeEventListener("beforeinput", sizingHold);
            element.removeEventListener("input", sizingRelease);
            sizingRelease();
            textareaEl.current = null;
        };
    }, []);
    const wasBusy = useRef(Boolean(props.disabled || props.pending));
    const [mentionStart, setMentionStart] = useState<number | null>(null);
    const [typedMentionQuery, setTypedMentionQuery] = useState("");
    /* The row the combobox has highlighted, which Tab takes as Enter does. */
    const highlighted = useRef<PickerItem | undefined>(undefined);
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [emojiQuery, setEmojiQuery] = useState("");
    /* Whether Stop has asked to stop the subagents and is waiting for an answer. */
    const [stopConfirmOpen, setStopConfirmOpen] = useState(false);
    const stopAnchorEl = useRef<HTMLDivElement>(null);
    /* Whether a file drag this composer will take is currently in flight. */
    const [dropActive, setDropActive] = useState(false);
    const restoreFocusAfterSend = useRef(false);
    const [selection, setSelection] = useState({ start: 0, end: 0 });
    const busy = Boolean(props.disabled || props.pending);
    const mentionsSupported = () => props.mentions !== undefined;
    const mentions = () => props.mentions ?? [];
    /*
     * The draft as the textarea shows it. A mentioning composer reads each
     * mention link in the Markdown value as `@Name`, and keeps the draft it
     * last handed out, so a mention with no link of its own — a file, written
     * as its path — keeps its tint while it is being written. A value from
     * anywhere else, a send clearing it or a saved draft arriving, is read
     * afresh.
     */
    const [draftHeld, setDraftHeld] = useState<{
        readonly markdown: string;
        readonly draft: ComposerDraft;
    }>({ markdown: "", draft: { text: "", tags: NO_TAGS } });
    const draft: ComposerDraft = !mentionsSupported()
        ? { text: props.value, tags: NO_TAGS }
        : draftHeld.markdown === props.value
          ? draftHeld.draft
          : composerDraftParse(props.value);
    /* The mentions deleted lately, by the words they read as, so undo can
       bring each back as the mention it was. Newest last. */
    const tagMemory = useRef(new Map<string, string>());
    /* The draft the composer is writing itself through the native editing
       commands, so the input event they raise takes it as it is. */
    const pendingDraft = useRef<ComposerDraft | null>(null);
    const tagRemember = (shown: string, source: string) => {
        const memory = tagMemory.current;
        memory.delete(shown);
        memory.set(shown, source);
        if (memory.size > TAG_MEMORY) memory.delete(memory.keys().next().value!);
    };
    const tagRecall = () => {
        const recall = new Map(tagMemory.current);
        for (const tag of draft.tags) recall.set(draft.text.slice(tag.start, tag.end), tag.source);
        return recall;
    };
    const draftCommit = (next: ComposerDraft) => {
        const markdown = composerDraftMarkdown(next);
        if (mentionsSupported()) setDraftHeld({ markdown, draft: next });
        props.onValueChange(markdown);
    };
    const mentionQuery = () => props.mentionQuery ?? typedMentionQuery;
    const filtered = () =>
        props.mentionQuery === undefined
            ? filterMentions(mentions(), typedMentionQuery)
            : mentions();
    const mentionOpen = () => !busy && mentionStart !== null && mentions().length > 0;
    const commands = () => props.commands ?? [];
    const commandOpen = () => !busy && commands().length > 0 && props.onCommandSelect !== undefined;
    const pickerOpen = commandOpen() || mentionOpen();
    const selectCommand = (id: string) => {
        props.onCommandSelect?.(id);
        textareaEl.current?.focus();
    };
    const pickerGroups = (): PickerGroup[] => {
        if (commandOpen())
            return [
                {
                    value: "Commands",
                    items: commands().map((command) => ({
                        kind: "command",
                        id: command.id,
                        command,
                    })),
                },
            ];
        if (!mentionOpen()) return [];
        const list = filtered();
        return list.length === 0
            ? []
            : [{ value: props.mentionPickerLabel ?? "Mentions", items: mentionItems(list) }];
    };
    const canSend = () =>
        !busy &&
        !props.submitDisabled &&
        !commandOpen() &&
        (props.sendEnabled ?? props.value.trim().length > 0);
    /*
     * One control, two acts. While the agent is running an empty draft has
     * nothing to send, so that same circle stops the run; the moment there is
     * something to say it returns to sending, and what it sends steers the run
     * already under way.
     *
     * Unless nothing can be sent at all. A draft left in a composer that has
     * since been closed — the checkout went away, or a send is already in
     * flight — cannot steer anything, so keeping the send control there would
     * leave a disabled circle sitting on top of a run the reader still has to
     * be able to end. Whenever sending is impossible, stopping takes the
     * circle back regardless of what is written.
     */
    const subagentsStopOffered = () =>
        !props.running && Boolean(props.subagentsRunning && props.onSubagentsStop);
    const stopShown = () =>
        (Boolean(props.running && props.onStop) || subagentsStopOffered()) &&
        (busy || props.value.trim().length === 0);
    /*
     * The question belongs to the moment it was asked. Once the subagents are
     * done, the conversation's own turn has started, or the circle has gone
     * back to sending, there is nothing left to answer, and a later stretch of
     * subagent work must not find the question already open.
     */
    const stopConfirmAvailable = subagentsStopOffered() && stopShown();
    if (stopConfirmOpen && !stopConfirmAvailable) setStopConfirmOpen(false);
    const stopConfirmClose = (returnFocus: "stop" | "draft" | "none") => {
        setStopConfirmOpen(false);
        if (returnFocus === "stop")
            stopAnchorEl.current?.querySelector<HTMLElement>('[data-action="stop"]')?.focus();
        if (returnFocus === "draft") textareaEl.current?.focus();
    };
    const emoji = () => props.emoji ?? [];
    const filteredEmoji = () => {
        const needle = emojiQuery.trim().toLowerCase();
        if (!needle) return emoji();
        return emoji().filter(
            (item) =>
                item.id.toLowerCase().includes(needle) || item.name.toLowerCase().includes(needle),
        );
    };
    const hasAttachmentAction = () => Boolean(props.onAttachFile || props.onAttachmentsSelect);
    const audienceEnabled = () => Boolean(props.audience && props.onAudienceChange);
    const audienceToggle = () => {
        if (!props.audience) return;
        props.onAudienceChange?.(props.audience === "agents" ? "people" : "agents");
    };
    const closeMention = () => {
        setMentionStart(null);
        setTypedMentionQuery("");
    };
    const closeEmoji = () => {
        setEmojiOpen(false);
        setEmojiQuery("");
    };
    const closePopovers = () => {
        closeMention();
        closeEmoji();
    };
    // eslint-disable-next-line happy-react/no-layout-effect -- a completed send returns real keyboard focus to the committed textarea only when this composer initiated the focus handoff
    useLayoutEffect(() => {
        if (wasBusy.current && !busy && restoreFocusAfterSend.current) {
            if (textareaEl.current) focusUnlessWritingElsewhere(textareaEl.current);
            restoreFocusAfterSend.current = false;
        }
        wasBusy.current = busy;
    }, [busy]);
    // A composer nobody can type into neither claims typing nor takes the caret.
    useFocusOnType(
        textareaEl,
        props.focusOnType === true && !busy,
        busy ? undefined : props.focusKey,
    );
    // eslint-disable-next-line happy-react/no-layout-effect -- the `@` picker closes on a press outside the composer, which needs one document-level pointer listener whose lifetime follows the mounted composer and is completely cleaned up
    useLayoutEffect(() => {
        const onPointerDown = (event: PointerEvent) => {
            const target = event.target as Node;
            // The `/` and `@` lists portal into document.body, outside the
            // composer's box, and are still the composer's own.
            if (!composerEl.current?.contains(target) && !pickerEl.current?.contains(target))
                closeMention();
        };
        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    });
    const rememberSelection = () => {
        const el = textareaEl.current;
        if (!el) return;
        setSelection({
            start: el.selectionStart ?? draft.text.length,
            end: el.selectionEnd ?? draft.text.length,
        });
    };
    const focusAt = (position: number) => {
        const el = textareaEl.current;
        if (!el) return;
        queueMicrotask(() => {
            el.focus();
            el.setSelectionRange(position, position);
            setSelection({ start: position, end: position });
        });
    };
    const replaceSelection = (text: string) => {
        const current = selection;
        draftCommit(composerDraftReplace(draft, current.start, current.end, text));
        focusAt(current.start + text.length);
    };
    /*
     * Writes `next` through the textarea's own editing command, so the edit
     * joins the undo history like typing does; replacing the value from here
     * would wipe that history. Where the command is unavailable the value is
     * replaced after all.
     */
    const draftEditNatively = (
        el: HTMLTextAreaElement,
        next: ComposerDraft,
        command: "insertText" | "delete",
        range: { readonly start: number; readonly end: number },
        insert = "",
    ) => {
        el.focus();
        el.setSelectionRange(range.start, range.end);
        pendingDraft.current = next;
        const applied =
            command === "insertText"
                ? el.ownerDocument.execCommand("insertText", false, insert)
                : el.ownerDocument.execCommand("delete");
        pendingDraft.current = null;
        if (applied && el.value === next.text) return;
        draftCommit(next);
        focusAt(range.start + insert.length);
    };
    /*
     * Backspace and Delete take a mention whole. A caret at its edge, or a
     * selection cutting into it, deletes all of it, which undo puts back as
     * the mention it was. A selection that cuts into no mention is left to the
     * textarea.
     */
    const tagDelete = (el: HTMLTextAreaElement, backward: boolean): boolean => {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const range =
            start === end
                ? backward
                    ? composerTagBefore(draft, start)
                    : composerTagAfter(draft, start)
                : composerTagsCovered(draft, start, end);
        if (range === undefined || (range.start === start && range.end === end)) return false;
        for (const tag of draft.tags)
            if (tag.start >= range.start && tag.end <= range.end)
                tagRemember(draft.text.slice(tag.start, tag.end), tag.source);
        draftEditNatively(
            el,
            composerDraftReplace(draft, range.start, range.end, ""),
            "delete",
            range,
        );
        return true;
    };
    const detectMention = (el: HTMLTextAreaElement, current: ComposerDraft) => {
        // Tracked whenever this composer mentions at all, not only while it has
        // candidates in hand: the first `@` of a searched list is typed before
        // any result exists, and the token it opened is what the picker needs
        // once the results arrive.
        if (!mentionsSupported()) return;
        const caret = el.selectionStart ?? el.value.length;
        const before = el.value.slice(0, caret);
        // Everything up to the next space belongs to the token, so a path
        // typed into a file mention keeps it open past its first slash.
        const match = /(^|[\s([{])@(\S*)$/.exec(before);
        if (!match) {
            closeMention();
            return;
        }
        const query = match[2] ?? "";
        const start = caret - query.length - 1;
        // A mention already made is not a token to complete.
        if (current.tags.some((tag) => tag.start === start)) {
            closeMention();
            return;
        }
        setMentionStart(start);
        setTypedMentionQuery(query);
    };
    const selectMention = (mention: Mentionable) => {
        const el = textareaEl.current;
        const start = mentionStart;
        if (!el || start === null) return;
        const caret = el.selectionStart ?? el.value.length;
        // A link reads as its `@label`; anything else, a file's `@path`, is
        // already the words it shows.
        const source = mention.insertion ?? `@${mention.name}`;
        const linked = composerDraftParse(source);
        const shown =
            linked.tags.length === 1 && linked.tags[0]!.end === linked.text.length
                ? linked.text
                : source;
        const insertion = `${shown} `;
        closeMention();
        tagRemember(shown, source);
        draftEditNatively(
            el,
            composerDraftReplace(draft, start, caret, insertion, { length: shown.length, source }),
            "insertText",
            { start, end: caret },
            insertion,
        );
        props.onMentionSelect?.(mention);
    };
    const pickerSelect = (item: PickerItem) => {
        if (item.kind === "command") selectCommand(item.id);
        else selectMention(item.mention);
    };
    const emojiOpenChange = (open: boolean) => {
        if (open) {
            if (busy || emoji().length === 0) return;
            closeMention();
            rememberSelection();
            setEmojiQuery("");
            setEmojiOpen(true);
            return;
        }
        closeEmoji();
    };
    const selectEmoji = (id: string) => {
        const item = emoji().find((candidate) => candidate.id === id);
        if (!item) return;
        closeEmoji();
        if (item.char) replaceSelection(item.char);
        else textareaEl.current?.focus();
        props.onEmojiSelect?.(item);
    };
    const triggerAttachment = () => {
        if (busy) return;
        closePopovers();
        if (props.onAttachFile) props.onAttachFile();
        else fileInputEl.current?.click();
    };
    const selectAttachments = (event: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.currentTarget.files ?? []);
        if (files.length > 0) props.onAttachmentsSelect?.(files);
        event.currentTarget.value = "";
        textareaEl.current?.focus();
    };
    const send = (delivery: HappyAgentMessageDelivery) => {
        if (!canSend()) return;
        closePopovers();
        restoreFocusAfterSend.current = true;
        void props.onSend(delivery);
        queueMicrotask(() => {
            const textarea = textareaEl.current;
            if (!textarea || textarea.disabled || textarea.readOnly) return;
            textarea.focus();
            restoreFocusAfterSend.current = false;
        });
    };
    const onKeyDown = (
        event: ReactKeyboardEvent<HTMLTextAreaElement> & { preventBaseUIHandler?: () => void },
    ) => {
        /*
         * The draft is the combobox's input, and Base UI's input handles Home,
         * End and the arrow keys as a one-line field would. Only while a list
         * is open do the arrow keys and Enter belong to it; every other key is
         * the draft's own.
         */
        /* The row Enter or Tab takes: the highlighted one, or the first when
           the list opened without a highlight (the @ button on an empty
           draft). A list with no matching rows claims neither key, so Enter
           still sends. */
        const pickerRow = (): PickerItem | undefined =>
            pickerOpen ? (highlighted.current ?? pickerGroups()[0]?.items[0]) : undefined;
        const plainKey =
            !event.nativeEvent.isComposing &&
            !event.shiftKey &&
            !event.altKey &&
            !event.metaKey &&
            !event.ctrlKey;
        if (pickerOpen && plainKey && (event.key === "ArrowDown" || event.key === "ArrowUp"))
            return;
        if (plainKey && event.key === "Enter") {
            const row = pickerRow();
            if (row !== undefined) {
                event.preventDefault();
                if (highlighted.current === undefined) {
                    // Base UI has no highlighted row to choose, so the first is chosen here.
                    event.preventBaseUIHandler?.();
                    pickerSelect(row);
                }
                // Otherwise the combobox chooses the highlighted row itself.
                return;
            }
            // A command list with nothing matching still holds Enter: the draft is the command.
            if (commandOpen()) {
                event.preventDefault();
                return;
            }
        }
        event.preventBaseUIHandler?.();
        if (
            event.key === "Tab" &&
            event.shiftKey &&
            audienceEnabled() &&
            !busy &&
            !event.nativeEvent.isComposing
        ) {
            event.preventDefault();
            audienceToggle();
            return;
        }
        if (
            (event.key === "Backspace" || event.key === "Delete") &&
            // Cmd+Backspace takes the whole line, mentions and all.
            !event.metaKey &&
            !event.nativeEvent.isComposing &&
            draft.tags.length > 0 &&
            tagDelete(event.currentTarget, event.key === "Backspace")
        ) {
            event.preventDefault();
            return;
        }
        if (pickerOpen && event.key === "Tab" && !event.shiftKey) {
            const item = pickerRow();
            if (item) {
                event.preventDefault();
                pickerSelect(item);
                return;
            }
        }
        if (commandOpen() && event.key === "Escape") {
            // The whole draft is the command being typed, so dismissing the
            // list and clearing what opened it are the same act.
            event.preventDefault();
            props.onValueChange("");
            return;
        }
        if (mentionOpen() && event.key === "Escape") {
            event.preventDefault();
            closeMention();
            return;
        }
        /*
         * Escape stops the run, the way it does in the Happy Agent TUI, and it is the
         * last thing Escape can mean here: every popover above has already had
         * its turn and returned. What is half-written stays written — the draft
         * was aimed at the run being called off, not at the next one — and a
         * draft with something in it stops the run just the same, even though
         * the send control has taken the circle back from stop.
         */
        if (
            event.key === "Escape" &&
            props.running &&
            props.onStop &&
            !event.nativeEvent.isComposing
        ) {
            event.preventDefault();
            props.onStop();
            return;
        }
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            send(event.metaKey || event.ctrlKey ? "steer" : "queue");
        }
    };
    const onInput = (event: FormEvent<HTMLTextAreaElement>) => {
        const el = event.currentTarget;
        const pending = pendingDraft.current;
        let next = pending;
        if (next === null || next.text !== el.value) {
            const native = event.nativeEvent;
            const recalling = native instanceof InputEvent && RECALLING_INPUT.has(native.inputType);
            const edit = composerDraftEdit(draft, el.value, {
                caret: el.selectionEnd,
                ...(recalling && mentionsSupported() ? { recall: tagRecall() } : {}),
            });
            for (const tag of edit.dropped)
                tagRemember(draft.text.slice(tag.start, tag.end), tag.source);
            next = edit.draft;
        }
        draftCommit(next);
        rememberSelection();
        detectMention(el, next);
    };
    const onPaste = (event: ReactClipboardEvent<HTMLTextAreaElement>) => {
        if (event.currentTarget.closest("[inert]")) {
            event.preventDefault();
            return;
        }
        // Anything on the clipboard that arrived as a file is an attachment: a
        // screenshot, a PDF copied in Finder, a log someone dragged in. Text
        // pastes carry no files and fall through to the textarea untouched.
        const files = Array.from(event.clipboardData.files);
        if (files.length === 0 || !props.onAttachmentsSelect) return;
        event.preventDefault();
        props.onAttachmentsSelect(files);
    };
    /*
     * Dropping files is attaching them, exactly as pasting them is: the same
     * screenshot, the same PDF, arriving by the other gesture. A composer that
     * cannot take attachments at all — or one that is switched off — leaves the
     * drag alone rather than accepting it into nothing.
     */
    const dropAccepted = () => Boolean(props.onAttachmentsSelect) && !props.disabled;
    const dropAvailable = () => dropAccepted() && !composerEl.current?.closest("[inert]");
    const attachDropped = (transfer: DataTransfer | null) => {
        const files = Array.from(transfer?.files ?? []);
        if (files.length > 0) props.onAttachmentsSelect?.(files);
    };
    /*
     * Answering `dragover` is what makes the drop possible at all: an
     * unprevented one leaves the browser's own default in charge, which opens
     * the dropped file over the page. It repeats for as long as the pointer is
     * over the group, so it is also what raises the drop state.
     */
    const dragOverSurface = (event: ReactDragEvent<HTMLDivElement>) => {
        if (!dropAvailable() || !dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        if (!dropActive) setDropActive(true);
    };
    const dragLeaveSurface = (event: ReactDragEvent<HTMLDivElement>) => {
        if (!dropActive) return;
        // `dragleave` also fires on every boundary crossed *inside* the group —
        // into the textarea, onto a control — so the pointer's own position is
        // what says whether the drag has really left it. Leaving the window
        // reports a point outside the group too, which is the same answer.
        const bounds = event.currentTarget.getBoundingClientRect();
        const inside =
            event.clientX >= bounds.left &&
            event.clientX <= bounds.right &&
            event.clientY >= bounds.top &&
            event.clientY <= bounds.bottom;
        if (!inside) setDropActive(false);
    };
    const dropOnSurface = (event: ReactDragEvent<HTMLDivElement>) => {
        if (!dropAvailable() || !dragCarriesFiles(event.dataTransfer)) return;
        event.preventDefault();
        setDropActive(false);
        attachDropped(event.dataTransfer);
    };
    /*
     * The same claim the composer makes over unclaimed typing, made over a file
     * nothing else on the surface wants: a screenshot dragged at the transcript,
     * the sidebar, or the gap beside the group is meant for this conversation,
     * and the draft is the only place on the surface that can hold it. Left
     * alone the browser would navigate the whole window onto that file instead.
     *
     * A surface that answers the drag itself has already prevented the event by
     * the time it reaches the window, and so has the group above, which is what
     * keeps one drop from being attached twice.
     */
    // eslint-disable-next-line happy-react/no-layout-effect -- claiming a file drop no surface wants requires window-level drag listeners whose lifetime follows the mounted composer, which no handler on a rendered element can express
    useLayoutEffect(() => {
        if (!props.focusOnType || !dropAccepted()) return;
        const onDragOver = (event: DragEvent) => {
            if (!dropAvailable() || event.defaultPrevented || !dragCarriesFiles(event.dataTransfer))
                return;
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
            // Whatever the pointer is over, this composer is where the file will
            // land, so it says so for the whole flight of the drag.
            setDropActive(true);
        };
        const onDragLeave = (event: DragEvent) => {
            // Only a pointer that has left the window has taken the drag away;
            // every boundary inside the page bubbles the same event here.
            if (
                event.clientX > 0 &&
                event.clientY > 0 &&
                event.clientX < window.innerWidth &&
                event.clientY < window.innerHeight
            )
                return;
            setDropActive(false);
        };
        const onDrop = (event: DragEvent) => {
            setDropActive(false);
            if (!dropAvailable() || event.defaultPrevented || !dragCarriesFiles(event.dataTransfer))
                return;
            event.preventDefault();
            attachDropped(event.dataTransfer);
        };
        window.addEventListener("dragover", onDragOver);
        window.addEventListener("dragleave", onDragLeave);
        window.addEventListener("drop", onDrop);
        return () => {
            window.removeEventListener("dragover", onDragOver);
            window.removeEventListener("dragleave", onDragLeave);
            window.removeEventListener("drop", onDrop);
        };
    });
    /*
     * The composer is one input surface, not a small textarea surrounded by
     * dead padding. Keep native and semantic controls in charge of their own
     * pointer interactions, but direct every other point in the group to the
     * editable control. The footer row below the group is not part of the
     * input surface at all.
     *
     * It runs on mousedown and suppresses that event's default, which is the
     * whole point: pressing a plain <div> otherwise hands focus to the nearest
     * focusable ancestor — the document body — right after this handler asked
     * for the textarea. Only dead space is defaulted away; claimed targets
     * return first and keep their own press behavior, including the text
     * selection that starts inside the textarea and the footer.
     */
    const focusTextareaFromSurface = (event: ReactMouseEvent<HTMLDivElement>) => {
        // Composing is the primary button's job. A secondary or middle press is
        // the platform's — a context menu, a paste — and taking its default
        // away would answer a question that was not asked here.
        if (event.button !== 0) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        const claimed = target.closest(`${SURFACE_CLAIMED_TARGETS}, ${FOOTER_TARGETS}`);
        if (claimed && event.currentTarget.contains(claimed)) return;
        const textarea = textareaEl.current;
        if (!textarea || textarea.disabled) return;
        event.preventDefault();
        textarea.focus();
    };
    // Only the draft through the paragraph of its last mention can move a
    // tint. Not just through the mention: how that line wraps, and how its
    // directions resolve, can depend on what follows it on the same line.
    const mentionLayerEnd = draft.tags.at(-1)?.end ?? 0;
    const mentionLayerBreak = draft.text.indexOf("\n", mentionLayerEnd);
    const mentionLayerText =
        mentionLayerEnd === 0
            ? ""
            : draft.text.slice(0, mentionLayerBreak === -1 ? draft.text.length : mentionLayerBreak);
    const draftInputProps = {
        onBlur: () => {
            rememberSelection();
            props.onFocusChange?.(false);
        },
        onClick: rememberSelection,
        onFocus: () => props.onFocusChange?.(true),
        onInput,
        onKeyDown,
        onPaste,
        onSelect: rememberSelection,
        ref: textareaAttach,
    } as unknown as DraftInputProps;
    /*
     * The stock InputGroup draws itself disabled (`has-disabled`) when anything
     * inside it is natively disabled. Only a closed composer is: while it is
     * open, a control that cannot act right now (send with nothing to send, the
     * actions during a pending send) is `aria-disabled` through Base UI's
     * `focusableWhenDisabled`, so the group keeps its stock look.
     */
    const inGroupFocusable = !props.disabled;
    const sendButton = stopShown() ? (
        <div className="flex" data-happy-desktop-ui="composer-stop-anchor" ref={stopAnchorEl}>
            {props.running ? (
                <InputGroupButton
                    aria-label="Stop the agent"
                    data-action="stop"
                    onClick={() => props.onStop?.()}
                    size="icon-xs"
                    variant="default"
                >
                    <SquareIcon />
                </InputGroupButton>
            ) : (
                <ConfirmPopover
                    confirmLabel="Stop subagents"
                    message="Agents this chat started will stop their current work. Nothing is archived."
                    onCancel={() => stopConfirmClose("stop")}
                    onConfirm={() => {
                        stopConfirmClose("draft");
                        props.onSubagentsStop?.();
                    }}
                    open={stopConfirmOpen && stopConfirmAvailable}
                    title="Stop all subagents?"
                    tone="danger"
                >
                    <InputGroupButton
                        aria-expanded={stopConfirmOpen}
                        aria-haspopup="dialog"
                        aria-label="Stop subagents"
                        data-action="stop"
                        onClick={() =>
                            stopConfirmOpen ? stopConfirmClose("stop") : setStopConfirmOpen(true)
                        }
                        size="icon-xs"
                        variant="default"
                    >
                        <SquareIcon />
                    </InputGroupButton>
                </ConfirmPopover>
            )}
        </div>
    ) : (
        /* While the agent works, the send control says what its click does
           and how to steer instead; a command-click steers like the chord. */
        <Tooltip disabled={!props.running}>
            <TooltipTrigger
                render={
                    <InputGroupButton
                        aria-label={props.running ? "Queue message" : "Send message"}
                        data-action="send"
                        disabled={!canSend()}
                        focusableWhenDisabled={inGroupFocusable}
                        onClick={(event: ReactMouseEvent) =>
                            send(event.metaKey || event.ctrlKey ? "steer" : "queue")
                        }
                        size="icon-xs"
                        variant="default"
                    >
                        {props.pending ? <Spinner /> : <ArrowUpIcon />}
                    </InputGroupButton>
                }
            />
            <TooltipContent className="flex items-center gap-1.5">
                Queue
                <KeyCap decorative keys={SEND_QUEUE_SHORTCUT} />
                <span aria-hidden="true">·</span>
                Steer
                <KeyCap decorative keys={SEND_STEER_SHORTCUT} />
            </TooltipContent>
        </Tooltip>
    );
    return (
        <div
            className={["flex min-w-0 flex-col gap-1", props.className].filter(Boolean).join(" ")}
            aria-busy={props.pending ? "true" : undefined}
            data-audience={audienceEnabled() ? "" : undefined}
            data-agents={audienceEnabled() && props.audience === "agents" ? "" : undefined}
            data-disabled={props.disabled ? "" : undefined}
            data-dropping={dropActive && dropAccepted() ? "" : undefined}
            data-pending={props.pending ? "" : undefined}
            data-submit-disabled={props.submitDisabled ? "" : undefined}
            data-happy-desktop-ui="composer"
            data-testid={props["data-testid"]}
            onDragEnter={dragOverSurface}
            onDragLeave={dragLeaveSurface}
            onDragOver={dragOverSurface}
            onDrop={dropOnSurface}
            onMouseDown={focusTextareaFromSurface}
            onBlur={(event) => {
                const next = event.relatedTarget;
                if (next && !event.currentTarget.contains(next as Node)) closeMention();
            }}
            style={props.style}
            ref={composerEl}
        >
            <Combobox<PickerItem>
                autoHighlight
                filter={null}
                inputValue={draft.text}
                isItemEqualToValue={pickerItemSame}
                itemToStringLabel={pickerItemLabel}
                items={pickerGroups()}
                onItemHighlighted={(item) => {
                    highlighted.current = item;
                }}
                onValueChange={(item) => {
                    if (item) pickerSelect(item);
                }}
                open={pickerOpen}
                openOnInputClick={false}
                value={null}
            >
                <InputGroup data-happy-desktop-ui="composer-surface" ref={anchor}>
                    {/* The draft and its mention tints scroll together in one
                        scroller capped at eight lines; the textarea itself
                        grows to the whole draft inside it. */}
                    <ScrollArea
                        className="w-full"
                        data-scrollbar-always=""
                        viewportClassName="relative max-h-44 w-full"
                        viewportProps={{
                            ...({
                                "data-happy-desktop-ui": "composer-input",
                            } as Record<string, string>),
                            tabIndex: -1,
                        }}
                    >
                        {mentionsSupported() ? (
                            <ComposerMentionLayer tags={draft.tags} text={mentionLayerText} />
                        ) : null}
                        <ComboboxChipsInput
                            {...draftInputProps}
                            data-claims-typing={
                                props.focusOnType === true && !busy ? "" : undefined
                            }
                            data-happy-desktop-ui="composer-textarea"
                            disabled={props.disabled}
                            placeholder={props.placeholder}
                            readOnly={props.pending}
                            // Positioned so it paints over the mention tints behind it.
                            render={<InputGroupTextarea className="relative" rows={1} />}
                        />
                    </ScrollArea>
                    {(props.attachmentPreviews?.length ?? 0) > 0 ||
                    (props.contextItems?.length ?? 0) > 0 ? (
                        <InputGroupAddon
                            align="block-start"
                            data-happy-desktop-ui="composer-attachment-previews"
                        >
                            {(props.attachmentPreviews?.length ?? 0) > 0 ? (
                                <ComposerAttachmentPreviews
                                    items={props.attachmentPreviews ?? []}
                                    onOpen={props.onAttachmentPreviewOpen}
                                    onRemove={props.onContextRemove}
                                    readOnly={busy || !props.onContextRemove}
                                />
                            ) : null}
                            {(props.contextItems?.length ?? 0) > 0 ? (
                                <ContextChips
                                    data-happy-desktop-ui="composer-context"
                                    items={props.contextItems ?? []}
                                    onRemove={props.onContextRemove}
                                    readOnly={!props.onContextRemove}
                                />
                            ) : null}
                        </InputGroupAddon>
                    ) : null}
                    <InputGroupAddon align="block-end" data-happy-desktop-ui="composer-toolbar">
                        {hasAttachmentAction() ? (
                            <InputGroupButton
                                aria-label="Attach file"
                                disabled={busy}
                                focusableWhenDisabled={inGroupFocusable}
                                onClick={triggerAttachment}
                                size="icon-xs"
                                variant="outline"
                            >
                                <PlusIcon />
                            </InputGroupButton>
                        ) : null}
                        {emoji().length > 0 ? (
                            <Popover onOpenChange={emojiOpenChange} open={emojiOpen && !busy}>
                                <PopoverTrigger
                                    render={
                                        <InputGroupButton
                                            aria-label="Add emoji"
                                            disabled={busy}
                                            focusableWhenDisabled={inGroupFocusable}
                                            size="icon-xs"
                                        />
                                    }
                                >
                                    <SmileIcon />
                                </PopoverTrigger>
                                <PopoverContent
                                    align="start"
                                    aria-label="Choose emoji"
                                    className="w-auto"
                                    data-happy-desktop-ui="composer-emoji-popover"
                                    finalFocus={textareaEl}
                                    side="top"
                                >
                                    <EmojiPicker
                                        emoji={filteredEmoji()}
                                        onQueryChange={setEmojiQuery}
                                        onSelect={selectEmoji}
                                        query={emojiQuery}
                                        recent={props.recentEmoji}
                                    />
                                </PopoverContent>
                            </Popover>
                        ) : null}
                        {props.leadingControl ? (
                            <div
                                className="flex min-w-0 items-center gap-1"
                                data-happy-desktop-ui="composer-leading"
                            >
                                {props.leadingControl}
                            </div>
                        ) : null}
                        {/* `contributions` stay withheld (see the prop), so the
                            attachment stays the leftmost control. */}
                        {dropActive && dropAccepted() ? (
                            <InputGroupText data-happy-desktop-ui="composer-drop-hint">
                                <PaperclipIcon />
                                Drop to attach
                            </InputGroupText>
                        ) : null}
                        <div
                            className="ml-auto flex min-w-0 items-center gap-2"
                            data-happy-desktop-ui="composer-trailing"
                        >
                            {props.modelControl ? (
                                <div
                                    className="flex min-w-0 items-center gap-1.5"
                                    data-happy-desktop-ui="composer-model"
                                >
                                    {props.modelControl}
                                </div>
                            ) : null}
                            {sendButton}
                        </div>
                    </InputGroupAddon>
                </InputGroup>
                <ComboboxContent
                    anchor={anchor}
                    data-happy-desktop-ui="composer-popover"
                    ref={pickerEl}
                    side="top"
                    sideOffset={8}
                >
                    <ComboboxEmpty data-happy-desktop-ui="mention-picker-empty">
                        No mentions match “{mentionQuery()}”
                    </ComboboxEmpty>
                    <PickerList />
                </ComboboxContent>
            </Combobox>
            {props.onAttachmentsSelect && !props.onAttachFile ? (
                <input
                    accept={props.attachmentAccept}
                    aria-hidden="true"
                    className="sr-only"
                    multiple={props.attachmentMultiple}
                    onChange={selectAttachments}
                    ref={fileInputEl}
                    tabIndex={-1}
                    type="file"
                />
            ) : null}
            {audienceEnabled() || props.footerControl ? (
                <div
                    className="flex h-7 flex-none items-center gap-2 px-3"
                    data-happy-desktop-ui={
                        audienceEnabled() ? "composer-audience" : "composer-footer"
                    }
                >
                    {audienceEnabled() ? (
                        <AudienceToggle
                            disabled={busy}
                            onChange={(value) => props.onAudienceChange?.(value)}
                            value={props.audience!}
                        />
                    ) : null}
                    {props.footerControl}
                </div>
            ) : null}
        </div>
    );
}
