import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type HTMLAttributes } from "react";
import { CheckIcon, ChevronDownIcon, CircleCheckIcon, CircleXIcon, ShieldIcon } from "lucide-react";
import { Avatar, type ToneName } from "./Avatar";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./components/ui/collapsible";
import { cn } from "./lib/utils";
export type ApprovalResolution = "approved" | "denied" | "pending";
export type ApprovalRequest = {
    /** Mono action line, e.g. "edit config/releases/onboarding.json". */
    action: string;
    agent: string;
    impact: string;
    initials: string;
    reason: string;
    resources: string[];
    title: string;
    tone?: ToneName;
    typeLabel: string;
};
export type ApprovalCardProps = Omit<HTMLAttributes<HTMLElement>, "style"> & {
    /** Keeps a pending decision visible but prevents duplicate or unauthorized decisions. */
    decisionDisabled?: boolean;
    expanded: boolean;
    onExpandedChange: (expanded: boolean) => void;
    onResolutionChange: (resolution: ApprovalResolution) => void;
    request: ApprovalRequest;
    resolution: ApprovalResolution;
    style?: CSSProperties;
};

/*
 * Geometry the transcript's row model (`conversationRowHeight.ts`) lays the
 * card out with, read off the stock parts: a `size="sm"` Card spaces its
 * sections by `--card-spacing` (12px) and pads 12px above its header; its
 * footer is a 1px rule over 12px either side of a `sm` Button. The header is a
 * grid whose CardAction column takes the type Badge and a `gap-1`.
 */
/** The card's 12px above its header and between header, content and footer. */
export const APPROVAL_CARD_SECTION_GAP = 12;
/** The action line: one `xs` Button's 24px beside the truncating action. */
export const APPROVAL_CARD_ACTION_ROW = 24;
/** CardFooter: its 1px rule, 12px either side, and a 28px `sm` Button. */
export const APPROVAL_CARD_FOOTER = 1 + 2 * 12 + 28;
/** CardTitle at the small size: 14px, `leading-snug`. */
export const APPROVAL_CARD_TITLE_LINE = 14 * 1.375;
/** CardDescription: 14px on its 20px line. */
export const APPROVAL_CARD_REASON_LINE = 20;
/** CardHeader's `gap-1` between title and description, and before CardAction. */
export const APPROVAL_CARD_HEADER_GAP = 4;
/** The type Badge beyond its label: border, `pl-1.5`, the 12px glyph, `gap-1`, `pr-2`. */
export const APPROVAL_CARD_BADGE_CHROME = 2 + 6 + 12 + 4 + 8;
/** Details: `mt-3`, a 20px Impact line, `gap-y-2`, and a 20px Resources line. */
export const APPROVAL_CARD_DETAILS = 12 + 20 + 8 + 20;
/** The card's widest; `max-w-[680px]` below. */
export const APPROVAL_CARD_MAX_WIDTH = 680;

/**
 * Approval gate posted by an agent before a guarded change, as a stock Card:
 * the header names the change and why, with the request's type as a Badge;
 * the content holds the action line and, behind the Details trigger of a
 * stock Collapsible, its impact and resources; the footer holds Approve and
 * Request changes, or the recorded decision, beside the agent who asked.
 */
export function ApprovalCard(props: ApprovalCardProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "decisionDisabled",
        "expanded",
        "onExpandedChange",
        "onResolutionChange",
        "request",
        "resolution",
        "style",
    ]);
    const approved = local.resolution === "approved";
    const pending = local.resolution === "pending";
    return (
        <Card
            {...rest}
            className={cn(
                // In a transcript the frame holds the agent's text column like
                // every other row: it stands out from the column by the chat
                // frame outset, and the small card's 12px spacing puts its
                // content back on the column.
                "w-full max-w-[680px] in-[.happy-message-list]:mr-[52px] in-[.happy-message-list]:ml-[18px] in-[.happy-message-list]:w-auto",
                local.className,
            )}
            data-expanded={local.expanded ? "" : undefined}
            data-happy-desktop-ui="approval-card"
            data-resolution={local.resolution}
            size="sm"
            style={local.style}
        >
            <CardHeader data-happy-desktop-ui="approval-card-header">
                <CardTitle data-happy-desktop-ui="approval-card-title">
                    {local.request.title}
                </CardTitle>
                <CardDescription data-happy-desktop-ui="approval-card-reason">
                    {local.request.reason}
                </CardDescription>
                <CardAction>
                    <Badge data-happy-desktop-ui="approval-card-type" variant="outline">
                        <ShieldIcon data-icon="inline-start" />
                        {local.request.typeLabel}
                    </Badge>
                </CardAction>
            </CardHeader>
            <CardContent data-happy-desktop-ui="approval-card-body">
                <Collapsible
                    onOpenChange={(open) => local.onExpandedChange(open)}
                    open={local.expanded}
                >
                    <div className="flex h-6 min-w-0 items-center gap-2">
                        <code
                            className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground"
                            data-happy-desktop-ui="approval-card-action"
                        >
                            {local.request.action}
                        </code>
                        <CollapsibleTrigger
                            data-happy-desktop-ui="approval-card-toggle"
                            render={<Button size="xs" variant="ghost" />}
                        >
                            Details
                            <ChevronDownIcon
                                className={cn(
                                    "transition-transform",
                                    local.expanded ? "rotate-180" : undefined,
                                )}
                                data-icon="inline-end"
                            />
                        </CollapsibleTrigger>
                    </div>
                    <CollapsibleContent data-happy-desktop-ui="approval-card-details">
                        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2">
                            <dt className="text-muted-foreground">Impact</dt>
                            <dd className="truncate" data-happy-desktop-ui="approval-card-impact">
                                {local.request.impact}
                            </dd>
                            <dt className="text-muted-foreground">Resources</dt>
                            <dd
                                className="flex min-w-0 gap-1 overflow-hidden"
                                data-happy-desktop-ui="approval-card-resources"
                            >
                                {local.request.resources.map((resource) => (
                                    <Badge key={resource} variant="secondary">
                                        {resource}
                                    </Badge>
                                ))}
                            </dd>
                        </dl>
                    </CollapsibleContent>
                </Collapsible>
            </CardContent>
            <CardFooter className="gap-2" data-happy-desktop-ui="approval-card-footer">
                {pending ? (
                    <>
                        <Button
                            data-action="approve"
                            disabled={local.decisionDisabled}
                            onClick={() => local.onResolutionChange("approved")}
                            size="sm"
                        >
                            <CheckIcon data-icon="inline-start" />
                            Approve
                        </Button>
                        <Button
                            data-action="deny"
                            disabled={local.decisionDisabled}
                            onClick={() => local.onResolutionChange("denied")}
                            size="sm"
                            variant="outline"
                        >
                            Request changes
                        </Button>
                    </>
                ) : (
                    <span
                        className="flex min-w-0 items-center gap-2 text-muted-foreground"
                        data-happy-desktop-ui="approval-card-state"
                    >
                        {approved ? (
                            <CircleCheckIcon aria-hidden="true" className="size-4 shrink-0" />
                        ) : (
                            <CircleXIcon aria-hidden="true" className="size-4 shrink-0" />
                        )}
                        <span
                            className="truncate"
                            data-happy-desktop-ui="approval-card-state-label"
                        >
                            {approved
                                ? `Approved — ${local.request.agent} can proceed`
                                : `Denied — ${local.request.agent} will hold this change`}
                        </span>
                    </span>
                )}
                <span
                    className="ml-auto flex min-w-0 shrink items-center gap-2 text-muted-foreground"
                    data-happy-desktop-ui="approval-card-agent"
                >
                    <Avatar initials={local.request.initials} size="xs" type="agent" />
                    <span className="truncate" data-happy-desktop-ui="approval-card-agent-name">
                        {local.request.agent}
                    </span>
                </span>
            </CardFooter>
        </Card>
    );
}
