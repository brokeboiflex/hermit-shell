import type { UsageMeasure } from "happy-desktop-state";
import { PinIcon } from "lucide-react";
import { use, type ReactNode } from "react";
import { Badge } from "./components/ui/badge";
import { Progress, ProgressLabel, ProgressValue } from "./components/ui/progress";
import { Toggle } from "./components/ui/toggle";
import { cn } from "./lib/utils";
import { localDayTime } from "./localTime";
import { Tooltip } from "./Tooltip";
import type { UsageCreditsLabel } from "./usageLimitLabel";
import { UsageMeasureContext, usageCreditsValue, usageShare } from "./usageMeasure";
import { usageRingTone, type UsageRingTone } from "./UsageRing";

export type ComposerModelUsageWindow = {
    label: string;
    usedPercent: number;
    resets?: string;
    note?: string;
    capturedAt?: number;
    blocking?: boolean;
};

export type ComposerModelAccountUsage = {
    week?: ComposerModelUsageWindow;
    session?: ComposerModelUsageWindow;
    further?: readonly (ComposerModelUsageWindow & { id: string })[];
    updatedAt?: number;
    refreshing?: boolean;
    refreshError?: string;
    /** The account is not read again before this moment, in milliseconds. */
    retryAt?: number;
    limit?: { resets?: string };
    credits?: UsageCreditsLabel;
    signedOut?: boolean;
};

export type ComposerModelUsage = {
    accounts: ReadonlyMap<string, ComposerModelAccountUsage>;
    now: number;
};

export type ComposerModelUsageWatch = {
    subscribe(listener: (usage: ComposerModelUsage) => void): () => void;
    refresh(accounts: readonly string[]): void;
};

export const COMPOSER_MODEL_USAGE_TONE_BADGE: Record<
    UsageRingTone,
    "secondary" | "default" | "destructive"
> = {
    ample: "secondary",
    low: "default",
    critical: "destructive",
};

const USAGE_WINDOW_NAMES = { week: "Weekly", session: "Session", month: "Monthly" } as const;
const USAGE_WINDOW_STALE_MS = 10 * 60_000;

/** Lets a reader keep single limits elsewhere, each by its id within the account. */
export type ComposerModelUsagePinning = {
    /** The account's pins, each with the name it was pinned under. */
    pins: readonly { limitId: string; label: string }[];
    onToggle(limitId: string, label: string): void;
};

/** An account's windows in reading order, each under the id it is pinned by. */
export function composerModelUsageWindows(
    usage: ComposerModelAccountUsage | undefined,
): readonly (ComposerModelUsageWindow & { id: string })[] {
    return [
        ...(usage?.week ? [{ id: "weekly", ...usage.week }] : []),
        ...(usage?.session ? [{ id: "fiveHour", ...usage.session }] : []),
        ...(usage?.further ?? []),
    ];
}

export function composerModelUsageWarning(
    usage: ComposerModelAccountUsage | undefined,
    measure: UsageMeasure,
) {
    const windows = [
        ["week", usage?.week],
        ["session", usage?.session],
        ["month", usage?.further?.find(({ id }) => id === "monthly")],
    ] as const;
    const candidates = windows.flatMap(([kind, window]) => {
        if (window === undefined) return [];
        const share = usageShare(window.usedPercent, measure);
        const tone = usageRingTone(share.left, window.blocking === true);
        return tone === "ample" ? [] : [{ kind, window, share, tone }];
    });
    // What stops the account now comes before a week that is merely low.
    const warning = candidates.find(({ window }) => window.blocking === true) ?? candidates[0];
    if (warning === undefined) return undefined;
    const name = `${USAGE_WINDOW_NAMES[warning.kind]} limit`;
    const resets = warning.window.resets ? ` · ${warning.window.resets}` : "";
    return {
        ...warning,
        label:
            warning.window.blocking === true
                ? `${name} reached${resets}`
                : `${name} · ${warning.share.label}${resets}`,
    };
}

export function ComposerModelAccountGauge(props: {
    usage: ComposerModelAccountUsage | undefined;
    className?: string;
}) {
    const measure = use(UsageMeasureContext);
    const usage = props.usage;
    if (usage?.signedOut)
        return (
            <Badge
                className={props.className}
                data-happy-desktop-ui="composer-model-control-signed-out"
                variant="destructive"
            >
                Signed out
            </Badge>
        );
    const windows = composerModelUsageWindows(usage).filter(
        ({ id }) => id === "weekly" || id === "fiveHour" || id === "monthly",
    );
    // The figure is the one its colour is about.
    const window = windows.find(({ blocking }) => blocking === true) ?? windows[0];
    if (usage === undefined || window === undefined) return null;
    const share = usageShare(window.usedPercent, measure);
    const tone = usageRingTone(share.left, usage.limit !== undefined);
    return (
        <Badge
            className={props.className}
            data-happy-desktop-ui="composer-model-control-usage-gauge"
            aria-label={`${window.label}: ${share.label}`}
            data-tone={tone}
            role="img"
            title={`${window.label}: ${share.label}`}
            variant={COMPOSER_MODEL_USAGE_TONE_BADGE[tone]}
        >
            {`${String(share.percent)}%`}
        </Badge>
    );
}

export function ComposerModelHeaderUsage(props: { usage: ComposerModelAccountUsage | undefined }) {
    const warning = composerModelUsageWarning(props.usage, use(UsageMeasureContext));
    if (warning === undefined) return null;
    return (
        <Badge
            data-happy-desktop-ui="composer-model-control-header-usage"
            aria-label={warning.label}
            data-window={warning.kind}
            role="img"
            title={warning.label}
            variant={COMPOSER_MODEL_USAGE_TONE_BADGE[warning.tone]}
        >
            {`${String(warning.share.percent)}%`}
        </Badge>
    );
}

function UsageWindowProgress(props: { window: ComposerModelUsageWindow; tagged: boolean }) {
    const window = props.window;
    const share = usageShare(window.usedPercent, use(UsageMeasureContext));
    const progress = (
        <Progress
            className="w-full min-w-0"
            data-happy-desktop-ui={props.tagged ? "composer-model-control-usage" : undefined}
            getAriaValueText={() => share.label}
            value={share.percent}
        >
            <ProgressLabel>
                {window.label}
                {window.resets ? (
                    <span className="font-normal text-muted-foreground"> {window.resets}</span>
                ) : null}
            </ProgressLabel>
            <ProgressValue>{() => share.label}</ProgressValue>
        </Progress>
    );
    if (window.note === undefined) return progress;
    return (
        <div className="flex w-full min-w-0 flex-col gap-1">
            {progress}
            <p
                className="text-xs text-muted-foreground"
                data-happy-desktop-ui={
                    props.tagged ? "composer-model-control-usage-note" : undefined
                }
            >
                {window.note}
            </p>
        </div>
    );
}

function usageAge(at: number, now: number): string {
    const minutes = Math.floor((now - at) / 60_000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${String(minutes)} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 20) return `${String(hours)} hr ago`;
    return localDayTime(at, now);
}

function usageFreshnessLines(usage: ComposerModelAccountUsage, now: number) {
    const windows = composerModelUsageWindows(usage);
    const newest = Math.max(
        usage.updatedAt ?? 0,
        ...windows.map((window) => window.capturedAt ?? 0),
    );
    const behind = windows.filter(
        (window) =>
            window.capturedAt !== undefined && newest - window.capturedAt > USAGE_WINDOW_STALE_MS,
    );
    const updated = usage.refreshing
        ? "Updating…"
        : usage.refreshError !== undefined
          ? usage.updatedAt === undefined
              ? "Couldn't refresh"
              : `Updated ${localDayTime(usage.updatedAt, now)} · couldn't refresh`
          : usage.updatedAt === undefined
            ? undefined
            : `Updated ${usageAge(usage.updatedAt, now)}`;
    if (
        updated === undefined &&
        behind.length === 0 &&
        usage.limit === undefined &&
        usage.signedOut !== true
    )
        return undefined;
    return { behind, updated };
}

/** Why the last read failed, and when the next one may happen if that is known. */
function usageFailure(usage: ComposerModelAccountUsage, now: number): string | undefined {
    if (usage.refreshError === undefined) return undefined;
    return usage.retryAt === undefined || usage.retryAt <= now
        ? usage.refreshError
        : `${usage.refreshError} · next try ${localDayTime(usage.retryAt, now)}`;
}

function UsageFreshness(props: {
    usage: ComposerModelAccountUsage;
    now: number;
    tagged: boolean;
    failureExplained: boolean;
}) {
    const { usage, now, tagged } = props;
    const lines = usageFreshnessLines(usage, now);
    if (lines === undefined) return null;
    const { behind, updated } = lines;
    const failure = usageFailure(usage, now);
    return (
        <div
            className="flex flex-col items-start gap-1"
            data-happy-desktop-ui={tagged ? "composer-model-control-usage-freshness" : undefined}
        >
            {usage.signedOut ? (
                <Badge
                    data-happy-desktop-ui={
                        tagged ? "composer-model-control-usage-signed-out" : undefined
                    }
                    variant="destructive"
                >
                    Signed out
                </Badge>
            ) : usage.limit ? (
                <Badge
                    data-happy-desktop-ui={
                        tagged ? "composer-model-control-usage-limit" : undefined
                    }
                    variant="destructive"
                >
                    {usage.limit.resets ? `Limit resets ${usage.limit.resets}` : "Limit reached"}
                </Badge>
            ) : null}
            {updated === undefined ? null : (
                <p
                    className="text-xs text-muted-foreground"
                    data-failed={usage.refreshError === undefined ? undefined : ""}
                    data-refreshing={usage.refreshing ? "" : undefined}
                    title={props.failureExplained ? undefined : failure}
                >
                    {updated}
                    {props.failureExplained || failure === undefined ? null : (
                        <span className="sr-only">: {failure}</span>
                    )}
                </p>
            )}
            {props.failureExplained && failure !== undefined ? (
                <p
                    className={cn(
                        "max-w-full text-xs break-words",
                        // An older reading still stands, so the failure is a note beside it.
                        usage.updatedAt === undefined
                            ? "text-destructive"
                            : "text-muted-foreground",
                    )}
                    data-happy-desktop-ui={
                        tagged ? "composer-model-control-usage-failure" : undefined
                    }
                >
                    {failure}
                </p>
            ) : null}
            {behind.map((window) => (
                <p
                    className="text-xs text-muted-foreground"
                    data-happy-desktop-ui={
                        tagged ? "composer-model-control-usage-window-age" : undefined
                    }
                    key={window.id}
                >
                    {`${window.label} as of ${localDayTime(window.capturedAt ?? 0, now)}`}
                </p>
            ))}
        </div>
    );
}

/** A limit's row, with the button that pins it where the reader can pin. */
function UsageRow(props: {
    id: string;
    label: string;
    pinning: ComposerModelUsagePinning | undefined;
    children: ReactNode;
}) {
    const { id, label, pinning } = props;
    if (pinning === undefined) return props.children;
    const pinned = pinning.pins.some(({ limitId }) => limitId === id);
    return (
        <div className="flex items-start gap-2">
            {props.children}
            <Tooltip
                className="shrink-0"
                label={pinned ? "Unpin from the sidebar" : "Pin to the sidebar"}
            >
                <Toggle
                    aria-label={`Pin ${label} to the sidebar`}
                    className={cn("size-6 min-w-6 p-0", !pinned && "text-muted-foreground")}
                    data-happy-desktop-ui="composer-model-control-usage-pin"
                    onPressedChange={() => pinning.onToggle(id, label)}
                    pressed={pinned}
                    size="sm"
                >
                    <PinIcon className={pinned ? "fill-current" : undefined} />
                </Toggle>
            </Tooltip>
        </div>
    );
}

function UsageDetailsBody(props: {
    usage: ComposerModelAccountUsage | undefined;
    now: number | undefined;
    tagged: boolean;
    pinning?: ComposerModelUsagePinning | undefined;
    failureExplained?: boolean | undefined;
}) {
    const measure = use(UsageMeasureContext);
    const usage = props.usage;
    const windows = composerModelUsageWindows(usage);
    const credits = usage?.credits;
    // A pinned limit the vendor no longer reports stays listed, so it can be unpinned.
    const unread = (props.pinning?.pins ?? []).filter(({ limitId }) =>
        limitId === "credits"
            ? credits === undefined
            : windows.every((window) => window.id !== limitId),
    );
    return (
        <>
            {windows.map((window) => (
                <UsageRow
                    id={window.id}
                    key={window.id}
                    label={window.label}
                    pinning={props.pinning}
                >
                    <UsageWindowProgress tagged={props.tagged} window={window} />
                </UsageRow>
            ))}
            {credits ? (
                <UsageRow id="credits" label={credits.label} pinning={props.pinning}>
                    <div
                        className="flex w-full min-w-0 items-baseline justify-between gap-3 text-sm"
                        data-happy-desktop-ui={
                            props.tagged ? "composer-model-control-usage-credits" : undefined
                        }
                    >
                        <span className="font-medium">{credits.label}</span>
                        <span className="text-muted-foreground tabular-nums">
                            {usageCreditsValue(credits, measure)}
                        </span>
                    </div>
                </UsageRow>
            ) : null}
            {unread.map(({ limitId, label }) => (
                <UsageRow id={limitId} key={limitId} label={label} pinning={props.pinning}>
                    <div className="flex w-full min-w-0 items-baseline justify-between gap-3 text-sm">
                        <span className="font-medium">{label}</span>
                        <span className="text-muted-foreground">Unknown</span>
                    </div>
                </UsageRow>
            ))}
            {windows.length > 0 || credits || unread.length > 0 ? null : (
                <p
                    className="text-sm text-muted-foreground"
                    data-happy-desktop-ui={
                        props.tagged ? "composer-model-control-usage-unknown" : undefined
                    }
                >
                    Usage unknown
                </p>
            )}
            {usage && props.now !== undefined ? (
                <UsageFreshness
                    failureExplained={props.failureExplained === true}
                    now={props.now}
                    tagged={props.tagged}
                    usage={usage}
                />
            ) : null}
        </>
    );
}

export function ComposerModelAccountUsageDetails(props: {
    usage: ComposerModelAccountUsage | undefined;
    now: number | undefined;
    className?: string;
    /** Offers a pin beside every limit. */
    pinning?: ComposerModelUsagePinning | undefined;
    /** Spells out why a read failed instead of leaving it to the line's tooltip. */
    failureExplained?: boolean;
    reserve?: readonly (ComposerModelAccountUsage | undefined)[];
}) {
    const reserve = props.reserve ? [...new Set(props.reserve)] : [];
    return (
        // A grid, so the reserved copies share one cell and the tallest sets its height.
        <div
            className={cn(
                "grid in-data-[slot=dropdown-menu-content]:px-1.5 in-data-[slot=dropdown-menu-content]:py-1 in-data-[slot=dropdown-menu-sub-content]:px-1.5 in-data-[slot=dropdown-menu-sub-content]:py-1",
                props.className,
            )}
            data-happy-desktop-ui="composer-model-control-usage-details"
        >
            <div className="col-start-1 row-start-1 flex min-w-0 flex-col gap-3">
                <UsageDetailsBody
                    failureExplained={props.failureExplained}
                    now={props.now}
                    pinning={props.pinning}
                    tagged
                    usage={props.usage}
                />
            </div>
            {reserve.map((candidate, index) => (
                <div
                    aria-hidden="true"
                    className="invisible col-start-1 row-start-1 flex min-w-0 flex-col gap-3"
                    key={index}
                >
                    <UsageDetailsBody now={props.now} tagged={false} usage={candidate} />
                </div>
            ))}
        </div>
    );
}
