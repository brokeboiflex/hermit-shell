import { ChevronDownIcon, MapPinIcon, RepeatIcon, Trash2Icon, XIcon } from "lucide-react";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import {
    HAPPY_AGENT_CALENDAR_COUNT_LIMIT,
    HAPPY_AGENT_CALENDAR_INTERVAL_LIMIT,
    HAPPY_AGENT_CALENDAR_LOCATION_LIMIT,
    HAPPY_AGENT_CALENDAR_NOTES_LIMIT,
    HAPPY_AGENT_CALENDAR_TITLE_LIMIT,
    HAPPY_AGENT_CALENDAR_WEEKDAYS,
    calendarDateAdd,
    calendarDateValid,
    calendarDateWeekday,
    type HappyAgentCalendarEditor,
    type HappyAgentCalendarFrequency,
    type HappyAgentCalendarRecurrence,
    type HappyAgentCalendarWeekday,
} from "happy-desktop-state";
import { Alert, AlertDescription } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import { Calendar } from "../../components/ui/calendar";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldTitle,
} from "../../components/ui/field";
import { Input } from "../../components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "../../components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/ui/popover";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../../components/ui/select";
import { Separator } from "../../components/ui/separator";
import { Switch } from "../../components/ui/switch";
import { Textarea } from "../../components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "../../components/ui/toggle-group";
import { ScrollArea } from "../../Scrollbar";
import { calendarDateLabel } from "./calendarLayout";

/** What the popover tells its owner as the reader edits the event. */
export interface HappyAgentCalendarEditorHandlers {
    readonly onTitleChange: (title: string) => void;
    readonly onAllDayChange: (allDay: boolean) => void;
    readonly onStartDateChange: (date: string) => void;
    readonly onStartMinutesChange: (minutes: number) => void;
    readonly onEndDateChange: (date: string) => void;
    readonly onEndMinutesChange: (minutes: number) => void;
    readonly onTimeZoneChange: (timeZone: string) => void;
    readonly onLocationChange: (location: string) => void;
    readonly onNotesChange: (notes: string) => void;
    readonly onRecurrenceChange: (recurrence: HappyAgentCalendarRecurrence | null) => void;
    readonly onSave: () => void;
    readonly onDelete: () => void;
    readonly onClose: () => void;
}

export interface HappyAgentCalendarEventPopoverProps extends HappyAgentCalendarEditorHandlers {
    editor: HappyAgentCalendarEditor;
    /** The time zones an event can be given, by IANA name. */
    timeZones: readonly string[];
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

const FREQUENCIES = [
    { value: "none", label: "Does not repeat" },
    { value: "daily", label: "Daily" },
    { value: "weekly", label: "Weekly" },
    { value: "monthly", label: "Monthly" },
    { value: "yearly", label: "Yearly" },
] as const;

const INTERVAL_UNITS = {
    daily: ["day", "days"],
    weekly: ["week", "weeks"],
    monthly: ["month", "months"],
    yearly: ["year", "years"],
} as const satisfies Record<HappyAgentCalendarFrequency, readonly [string, string]>;

/** One letter per weekday, Monday first, with its full name for the reader's assistive tech. */
const WEEKDAY_LETTERS = {
    monday: ["M", "Monday"],
    tuesday: ["T", "Tuesday"],
    wednesday: ["W", "Wednesday"],
    thursday: ["T", "Thursday"],
    friday: ["F", "Friday"],
    saturday: ["S", "Saturday"],
    sunday: ["S", "Sunday"],
} as const satisfies Record<HappyAgentCalendarWeekday, readonly [string, string]>;

function minutesText(minutes: number): string {
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function minutesParse(text: string): number | undefined {
    const match = /^(\d{2}):(\d{2})/u.exec(text);
    if (match === null) return undefined;
    const minutes = Number(match[1]) * 60 + Number(match[2]);
    return minutes >= 0 && minutes < 1_440 ? minutes : undefined;
}

function wholeOf(text: string, low: number, high: number): number | undefined {
    if (!/^\d+$/u.test(text)) return undefined;
    return Math.min(high, Math.max(low, Number(text)));
}

/** A `YYYY-MM-DD` date as the local midnight the stock Calendar picks days by. */
function dateOfText(text: string): Date {
    const [year, month, day] = text.split("-").map(Number);
    return new Date(year!, month! - 1, day!);
}

/** The `YYYY-MM-DD` of a day the stock Calendar picked. */
function textOfDate(date: Date): string {
    return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * A date picked from the stock Calendar in a Popover, as the date-picker docs
 * build one: an outline Button showing the date, the month under it.
 */
function CalendarDateInput(props: {
    "aria-label": string;
    value: string;
    onChange: (date: string) => void;
}) {
    // Whether the month is open is this control's own; the date is the owner's.
    const [open, setOpen] = useState(false);
    const date = calendarDateValid(props.value) ? dateOfText(props.value) : undefined;
    return (
        <Popover onOpenChange={setOpen} open={open}>
            <PopoverTrigger
                render={
                    <Button
                        aria-label={`${props["aria-label"]}: ${date ? calendarDateLabel(props.value, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "none"}`}
                        className="min-w-0 flex-1"
                        data-happy-desktop-ui="calendar-field"
                        variant="outline"
                    />
                }
            >
                <span className="min-w-0 flex-1 truncate text-left font-normal tabular-nums">
                    {date
                        ? calendarDateLabel(props.value, {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                          })
                        : "Pick a date"}
                </span>
                <ChevronDownIcon data-icon="inline-end" />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto">
                <Calendar
                    defaultMonth={date}
                    mode="single"
                    onSelect={(picked) => {
                        if (picked) props.onChange(textOfDate(picked));
                        setOpen(false);
                    }}
                    selected={date}
                    weekStartsOn={1}
                />
            </PopoverContent>
        </Popover>
    );
}

/** A wall-clock time chosen on a 15-minute step, in the stock Input, as the date-picker docs' time picker does. */
function CalendarTimeInput(props: {
    "aria-label": string;
    minutes: number;
    onChange: (minutes: number) => void;
}) {
    return (
        <Input
            aria-label={props["aria-label"]}
            className="w-32 flex-none"
            data-happy-desktop-ui="calendar-field"
            onChange={(event) => {
                const minutes = minutesParse(event.currentTarget.value);
                if (minutes !== undefined) props.onChange(minutes);
            }}
            step={900}
            type="time"
            value={minutesText(props.minutes)}
        />
    );
}

/** A whole number in a range, in the stock Input. */
function CalendarNumberInput(props: {
    "aria-label": string;
    value: number;
    min: number;
    max: number;
    onChange: (value: number) => void;
}) {
    return (
        <Input
            aria-label={props["aria-label"]}
            className="w-18 flex-none"
            data-happy-desktop-ui="calendar-field"
            max={props.max}
            min={props.min}
            onChange={(event) => {
                const value = wholeOf(event.currentTarget.value, props.min, props.max);
                if (value !== undefined) props.onChange(value);
            }}
            type="number"
            value={props.value}
        />
    );
}

/** One field of the form: its label over its controls, as field-example lays a Field out. */
function EditorRow(props: { label: string; children: ReactNode }) {
    return (
        <Field>
            <FieldTitle>{props.label}</FieldTitle>
            <div className="flex min-w-0 flex-wrap items-center gap-2">{props.children}</div>
        </Field>
    );
}

/**
 * HappyAgentCalendarEventPopover — the form a calendar event is made and
 * changed in: its title, whether it is all day, when it starts and ends and in
 * which time zone, where, notes, and how it repeats, with Save and Delete. The
 * calendar page shows it in a stock Popover beside the occurrence it is for;
 * it is the popover-example "With Form" composition.
 *
 * It holds nothing of its own. Every keystroke goes to the owner, which keeps
 * the draft and says whether it can be saved and why not. An event that is
 * one of a series says so at the top, because there is only the series to
 * change. Command-Enter saves; the popover's Escape closes it without saving.
 */
export function HappyAgentCalendarEventPopover(props: HappyAgentCalendarEventPopoverProps) {
    const editor = props.editor;
    const draft = editor.draft;
    const recurrence = draft.recurrence;
    const isNew = editor.target.kind === "new";
    const startWeekday = calendarDateValid(draft.startDate)
        ? calendarDateWeekday(draft.startDate)
        : "monday";
    const frequencyChange = (value: string) => {
        if (value === "none") {
            props.onRecurrenceChange(null);
            return;
        }
        const frequency = value as HappyAgentCalendarFrequency;
        props.onRecurrenceChange({
            frequency,
            interval: recurrence?.interval ?? 1,
            weekdays: frequency === "weekly" ? (recurrence?.weekdays ?? null) : null,
            end: recurrence?.end ?? { kind: "never" },
        });
    };
    const weekdaysChange = (days: readonly string[]) => {
        if (recurrence === null) return;
        const next = HAPPY_AGENT_CALENDAR_WEEKDAYS.filter((entry) => days.includes(entry));
        // A series falls on one day at least; the last one stays.
        if (next.length === 0) return;
        props.onRecurrenceChange({ ...recurrence, weekdays: next });
    };
    const endKindChange = (kind: string) => {
        if (recurrence === null) return;
        const end =
            kind === "until"
                ? {
                      kind: "until" as const,
                      date: calendarDateValid(draft.startDate)
                          ? calendarDateAdd(draft.startDate, 28)
                          : draft.startDate,
                  }
                : kind === "count"
                  ? { kind: "count" as const, count: 10 }
                  : { kind: "never" as const };
        props.onRecurrenceChange({ ...recurrence, end });
    };
    const unit = recurrence === null ? undefined : INTERVAL_UNITS[recurrence.frequency];
    const allDayId = useId();
    const zones = (
        props.timeZones.includes(draft.timeZone)
            ? props.timeZones
            : [draft.timeZone, ...props.timeZones]
    ).map((zone) => ({ value: zone, label: zone.replaceAll("_", " ") }));
    return (
        <div
            aria-label={isNew ? "New event" : "Event"}
            className={["flex min-h-0 min-w-0 flex-col gap-2.5", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="calendar-popover"
            data-testid={props["data-testid"]}
            onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                    event.preventDefault();
                    props.onSave();
                }
            }}
            role="group"
            style={props.style}
        >
            <div className="flex items-center gap-2">
                <Input
                    aria-label="Title"
                    autoFocus
                    className="min-w-0 flex-1"
                    data-testid="happy-agent-calendar-title"
                    onChange={(event) =>
                        props.onTitleChange(
                            event.currentTarget.value.slice(0, HAPPY_AGENT_CALENDAR_TITLE_LIMIT),
                        )
                    }
                    onKeyDown={(event) => {
                        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        props.onSave();
                    }}
                    placeholder="(No title)"
                    value={draft.title}
                />
                <Button aria-label="Close" onClick={props.onClose} size="icon-sm" variant="ghost">
                    <XIcon />
                </Button>
            </div>
            {/* The body scrolls between the title and the actions when the
                popover has less room than it needs; the inner wrapper keeps
                the fields' focus rings inside the scrollport. */}
            <ScrollArea
                className="max-h-[min(28rem,calc(var(--available-height,100vh)-7.5rem))] min-h-0"
                viewportClassName="flex flex-col"
            >
                <div className="flex flex-col gap-3 p-1">
                    {editor.series ? (
                        <Alert>
                            <RepeatIcon />
                            <AlertDescription>Changes all events in this series</AlertDescription>
                        </Alert>
                    ) : null}
                    <FieldGroup className="gap-3">
                        <Field orientation="horizontal">
                            <Switch
                                checked={draft.allDay}
                                data-testid="happy-agent-calendar-all-day"
                                id={allDayId}
                                onCheckedChange={(checked) => props.onAllDayChange(checked)}
                                size="sm"
                            />
                            <FieldLabel htmlFor={allDayId}>All day</FieldLabel>
                        </Field>
                        <EditorRow label="Starts">
                            <CalendarDateInput
                                aria-label="Start date"
                                onChange={props.onStartDateChange}
                                value={draft.startDate}
                            />
                            {draft.allDay ? null : (
                                <CalendarTimeInput
                                    aria-label="Start time"
                                    minutes={draft.startMinutes}
                                    onChange={props.onStartMinutesChange}
                                />
                            )}
                        </EditorRow>
                        <EditorRow label="Ends">
                            <CalendarDateInput
                                aria-label="End date"
                                onChange={props.onEndDateChange}
                                value={draft.endDate}
                            />
                            {draft.allDay ? null : (
                                <CalendarTimeInput
                                    aria-label="End time"
                                    minutes={draft.endMinutes}
                                    onChange={props.onEndMinutesChange}
                                />
                            )}
                        </EditorRow>
                        {draft.allDay ? null : (
                            <EditorRow label="Time zone">
                                <Select
                                    items={zones}
                                    onValueChange={(value) => {
                                        if (typeof value === "string")
                                            props.onTimeZoneChange(value);
                                    }}
                                    value={draft.timeZone}
                                >
                                    <SelectTrigger
                                        aria-label="Time zone"
                                        className="w-full min-w-0"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {zones.map((zone) => (
                                            <SelectItem key={zone.value} value={zone.value}>
                                                {zone.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </EditorRow>
                        )}
                        <EditorRow label="Repeats">
                            <Select
                                items={FREQUENCIES}
                                onValueChange={(value) => {
                                    if (typeof value === "string") frequencyChange(value);
                                }}
                                value={recurrence?.frequency ?? "none"}
                            >
                                <SelectTrigger
                                    aria-label="Repeats"
                                    className="w-full min-w-0"
                                    data-testid="happy-agent-calendar-frequency"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {FREQUENCIES.map((frequency) => (
                                        <SelectItem key={frequency.value} value={frequency.value}>
                                            {frequency.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </EditorRow>
                        {recurrence !== null && unit !== undefined ? (
                            <>
                                <EditorRow label="Every">
                                    <CalendarNumberInput
                                        aria-label="Repeat every"
                                        max={HAPPY_AGENT_CALENDAR_INTERVAL_LIMIT}
                                        min={1}
                                        onChange={(interval) =>
                                            props.onRecurrenceChange({ ...recurrence, interval })
                                        }
                                        value={recurrence.interval}
                                    />
                                    <FieldDescription>
                                        {recurrence.interval === 1 ? unit[0] : unit[1]}
                                    </FieldDescription>
                                </EditorRow>
                                {recurrence.frequency === "weekly" ? (
                                    <EditorRow label="On">
                                        <ToggleGroup
                                            aria-label="Repeat on"
                                            multiple
                                            onValueChange={weekdaysChange}
                                            size="sm"
                                            value={[...(recurrence.weekdays ?? [startWeekday])]}
                                        >
                                            {HAPPY_AGENT_CALENDAR_WEEKDAYS.map((day) => (
                                                <ToggleGroupItem
                                                    aria-label={WEEKDAY_LETTERS[day][1]}
                                                    data-happy-desktop-ui="calendar-weekday"
                                                    key={day}
                                                    value={day}
                                                >
                                                    {WEEKDAY_LETTERS[day][0]}
                                                </ToggleGroupItem>
                                            ))}
                                        </ToggleGroup>
                                    </EditorRow>
                                ) : null}
                                <EditorRow label="Ends">
                                    <ToggleGroup
                                        aria-label="Ends"
                                        onValueChange={(value: readonly string[]) => {
                                            const kind = value[0];
                                            if (kind !== undefined) endKindChange(kind);
                                        }}
                                        size="sm"
                                        value={[recurrence.end.kind]}
                                    >
                                        <ToggleGroupItem value="never">Never</ToggleGroupItem>
                                        <ToggleGroupItem value="until">On date</ToggleGroupItem>
                                        <ToggleGroupItem value="count">After</ToggleGroupItem>
                                    </ToggleGroup>
                                    {recurrence.end.kind === "until" ? (
                                        <CalendarDateInput
                                            aria-label="Repeat until"
                                            onChange={(date) =>
                                                props.onRecurrenceChange({
                                                    ...recurrence,
                                                    end: { kind: "until", date },
                                                })
                                            }
                                            value={recurrence.end.date}
                                        />
                                    ) : null}
                                    {recurrence.end.kind === "count" ? (
                                        <>
                                            <CalendarNumberInput
                                                aria-label="Number of times"
                                                max={HAPPY_AGENT_CALENDAR_COUNT_LIMIT}
                                                min={1}
                                                onChange={(count) =>
                                                    props.onRecurrenceChange({
                                                        ...recurrence,
                                                        end: { kind: "count", count },
                                                    })
                                                }
                                                value={recurrence.end.count}
                                            />
                                            <FieldDescription>
                                                {recurrence.end.count === 1 ? "time" : "times"}
                                            </FieldDescription>
                                        </>
                                    ) : null}
                                </EditorRow>
                            </>
                        ) : null}
                        <InputGroup>
                            <InputGroupAddon>
                                <MapPinIcon />
                            </InputGroupAddon>
                            <InputGroupInput
                                aria-label="Location"
                                onChange={(event) =>
                                    props.onLocationChange(
                                        event.currentTarget.value.slice(
                                            0,
                                            HAPPY_AGENT_CALENDAR_LOCATION_LIMIT,
                                        ),
                                    )
                                }
                                placeholder="Add a location"
                                value={draft.location}
                            />
                        </InputGroup>
                        <Textarea
                            aria-label="Notes"
                            onChange={(event) =>
                                props.onNotesChange(
                                    event.currentTarget.value.slice(
                                        0,
                                        HAPPY_AGENT_CALENDAR_NOTES_LIMIT,
                                    ),
                                )
                            }
                            placeholder="Add notes"
                            rows={3}
                            value={draft.notes}
                        />
                    </FieldGroup>
                </div>
            </ScrollArea>
            <Separator />
            <div className="flex items-center gap-2">
                {editor.problem ? (
                    <FieldError className="min-w-0 flex-1">{editor.problem}</FieldError>
                ) : (
                    <span className="flex-1" />
                )}
                {isNew ? null : (
                    <Button
                        data-testid="happy-agent-calendar-delete"
                        onClick={props.onDelete}
                        size="sm"
                        variant="destructive"
                    >
                        <Trash2Icon data-icon="inline-start" />
                        {editor.series ? "Delete series" : "Delete"}
                    </Button>
                )}
                <Button
                    data-testid="happy-agent-calendar-save"
                    disabled={editor.timing === undefined}
                    onClick={props.onSave}
                    size="sm"
                >
                    Save
                </Button>
            </div>
        </div>
    );
}
