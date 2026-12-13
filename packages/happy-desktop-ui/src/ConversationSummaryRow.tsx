import { useState } from "react";
import { ChevronRightIcon, ListIcon, MessageSquareIcon, TerminalIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./components/ui/collapsible";
import { cn } from "./lib/utils";
import { MarkdownDocument } from "./MarkdownDocument";
import { ScrollArea } from "./Scrollbar";

export type ConversationSummaryRowProps = {
    kind: "tools" | "handoff" | "batch";
    label: string;
    details: readonly string[];
    /** The complete supplied report behind this summary. */
    document?: string;
    expanded?: boolean;
    onExpandedChange?: (expanded: boolean) => void;
};

const KIND_ICON = {
    handoff: MessageSquareIcon,
    batch: ListIcon,
    tools: TerminalIcon,
} as const;

/**
 * One supplied plain-language summary; its source details stay one click away.
 * A stock Collapsible whose trigger is a ghost Button, as the collapsible
 * example's file tree draws a folder: the chevron turns as the details open
 * beneath it.
 */
export function ConversationSummaryRow(props: ConversationSummaryRowProps) {
    const [ownExpanded, setOwnExpanded] = useState(false);
    const expanded = props.expanded ?? ownExpanded;
    const batch = props.kind === "batch";
    const KindIcon = KIND_ICON[props.kind];
    /* The inset is a plain wrapper's; the stock Collapsible inside only lays
       its trigger over its content. */
    return (
        <div
            className={cn(
                "happy-conversation-summary flex flex-col",
                batch ? undefined : "py-1 pl-7",
            )}
            data-happy-desktop-ui="conversation-summary"
            data-kind={props.kind}
        >
            <Collapsible
                onOpenChange={(open) => {
                    setOwnExpanded(open);
                    props.onExpandedChange?.(open);
                }}
                open={expanded}
                render={<div className="flex flex-col" />}
            >
                <CollapsibleTrigger
                    render={
                        <Button
                            className="group max-w-full min-w-0 self-start"
                            size="sm"
                            variant="ghost"
                        />
                    }
                >
                    <ChevronRightIcon className="transition-transform group-data-panel-open:rotate-90" />
                    <KindIcon />
                    <span className="min-w-0 truncate" title={props.label}>
                        {props.label}
                    </span>
                </CollapsibleTrigger>
                <CollapsibleContent>
                    {props.details.length > 0 ? (
                        <ul
                            className={cn(
                                "flex flex-col gap-0.5 text-xs/5 text-muted-foreground",
                                batch ? "pr-2 pb-2 pl-[30px]" : "py-1 pr-4 pl-8",
                            )}
                        >
                            {props.details.map((detail) => (
                                <li key={detail}>{detail}</li>
                            ))}
                        </ul>
                    ) : null}
                    {props.document ? (
                        <ScrollArea className="flex max-h-[480px] min-h-0 min-w-0 pt-2 pr-4 pb-4 pl-9">
                            <MarkdownDocument flow="inline" text={props.document} />
                        </ScrollArea>
                    ) : null}
                </CollapsibleContent>
            </Collapsible>
        </div>
    );
}
