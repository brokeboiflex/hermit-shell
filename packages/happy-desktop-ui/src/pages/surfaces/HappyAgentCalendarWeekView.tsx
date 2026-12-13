import { useState, type PointerEvent as ReactPointerEvent } from "react";
import {
    calendarDateAdd,
    calendarDateDiff,
    calendarDateOf,
    calendarInstantOf,
    calendarMinutesOf,
    calendarTimingShiftDays,
    type HappyAgentCalendarEventId,
    type HappyAgentCalendarTiming,
} from "happy-desktop-state";
import { RepeatIcon } from "lucide-react";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Separator } from "../../components/ui/separator";
import { cn } from "../../lib/utils";
import { ScrollArea } from "../../Scrollbar";
import { CalendarSeriesNote } from "./CalendarSeriesNote";
import {
    calendarDateLabel,
    calendarHourLabel,
    calendarItemKey,
    calendarMinutesLabel,
    calendarSegmentsFit,
    calendarTimedSegments,
    calendarTitleOf,
    calendarWeekSegments,
    type CalendarBarSegment,
    type CalendarItem,
    type CalendarTimedSegment,
} from "./calendarLayout";

/** One hour of the time grid. */
export const CALENDAR_HOUR_HEIGHT = 48;
/** A drag lands on quarter hours. */
const SNAP_MINUTES = 15;
/** A click on empty time makes an hour-long event. */
const CLICK_MINUTES = 60;
/** How far a pointer travels before a press is a drag. */
const DRAG_SLOP = 4;
/** The all-day row shows this many lanes before it gives the last to "+N". */
const ALL_DAY_LANES = 3;
/** An all-day bar is an extra-small stock Button, 24px tall. */
const LINE_HEIGHT = 24;
const LINE_GAP = 2;
/** The hour labels' column beside the grid. */
const GUTTER = "w-14";
/** The hour the grid opens scrolled to. */
const OPEN_HOUR = 7;

const MINUTE_HEIGHT = CALENDAR_HOUR_HEIGHT / 60;

export interface HappyAgentCalendarWeekViewProps {
    /** The Monday the week starts on. */
    firstDate: string;
    today: string;
    /** Now, in epoch milliseconds, for the line across today. */
    now: number;
    timeZone: string;
    items: readonly CalendarItem[];
    selectedKey?: string;
    /** A click or a drag on empty time or days: a new event over them. */
    onDraftCreate: (timing: HappyAgentCalendarTiming) => void;
    onOccurrenceOpen: (eventId: HappyAgentCalendarEventId, index: number) => void;
    /** An occurrence dragged or resized to a new timing. */
    onOccurrenceMove: (
        eventId: HappyAgentCalendarEventId,
        index: number,
        timing: HappyAgentCalendarTiming,
    ) => void;
}

/** Where a pointer is in the time grid: which day, and how far into it. */
interface GridPoint {
    readonly column: number;
    readonly minutes: number;
}

type Gesture =
    | {
          readonly kind: "select";
          readonly pointerId: number;
          readonly from: GridPoint;
          readonly to: GridPoint;
          readonly moved: boolean;
      }
    | {
          readonly kind: "selectDays";
          readonly pointerId: number;
          readonly from: number;
          readonly to: number;
      }
    | {
          readonly kind: "move" | "resize";
          readonly pointerId: number;
          readonly item: CalendarItem;
          readonly from: GridPoint;
          readonly to: GridPoint;
          readonly x: number;
          readonly y: number;
          readonly pointerX: number;
          readonly pointerY: number;
          readonly moved: boolean;
      }
    | {
          readonly kind: "moveDays";
          readonly pointerId: number;
          readonly item: CalendarItem;
          readonly from: number;
          readonly to: number;
          readonly x: number;
          readonly pointerX: number;
          readonly pointerY: number;
          readonly moved: boolean;
      };

function snap(minutes: number): number {
    return Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
}

function clamp(value: number, low: number, high: number): number {
    return Math.min(high, Math.max(low, value));
}

/**
 * HappyAgentCalendarWeekView — one week, Monday first: a row of all-day
 * bars over a scrolling grid of hours. Events that overlap share their day's
 * width side by side, and a red line marks now across today.
 *
 * Clicking empty time makes an hour-long draft there; dragging over time
 * makes one as long as the drag, on quarter hours. An event is dragged to
 * move it, across days and hours, and its bottom edge is dragged to change
 * when it ends. In the all-day row the same is done by whole days. The view
 * holds only the gesture under way; what is shown is the owner's.
 */
export function HappyAgentCalendarWeekView(props: HappyAgentCalendarWeekViewProps) {
    const [gesture, setGesture] = useState<Gesture>();
    const [columns, setColumns] = useState<HTMLDivElement | null>(null);
    const [allDayRow, setAllDayRow] = useState<HTMLDivElement | null>(null);
    const [root, setRoot] = useState<HTMLDivElement | null>(null);
    const days = Array.from({ length: 7 }, (_, column) => calendarDateAdd(props.firstDate, column));

    const pointOf = (x: number, y: number): GridPoint | undefined => {
        if (columns === null) return undefined;
        const rect = columns.getBoundingClientRect();
        return {
            column: clamp(Math.floor(((x - rect.left) / rect.width) * 7), 0, 6),
            minutes: clamp((y - rect.top) / MINUTE_HEIGHT, 0, 1_440),
        };
    };
    const dayOf = (x: number): number | undefined => {
        if (allDayRow === null) return undefined;
        const rect = allDayRow.getBoundingClientRect();
        return clamp(Math.floor(((x - rect.left) / rect.width) * 7), 0, 6);
    };
    const instantOf = (column: number, minutes: number): number =>
        calendarInstantOf(days[0]!, column * 1_440 + minutes, props.timeZone);

    /** The timing a move or a resize under way would give its occurrence. */
    const gestureTiming = (
        current: Extract<Gesture, { kind: "move" | "resize" | "moveDays" }>,
    ): HappyAgentCalendarTiming => {
        const timing = current.item.occurrence.timing;
        if (current.kind === "moveDays")
            return calendarTimingShiftDays(timing, current.to - current.from);
        if (timing.kind !== "timed") return timing;
        const deltaMinutes = snap(
            (current.to.column - current.from.column) * 1_440 +
                current.to.minutes -
                current.from.minutes,
        );
        if (current.kind === "resize") {
            const end = Math.max(
                timing.start + SNAP_MINUTES * 60_000,
                timing.end + deltaMinutes * 60_000,
            );
            return { ...timing, end };
        }
        // The move is wall-clock time on the grid the reader dragged across.
        const start =
            calendarInstantOf(
                calendarDateOf(timing.start, props.timeZone),
                calendarMinutesOf(timing.start, props.timeZone) + deltaMinutes,
                props.timeZone,
            ) +
            (timing.start % 60_000);
        return { ...timing, start, end: start + (timing.end - timing.start) };
    };

    const changingKey =
        gesture !== undefined &&
        (gesture.kind === "move" || gesture.kind === "resize" || gesture.kind === "moveDays") &&
        gesture.moved
            ? calendarItemKey(gesture.item.occurrence.eventId, gesture.item.occurrence.index)
            : undefined;
    const items =
        changingKey === undefined
            ? props.items
            : props.items.map((item) =>
                  calendarItemKey(item.occurrence.eventId, item.occurrence.index) === changingKey
                      ? {
                            ...item,
                            occurrence: {
                                ...item.occurrence,
                                timing: gestureTiming(
                                    gesture as Extract<
                                        Gesture,
                                        { kind: "move" | "resize" | "moveDays" }
                                    >,
                                ),
                            },
                        }
                      : item,
              );

    const bars = calendarWeekSegments(items, props.firstDate, props.timeZone, true);
    const barsFit = calendarSegmentsFit(bars, ALL_DAY_LANES);
    const allDayLanes = Math.min(
        ALL_DAY_LANES,
        bars.reduce((most, bar) => Math.max(most, bar.lane + 1), 0),
    );
    const timed = calendarTimedSegments(items, props.firstDate, 7, props.timeZone);

    const selection =
        gesture?.kind === "select" && gesture.moved
            ? {
                  column: gesture.from.column,
                  start: snap(Math.min(gesture.from.minutes, gesture.to.minutes)),
                  end: Math.max(
                      snap(Math.max(gesture.from.minutes, gesture.to.minutes)),
                      snap(Math.min(gesture.from.minutes, gesture.to.minutes)) + SNAP_MINUTES,
                  ),
              }
            : undefined;
    const daySelection =
        gesture?.kind === "selectDays"
            ? {
                  first: Math.min(gesture.from, gesture.to),
                  last: Math.max(gesture.from, gesture.to),
              }
            : undefined;

    const gridPress = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        const point = pointOf(event.clientX, event.clientY);
        if (point === undefined) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setGesture({
            kind: "select",
            pointerId: event.pointerId,
            from: point,
            to: point,
            moved: false,
        });
    };
    const allDayPress = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        const column = dayOf(event.clientX);
        if (column === undefined) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setGesture({ kind: "selectDays", pointerId: event.pointerId, from: column, to: column });
    };
    const timedPress = (
        event: ReactPointerEvent<HTMLElement>,
        item: CalendarItem,
        kind: "move" | "resize",
    ) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        const point = pointOf(event.clientX, event.clientY);
        if (point === undefined) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setGesture({
            kind,
            pointerId: event.pointerId,
            item,
            from: point,
            to: point,
            x: event.clientX,
            y: event.clientY,
            pointerX: event.clientX,
            pointerY: event.clientY,
            moved: false,
        });
    };
    const barPress = (event: ReactPointerEvent<HTMLElement>, item: CalendarItem) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        const column = dayOf(event.clientX);
        if (column === undefined) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setGesture({
            kind: "moveDays",
            pointerId: event.pointerId,
            item,
            from: column,
            to: column,
            x: event.clientX,
            pointerX: event.clientX,
            pointerY: event.clientY,
            moved: false,
        });
    };
    const pointerMove = (event: ReactPointerEvent<HTMLElement>) => {
        if (gesture === undefined || event.pointerId !== gesture.pointerId) return;
        if (gesture.kind === "selectDays" || gesture.kind === "moveDays") {
            const to = dayOf(event.clientX) ?? gesture.to;
            if (gesture.kind === "selectDays") {
                if (to !== gesture.to) setGesture({ ...gesture, to });
                return;
            }
            const moved = gesture.moved || Math.abs(event.clientX - gesture.x) > DRAG_SLOP;
            setGesture({
                ...gesture,
                to,
                moved,
                pointerX: event.clientX,
                pointerY: event.clientY,
            });
            return;
        }
        const point = pointOf(event.clientX, event.clientY);
        if (point === undefined) return;
        if (gesture.kind === "select") {
            // A drag that makes an event stays in the day it began in.
            const to = { column: gesture.from.column, minutes: point.minutes };
            const moved =
                gesture.moved ||
                Math.abs(to.minutes - gesture.from.minutes) * MINUTE_HEIGHT > DRAG_SLOP;
            setGesture({ ...gesture, to, moved });
            return;
        }
        const to = gesture.kind === "resize" ? { ...point, column: gesture.from.column } : point;
        const moved =
            gesture.moved ||
            Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > DRAG_SLOP;
        setGesture({ ...gesture, to, moved, pointerX: event.clientX, pointerY: event.clientY });
    };
    const pointerUp = (event: ReactPointerEvent<HTMLElement>) => {
        if (gesture === undefined || event.pointerId !== gesture.pointerId) return;
        setGesture(undefined);
        switch (gesture.kind) {
            case "select": {
                const column = gesture.from.column;
                let start: number;
                let end: number;
                if (selection === undefined) {
                    start = clamp(
                        Math.floor(gesture.from.minutes / 30) * 30,
                        0,
                        1_440 - CLICK_MINUTES,
                    );
                    end = start + CLICK_MINUTES;
                } else ({ start, end } = selection);
                props.onDraftCreate({
                    kind: "timed",
                    start: instantOf(column, start),
                    end: instantOf(column, end),
                    timeZone: props.timeZone,
                });
                return;
            }
            case "selectDays": {
                const first = Math.min(gesture.from, gesture.to);
                const last = Math.max(gesture.from, gesture.to);
                props.onDraftCreate({
                    kind: "allDay",
                    startDate: days[first]!,
                    endDate: calendarDateAdd(days[last]!, 1),
                });
                return;
            }
            default: {
                const occurrence = gesture.item.occurrence;
                if (!gesture.moved) {
                    props.onOccurrenceOpen(occurrence.eventId, occurrence.index);
                    return;
                }
                props.onOccurrenceMove(
                    occurrence.eventId,
                    occurrence.index,
                    gestureTiming(gesture),
                );
            }
        }
    };
    const pointerCancel = () => setGesture(undefined);

    // Opens at the morning; the reader's own scroll is kept from then on.
    const scrollToMorning = (element: HTMLDivElement | null) => {
        if (element !== null && element.dataset["opened"] === undefined) {
            element.dataset["opened"] = "";
            // A little above the hour, so its label is not cut by the row above.
            element.scrollTop = OPEN_HOUR * CALENDAR_HOUR_HEIGHT - 8;
        }
    };

    const todayColumn = calendarDateDiff(props.firstDate, props.today);
    const nowMinutes =
        todayColumn >= 0 &&
        todayColumn < 7 &&
        calendarDateOf(props.now, props.timeZone) === props.today
            ? calendarMinutesOf(props.now, props.timeZone)
            : undefined;

    return (
        <div
            className="relative flex min-h-0 flex-1 flex-col select-none data-[gesture=move]:cursor-grabbing"
            data-gesture={changingKey === undefined ? undefined : "move"}
            data-happy-desktop-ui="calendar-week"
            ref={setRoot}
        >
            {/* The time grid's scrollport keeps the bar's lane at its edge, so these rows keep it clear too. */}
            <div className="flex flex-none pr-(--happy-scrollbar-track)">
                <span className={cn("flex flex-none", GUTTER)} />
                <div className="flex flex-1">
                    {days.map((date) => {
                        const today = date === props.today;
                        return (
                            <div
                                className="flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-1.5"
                                data-today={today ? "" : undefined}
                                key={date}
                            >
                                <span className="text-xs leading-normal text-muted-foreground">
                                    {calendarDateLabel(date, { weekday: "short" })}
                                </span>
                                <Badge variant={today ? "default" : "ghost"}>
                                    <span className="tabular-nums">
                                        {String(Number(date.slice(8)))}
                                    </span>
                                </Badge>
                            </div>
                        );
                    })}
                </div>
            </div>
            <div className="flex flex-none pr-(--happy-scrollbar-track)">
                <div
                    className={cn(
                        "flex flex-none items-start justify-end px-2 py-1.5 text-xs leading-normal text-muted-foreground",
                        GUTTER,
                    )}
                >
                    All day
                </div>
                <Separator orientation="vertical" />
                <div
                    className="relative flex min-h-7 flex-1"
                    onPointerCancel={pointerCancel}
                    onPointerDown={allDayPress}
                    onPointerMove={pointerMove}
                    onPointerUp={pointerUp}
                    ref={setAllDayRow}
                    style={{
                        height: `${String(Math.max(1, allDayLanes) * (LINE_HEIGHT + LINE_GAP) + 6)}px`,
                    }}
                >
                    {days.map((date, column) => (
                        <span
                            className="flex-1 border-r border-border last:border-r-0 data-selected:bg-primary/10"
                            data-selected={
                                daySelection !== undefined &&
                                column >= daySelection.first &&
                                column <= daySelection.last
                                    ? ""
                                    : undefined
                            }
                            key={date}
                        />
                    ))}
                    {barsFit.shown.map((segment) => (
                        <WeekBar
                            key={calendarItemKey(
                                segment.item.occurrence.eventId,
                                segment.item.occurrence.index,
                            )}
                            moving={
                                calendarItemKey(
                                    segment.item.occurrence.eventId,
                                    segment.item.occurrence.index,
                                ) === changingKey
                            }
                            onOpen={() =>
                                props.onOccurrenceOpen(
                                    segment.item.occurrence.eventId,
                                    segment.item.occurrence.index,
                                )
                            }
                            onPointerCancel={pointerCancel}
                            onPointerDown={(event) => barPress(event, segment.item)}
                            onPointerMove={pointerMove}
                            onPointerUp={pointerUp}
                            segment={segment}
                            selected={
                                calendarItemKey(
                                    segment.item.occurrence.eventId,
                                    segment.item.occurrence.index,
                                ) === props.selectedKey
                            }
                        />
                    ))}
                    {barsFit.hidden.map((count, column) =>
                        count > 0 ? (
                            // Absolute: the count stands in the row's last lane, under the day it counts for.
                            <div
                                className="absolute flex items-center"
                                key={days[column]}
                                style={{
                                    left: `calc(${String((column / 7) * 100)}% + 4px)`,
                                    top: `${String((ALL_DAY_LANES - 1) * (LINE_HEIGHT + LINE_GAP) + 3)}px`,
                                }}
                            >
                                <Badge variant="secondary">+{String(count)}</Badge>
                            </div>
                        ) : null,
                    )}
                </div>
            </div>
            <Separator />
            <ScrollArea
                className="min-h-0 w-full flex-1"
                viewportClassName="flex flex-col overflow-y-auto"
                viewportRef={scrollToMorning}
            >
                <div
                    className="box-border flex flex-none"
                    style={{ height: `${String(24 * CALENDAR_HOUR_HEIGHT)}px` }}
                >
                    <div className={cn("relative flex-none", GUTTER)} aria-hidden="true">
                        {Array.from({ length: 24 }, (_, hour) => (
                            // Absolute: each hour's label stands on its hour line, half above it.
                            <span
                                className="absolute right-2 -translate-y-1.5 text-xs/3 text-muted-foreground tabular-nums"
                                key={hour}
                                style={{ top: `${String(hour * CALENDAR_HOUR_HEIGHT)}px` }}
                            >
                                {hour === 0 ? "" : calendarHourLabel(hour)}
                            </span>
                        ))}
                    </div>
                    <Separator orientation="vertical" />
                    <div
                        className="relative flex flex-1"
                        onPointerCancel={pointerCancel}
                        onPointerDown={gridPress}
                        onPointerMove={pointerMove}
                        onPointerUp={pointerUp}
                        ref={setColumns}
                    >
                        {/* A hairline on every hour, and a fainter one on every half hour. */}
                        {Array.from({ length: 24 }, (_, hour) => (
                            <span aria-hidden="true" key={hour}>
                                <span
                                    className="pointer-events-none absolute inset-x-0"
                                    style={{ top: `${String(hour * CALENDAR_HOUR_HEIGHT)}px` }}
                                >
                                    <Separator />
                                </span>
                                <span
                                    className="pointer-events-none absolute inset-x-0 border-t border-border/50"
                                    style={{
                                        top: `${String(hour * CALENDAR_HOUR_HEIGHT + CALENDAR_HOUR_HEIGHT / 2)}px`,
                                    }}
                                />
                            </span>
                        ))}
                        {days.map((date) => (
                            <div
                                className="flex-1 border-r border-border last:border-r-0 data-today:bg-muted/50"
                                data-today={date === props.today ? "" : undefined}
                                key={date}
                            />
                        ))}
                        {selection === undefined ? null : (
                            // Absolute: the time being dragged over, at its own offset and length in the day's column.
                            <div
                                className="pointer-events-none absolute z-1 flex items-start overflow-hidden rounded-lg border border-transparent bg-muted/50 px-1.5 py-0.5 text-xs font-medium text-foreground"
                                style={{
                                    left: `calc(${String((selection.column / 7) * 100)}% + 2px)`,
                                    width: `calc(${String(100 / 7)}% - 4px)`,
                                    top: `${String(selection.start * MINUTE_HEIGHT)}px`,
                                    height: `${String((selection.end - selection.start) * MINUTE_HEIGHT)}px`,
                                }}
                            >
                                <span className="truncate tabular-nums">
                                    {calendarMinutesLabel(selection.start)} –{" "}
                                    {calendarMinutesLabel(selection.end % 1_440)}
                                </span>
                            </div>
                        )}
                        {timed.map((segment) => {
                            const key = calendarItemKey(
                                segment.item.occurrence.eventId,
                                segment.item.occurrence.index,
                            );
                            return (
                                <WeekEvent
                                    key={`${key}:${String(segment.column)}`}
                                    moving={key === changingKey}
                                    onMovePress={(event) => timedPress(event, segment.item, "move")}
                                    onOpen={() =>
                                        props.onOccurrenceOpen(
                                            segment.item.occurrence.eventId,
                                            segment.item.occurrence.index,
                                        )
                                    }
                                    onPointerCancel={pointerCancel}
                                    onPointerMove={pointerMove}
                                    onPointerUp={pointerUp}
                                    onResizePress={(event) =>
                                        timedPress(event, segment.item, "resize")
                                    }
                                    segment={segment}
                                    selected={key === props.selectedKey}
                                    timeZone={props.timeZone}
                                />
                            );
                        })}
                        {nowMinutes === undefined ? null : (
                            // Absolute: the current time is a line across today's column, with a dot where it begins.
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute z-2 -mt-px h-0.5 bg-destructive before:absolute before:-top-1 before:-left-1.25 before:size-2.5 before:rounded-full before:bg-destructive"
                                data-happy-desktop-ui="calendar-now"
                                style={{
                                    left: `${String((todayColumn / 7) * 100)}%`,
                                    width: `${String(100 / 7)}%`,
                                    top: `${String(nowMinutes * MINUTE_HEIGHT)}px`,
                                }}
                            />
                        )}
                    </div>
                </div>
            </ScrollArea>
            {gesture !== undefined &&
            (gesture.kind === "move" || gesture.kind === "resize" || gesture.kind === "moveDays") &&
            gesture.moved &&
            gesture.item.event.recurrence ? (
                <CalendarSeriesNote root={root} x={gesture.pointerX} y={gesture.pointerY} />
            ) : null}
        </div>
    );
}

/**
 * One all-day occurrence in the week's all-day row: a stock Button, secondary
 * or (while its popover is open) primary, in a slot placed by its days and
 * its lane. Absolute: a bar spans whole day columns at a lane shared across
 * the row.
 */
function WeekBar(props: {
    segment: CalendarBarSegment;
    selected: boolean;
    moving: boolean;
    onOpen: () => void;
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: () => void;
}) {
    const { segment } = props;
    const event = segment.item.event;
    const title = calendarTitleOf(event.title);
    return (
        <div
            className="absolute z-1 flex touch-none data-moving:z-2 data-moving:drop-shadow-md"
            data-moving={props.moving ? "" : undefined}
            style={{
                left: `calc(${String((segment.startColumn / 7) * 100)}% + 4px)`,
                width: `calc(${String(((segment.endColumn - segment.startColumn) / 7) * 100)}% - 8px)`,
                top: `${String(segment.lane * (LINE_HEIGHT + LINE_GAP) + 3)}px`,
            }}
        >
            <Button
                aria-label={[title, "all day", event.recurrence ? "repeats" : undefined]
                    .filter(Boolean)
                    .join(", ")}
                className="w-full min-w-0"
                data-bar=""
                data-calendar-item={calendarItemKey(
                    segment.item.occurrence.eventId,
                    segment.item.occurrence.index,
                )}
                data-continues-after={segment.continuesAfter ? "" : undefined}
                data-continues-before={segment.continuesBefore ? "" : undefined}
                data-happy-desktop-ui="calendar-line"
                data-moving={props.moving ? "" : undefined}
                data-selected={props.selected ? "" : undefined}
                data-untitled={event.title.trim().length === 0 ? "" : undefined}
                onClick={(click) => {
                    // A pointer's press opens it on release, unless it became a drag.
                    if (click.detail === 0) props.onOpen();
                }}
                onPointerCancel={props.onPointerCancel}
                onPointerDown={props.onPointerDown}
                onPointerMove={props.onPointerMove}
                onPointerUp={props.onPointerUp}
                size="xs"
                title={title}
                variant={props.selected ? "default" : "secondary"}
            >
                <span
                    className={cn(
                        "w-full min-w-0 truncate text-left",
                        event.title.trim().length === 0 && "italic",
                    )}
                >
                    {title}
                </span>
            </Button>
        </div>
    );
}

/**
 * One timed occurrence in a day's column: a stock Button, secondary or (while
 * its popover is open) primary, filling a slot placed at its start time with
 * its length, beside the events it overlaps (absolute: the time grid is the
 * data). Its title, time, and place read from the top; a short one keeps to
 * one line. Its bottom edge is dragged to change when it ends.
 */
function WeekEvent(props: {
    segment: CalendarTimedSegment;
    timeZone: string;
    selected: boolean;
    moving: boolean;
    onOpen: () => void;
    onMovePress: (event: ReactPointerEvent<HTMLElement>) => void;
    onResizePress: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: () => void;
}) {
    const { segment } = props;
    const { event, occurrence } = segment.item;
    const timing = occurrence.timing;
    const title = calendarTitleOf(event.title);
    const height = Math.max(20, (segment.endMinutes - segment.startMinutes) * MINUTE_HEIGHT);
    const time =
        timing.kind === "timed"
            ? `${calendarMinutesLabel(calendarMinutesOf(timing.start, props.timeZone))} – ${calendarMinutesLabel(calendarMinutesOf(timing.end, props.timeZone))}`
            : "";
    const width = 100 / 7 / segment.lanes;
    const compact = height < 40;
    return (
        <div
            className="absolute z-1 flex touch-none flex-col overflow-hidden data-moving:z-2 data-moving:drop-shadow-md"
            data-moving={props.moving ? "" : undefined}
            style={{
                left: `calc(${String((segment.column / 7) * 100 + segment.lane * width)}% + 2px)`,
                width: `calc(${String(width)}% - 4px)`,
                top: `${String(segment.startMinutes * MINUTE_HEIGHT)}px`,
                height: `${String(height - 2)}px`,
            }}
        >
            <Button
                aria-label={[title, time, event.recurrence ? "repeats" : undefined]
                    .filter(Boolean)
                    .join(", ")}
                className="w-full min-w-0 flex-1"
                data-calendar-item={calendarItemKey(occurrence.eventId, occurrence.index)}
                data-compact={compact ? "" : undefined}
                data-happy-desktop-ui="calendar-event"
                data-moving={props.moving ? "" : undefined}
                data-selected={props.selected ? "" : undefined}
                data-untitled={event.title.trim().length === 0 ? "" : undefined}
                onClick={(click) => {
                    // A pointer's press opens it on release, unless it became a drag.
                    if (click.detail === 0) props.onOpen();
                }}
                onPointerCancel={props.onPointerCancel}
                onPointerDown={props.onMovePress}
                onPointerMove={props.onPointerMove}
                onPointerUp={props.onPointerUp}
                size="xs"
                title={`${title}\n${time}`}
                variant={props.selected ? "default" : "secondary"}
            >
                <span
                    className={cn(
                        "flex w-full min-w-0 self-start py-0.5 text-left",
                        compact ? "items-center gap-1.5" : "flex-col",
                    )}
                >
                    <span
                        className={cn(
                            "flex min-w-0 flex-none items-center gap-0.5 font-semibold",
                            compact && "max-w-full",
                            event.title.trim().length === 0 && "italic",
                        )}
                    >
                        {event.recurrence ? <RepeatIcon className="flex-none" /> : null}
                        <span className="min-w-0 truncate">{title}</span>
                    </span>
                    <span className="min-w-0 shrink-[1000] truncate font-normal tabular-nums">
                        {time}
                    </span>
                    {event.location && !compact ? (
                        <span className="min-w-0 truncate font-normal">{event.location}</span>
                    ) : null}
                </span>
            </Button>
            {segment.continuesAfter ? null : (
                // Absolute: the resize handle is the event's bottom edge, over its content.
                <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
                    onPointerCancel={props.onPointerCancel}
                    onPointerDown={props.onResizePress}
                    onPointerMove={props.onPointerMove}
                    onPointerUp={props.onPointerUp}
                />
            )}
        </div>
    );
}
