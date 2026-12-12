import { useState, type CSSProperties } from "react";
import { BracesIcon, CopyIcon, GitBranchIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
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
import { LivePerformanceIndicator, type LivePerformanceStore } from "./LivePerformanceIndicator";
import { cn } from "./lib/utils";

export type DevBuildMenuProps = {
    /** Branch the development window was built from. */
    branch: string;
    className?: string;
    /** Worktree label used when Git reports a detached HEAD. */
    label?: string;
    /** Opens the development Blueprint workbench. */
    onBlueprintOpen?: () => void;
    /** Copies the checkout path associated with this development window. */
    onCopyPath?: () => void;
    /** Live renderer diagnostics shown only while the development menu is open. */
    performance?: LivePerformanceStore;
    /** Full checkout path, shown as a tooltip on the trigger and menu row. */
    path?: string;
    style?: CSSProperties;
};

function branchLabel(branch: string, label: string | undefined): string {
    return branch === "HEAD" ? (label ?? branch) : branch;
}

/**
 * C-177 DevBuildMenu — the development-only identity and workbench trigger,
 * on shadcn's Popover: a ghost Button with the braces glyph and the branch in
 * the sidebar footer opens, upward, a PopoverHeader (Development, the branch)
 * over Items for Open Blueprint and Copy worktree path and the live renderer
 * Table. Once opened it stays put until the trigger is pressed again or Escape
 * closes it; a press elsewhere leaves it open, and an action closes it.
 */
export function DevBuildMenu(props: DevBuildMenuProps) {
    const [open, setOpen] = useState(false);
    const name = branchLabel(props.branch, props.label);
    return (
        <div
            className={cn("relative flex min-w-0 flex-auto", props.className)}
            data-happy-desktop-ui="dev-build-menu"
            data-open={open ? "" : undefined}
            style={props.style}
        >
            <Popover
                onOpenChange={(next, details) => {
                    // Sticky: only the trigger, Escape, or an action closes it.
                    if (!next && details.reason === "outside-press") return;
                    setOpen(next);
                }}
                open={open}
            >
                <PopoverTrigger
                    render={
                        <Button
                            aria-label={`Development build: ${name}`}
                            className="max-w-full min-w-0"
                            data-happy-desktop-ui="dev-build-menu-trigger"
                            size="sm"
                            title={props.path ?? name}
                            variant="ghost"
                        />
                    }
                >
                    <BracesIcon />
                    <span className="truncate" data-happy-desktop-ui="dev-build-menu-trigger-label">
                        {name}
                    </span>
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    aria-label="Development panel"
                    data-happy-desktop-ui="dev-build-menu-popover"
                    side="top"
                >
                    <PopoverHeader>
                        <PopoverTitle>Development</PopoverTitle>
                        <PopoverDescription
                            data-happy-desktop-ui="dev-build-menu-branch"
                            title={name}
                        >
                            <span className="flex min-w-0 items-center gap-1.5">
                                <GitBranchIcon className="size-3.5 shrink-0" />
                                <span className="truncate">{name}</span>
                            </span>
                        </PopoverDescription>
                    </PopoverHeader>
                    {props.onBlueprintOpen || props.onCopyPath ? (
                        <ItemGroup>
                            {props.onBlueprintOpen ? (
                                <Item size="sm">
                                    <ItemMedia variant="icon">
                                        <BracesIcon />
                                    </ItemMedia>
                                    <ItemContent>
                                        <ItemTitle>Blueprint</ItemTitle>
                                        <ItemDescription>Component workbench</ItemDescription>
                                    </ItemContent>
                                    <ItemActions>
                                        <Button
                                            data-happy-desktop-ui="dev-build-menu-blueprint"
                                            onClick={() => {
                                                props.onBlueprintOpen?.();
                                                setOpen(false);
                                            }}
                                            size="sm"
                                            variant="outline"
                                        >
                                            Open
                                        </Button>
                                    </ItemActions>
                                </Item>
                            ) : null}
                            {props.onCopyPath ? (
                                <Item size="sm">
                                    <ItemMedia variant="icon">
                                        <CopyIcon />
                                    </ItemMedia>
                                    <ItemContent className="min-w-0">
                                        <ItemTitle>Worktree path</ItemTitle>
                                        {props.path ? (
                                            <ItemDescription title={props.path}>
                                                {/* One line: a path is read by its
                                                    start, never wrapped mid-name. */}
                                                <span className="block truncate">{props.path}</span>
                                            </ItemDescription>
                                        ) : null}
                                    </ItemContent>
                                    <ItemActions>
                                        <Button
                                            aria-label="Copy worktree path"
                                            data-happy-desktop-ui="dev-build-menu-copy-path"
                                            onClick={() => {
                                                props.onCopyPath?.();
                                                setOpen(false);
                                            }}
                                            size="sm"
                                            variant="outline"
                                        >
                                            Copy
                                        </Button>
                                    </ItemActions>
                                </Item>
                            ) : null}
                        </ItemGroup>
                    ) : null}
                    {props.performance ? (
                        <>
                            <Separator data-happy-desktop-ui="dev-build-menu-performance-separator" />
                            <div data-happy-desktop-ui="dev-build-menu-performance">
                                <LivePerformanceIndicator store={props.performance} />
                            </div>
                        </>
                    ) : null}
                </PopoverContent>
            </Popover>
        </div>
    );
}
