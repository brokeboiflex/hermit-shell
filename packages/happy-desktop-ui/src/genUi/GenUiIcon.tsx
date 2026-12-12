import type { CSSProperties } from "react";
import {
    ArrowDownIcon,
    ArrowDownRightIcon,
    ArrowRightIcon,
    ArrowUpIcon,
    ArrowUpRightIcon,
    BugIcon,
    CalendarIcon,
    ChartColumnIcon,
    CheckIcon,
    ChevronRightIcon,
    ClockIcon,
    CodeIcon,
    CopyIcon,
    DollarSignIcon,
    DownloadIcon,
    FileIcon,
    FolderIcon,
    GitBranchIcon,
    GitCommitHorizontalIcon,
    GitPullRequestIcon,
    GlobeIcon,
    HeartIcon,
    ImageIcon,
    InfoIcon,
    LinkIcon,
    LockIcon,
    MapPinIcon,
    PauseIcon,
    PlayIcon,
    SearchIcon,
    SparklesIcon,
    StarIcon,
    TerminalIcon,
    TriangleAlertIcon,
    UploadIcon,
    UserIcon,
    UsersIcon,
    XIcon,
    ZapIcon,
    type LucideIcon,
} from "lucide-react";
import type { GenUiIconName } from "./genUiRender";

/*
 * Gen UI icons are lucide-react components. The spec's shared glyph set is
 * Lucide's own SVGs, so each Gen UI name maps to the Lucide icon it was copied
 * from; inside a shadcn component (a Gen UI button) the component's `[&_svg]`
 * selectors size it as they size any icon in shadcn's examples.
 */
export const genUiLucideIcons: Readonly<Record<GenUiIconName, LucideIcon>> = {
    check: CheckIcon,
    x: XIcon,
    alert: TriangleAlertIcon,
    info: InfoIcon,
    clock: ClockIcon,
    calendar: CalendarIcon,
    user: UserIcon,
    users: UsersIcon,
    file: FileIcon,
    folder: FolderIcon,
    code: CodeIcon,
    terminal: TerminalIcon,
    "git-branch": GitBranchIcon,
    "git-commit": GitCommitHorizontalIcon,
    "git-pull-request": GitPullRequestIcon,
    link: LinkIcon,
    search: SearchIcon,
    star: StarIcon,
    heart: HeartIcon,
    download: DownloadIcon,
    upload: UploadIcon,
    play: PlayIcon,
    pause: PauseIcon,
    image: ImageIcon,
    chart: ChartColumnIcon,
    globe: GlobeIcon,
    bolt: ZapIcon,
    bug: BugIcon,
    lock: LockIcon,
    sparkles: SparklesIcon,
    "arrow-right": ArrowRightIcon,
    "arrow-up-right": ArrowUpRightIcon,
    "arrow-up": ArrowUpIcon,
    "arrow-down": ArrowDownIcon,
    "arrow-down-right": ArrowDownRightIcon,
    "chevron-right": ChevronRightIcon,
    dollar: DollarSignIcon,
    "map-pin": MapPinIcon,
    copy: CopyIcon,
};

/** The icon names this client draws, for checking them against the shared theme. */
export const genUiBundledIconNames: readonly string[] = Object.keys(genUiLucideIcons);

/**
 * One Gen UI icon at a square size, in the current colour unless `style`
 * paints it.
 */
export function GenUiIcon(props: {
    name: GenUiIconName;
    size: number;
    className?: string;
    style?: CSSProperties;
}) {
    const Glyph = genUiLucideIcons[props.name];
    return (
        <Glyph
            aria-hidden="true"
            className={props.className}
            data-happy-desktop-ui="gen-ui-glyph"
            size={props.size}
            style={props.style}
        />
    );
}
