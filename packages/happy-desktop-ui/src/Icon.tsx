import type { CSSProperties } from "react";
import {
    ActivityIcon,
    ArchiveIcon,
    ArrowDownIcon,
    ArrowRightIcon,
    ArrowUpIcon,
    AtSignIcon,
    BellIcon,
    BookMarkedIcon,
    BracesIcon,
    BugIcon,
    CalendarIcon,
    CheckIcon,
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ChevronUpIcon,
    CircleAlertIcon,
    CircleCheckIcon,
    CircleIcon,
    CircleQuestionMarkIcon,
    ClockIcon,
    CloudIcon,
    CodeXmlIcon,
    CoffeeIcon,
    CopyIcon,
    CpuIcon,
    DicesIcon,
    DotIcon,
    EllipsisIcon,
    ExpandIcon,
    ExternalLinkIcon,
    EyeIcon,
    EyeOffIcon,
    FileDiffIcon,
    FilesIcon,
    FileTextIcon,
    FoldVerticalIcon,
    FolderIcon,
    FolderOpenIcon,
    FunnelIcon,
    GitBranchIcon,
    GitMergeIcon,
    GlobeIcon,
    HashIcon,
    HistoryIcon,
    HouseIcon,
    ImageIcon,
    ImportIcon,
    InboxIcon,
    LinkIcon,
    ListChecksIcon,
    ListIcon,
    Loader2Icon,
    LocateIcon,
    LockIcon,
    MapPinIcon,
    MaximizeIcon,
    MessageCircleIcon,
    MicIcon,
    MonitorIcon,
    MoonIcon,
    PackageIcon,
    PanelLeftDashedIcon,
    PanelLeftIcon,
    PanelRightDashedIcon,
    PanelRightIcon,
    PaperclipIcon,
    PauseIcon,
    PencilIcon,
    PhoneIcon,
    PinIcon,
    PinOffIcon,
    PlayIcon,
    PlusIcon,
    PuzzleIcon,
    QrCodeIcon,
    Redo2Icon,
    RepeatIcon,
    ReplyIcon,
    SearchIcon,
    SendIcon,
    SettingsIcon,
    ShieldCheckIcon,
    ShrinkIcon,
    SmartphoneIcon,
    SmileIcon,
    SparklesIcon,
    SquareCheckIcon,
    SquareIcon,
    SquarePenIcon,
    StarIcon,
    SunIcon,
    TerminalIcon,
    Trash2Icon,
    Undo2Icon,
    UnfoldVerticalIcon,
    UnlinkIcon,
    UsersIcon,
    VaultIcon,
    XIcon,
    ZapIcon,
    type LucideIcon,
} from "lucide-react";

export type IconName =
    | "home"
    | "inbox"
    | "chat"
    | "agents"
    | "tasks"
    | "list"
    | "files"
    | "search"
    | "settings"
    | "call"
    | "clock"
    | "question"
    | "history"
    | "plus"
    | "send"
    | "check"
    | "check-circle"
    | "circle"
    | "copy"
    | "chevron-down"
    | "chevron-left"
    | "chevron-right"
    | "chevron-up"
    | "file-diff"
    | "close"
    | "branch"
    | "repository"
    | "merge"
    | "spark"
    | "doc"
    | "code"
    | "braces"
    | "image"
    | "play"
    | "stop"
    | "pause"
    | "at"
    | "hash"
    | "bell"
    | "more"
    | "arrow-down"
    | "arrow-right"
    | "arrow-up"
    | "shield"
    | "lock"
    | "eye"
    | "eye-off"
    | "link"
    | "open-external"
    | "fold"
    | "unfold"
    | "locate"
    | "mobile"
    | "monitor"
    | "qr-code"
    | "cloud"
    | "smile"
    | "paperclip"
    | "mic"
    | "users"
    | "star"
    | "reply"
    | "zap"
    | "terminal"
    | "globe"
    | "filter"
    | "edit"
    | "compose"
    | "sun"
    | "moon"
    | "coffee"
    | "sidebar-collapse"
    | "sidebar-expand"
    | "panel-collapse"
    | "panel-expand"
    | "trash"
    | "archive"
    | "alert"
    | "bug"
    | "unlink"
    | "plugin"
    | "package"
    | "dice"
    | "calendar"
    | "repeat"
    | "location"
    | "dot"
    | "loading"
    | "pulse"
    | "feed"
    | "width-expand"
    | "width-center"
    | "full-screen"
    | "vault"
    | "folder"
    | "folder-open"
    | "undo"
    | "redo"
    | "import"
    | "list-checks"
    | "pin"
    | "pin-off";

export type IconProps = {
    name: IconName;
    /*
     * The icon's width and height outside a shadcn component, 16 by default.
     * Inside one, the component's own `[&_svg]` selectors size it, as they size
     * any Lucide icon in shadcn's examples.
     */
    size?: 12 | 14 | 16 | 18 | 20 | 24 | 32;
    color?: string;
    className?: string;
    style?: CSSProperties;
    "aria-label"?: string;
    "data-testid"?: string;
    /*
     * Which end of a shadcn control the icon leads or trails, as shadcn's own
     * markup marks it (`<Icon data-icon="inline-start" />`).
     */
    "data-icon"?: IconInlinePosition;
};

/** Where an icon sits in a shadcn control's row; see `IconProps["data-icon"]`. */
export type IconInlinePosition = "inline-start" | "inline-end";

/*
 * The curated house icon vocabulary, drawn by Lucide, the icon library shadcn
 * uses. Each curated `IconName` resolves to the closest Lucide icon, so call
 * sites keep the small, stable `IconName` union while every glyph is a stock
 * Lucide SVG. Pick the Lucide icon a new name maps to; never draw one.
 */
const glyphs: Record<IconName, LucideIcon> = {
    home: HouseIcon,
    inbox: InboxIcon,
    chat: MessageCircleIcon,
    agents: CpuIcon,
    tasks: SquareCheckIcon,
    list: ListIcon,
    files: FilesIcon,
    search: SearchIcon,
    settings: SettingsIcon,
    call: PhoneIcon,
    clock: ClockIcon,
    // An agent stopped to ask the reader something: the turn is waiting on an
    // answer, not working.
    question: CircleQuestionMarkIcon,
    history: HistoryIcon,
    plus: PlusIcon,
    send: SendIcon,
    check: CheckIcon,
    "check-circle": CircleCheckIcon,
    circle: CircleIcon,
    copy: CopyIcon,
    "chevron-down": ChevronDownIcon,
    "chevron-left": ChevronLeftIcon,
    "chevron-right": ChevronRightIcon,
    "chevron-up": ChevronUpIcon,
    // Dismissing a thing where it is an affordance, and what went wrong where it
    // is not; `shield` says the opposite and is never it.
    close: XIcon,
    // The whole change read as one thing, rather than one file's diff.
    "file-diff": FileDiffIcon,
    branch: GitBranchIcon,
    repository: BookMarkedIcon,
    merge: GitMergeIcon,
    spark: SparklesIcon,
    doc: FileTextIcon,
    code: CodeXmlIcon,
    braces: BracesIcon,
    // A locally installed plugin's own contribution.
    plugin: PuzzleIcon,
    // The shipped thing a contribution arrives in, distinct from the puzzle piece.
    package: PackageIcon,
    image: ImageIcon,
    calendar: CalendarIcon,
    vault: VaultIcon,
    // An event that happens again: the series, not one occurrence.
    repeat: RepeatIcon,
    location: MapPinIcon,
    play: PlayIcon,
    // End what is running now.
    stop: SquareIcon,
    pause: PauseIcon,
    at: AtSignIcon,
    hash: HashIcon,
    bell: BellIcon,
    more: EllipsisIcon,
    "arrow-right": ArrowRightIcon,
    "arrow-up": ArrowUpIcon,
    "arrow-down": ArrowDownIcon,
    // It says a thing is safe, not that a thing went wrong.
    shield: ShieldCheckIcon,
    lock: LockIcon,
    eye: EyeIcon,
    "eye-off": EyeOffIcon,
    link: LinkIcon,
    // The same thing, opened somewhere of its own. Never "a link"; `link` is that.
    "open-external": ExternalLinkIcon,
    // Collapsing many things to their headers and opening them again.
    fold: FoldVerticalIcon,
    unfold: UnfoldVerticalIcon,
    // A page laid across the whole pane, or brought back to its reading column.
    "width-expand": ExpandIcon,
    "width-center": ShrinkIcon,
    "full-screen": MaximizeIcon,
    // Finding your own place again.
    locate: LocateIcon,
    // Showing a file where it lives.
    folder: FolderIcon,
    "folder-open": FolderOpenIcon,
    mobile: SmartphoneIcon,
    // A desktop or laptop computer, whatever system it runs.
    monitor: MonitorIcon,
    // A code a phone's camera reads to pair.
    "qr-code": QrCodeIcon,
    // Reaching the agent through a relay on the internet rather than directly.
    cloud: CloudIcon,
    smile: SmileIcon,
    paperclip: PaperclipIcon,
    mic: MicIcon,
    users: UsersIcon,
    star: StarIcon,
    reply: ReplyIcon,
    zap: ZapIcon,
    terminal: TerminalIcon,
    globe: GlobeIcon,
    filter: FunnelIcon,
    // Changing a thing that already exists. Never for starting something new.
    edit: PencilIcon,
    // Starting something new: a conversation, a message.
    compose: SquarePenIcon,
    sun: SunIcon,
    moon: MoonIcon,
    // Keeping the machine awake.
    coffee: CoffeeIcon,
    // The panel and its column. The collapse names show the column open, the
    // state you are in when the control offers to close it; the expand names
    // show it put away. The sidebar is the left edge, the panel the right.
    "sidebar-collapse": PanelLeftIcon,
    "sidebar-expand": PanelLeftDashedIcon,
    "panel-collapse": PanelRightIcon,
    "panel-expand": PanelRightDashedIcon,
    trash: Trash2Icon,
    archive: ArchiveIcon,
    // Something went wrong with the thing this glyph sits on.
    alert: CircleAlertIcon,
    // Something wrong with Happy itself, being reported to the people who make it.
    bug: BugIcon,
    // Still listed, but what it pointed at is no longer there.
    unlink: UnlinkIcon,
    // Chance, asked for: rolling a new set of faces for a bot.
    dice: DicesIcon,
    dot: DotIcon,
    // Work in progress with no measure of how far along it is: the icon shadcn's
    // Spinner turns.
    loading: Loader2Icon,
    pulse: ActivityIcon,
    // What happened on the installation.
    feed: ActivityIcon,
    undo: Undo2Icon,
    redo: Redo2Icon,
    import: ImportIcon,
    "list-checks": ListChecksIcon,
    pin: PinIcon,
    "pin-off": PinOffIcon,
};

export const iconNames = Object.keys(glyphs) as IconName[];

export function Icon(props: IconProps) {
    const Glyph = glyphs[props.name];
    const label = props["aria-label"];
    return (
        <Glyph
            aria-hidden={label ? undefined : true}
            aria-label={label}
            // A glyph never gives up its box in a tight flex row, or it distorts.
            className={
                props.className ? `happy-icon shrink-0 ${props.className}` : "happy-icon shrink-0"
            }
            color={props.color}
            data-happy-desktop-ui="icon"
            data-icon={props["data-icon"]}
            data-name={props.name}
            data-testid={props["data-testid"]}
            role={label ? "img" : undefined}
            size={props.size ?? 16}
            style={props.style}
        />
    );
}
