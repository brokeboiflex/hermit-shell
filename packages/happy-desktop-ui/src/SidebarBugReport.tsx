import { useState } from "react";
import { ArrowUpRightIcon, BugIcon } from "lucide-react";
import { Button, buttonVariants } from "./components/ui/button";
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "./components/ui/popover";
import { Spinner } from "./components/ui/spinner";
import { LottieScene } from "./LottieScene";

export type SidebarBugReportProps = {
    /**
     * Starts a new session with the bug-report template as its unsent first
     * message. Resolves once it is there; a rejection's message is shown on
     * the card.
     */
    readonly onReport: () => Promise<void>;
    /** Why no session can be started right now; the button is then disabled. */
    readonly reportUnavailable?: string;
    /**
     * A post on X addressed to the team, for the person to finish; absent
     * leaves the X link out. Hermit has no public channel, so it passes none.
     */
    readonly xPostUrl?: string;
    /** A Discord invite; absent leaves the Discord link out. */
    readonly discordUrl?: string;
    /** Opens one of the links above outside the app. */
    readonly onLinkOpen?: (url: string) => void;
    /** Opens the card on the first render, for blueprint fixtures. */
    readonly defaultOpen?: boolean;
};

/**
 * SidebarBugReport — a bug glyph in the footer, just before the theme menu,
 * and the stock Popover it opens above the footer (the popover docs' header
 * example: PopoverHeader with PopoverTitle and PopoverDescription, then the
 * action).
 *
 * The card is short on purpose: the crow, one button that starts a
 * troubleshooting session from the bug-report template — nothing is sent — and,
 * when the host gives them, links for reporting in public. The crow plays each
 * time the card opens, because the popover mounts its content on opening.
 */
export function SidebarBugReport(props: SidebarBugReportProps) {
    const [open, setOpen] = useState(props.defaultOpen ?? false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);

    // A link drawn as a button, the way the button docs' "As Link" example
    // does it: buttonVariants on a plain anchor, which keeps the link role.
    const link = (url: string, text: string) => (
        <a
            className={buttonVariants({ size: "sm", variant: "link" })}
            href={url}
            onClick={(event) => {
                event.preventDefault();
                props.onLinkOpen?.(url);
            }}
        >
            {text}
            <ArrowUpRightIcon data-icon="inline-end" />
        </a>
    );

    const note = error ?? props.reportUnavailable;
    return (
        <Popover
            onOpenChange={(next) => {
                if (next) setError(undefined);
                setOpen(next);
            }}
            open={open}
        >
            <PopoverTrigger
                render={
                    <Button
                        aria-label="Report a bug"
                        data-happy-desktop-ui="sidebar-bug-report"
                        data-open={open ? "" : undefined}
                        size="icon-sm"
                        title="Report a bug"
                        variant={open ? "secondary" : "ghost"}
                    />
                }
            >
                <BugIcon />
            </PopoverTrigger>
            <PopoverContent
                align="end"
                aria-label="Report a bug"
                data-happy-desktop-ui="sidebar-bug-report-panel"
                side="top"
            >
                <div className="flex items-center gap-3">
                    <span
                        aria-hidden="true"
                        className="flex size-14 shrink-0 items-center justify-center"
                    >
                        <LottieScene
                            name="crow-eating-worm"
                            replayLabel="Play the crow again"
                            size={56}
                        />
                    </span>
                    <PopoverHeader>
                        <PopoverTitle>Report a bug</PopoverTitle>
                        <PopoverDescription>And eat it too!</PopoverDescription>
                        <PopoverDescription>
                            Thank you for your time (and optionally tokens)
                        </PopoverDescription>
                    </PopoverHeader>
                </div>
                <Button
                    className="w-full"
                    disabled={props.reportUnavailable !== undefined || pending}
                    onClick={() => {
                        setPending(true);
                        setError(undefined);
                        props.onReport().then(
                            () => {
                                setPending(false);
                                setOpen(false);
                            },
                            (reason: unknown) => {
                                setPending(false);
                                setError(
                                    reason instanceof Error
                                        ? reason.message
                                        : "The draft could not be written.",
                                );
                            },
                        );
                    }}
                    size="sm"
                    variant="secondary"
                >
                    {pending ? <Spinner data-icon="inline-start" /> : null}
                    Troubleshoot
                </Button>
                {note === undefined ? null : (
                    <p
                        className="text-xs text-muted-foreground"
                        data-happy-desktop-ui="sidebar-bug-report-note"
                    >
                        {note}
                    </p>
                )}
                {props.xPostUrl === undefined && props.discordUrl === undefined ? null : (
                    <div className="flex flex-wrap items-center justify-center gap-x-2">
                        {props.xPostUrl === undefined ? null : link(props.xPostUrl, "@happy__eng")}
                        {props.discordUrl === undefined ? null : link(props.discordUrl, "Discord")}
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}
