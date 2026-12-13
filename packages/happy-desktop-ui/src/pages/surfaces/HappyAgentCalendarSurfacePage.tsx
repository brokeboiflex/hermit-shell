import type { CSSProperties } from "react";
import type {
    HappyAgentCalendarEventId,
    HappyAgentCalendarSnapshot,
    HappyAgentCalendarTiming,
    HappyAgentCalendarView,
} from "happy-desktop-state";
import { calendarDateAdd, calendarDateOf } from "happy-desktop-state";
import {
    CalendarXIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    TriangleAlertIcon,
    XIcon,
} from "lucide-react";
import { Alert, AlertAction, AlertDescription } from "../../components/ui/alert";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { ButtonGroup } from "../../components/ui/button-group";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover";
import { Separator } from "../../components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { calendarDateLabel, calendarItemKey, type CalendarItem } from "./calendarLayout";
import {
    HappyAgentCalendarEventPopover,
    type HappyAgentCalendarEditorHandlers,
} from "./HappyAgentCalendarEventPopover";
import { HappyAgentCalendarMonthView } from "./HappyAgentCalendarMonthView";
import { HappyAgentCalendarWeekView } from "./HappyAgentCalendarWeekView";
import {
    HappyAgentSurfaceHeader,
    type HappyAgentSurfaceChatToggle,
} from "./HappyAgentSurfaceHeader";
import type { HappyAgentSurfaceView } from "./surfacePresentation";

export interface HappyAgentCalendarSurfacePageProps extends HappyAgentCalendarEditorHandlers {
    surface: HappyAgentSurfaceView;
    /** The calendar as its store holds it, with this window's own changes applied. */
    calendar: HappyAgentCalendarSnapshot;
    /** Now, in epoch milliseconds; it moves the line across today and says which day is today. */
    now: number;
    /** The time zones an event can be given, by IANA name. */
    timeZones: readonly string[];
    onViewChange: (view: HappyAgentCalendarView) => void;
    onPeriodStep: (step: 1 | -1) => void;
    onTodayShow: () => void;
    /** A day's number, or its "+N more", in the month: shows that day's week. */
    onWeekShow: (date: string) => void;
    /** A click or drag on empty space: opens the popover on a new event there. */
    onDraftOpen: (timing: HappyAgentCalendarTiming) => void;
    /** A click on an occurrence: opens the popover on its event. */
    onOccurrenceOpen: (eventId: HappyAgentCalendarEventId, index: number) => void;
    /** An occurrence dragged or resized: its whole series moves by as much. */
    onOccurrenceMove: (
        eventId: HappyAgentCalendarEventId,
        index: number,
        timing: HappyAgentCalendarTiming,
    ) => void;
    /** The new event's draft dragged elsewhere while its popover is open. */
    onDraftMove: (timing: HappyAgentCalendarTiming) => void;
    onFailureDismiss: () => void;
    /** The Surface's shared chat, toggled from the header. */
    chat?: HappyAgentSurfaceChatToggle;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** The month or week shown, in words: "October 2026", or "12 – 18 Oct 2026". */
function periodLabel(calendar: HappyAgentCalendarSnapshot): string {
    if (calendar.view === "month")
        return calendarDateLabel(calendar.anchor, { month: "long", year: "numeric" });
    const first = calendar.range.firstDate;
    const last = calendarDateAdd(first, 6);
    if (first.slice(0, 7) === last.slice(0, 7))
        return `${calendarDateLabel(first, { day: "numeric" })} – ${calendarDateLabel(last, { day: "numeric", month: "short", year: "numeric" })}`;
    if (first.slice(0, 4) === last.slice(0, 4))
        return `${calendarDateLabel(first, { day: "numeric", month: "short" })} – ${calendarDateLabel(last, { day: "numeric", month: "short", year: "numeric" })}`;
    return `${calendarDateLabel(first, { day: "numeric", month: "short", year: "numeric" })} – ${calendarDateLabel(last, { day: "numeric", month: "short", year: "numeric" })}`;
}

/**
 * HappyAgentCalendarSurfacePage — one shared calendar: its header, a bar to
 * move between months or weeks and to switch between them, and the month's
 * days or the week's hours. Everything is shown in the reader's time zone.
 *
 * It never stands in for the calendar with a loader: what is held is shown,
 * every change applies at once, and the store carries it to the Happy Agent
 * in the background. A change that could not be saved, because someone else
 * changed the event first or it was refused, is said in a banner above the
 * calendar.
 *
 * A new event is made by clicking or dragging on empty space, which opens the
 * popover on a draft drawn where it would go. The popover stands beside what
 * it is for, and is placed once, when it opens, from where that was.
 */
export function HappyAgentCalendarSurfacePage(props: HappyAgentCalendarSurfacePageProps) {
    const calendar = props.calendar;
    const today = calendarDateOf(props.now, calendar.timeZone);
    const editor = calendar.editor;

    const items: CalendarItem[] = [];
    for (const occurrence of calendar.occurrences) {
        const event = calendar.events.get(occurrence.eventId);
        if (event === undefined) continue;
        // The occurrence being edited is drawn as the popover's draft would make it.
        if (
            editor?.target.kind === "occurrence" &&
            editor.target.eventId === occurrence.eventId &&
            editor.target.index === occurrence.index
        ) {
            items.push({
                occurrence:
                    editor.timing === undefined
                        ? occurrence
                        : { ...occurrence, timing: editor.timing },
                event: { ...event, title: editor.draft.title },
            });
            continue;
        }
        items.push({ occurrence, event });
    }
    // A new event is drawn where it would go while its popover is open.
    if (editor?.target.kind === "new" && editor.timing !== undefined)
        items.push({
            occurrence: { eventId: editor.target.eventId, index: 0, timing: editor.timing },
            event: {
                id: editor.target.eventId,
                surfaceId: calendar.surfaceId,
                authorUserId: null,
                title: editor.draft.title,
                notes: null,
                location: null,
                timing: editor.timing,
                recurrence: editor.draft.recurrence,
                status: "active",
                deletedAt: null,
                createdAt: 0,
                updatedAt: 0,
                version: "",
            },
        });
    const selectedKey =
        editor === undefined
            ? undefined
            : editor.target.kind === "new"
              ? calendarItemKey(editor.target.eventId, 0)
              : calendarItemKey(editor.target.eventId, editor.target.index);

    /*
     * The popover stands beside the occurrence it is for, on whichever side has
     * room. Its anchor is laid once, as it mounts, over that occurrence as it is
     * drawn then: the first piece of it on screen, or near the top middle of the
     * page when none is. It is keyed by what it edits, so it is laid again only
     * when it is opened on something else. Absolute: the anchor sits at the
     * occurrence's own coordinates in the calendar body.
     */
    const anchorRef = (element: HTMLSpanElement | null) => {
        const body = element?.parentElement;
        if (!element || !body || selectedKey === undefined) return;
        const anchor = body.querySelector(`[data-calendar-item="${CSS.escape(selectedKey)}"]`);
        const page = body.getBoundingClientRect();
        if (anchor === null) {
            element.style.left = `${String(Math.round(page.width / 2 - 180))}px`;
            element.style.top = "16px";
            return;
        }
        const rect = anchor.getBoundingClientRect();
        element.style.left = `${String(Math.round(rect.left - page.left))}px`;
        element.style.top = `${String(Math.round(rect.top - page.top))}px`;
        element.style.width = `${String(Math.round(rect.width))}px`;
        element.style.height = `${String(Math.round(rect.height))}px`;
    };
    const occurrenceMove = (
        eventId: HappyAgentCalendarEventId,
        index: number,
        timing: HappyAgentCalendarTiming,
    ) => {
        if (editor?.target.kind === "new" && editor.target.eventId === eventId) {
            props.onDraftMove(timing);
            return;
        }
        props.onOccurrenceMove(eventId, index, timing);
    };

    return (
        <div
            className={[
                // A week or a month is a grid of days, which takes the whole
                // pane rather than the content column; its header goes across
                // the pane with it.
                "flex bg-background text-foreground min-h-0 w-full min-w-0 flex-1 flex-col [--happy-agent-surface-column:100%]",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-calendar-surface"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <HappyAgentSurfaceHeader
                {...(props.chat ? { chat: props.chat } : {})}
                surface={props.surface}
            />
            <div className="flex flex-none items-center gap-2 px-4 py-2" role="toolbar">
                <Button
                    data-testid="happy-agent-calendar-today"
                    onClick={props.onTodayShow}
                    size="sm"
                    variant="outline"
                >
                    Today
                </Button>
                <ButtonGroup>
                    <Button
                        aria-label={calendar.view === "month" ? "Previous month" : "Previous week"}
                        onClick={() => props.onPeriodStep(-1)}
                        size="icon-sm"
                        variant="outline"
                    >
                        <ChevronLeftIcon />
                    </Button>
                    <Button
                        aria-label={calendar.view === "month" ? "Next month" : "Next week"}
                        onClick={() => props.onPeriodStep(1)}
                        size="icon-sm"
                        variant="outline"
                    >
                        <ChevronRightIcon />
                    </Button>
                </ButtonGroup>
                {/* The period takes the free space, and pushes the view switch to the edge. */}
                <h2
                    aria-live="polite"
                    className="m-0 min-w-0 flex-1 truncate text-base font-semibold"
                >
                    {periodLabel(calendar)}
                </h2>
                {calendar.truncated ? (
                    <Badge variant="secondary">Too many events to show them all here</Badge>
                ) : null}
                <Tabs
                    data-testid="happy-agent-calendar-view"
                    onValueChange={(value) => props.onViewChange(value as HappyAgentCalendarView)}
                    value={calendar.view}
                >
                    <TabsList>
                        <TabsTrigger value="month">Month</TabsTrigger>
                        <TabsTrigger value="week">Week</TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>
            {calendar.failure ? (
                <div className="flex flex-none flex-col px-4 pb-2">
                    <Alert data-testid="happy-agent-calendar-failure">
                        <TriangleAlertIcon />
                        <AlertDescription>{calendar.failure.message}</AlertDescription>
                        <AlertAction>
                            <Button
                                aria-label="Dismiss"
                                onClick={props.onFailureDismiss}
                                size="icon-xs"
                                variant="ghost"
                            >
                                <XIcon />
                            </Button>
                        </AlertAction>
                    </Alert>
                </div>
            ) : null}
            <Separator />
            <div className="relative flex min-h-0 flex-1 flex-col">
                {calendar.status === "missing" ? (
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <CalendarXIcon />
                            </EmptyMedia>
                            <EmptyTitle>Calendar not found</EmptyTitle>
                            <EmptyDescription>
                                This calendar is no longer on this Hermit Agent.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : calendar.view === "month" ? (
                    <HappyAgentCalendarMonthView
                        days={calendar.range.days}
                        firstDate={calendar.range.firstDate}
                        items={items}
                        month={calendar.anchor.slice(0, 7)}
                        onDayOpen={props.onWeekShow}
                        onDraftCreate={props.onDraftOpen}
                        onOccurrenceMove={occurrenceMove}
                        onOccurrenceOpen={props.onOccurrenceOpen}
                        {...(selectedKey === undefined ? {} : { selectedKey })}
                        timeZone={calendar.timeZone}
                        today={today}
                    />
                ) : (
                    <HappyAgentCalendarWeekView
                        firstDate={calendar.range.firstDate}
                        items={items}
                        now={props.now}
                        onDraftCreate={props.onDraftOpen}
                        onOccurrenceMove={occurrenceMove}
                        onOccurrenceOpen={props.onOccurrenceOpen}
                        {...(selectedKey === undefined ? {} : { selectedKey })}
                        timeZone={calendar.timeZone}
                        today={today}
                    />
                )}
                {editor === undefined ? null : (
                    // Modal, so a press beside it only closes it, without saving,
                    // rather than starting a new event under it. It remounts for
                    // each event, so its first field takes the caret and a new
                    // draft starts at its top.
                    <Popover
                        key={selectedKey}
                        modal
                        onOpenChange={(open) => {
                            if (!open) props.onClose();
                        }}
                        open
                    >
                        <PopoverTrigger
                            nativeButton={false}
                            render={
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute"
                                    ref={anchorRef}
                                    tabIndex={-1}
                                />
                            }
                        />
                        <PopoverContent
                            align="start"
                            aria-label={editor.target.kind === "new" ? "New event" : "Event"}
                            className="w-90"
                            side="right"
                            sideOffset={8}
                        >
                            <HappyAgentCalendarEventPopover
                                data-testid="happy-agent-calendar-popover"
                                editor={editor}
                                onAllDayChange={props.onAllDayChange}
                                onClose={props.onClose}
                                onDelete={props.onDelete}
                                onEndDateChange={props.onEndDateChange}
                                onEndMinutesChange={props.onEndMinutesChange}
                                onLocationChange={props.onLocationChange}
                                onNotesChange={props.onNotesChange}
                                onRecurrenceChange={props.onRecurrenceChange}
                                onSave={props.onSave}
                                onStartDateChange={props.onStartDateChange}
                                onStartMinutesChange={props.onStartMinutesChange}
                                onTimeZoneChange={props.onTimeZoneChange}
                                onTitleChange={props.onTitleChange}
                                timeZones={props.timeZones}
                            />
                        </PopoverContent>
                    </Popover>
                )}
            </div>
        </div>
    );
}
