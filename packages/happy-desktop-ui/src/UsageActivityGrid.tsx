import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./components/ui/tooltip";
import { cn } from "./lib/utils";
import { ScrollArea } from "./Scrollbar";

/** One local day of token use, as the grid draws it. */
export interface UsageActivityDay {
    /** The local day, `YYYY-MM-DD`. */
    readonly date: string;
    /** Input, output and cache-write tokens; cache reads would flatten every other day. */
    readonly tokens: number;
    /** The models that spent the most that day, most first. */
    readonly models: readonly { readonly modelId: string; readonly tokens: number }[];
}

export interface UsageActivityGridProps {
    /** Every day from the first one known to today, oldest first, with no gaps. */
    readonly days: readonly UsageActivityDay[];
    /**
     * `year` lays the days out in week columns, Monday at the top, with month
     * and weekday labels; `strip` puts them in one row with no labels.
     */
    readonly variant?: "year" | "strip";
    readonly "aria-label": string;
}

const CELL = 10;
const GAP = 2;
const STEP = CELL + GAP;
const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""] as const;

const TOKENS = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const DAY_TEXT = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
});
const MONTH_TEXT = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

/** A `YYYY-MM-DD` as the UTC midnight that names it, so no time zone moves it a day. */
function dayOf(date: string): Date {
    return new Date(`${date}T00:00:00Z`);
}

/** Monday is 0. */
function weekdayOf(date: string): number {
    return (dayOf(date).getUTCDay() + 6) % 7;
}

/**
 * Five levels: none, then the quartiles of the days that used anything, so one
 * enormous day does not wash every other day out to the palest shade.
 */
function levelsOf(days: readonly UsageActivityDay[]): (tokens: number) => number {
    const used = days
        .map((day) => day.tokens)
        .filter((tokens) => tokens > 0)
        .sort((left, right) => left - right);
    if (used.length === 0) return () => 0;
    const at = (share: number) => used[Math.min(used.length - 1, Math.floor(share * used.length))]!;
    const cuts = [at(0.25), at(0.5), at(0.75)];
    return (tokens) => {
        if (tokens <= 0) return 0;
        if (tokens <= cuts[0]!) return 1;
        if (tokens <= cuts[1]!) return 2;
        if (tokens <= cuts[2]!) return 3;
        return 4;
    };
}

/** A cell's shade by level: the muted fill, then the primary ink at four strengths. */
const LEVEL_FILL = [
    "bg-muted",
    "bg-primary/25",
    "bg-primary/45",
    "bg-primary/70",
    "bg-primary",
] as const;

/**
 * Opens on today: the newest weeks are at the end. Module-level, so React sees
 * one ref for the grid's whole life and does not scroll it back on a re-render.
 */
function scrollToToday(element: HTMLDivElement | null): void {
    if (element) element.scrollLeft = element.scrollWidth;
}

function tokensText(tokens: number): string {
    return `${TOKENS.format(tokens)} ${tokens === 1 ? "token" : "tokens"}`;
}

/**
 * C-342 UsageActivityGrid — a GitHub-style grid of daily token use: one cell a
 * day, its shade the day's tokens against the other days shown. Only the days
 * handed to it are drawn; nothing is padded before the first.
 *
 * Hovering or focusing a cell shows its date, its total and the models that
 * spent most that day in one stock Tooltip shared by every cell (each cell is
 * a detached trigger carrying its day as the payload), so the grid itself
 * never moves. Cells are placed absolutely inside a box sized to the grid, on
 * a 12px pitch, so hovering never reflows it.
 */
export function UsageActivityGrid(props: UsageActivityGridProps) {
    const variant = props.variant ?? "year";
    const days = props.days;
    const level = levelsOf(days);
    const first = days[0];
    // The year opens on its first day's weekday; the strip has no weekdays.
    const offset = variant === "year" && first ? weekdayOf(first.date) : 0;
    const position = (index: number) =>
        variant === "year"
            ? {
                  column: Math.floor((index + offset) / 7),
                  row: (index + offset) % 7,
              }
            : { column: index, row: 0 };
    const columns = days.length === 0 ? 0 : position(days.length - 1).column + 1;
    const rows = variant === "year" ? 7 : 1;
    const months =
        variant === "year"
            ? days.flatMap((day, index) => {
                  const { column } = position(index);
                  const starts = index === 0 || day.date.endsWith("-01");
                  return starts ? [{ column, label: MONTH_TEXT.format(dayOf(day.date)) }] : [];
              })
            : [];
    // A month label needs three columns of room; the earlier one gives way.
    const monthLabels = months.filter(
        (month, index) =>
            months[index + 1] === undefined || months[index + 1]!.column - month.column >= 3,
    );
    return (
        <ScrollArea
            axes="horizontal"
            className="max-w-full"
            data-happy-desktop-ui="usage-activity-grid"
            data-variant={variant}
            viewportClassName="flex"
            viewportRef={scrollToToday}
        >
            <div className="flex flex-none gap-1.5">
                {variant === "year" ? (
                    // Under the month row: its 16px line and 4px gap.
                    <div
                        aria-hidden="true"
                        className="flex flex-none flex-col gap-0.5 pt-5 text-[9px] leading-[10px] text-muted-foreground"
                    >
                        {WEEKDAY_LABELS.map((label, row) => (
                            <span className="h-2.5" key={row}>
                                {label}
                            </span>
                        ))}
                    </div>
                ) : null}
                <div className="flex flex-none flex-col gap-1">
                    {variant === "year" ? (
                        <div
                            aria-hidden="true"
                            className="relative h-4 text-[11px] leading-4 whitespace-nowrap text-muted-foreground"
                            style={{ width: `${String(columns * STEP - GAP)}px` }}
                        >
                            {monthLabels.map((month) => (
                                <span
                                    className="absolute top-0"
                                    key={month.column}
                                    style={{ left: `${String(month.column * STEP)}px` }}
                                >
                                    {month.label}
                                </span>
                            ))}
                        </div>
                    ) : null}
                    <TooltipProvider delay={0}>
                        <div
                            aria-label={props["aria-label"]}
                            className="relative flex-none"
                            role="img"
                            style={{
                                width: `${String(columns * STEP - GAP)}px`,
                                height: `${String(rows * STEP - GAP)}px`,
                            }}
                        >
                            {days.map((day, index) => {
                                const { column, row } = position(index);
                                return (
                                    <Tooltip key={day.date}>
                                        <TooltipTrigger
                                            delay={0}
                                            render={
                                                <span
                                                    className={cn(
                                                        "absolute size-2.5 rounded-[2px] hover:outline hover:outline-muted-foreground",
                                                        LEVEL_FILL[level(day.tokens)],
                                                    )}
                                                    data-level={level(day.tokens)}
                                                    style={{
                                                        left: `${String(column * STEP)}px`,
                                                        top: `${String(row * STEP)}px`,
                                                    }}
                                                />
                                            }
                                        />
                                        <TooltipContent data-happy-desktop-ui="usage-activity-bubble">
                                            <div className="flex flex-col gap-0.5 tabular-nums">
                                                <span className="font-medium">
                                                    {DAY_TEXT.format(dayOf(day.date))}
                                                </span>
                                                <span>
                                                    {day.tokens > 0
                                                        ? tokensText(day.tokens)
                                                        : "No usage"}
                                                </span>
                                                {day.models.slice(0, 3).map((model) => (
                                                    <span
                                                        className="flex justify-between gap-3 opacity-70"
                                                        key={model.modelId}
                                                    >
                                                        <span className="font-mono">
                                                            {model.modelId}
                                                        </span>
                                                        <span>{TOKENS.format(model.tokens)}</span>
                                                    </span>
                                                ))}
                                            </div>
                                        </TooltipContent>
                                    </Tooltip>
                                );
                            })}
                        </div>
                    </TooltipProvider>
                </div>
            </div>
        </ScrollArea>
    );
}
