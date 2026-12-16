import type { ReactNode } from "react";
import { ChevronRightIcon, FolderIcon } from "lucide-react";
import { Avatar } from "./Avatar";
import { ChangeStats } from "./ChangeStats";
import { Button } from "./components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "./components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./components/ui/collapsible";
import { Separator } from "./components/ui/separator";
import { Spinner } from "./components/ui/spinner";
import { compactCount } from "./countText";
import { Icon, type IconName } from "./Icon";
import { MenuButton } from "./MenuButton";
import { ScrollArea } from "./Scrollbar";

/** What fills a row's 20px leading lane. */
export type WorkFloatyMark =
    | { readonly type: "folder" }
    /** A project, by its own picture where it has one, as a sidebar row shows it. */
    | {
          readonly type: "project";
          readonly label: string;
          readonly initials: string;
          readonly imageUrl?: string;
          /** A glyph in place of initials or a placeholder: the home project's house. */
          readonly icon?: IconName;
          /** The project's id, whose live placeholder it wears without a picture (`Avatar`). */
          readonly placeholderSeed?: string;
      }
    | { readonly type: "icon"; readonly icon: IconName };

/** What ends a row, in the card's one right-aligned column. */
export type WorkFloatyTrailing =
    | { readonly type: "changes"; readonly added: number; readonly deleted: number }
    | { readonly type: "working"; readonly label: string }
    | { readonly type: "tokens"; readonly count: number };

export interface WorkFloatyRow {
    readonly id: string;
    readonly label: string;
    readonly mark: WorkFloatyMark;
    readonly trailing?: WorkFloatyTrailing;
}

export interface WorkFloatyProps {
    readonly open: boolean;
    readonly title?: string;
    readonly onClose?: () => void;
    /** The project's pinned commands, composed by the owner. */
    readonly shortcuts?: ReactNode;
    /** The places the work changed files: its own folder or checkout first, then each other one. */
    readonly changes: readonly WorkFloatyRow[];
    readonly artifacts: readonly WorkFloatyRow[];
    readonly agents: readonly WorkFloatyRow[];
    /** Finished agents and older artifacts, listed muted under History. */
    readonly history: readonly WorkFloatyRow[];
    readonly historyExpanded: boolean;
    readonly onHistoryExpandedChange: (expanded: boolean) => void;
    /** The row whose tab is the one the pane beside it is showing. */
    readonly selectedId?: string;
    readonly onRowOpen: (id: string) => void;
    /**
     * `overlay` floats the card over the top-right corner of the nearest
     * positioned content without changing the transcript or composer's width.
     */
    readonly placement?: "inline" | "overlay";
}

/**
 * C-299 Work summary — project context, changes, pinned commands and live
 * outputs in a compact card at the content's upper-right corner: a stock Card
 * size="sm" laid out as collapsible-example's "File Tree" card — ghost Button
 * rows (the one whose tab is showing is secondary), a Separator between
 * groups, and a Collapsible for History with a turning chevron.
 */
export function WorkFloaty(props: WorkFloatyProps) {
    const working = props.agents.length > 0 || props.history.length > 0;
    if (!props.open) return null;
    const row = (item: WorkFloatyRow, muted: boolean) => (
        <Button
            className="w-full"
            data-active={item.id === props.selectedId ? "" : undefined}
            data-happy-desktop-ui="work-floaty-row"
            data-muted={muted ? "" : undefined}
            key={item.id}
            onClick={() => props.onRowOpen(item.id)}
            size="sm"
            variant={item.id === props.selectedId ? "secondary" : "ghost"}
        >
            <span
                className={[
                    "flex size-5 flex-none items-center justify-center text-muted-foreground",
                    muted ? "opacity-60" : "",
                ].join(" ")}
                data-happy-desktop-ui="work-floaty-mark"
            >
                {item.mark.type === "folder" ? (
                    <FolderIcon />
                ) : item.mark.type === "project" ? (
                    <span aria-label={item.mark.label} role="img">
                        <Avatar
                            icon={item.mark.icon}
                            imageUrl={item.mark.imageUrl}
                            initials={item.mark.initials}
                            placeholderSeed={item.mark.placeholderSeed}
                            size="xs"
                            type="agent"
                        />
                    </span>
                ) : (
                    <Icon name={item.mark.icon} />
                )}
            </span>
            <span
                className={["min-w-0 flex-1 truncate text-left", muted ? "opacity-60" : ""].join(
                    " ",
                )}
                data-happy-desktop-ui="work-floaty-label"
            >
                {item.label}
            </span>
            {item.trailing ? (
                <span
                    className="flex flex-none items-center justify-end tabular-nums"
                    data-happy-desktop-ui="work-floaty-trailing"
                >
                    {item.trailing.type === "changes" ? (
                        <ChangeStats added={item.trailing.added} deleted={item.trailing.deleted} />
                    ) : item.trailing.type === "working" ? (
                        <Spinner aria-label={item.trailing.label} />
                    ) : (
                        <span className="font-mono text-xs text-muted-foreground">
                            {compactCount(item.trailing.count)}
                        </span>
                    )}
                </span>
            ) : null}
        </Button>
    );
    const heading = (text: string) => (
        <p className="px-2.5 pt-1 text-xs font-medium text-muted-foreground">{text}</p>
    );
    return (
        <aside
            aria-label="Summary"
            className={[
                "w-80 max-w-[calc(100%-24px)] flex-none self-start",
                props.placement === "overlay" ? "absolute top-2 right-3 z-3" : "",
            ].join(" ")}
            data-happy-desktop-ui="work-floaty"
            data-placement={props.placement ?? "inline"}
        >
            <Card size="sm">
                <CardHeader>
                    <CardTitle>
                        <span className="block truncate" title={props.title}>
                            {props.title ?? "Summary"}
                        </span>
                    </CardTitle>
                    {props.onClose ? (
                        <CardAction>
                            <MenuButton
                                align="end"
                                icon="more"
                                items={[
                                    {
                                        kind: "item",
                                        id: "hide",
                                        label: "Hide summary",
                                        icon: "close",
                                    },
                                ]}
                                label="Summary options"
                                onSelect={props.onClose}
                                overlay
                                size="small"
                                variant="ghost"
                            />
                        </CardAction>
                    ) : null}
                </CardHeader>
                <CardContent>
                    {/* It grows downward with its rows up to its cap, then
                        scrolls inside, so nothing over the transcript moves. */}
                    <ScrollArea className="max-h-[min(28rem,50vh)]">
                        <div className="flex flex-col gap-2">
                            {props.changes.length > 0 ? (
                                <div className="flex flex-col gap-0.5">
                                    {props.changes.map((item) => row(item, false))}
                                </div>
                            ) : null}
                            {props.shortcuts ? (
                                <>
                                    <Separator />
                                    <div className="flex flex-col gap-0.5">{props.shortcuts}</div>
                                </>
                            ) : null}
                            {props.artifacts.length > 0 ? (
                                <>
                                    <Separator />
                                    <div className="flex flex-col gap-0.5">
                                        {heading("Artifacts")}
                                        {props.artifacts.map((item) => row(item, false))}
                                    </div>
                                </>
                            ) : null}
                            {working ? (
                                <>
                                    <Separator />
                                    <div className="flex flex-col gap-0.5">
                                        {heading("Agents")}
                                        {props.agents.map((item) => row(item, false))}
                                        {props.history.length > 0 ? (
                                            <Collapsible
                                                onOpenChange={props.onHistoryExpandedChange}
                                                open={props.historyExpanded}
                                            >
                                                <CollapsibleTrigger
                                                    data-happy-desktop-ui="work-floaty-history"
                                                    render={
                                                        <Button
                                                            className="w-full"
                                                            size="sm"
                                                            variant="ghost"
                                                        />
                                                    }
                                                >
                                                    <span className="size-5 flex-none" />
                                                    <span className="min-w-0 flex-1 truncate text-left">
                                                        History
                                                    </span>
                                                    <ChevronRightIcon className="transition-transform group-data-panel-open/button:rotate-90" />
                                                </CollapsibleTrigger>
                                                <CollapsibleContent>
                                                    <div className="flex flex-col gap-0.5">
                                                        {props.history.map((item) =>
                                                            row(item, true),
                                                        )}
                                                    </div>
                                                </CollapsibleContent>
                                            </Collapsible>
                                        ) : null}
                                    </div>
                                </>
                            ) : null}
                        </div>
                    </ScrollArea>
                </CardContent>
            </Card>
        </aside>
    );
}
