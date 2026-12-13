import { useState } from "react";
import { ChevronsUpDownIcon, CircleArrowUpIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from "./components/ui/avatar";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./components/ui/collapsible";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "./components/ui/popover";
import { Separator } from "./components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";

/** One kind of bullet across every release in range, newest release first. */
export interface SidebarUpdateNotesList {
    /** The head of the list the card shows, already capped by the host. */
    readonly items: readonly string[];
    /** Every distinct bullet of this kind in range; the rest is "+N more". */
    readonly total: number;
}

/** A person the releases in range thank, with links the host has already built. */
export interface SidebarUpdateContributor {
    readonly login: string;
    readonly profileUrl: string;
    readonly avatarUrl: string;
    /** The issues and pull requests the release notes credit them for. */
    readonly references: readonly { readonly label: string; readonly url: string }[];
}

/** Everyone the releases in range thank, newest release first. */
export interface SidebarUpdateContributors {
    readonly items: readonly SidebarUpdateContributor[];
    /** Every distinct person thanked in range. */
    readonly total: number;
}

/**
 * What changed between the installed Happy Agent and the one being offered,
 * as plain data the host has already fetched, merged, and capped.
 */
export type SidebarUpdateNotes = {
    /** The installed version, without a leading `v`. */
    readonly from: string;
    /** The offered version, without a leading `v`. */
    readonly to: string;
    /** Releases after `from` up to and including `to`. */
    readonly releaseCount: number;
    readonly changelogUrl: string;
} & (
    | {
          readonly kind: "list";
          readonly features: SidebarUpdateNotesList;
          readonly fixes: SidebarUpdateNotesList;
          /** Absent when no release in range thanks anyone. */
          readonly contributors?: SidebarUpdateContributors;
      }
    /** Too many releases to list: the card points at the changelog instead. */
    | { readonly kind: "overflow" }
);

export interface SidebarUpdateActionProps {
    /** Operation the host needs for this update source once it is ready. */
    action: "refresh" | "restart" | "install";
    /** Opens the panel on the first render, for blueprint fixtures and tests. */
    defaultOpen?: boolean;
    /** Opens the notes' contributors on the first render, for blueprint fixtures and tests. */
    defaultContributorsOpen?: boolean;
    /** Detail shown while the update is arriving, such as download progress. */
    detail?: string;
    /**
     * What is new in this version, shown above the panel in the same card.
     * Happy Agent updates only; absent when no notes could be read.
     */
    notes?: SidebarUpdateNotes;
    /** Applies the ready update through the operation named by `action`. */
    onAction?: () => void;
    status: "available" | "downloading" | "downloaded";
    /**
     * Which of the two things that can update this one is. It names the subject
     * — a version alone does not say what it is a version of — and it decides
     * what the panel promises about work in flight, which is the only question
     * anyone actually has before pressing the button.
     */
    subject: "application" | "happyAgent";
    /** Human-readable identity of the incoming version or build. */
    version?: string;
}

function versionLabel(version: string | undefined): string {
    if (!version) return "New version";
    return /^\d/u.test(version) ? `v${version}` : version;
}

/**
 * What survives the update. The answer is "everything" either way, so it is one
 * short line: the reader is deciding whether to press a button, and what is new
 * already sits above it. Only the reason differs — Happy's own update takes the window
 * away while the agents carry on without it, and an agent's update hands its
 * running sessions over rather than dropping them.
 */
function assurance(subject: SidebarUpdateActionProps["subject"]): string {
    return subject === "happyAgent"
        ? "Running agents keep working."
        : "Agents keep working during the update.";
}

/**
 * SidebarUpdateAction — the standing sign that an update is ready to apply. The
 * footer keeps one slot for it: a stock icon Button in the `default` variant,
 * the only filled control in a row of ghost ones, so news is legible at a glance
 * without being read. The version, its state, and the action that applies it
 * live in the stock Popover it opens above itself (the popover docs' header
 * example). Downloads stay in Settings until ready.
 *
 * A sentence in the footer was the wrong size for this: "Install · Happy Agent
 * v0.3.10" is either truncated or wider than the navigation it sits under, and
 * it spends the row on text nobody reads twice. The mark is either there or it
 * is not; the words appear when the reader asks for them.
 *
 * A Happy Agent update may carry notes: the bullets of every release since the
 * installed one, above the update in the same popover, Features and Fixes as
 * stock Tabs and the people thanked as a stock Collapsible.
 */
export function SidebarUpdateAction(props: SidebarUpdateActionProps) {
    const [open, setOpen] = useState(props.defaultOpen ?? false);
    const notes = props.subject === "happyAgent" ? props.notes : undefined;
    const version = versionLabel(props.version);
    // The name comes first wherever there is one, because "Install · v0.4.2" in
    // a corner of the window does not say what is being installed. Happy's own
    // update is the exception: the window it is named after is the thing the
    // reader is looking at.
    const subject = props.subject === "happyAgent" ? `Hermit Agent ${version}` : version;
    const actionLabel =
        props.action === "refresh" ? "Refresh" : props.action === "install" ? "Install" : "Restart";
    const ready = props.status === "downloaded" && props.onAction !== undefined;
    const state =
        props.status === "downloaded"
            ? `Ready to ${actionLabel.toLowerCase()}`
            : props.status === "downloading"
              ? (props.detail ?? "Downloading")
              : "Available to download";
    // The trigger is a glyph, so its own name has to carry everything the row
    // used to say out loud.
    const triggerLabel = ready ? `${actionLabel} ${subject}` : `${subject} — ${state}`;

    if (props.status !== "downloaded") return null;

    return (
        <span
            className="flex shrink-0"
            data-happy-desktop-ui="sidebar-update-action"
            data-open={open ? "" : undefined}
            data-status={props.status}
        >
            <Popover onOpenChange={setOpen} open={open}>
                <PopoverTrigger
                    render={
                        <Button
                            aria-label={triggerLabel}
                            data-happy-desktop-ui="sidebar-update-action-trigger"
                            size="icon-sm"
                            title={triggerLabel}
                        />
                    }
                >
                    <CircleArrowUpIcon />
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    aria-label="Update"
                    data-happy-desktop-ui="sidebar-update-action-panel"
                    side="top"
                >
                    {notes ? (
                        <>
                            <UpdateNotes
                                contributorsOpen={props.defaultContributorsOpen ?? false}
                                notes={notes}
                            />
                            <Separator />
                        </>
                    ) : null}
                    <PopoverHeader>
                        <PopoverTitle
                            data-happy-desktop-ui="sidebar-update-action-subject"
                            title={subject}
                        >
                            {subject}
                        </PopoverTitle>
                        <PopoverDescription data-happy-desktop-ui="sidebar-update-action-state">
                            {state}
                        </PopoverDescription>
                    </PopoverHeader>
                    <p
                        className="text-xs text-muted-foreground"
                        data-happy-desktop-ui="sidebar-update-action-assurance"
                    >
                        {assurance(props.subject)}
                    </p>
                    {ready ? (
                        <Button
                            className="w-full"
                            onClick={() => {
                                setOpen(false);
                                props.onAction?.();
                            }}
                            size="sm"
                        >
                            {actionLabel}
                        </Button>
                    ) : null}
                </PopoverContent>
            </Popover>
            {/* The mark says only that there is news; the words that changed are
                spoken here, where a state change is announced whether or not the
                panel is open. */}
            <span aria-live="polite" className="sr-only" role="status">
                {`${subject} — ${state}`}
            </span>
        </span>
    );
}

function releasesLabel(count: number): string {
    return count === 1 ? "1 release" : `${count} releases`;
}

/** An inline link in running text, as the typography docs draw one. */
const INLINE_LINK = "font-medium text-primary underline underline-offset-4";

/**
 * The notes above the update. Features and Fixes share one list slot behind two
 * stock Tabs, Features first. When one kind is empty there is nothing to switch
 * to, so the other is named as a plain label instead of a lone tab.
 */
function UpdateNotes(props: {
    readonly contributorsOpen: boolean;
    readonly notes: SidebarUpdateNotes;
}) {
    const { notes } = props;
    const [tab, setTab] = useState<"features" | "fixes">(
        notes.kind === "list" && notes.features.total === 0 ? "fixes" : "features",
    );
    const selectedTab =
        notes.kind === "list" && notes[tab].total === 0
            ? tab === "features"
                ? "fixes"
                : "features"
            : tab;
    const range = `${notes.from} → ${notes.to}`;
    return (
        <div className="flex flex-col gap-2" data-happy-desktop-ui="sidebar-update-action-notes">
            <div className="flex items-baseline justify-between gap-2">
                <span className="shrink-0 font-medium">{"What's new"}</span>
                <span className="truncate text-xs text-muted-foreground" title={range}>
                    {range}
                </span>
            </div>
            {notes.kind === "list" ? (
                <>
                    {notes.features.total > 0 && notes.fixes.total > 0 ? (
                        <Tabs
                            onValueChange={(value: unknown) => {
                                if (value === "features" || value === "fixes") setTab(value);
                            }}
                            value={selectedTab}
                        >
                            <TabsList aria-label="Kind of change" className="w-full">
                                <TabsTrigger value="features">
                                    Features
                                    <Badge variant="secondary">{notes.features.total}</Badge>
                                </TabsTrigger>
                                <TabsTrigger value="fixes">
                                    Fixes
                                    <Badge variant="secondary">{notes.fixes.total}</Badge>
                                </TabsTrigger>
                            </TabsList>
                            <TabsContent value="features">
                                <NotesList
                                    changelogUrl={notes.changelogUrl}
                                    list={notes.features}
                                />
                            </TabsContent>
                            <TabsContent value="fixes">
                                <NotesList changelogUrl={notes.changelogUrl} list={notes.fixes} />
                            </TabsContent>
                        </Tabs>
                    ) : (
                        <>
                            <span className="flex items-center gap-1.5 text-xs font-medium">
                                {selectedTab === "features" ? "Features" : "Fixes"}
                                <Badge variant="secondary">{notes[selectedTab].total}</Badge>
                            </span>
                            <NotesList
                                changelogUrl={notes.changelogUrl}
                                list={notes[selectedTab]}
                            />
                        </>
                    )}
                    {notes.contributors ? (
                        <NotesContributors
                            contributors={notes.contributors}
                            defaultOpen={props.contributorsOpen}
                        />
                    ) : null}
                </>
            ) : (
                <div className="flex flex-col gap-1 text-xs">
                    <span className="font-medium">
                        {"We've shipped a ton since you last updated."}
                    </span>
                    <span className="text-muted-foreground">
                        {`That's ${releasesLabel(notes.releaseCount)}. Too much to list here :D`}
                    </span>
                    <a
                        className={INLINE_LINK}
                        href={notes.changelogUrl}
                        rel="noreferrer"
                        target="_blank"
                    >
                        Read the changelog ↗
                    </a>
                </div>
            )}
        </div>
    );
}

/** How many faces the closed row stacks before the count says the rest. */
const CONTRIBUTOR_FACES = 4;

/**
 * The people whose reports or changes went into the update, as the collapsible
 * docs' example lays out a summary row and its details: closed, one quiet row
 * of stacked faces (a stock AvatarGroup) and a count; opened, each person with
 * what they are credited for, every name and reference a link to GitHub. Like
 * the notes, it exists only while the popover is open, so avatars are asked of
 * GitHub only when someone looks.
 */
function NotesContributors(props: {
    readonly contributors: SidebarUpdateContributors;
    readonly defaultOpen: boolean;
}) {
    const { contributors } = props;
    const rest = contributors.total - contributors.items.length;
    return (
        <Collapsible
            className="flex flex-col gap-2"
            data-happy-desktop-ui="sidebar-update-action-contributors"
            defaultOpen={props.defaultOpen}
        >
            <div className="flex items-center gap-2">
                <AvatarGroup aria-hidden="true">
                    {contributors.items.slice(0, CONTRIBUTOR_FACES).map((person) => (
                        <Avatar key={person.login} size="sm">
                            <AvatarImage alt="" src={person.avatarUrl} />
                            <AvatarFallback>
                                {person.login.slice(0, 1).toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                    ))}
                </AvatarGroup>
                <span className="min-w-0 flex-1 truncate text-xs font-medium">
                    Hermit contributors
                </span>
                <Badge variant="secondary">{contributors.total}</Badge>
                <CollapsibleTrigger
                    render={
                        <Button aria-label="Show contributors" size="icon-xs" variant="ghost" />
                    }
                >
                    <ChevronsUpDownIcon />
                </CollapsibleTrigger>
            </div>
            <CollapsibleContent className="flex flex-col gap-2">
                <span className="text-xs text-muted-foreground">
                    Thanks to the people whose reports shaped this update.
                </span>
                <ItemGroup>
                    {contributors.items.map((person) => (
                        <Item key={person.login} size="xs">
                            <ItemMedia>
                                <Avatar size="sm">
                                    <AvatarImage alt="" src={person.avatarUrl} />
                                    <AvatarFallback>
                                        {person.login.slice(0, 1).toUpperCase()}
                                    </AvatarFallback>
                                </Avatar>
                            </ItemMedia>
                            <ItemContent className="min-w-0">
                                <ItemTitle className="w-full">
                                    <a
                                        className={`${INLINE_LINK} truncate`}
                                        href={person.profileUrl}
                                        rel="noreferrer"
                                        target="_blank"
                                        title={`@${person.login}`}
                                    >
                                        {`@${person.login}`}
                                    </a>
                                </ItemTitle>
                            </ItemContent>
                            <ItemActions className="shrink-0">
                                {person.references.map((reference) => (
                                    <a
                                        className="text-xs text-muted-foreground underline-offset-4 hover:underline"
                                        href={reference.url}
                                        key={reference.url}
                                        rel="noreferrer"
                                        target="_blank"
                                    >
                                        {reference.label}
                                    </a>
                                ))}
                            </ItemActions>
                        </Item>
                    ))}
                </ItemGroup>
                {rest > 0 ? (
                    <span className="text-xs text-muted-foreground">{`+${rest} more`}</span>
                ) : null}
            </CollapsibleContent>
        </Collapsible>
    );
}

function NotesList(props: {
    readonly changelogUrl: string;
    readonly list: SidebarUpdateNotesList;
}) {
    const rest = props.list.total - props.list.items.length;
    return (
        <div className="flex flex-col gap-1.5">
            <ul className="flex flex-col gap-0.5">
                {props.list.items.map((item) => (
                    <li
                        className="truncate py-0.5 text-xs leading-normal text-muted-foreground"
                        key={item}
                        title={item}
                    >
                        {item}
                    </li>
                ))}
            </ul>
            {rest > 0 ? (
                <span className="text-xs text-muted-foreground">
                    {`+${rest} more · `}
                    <a
                        className={INLINE_LINK}
                        href={props.changelogUrl}
                        rel="noreferrer"
                        target="_blank"
                    >
                        Changelog ↗
                    </a>
                </span>
            ) : null}
        </div>
    );
}
