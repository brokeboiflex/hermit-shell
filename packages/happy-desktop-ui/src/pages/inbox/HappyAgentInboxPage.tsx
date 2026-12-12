import type { CSSProperties, ReactNode } from "react";
import { CheckIcon, CircleAlertIcon, CircleCheckIcon, WifiOffIcon } from "lucide-react";
import type {
    HappyAgentInboxItem,
    HappyAgentInboxItemId,
    HappyAgentInboxSubmission,
    UserError,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "../../components/ui/card";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import { Composer } from "../../Composer";
import { EmptyState } from "../../EmptyState";
import {
    HappyAgentUserInputPrompt,
    type HappyAgentUserInputAnswerMap,
} from "../../HappyAgentUserInputPrompt";
import { cn } from "../../lib/utils";
import { renderMessageMarkdown } from "../../MessageMarkdown";
import { ScrollArea } from "../../Scrollbar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";

export interface HappyAgentInboxPageProps {
    /** Questions still waiting on an answer, oldest first. */
    pending: readonly HappyAgentInboxItem[];
    /** Questions already answered, most recently resolved first. */
    answered: readonly HappyAgentInboxItem[];
    /** True before the first feed arrives, so an empty queue is not claimed early. */
    loading?: boolean;
    /** The question feed itself failed; retained items stay readable beneath it. */
    error?: UserError;
    /** Why answers cannot currently be submitted. Drafts and selections remain local. */
    unavailable?: string;
    /** In-flight and failed answer submissions, by item. */
    submissions?: ReadonlyMap<HappyAgentInboxItemId, HappyAgentInboxSubmission>;
    onAnswer: (itemId: HappyAgentInboxItemId, answers: HappyAgentInboxAnswerMap) => void;
    /** Replies being written in the reader's own words, by item. */
    messages?: ReadonlyMap<HappyAgentInboxItemId, string>;
    /** Options ticked into a question but not yet submitted, by item. */
    selections?: ReadonlyMap<HappyAgentInboxItemId, Readonly<Record<string, readonly string[]>>>;
    /** Reports each tick to the owner that keeps the selections. */
    onSelectionChange?: (itemId: HappyAgentInboxItemId, answers: HappyAgentInboxAnswerMap) => void;
    /**
     * Records typing in one question's reply box. Supplied with
     * `onMessageSubmit`, it is what gives a question a written answer beside its
     * options — the way out when none of them is what should happen.
     */
    onMessageChange?: (itemId: HappyAgentInboxItemId, text: string) => void;
    /** Sends what was written as that question's answer. */
    onMessageSubmit?: (itemId: HappyAgentInboxItemId) => void;
    /** Opens the session that asked, for the context a question does not carry. */
    onOpenSession?: (item: HappyAgentInboxItem) => void;
    /** Names the project or worktree an item belongs to. */
    itemLocation?: (item: HappyAgentInboxItem) => string | undefined;
    /** Renders an item's age the way the rest of the surface renders time. */
    itemTime?: (item: HappyAgentInboxItem) => string | undefined;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

export type HappyAgentInboxAnswerMap = HappyAgentUserInputAnswerMap;

/**
 * HappyAgentInboxPage — the queue of questions a Happy Agent's agents are waiting on, answered
 * in place. Pending questions come first in the order they were asked, so
 * working top to bottom unblocks the agent that has waited longest; answered
 * questions stay below as a record of what was decided.
 *
 * A waiting question is one stock Card: the session that asked heads it and
 * the question it asked fills it, because the two are the same fact. An
 * answered one keeps no container at all — it is a record, not work, so it is
 * an Item with what was decided under it, and an ItemSeparator between it and
 * the next.
 *
 * Colour is spent only where it distinguishes: the success colour on a
 * settled question, and the destructive tone when a send failed.
 *
 * It renders exactly what it is handed and reports each answer upward. It holds
 * no queue of its own, so an answered question leaves only when the owner says
 * the Happy Agent resolved it.
 */
export function HappyAgentInboxPage(props: HappyAgentInboxPageProps) {
    const submissions = props.submissions;
    const pendingCount = props.pending.length;
    const answeredCount = props.answered.length;

    return (
        <div
            className={cn(
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            )}
            data-happy-desktop-ui="happy-agent-inbox"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-agent-inbox__header px-(--happy-content-inline)"
                subtitle={inboxSubtitle(pendingCount, answeredCount, props.loading)}
                title="Inbox"
            />
            <ScrollArea
                className="min-h-0 w-full flex-auto"
                data-happy-desktop-ui="happy-agent-inbox-scroll"
                viewportClassName="flex flex-col overflow-y-auto"
            >
                {/* A question is read, so it is read down the content column
                    every page of the main lane shares, centred in the lane:
                    moving here from a chat or the feed leaves the text where
                    it was. */}
                <div className="box-border flex w-full max-w-(--happy-content-measure) flex-[1_0_auto] flex-col gap-4 self-center px-(--happy-content-gutter) pt-2 pb-12">
                    {props.error ? (
                        <Alert variant="destructive">
                            <CircleAlertIcon />
                            <AlertTitle>Questions may be out of date</AlertTitle>
                            <AlertDescription>{props.error.message}</AlertDescription>
                        </Alert>
                    ) : null}
                    {props.unavailable ? (
                        <Alert role="status">
                            <WifiOffIcon />
                            <AlertTitle>Hermit Agent reconnecting</AlertTitle>
                            <AlertDescription>{props.unavailable}</AlertDescription>
                        </Alert>
                    ) : null}

                    {pendingCount === 0 && answeredCount === 0 ? (
                        <EmptyState
                            // Sparkles belong to the settled reading only. While
                            // the inbox is still being read nothing is known yet,
                            // and celebrating an emptiness that may not be there
                            // would be a lie told in gold; the snail says the
                            // honest thing instead, which is "still reading".
                            animation={props.loading ? "snail" : "sparkles"}
                            description={
                                props.loading
                                    ? "Reading what this Hermit Agent's agents are waiting on."
                                    : "When an agent needs a decision, it waits for you here."
                            }
                            icon={props.loading ? "clock" : "check-circle"}
                            title={props.loading ? "Loading inbox…" : "Nothing to decide"}
                        />
                    ) : null}

                    {pendingCount > 0 ? (
                        <SectionLabel
                            count={pendingCount}
                            label="Waiting"
                            testid="happy-agent-inbox-section-waiting"
                        />
                    ) : null}

                    {props.pending.map((item) => (
                        <InboxPendingItem
                            item={item}
                            key={item.id}
                            location={props.itemLocation?.(item)}
                            message={props.messages?.get(item.id) ?? ""}
                            onAnswer={props.onAnswer}
                            {...(props.onSelectionChange
                                ? { onSelectionChange: props.onSelectionChange }
                                : {})}
                            {...(props.selections?.get(item.id)
                                ? { selection: props.selections.get(item.id)! }
                                : {})}
                            {...(props.onMessageChange
                                ? { onMessageChange: props.onMessageChange }
                                : {})}
                            {...(props.onMessageSubmit
                                ? { onMessageSubmit: props.onMessageSubmit }
                                : {})}
                            {...(props.onOpenSession ? { onOpenSession: props.onOpenSession } : {})}
                            submission={submissions?.get(item.id)}
                            time={props.itemTime?.(item)}
                            {...(props.unavailable === undefined
                                ? {}
                                : { unavailable: props.unavailable })}
                        />
                    ))}

                    {/* Caught up is a state of the queue, not of the screen: the
                        record below still has to be reachable and is read down
                        the same left edge, so this is one Item in that column
                        rather than a centred block claiming the panel. */}
                    {pendingCount === 0 && answeredCount > 0 ? (
                        <Item data-happy-desktop-ui="happy-agent-inbox-caught-up" size="sm">
                            <ItemMedia variant="icon">
                                <CircleCheckIcon className="text-(--success)" />
                            </ItemMedia>
                            <ItemContent>
                                <ItemTitle>All caught up</ItemTitle>
                                <ItemDescription>
                                    Everything this Hermit Agent asked has an answer.
                                </ItemDescription>
                            </ItemContent>
                        </Item>
                    ) : null}

                    {answeredCount > 0 ? (
                        <SectionLabel
                            count={answeredCount}
                            label="Answered"
                            testid="happy-agent-inbox-section"
                        />
                    ) : null}

                    {answeredCount > 0 ? (
                        <ItemGroup data-happy-desktop-ui="happy-agent-inbox-records">
                            {props.answered.map((item, index) => (
                                <InboxAnsweredItem
                                    item={item}
                                    key={item.id}
                                    last={index === props.answered.length - 1}
                                    location={props.itemLocation?.(item)}
                                    {...(props.onOpenSession
                                        ? { onOpenSession: props.onOpenSession }
                                        : {})}
                                    time={props.itemTime?.(item)}
                                />
                            ))}
                        </ItemGroup>
                    ) : null}
                </div>
            </ScrollArea>
        </div>
    );
}

/**
 * The name of a run of items and how many are in it. The count belongs beside
 * the name rather than only in the header, because the two groups are read at
 * different points in a long queue.
 */
function SectionLabel(props: { count: number; label: string; testid: string }) {
    return (
        <h2
            className="m-0 flex items-center gap-2 px-3 pt-2 text-sm font-medium text-muted-foreground"
            data-happy-desktop-ui={props.testid}
        >
            {props.label}
            <Badge variant="secondary">{props.count}</Badge>
        </h2>
    );
}

function inboxSubtitle(pending: number, answered: number, loading?: boolean): string {
    if (loading) return "Loading…";
    if (pending === 0) return answered === 0 ? "No questions" : `All ${answered} answered`;
    return `${pending} waiting${answered > 0 ? ` · ${answered} answered` : ""}`;
}

interface InboxItemHeaderProps {
    item: HappyAgentInboxItem;
    location?: string;
    onOpenSession?: (item: HappyAgentInboxItem) => void;
    time?: string;
}

/** Where the question was asked, and when, said once in one muted line. */
function itemPlace(props: InboxItemHeaderProps): string {
    return [props.location, props.time].filter(Boolean).join(" · ");
}

/**
 * The asking session's own mark, the same one its tab wears, so a question
 * read here and the session it came from are the same thing at a glance
 * rather than two titles to match up.
 */
function SessionMark(props: { title: string }) {
    return (
        <Avatar
            aria-label={props.title}
            initials={props.title.slice(0, 1).toUpperCase()}
            size="xs"
            type="agent"
        />
    );
}

/** The way back to the conversation that asked. */
function OpenSession(props: InboxItemHeaderProps) {
    return props.onOpenSession ? (
        <Button
            data-action="open-session"
            onClick={() => props.onOpenSession?.(props.item)}
            size="sm"
            variant="outline"
        >
            Open session
        </Button>
    ) : null;
}

interface InboxPendingItemProps extends InboxItemHeaderProps {
    /** What has been written as this question's reply so far. */
    message: string;
    onAnswer: (itemId: HappyAgentInboxItemId, answers: HappyAgentInboxAnswerMap) => void;
    /** Options ticked into this question so far. */
    selection?: Readonly<Record<string, readonly string[]>>;
    onSelectionChange?: (itemId: HappyAgentInboxItemId, answers: HappyAgentInboxAnswerMap) => void;
    onMessageChange?: (itemId: HappyAgentInboxItemId, text: string) => void;
    onMessageSubmit?: (itemId: HappyAgentInboxItemId) => void;
    submission?: HappyAgentInboxSubmission;
    unavailable?: string;
}

/**
 * A waiting question: a stock Card headed by who asked, where from, and when,
 * with the way back to the conversation as its action, and the question and
 * the written reply as its content.
 */
function InboxPendingItem(props: InboxPendingItemProps) {
    const submission = props.submission;
    const onMessageChange = props.onMessageChange;
    const onMessageSubmit = props.onMessageSubmit;
    const title = props.item.sessionTitle ?? "Untitled session";
    const place = itemPlace(props);
    return (
        <Card
            data-happy-desktop-ui="happy-agent-inbox-item"
            data-item-id={props.item.id}
            data-status="pending"
            size="sm"
        >
            <CardHeader data-happy-desktop-ui="happy-agent-inbox-item-header">
                <CardTitle>
                    <span className="flex min-w-0 items-center gap-2">
                        <SessionMark title={title} />
                        <span className="min-w-0 truncate">{title}</span>
                    </span>
                </CardTitle>
                {place || submission?.type === "pending" ? (
                    <CardDescription>
                        {place}
                        {/* Spoken as well as shown: the answer leaves on its own
                            after the form is submitted, so someone who is not
                            watching this line still hears that the send is
                            under way. */}
                        {submission?.type === "pending" ? (
                            <span
                                className="font-medium"
                                data-happy-desktop-ui="happy-agent-inbox-item-status"
                                role="status"
                            >
                                {place ? " · " : ""}Sending…
                            </span>
                        ) : null}
                    </CardDescription>
                ) : null}
                {props.onOpenSession ? (
                    <CardAction>
                        <OpenSession {...props} />
                    </CardAction>
                ) : null}
            </CardHeader>
            <CardContent>
                <div className="flex flex-col gap-3">
                    <HappyAgentUserInputPrompt
                        {...(submission?.type === "failed" ? { error: submission.error } : {})}
                        onAnswer={(_requestId, answers) => props.onAnswer(props.item.id, answers)}
                        {...(props.onSelectionChange
                            ? {
                                  onSelectionChange: (
                                      _requestId: string,
                                      answers: HappyAgentInboxAnswerMap,
                                  ) => props.onSelectionChange?.(props.item.id, answers),
                              }
                            : {})}
                        pending={submission?.type === "pending"}
                        submitDisabled={props.unavailable !== undefined}
                        {...(props.unavailable === undefined
                            ? {}
                            : { submitDisabledReason: props.unavailable })}
                        {...(props.selection ? { selection: props.selection } : {})}
                        request={{
                            requestId: props.item.requestId,
                            ...(props.item.context === undefined
                                ? {}
                                : { context: props.item.context }),
                            questions: props.item.questions,
                        }}
                        variant="flat"
                    />
                    {/* The answer for when none of the options is the answer. It
                        is the chat's own input, minus every knob that configures
                        a session: there is no session being configured here,
                        only something to say back. */}
                    {onMessageChange && onMessageSubmit ? (
                        <Composer
                            className="w-full pt-1"
                            data-testid="happy-agent-inbox-reply"
                            onSend={() => onMessageSubmit(props.item.id)}
                            onValueChange={(value) => onMessageChange(props.item.id, value)}
                            pending={submission?.type === "pending"}
                            placeholder="Or say what to do instead…"
                            submitDisabled={props.unavailable !== undefined}
                            value={props.message}
                        />
                    ) : null}
                </div>
            </CardContent>
        </Card>
    );
}

/**
 * A settled question. There is nothing to do with it, so it is drawn as a
 * record rather than as a form: an Item for who asked, where and when, the
 * background it was asked against, and each question with what was decided
 * under it and a check that says the decision was made.
 */
function InboxAnsweredItem(props: InboxItemHeaderProps & { last: boolean }) {
    const title = props.item.sessionTitle ?? "Untitled session";
    const place = itemPlace(props);
    return (
        <>
            <div
                className="flex flex-col gap-1"
                data-happy-desktop-ui="happy-agent-inbox-item"
                data-item-id={props.item.id}
                data-status="answered"
                role="listitem"
            >
                <Item data-happy-desktop-ui="happy-agent-inbox-item-header" size="xs">
                    <ItemMedia>
                        <SessionMark title={title} />
                    </ItemMedia>
                    <ItemContent className="min-w-0">
                        <ItemTitle className="max-w-full">
                            <span className="min-w-0 truncate">{title}</span>
                        </ItemTitle>
                        {place ? <ItemDescription>{place}</ItemDescription> : null}
                    </ItemContent>
                    {props.onOpenSession ? (
                        <ItemActions>
                            <OpenSession {...props} />
                        </ItemActions>
                    ) : null}
                </Item>
                {/* The background the agent asked against stays with the record:
                    an answer reads only as well as the question it settled. */}
                {props.item.context ? (
                    <RecordIndent>
                        <div
                            className="happy-message__body--markdown min-w-0 text-base wrap-break-word"
                            data-happy-desktop-ui="happy-agent-inbox-context"
                        >
                            {renderMessageMarkdown(props.item.context)}
                        </div>
                    </RecordIndent>
                ) : null}
                <dl
                    className="m-0 flex flex-col gap-2"
                    data-happy-desktop-ui="happy-agent-inbox-answers"
                >
                    {props.item.questions.map((question) => {
                        const chosen = props.item.answers?.[question.id] ?? [];
                        return (
                            <div className="flex flex-col gap-0.5" key={question.id}>
                                <dt className="m-0 flex items-center gap-2 px-2.5 text-sm text-muted-foreground">
                                    {/* The mark hangs in the column the session's
                                        own avatar occupies, so the question and
                                        the decision under it keep the title's
                                        left edge whether or not anything was
                                        recorded. */}
                                    <span
                                        aria-hidden="true"
                                        className="flex w-6 flex-none items-center justify-center text-(--success)"
                                    >
                                        {chosen.length > 0 ? (
                                            <CheckIcon className="size-3.5" />
                                        ) : null}
                                    </span>
                                    <span className="min-w-0">{question.question}</span>
                                </dt>
                                <dd className="m-0 pl-[42px] text-sm font-medium">
                                    {chosen.length > 0 ? (
                                        chosen.join(", ")
                                    ) : (
                                        <span className="font-normal text-muted-foreground">
                                            No answer recorded
                                        </span>
                                    )}
                                </dd>
                            </div>
                        );
                    })}
                </dl>
            </div>
            {props.last ? null : <ItemSeparator />}
        </>
    );
}

/** What a record says under its head, starting where the session's title does. */
function RecordIndent(props: { children: ReactNode }) {
    return <div className="pl-[42px]">{props.children}</div>;
}
