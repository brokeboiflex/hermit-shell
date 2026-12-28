import { use, type CSSProperties } from "react";
import { GaugeIcon } from "lucide-react";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./components/ui/popover";
import { Progress } from "./components/ui/progress";
import { Separator } from "./components/ui/separator";
import { Spinner } from "./components/ui/spinner";
import {
    contextCompactFraction,
    contextTokensFormat as tokensFormat,
    contextWindowTone,
} from "./contextWindowTone";
import { cn } from "./lib/utils";
import { localAgoTime, localClockTime, localDayTime } from "./localTime";
import type { UsageCreditsLabel } from "./usageLimitLabel";
import { UsageMeasureContext, usageCreditsValue, usageShare } from "./usageMeasure";
import { usageWindowTone, type UsageWindowTone } from "./usageTone";

export interface ContextMeterSessionUsage {
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly cacheReadTokens: number;
    readonly cacheWriteTokens: number;
    readonly totalCost: number;
}

export interface ContextMeterQuotaWindow {
    /** Stable within the account. */
    readonly id: string;
    readonly label: string;
    readonly usedPercent: number;
    readonly resetsAt?: number;
    /** The amount behind the percentage, already in words. */
    readonly amount?: string;
}

export interface ContextMeterProviderCredits extends UsageCreditsLabel {
    readonly available: boolean;
    readonly unlimited: boolean;
}

export interface ContextMeterProviderUsage {
    readonly serviceName: string;
    readonly accountLabel?: string;
    readonly planName?: string;
    readonly exhausted?: boolean;
    readonly windows: readonly ContextMeterQuotaWindow[];
    readonly credits?: ContextMeterProviderCredits;
    readonly updatedAt?: number;
    readonly refreshing?: boolean;
    readonly refreshError?: string;
    readonly signedOut?: boolean;
}

export interface ContextMeterProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    /** Layout placement only (margin, position). */
    readonly style?: CSSProperties;
    /** Tokens already spent in the window. Omit when no context window is declared. */
    readonly usedTokens?: number;
    /** The whole context window. Omit when no context window is declared. */
    readonly totalTokens?: number;
    /**
     * Tokens at which the daemon compacts the conversation on its own. The
     * meter speaks up as the fill approaches it. Without it the meter falls
     * back to three quarters of the window.
     */
    readonly compactTokens?: number;
    /** True when the underlying count is estimated rather than reported. */
    readonly approximate?: boolean;
    /** False while the model window is known but no provider measurement exists yet. */
    readonly measured?: boolean;
    /** Cumulative session tokens, cache ratio, and cost. */
    readonly sessionUsage?: ContextMeterSessionUsage;
    /** Active provider account plan and rate-limit windows. */
    readonly provider?: ContextMeterProviderUsage;
    /** Reference timestamp (epoch ms) for reset countdowns and freshness ages. */
    readonly now?: number;
    /** Called when the popover opens so the owner can refresh stale provider limits. */
    readonly onOpen?: () => void;
}

const RING_RADIUS = 7;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_AGE_MIN_MS = 60_000;

const COMPACT_TOKENS = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
});

const USD_WHOLE = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const USD_SUBDOLLAR = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
});

const USD_SUBCENT = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
});

function compactTokens(value: number): string {
    return COMPACT_TOKENS.format(Math.max(0, value));
}

function formatCost(value: number): string {
    const safe = Math.max(0, value);
    if (safe > 0 && safe < 0.01) return USD_SUBCENT.format(safe);
    if (safe < 1) return USD_SUBDOLLAR.format(safe);
    return USD_WHOLE.format(safe);
}

function formatCountdown(remainingMs: number): string {
    const totalMinutes = Math.max(1, Math.round(remainingMs / 60_000));
    const days = Math.floor(totalMinutes / (24 * 60));
    const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
    const minutes = totalMinutes % 60;
    if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    return `${minutes}m`;
}

function formatResetLine(
    resetsAt: number | undefined,
    now: number | undefined,
): string | undefined {
    if (resetsAt === undefined) return undefined;
    if (now === undefined) return `resets ${localClockTime(resetsAt)}`;
    const remainingMs = resetsAt - now;
    const wall = localDayTime(resetsAt, now);
    if (remainingMs <= 0) return `reset at ${wall} · updating`;
    return `resets in ${formatCountdown(remainingMs)} · ${wall}`;
}

function quotaBarClass(tone: UsageWindowTone): string {
    if (tone === "critical") return "[&_[data-slot=progress-indicator]]:bg-destructive";
    if (tone === "warning") return "[&_[data-slot=progress-indicator]]:bg-(--status-warning)";
    return "[&_[data-slot=progress-indicator]]:bg-(--success)";
}

/**
 * ContextMeter — compact circular ring inside the composer toolbar that opens
 * a detailed context-window, session token/cache/cost, and active provider
 * quota popover on hover or press.
 */
export function ContextMeter(props: ContextMeterProps) {
    const measure = use(UsageMeasureContext);
    const hasContextWindow = props.totalTokens !== undefined && props.totalTokens > 0;
    const total = hasContextWindow ? props.totalTokens! : 0;
    const measured = hasContextWindow && props.measured !== false;
    const used = measured ? Math.max(0, Math.min(props.usedTokens ?? 0, total)) : 0;
    const fraction = total === 0 ? 0 : used / total;
    const percent = Math.round(fraction * 100);
    const compactFraction = contextCompactFraction(total, props.compactTokens);
    const tone = hasContextWindow ? contextWindowTone(fraction, compactFraction) : "ample";
    const compactNote =
        props.compactTokens === undefined
            ? ""
            : ` · compacts at ${tokensFormat(props.compactTokens)}`;
    const percentText = measured ? `${props.approximate ? "~" : ""}${String(percent)}%` : "—";
    const label = measured
        ? `${tokensFormat(used)} of ${tokensFormat(total)} context tokens used${props.approximate ? ", approximate" : ""}${compactNote}`
        : hasContextWindow
          ? `Context measurement pending for a ${tokensFormat(total)} token window${compactNote}`
          : "Provider usage and limits";
    const strokeClass =
        tone === "critical"
            ? "stroke-destructive"
            : tone === "compact"
              ? "stroke-(--status-warning)"
              : "stroke-foreground";
    const contextBarClass =
        tone === "critical"
            ? "[&_[data-slot=progress-indicator]]:bg-destructive"
            : tone === "compact"
              ? "[&_[data-slot=progress-indicator]]:bg-(--status-warning)"
              : "[&_[data-slot=progress-indicator]]:bg-foreground";
    const dashOffset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, fraction)));

    const session = props.sessionUsage;
    const totalInputTokens =
        session === undefined
            ? 0
            : session.inputTokens + session.cacheReadTokens + session.cacheWriteTokens;
    const hasSessionTokens =
        session !== undefined && (totalInputTokens > 0 || session.outputTokens > 0);
    const cachePercent =
        session !== undefined && session.cacheReadTokens > 0 && totalInputTokens > 0
            ? Math.round((session.cacheReadTokens / totalInputTokens) * 100)
            : undefined;
    const hasSessionRows = hasSessionTokens || (session !== undefined && session.totalCost > 0);
    const showContextSection = hasContextWindow || hasSessionRows;

    const provider = props.provider;
    const showAccountLabel =
        provider?.accountLabel !== undefined &&
        provider.accountLabel.trim() !== "" &&
        provider.accountLabel.toLowerCase() !== provider.serviceName.toLowerCase();
    const updatedAge =
        provider?.updatedAt !== undefined &&
        props.now !== undefined &&
        props.now - provider.updatedAt >= STALE_AGE_MIN_MS
            ? localAgoTime(provider.updatedAt, props.now) +
              // Older readings name their day instead.
              (props.now - provider.updatedAt < DAY_MS ? " ago" : "")
            : undefined;

    const credits = provider?.credits;
    const showCreditsBar =
        credits !== undefined &&
        credits.available &&
        !credits.unlimited &&
        credits.usedPercent !== undefined;
    const showCreditsRow =
        credits !== undefined && !showCreditsBar && (credits.unlimited || credits.available);
    const creditsValue = credits === undefined ? "" : usageCreditsValue(credits, measure);
    const creditsShare = usageShare(credits?.usedPercent ?? 0, measure);

    if (!showContextSection && provider === undefined) return null;

    return (
        <span
            className={cn("inline-flex flex-none items-center", props.className)}
            data-happy-desktop-ui="context-meter"
            data-testid={props["data-testid"]}
            data-tone={tone}
            style={props.style}
        >
            <Popover
                onOpenChange={(open) => {
                    if (open) props.onOpen?.();
                }}
            >
                <PopoverTrigger
                    openOnHover
                    render={
                        <Button
                            aria-label={label}
                            className="rounded-full text-muted-foreground hover:text-foreground"
                            data-happy-desktop-ui="context-meter-track"
                            size="icon-xs"
                            type="button"
                            variant="ghost"
                        />
                    }
                >
                    {hasContextWindow ? (
                        <svg
                            aria-hidden="true"
                            className="size-[18px] -rotate-90"
                            viewBox="0 0 18 18"
                        >
                            <circle
                                className="stroke-muted-foreground/30"
                                cx="9"
                                cy="9"
                                fill="none"
                                r={RING_RADIUS}
                                strokeWidth="2"
                            />
                            {measured && fraction > 0 ? (
                                <circle
                                    className={strokeClass}
                                    cx="9"
                                    cy="9"
                                    fill="none"
                                    r={RING_RADIUS}
                                    strokeDasharray={RING_CIRCUMFERENCE}
                                    strokeDashoffset={dashOffset}
                                    strokeLinecap="round"
                                    strokeWidth="2"
                                />
                            ) : null}
                        </svg>
                    ) : (
                        <GaugeIcon aria-hidden="true" className="size-4" />
                    )}
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    className="w-76 gap-3 p-3.5"
                    data-happy-desktop-ui="context-meter-readout"
                    side="top"
                    sideOffset={8}
                >
                    {showContextSection ? (
                        <div className="flex flex-col gap-2">
                            <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm font-medium text-foreground">
                                    Context window
                                </span>
                                {measured ? (
                                    <span
                                        className={cn(
                                            "text-xs tabular-nums",
                                            tone === "critical"
                                                ? "font-medium text-destructive"
                                                : tone === "compact"
                                                  ? "font-medium text-(--status-warning)"
                                                  : "text-muted-foreground",
                                        )}
                                    >
                                        {percentText} used
                                    </span>
                                ) : null}
                            </div>
                            {measured ? (
                                <div className="flex flex-col gap-1.5">
                                    <Progress
                                        aria-label="Context window"
                                        className={cn(
                                            "gap-0 [&_[data-slot=progress-track]]:h-1.5",
                                            contextBarClass,
                                        )}
                                        value={percent}
                                    />
                                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                                        <span>
                                            {props.approximate ? "~" : ""}
                                            {tokensFormat(used)} / {tokensFormat(total)}
                                        </span>
                                        {props.compactTokens !== undefined ? (
                                            <span>
                                                compacts at {tokensFormat(props.compactTokens)}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>
                            ) : (
                                <span className="text-xs text-muted-foreground">
                                    {hasContextWindow
                                        ? `No context data · ${tokensFormat(total)} window`
                                        : "No context data"}
                                </span>
                            )}
                            {tone === "critical" ? (
                                <p className="text-xs text-destructive">
                                    The next turn compacts the conversation.
                                </p>
                            ) : tone === "compact" ? (
                                <p className="text-xs text-(--status-warning)">
                                    Compaction is close.
                                </p>
                            ) : null}

                            {hasSessionRows ? (
                                <div className="flex flex-col gap-1.5 pt-1 text-xs">
                                    {hasSessionTokens ? (
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-muted-foreground">Tokens</span>
                                            <span className="text-foreground tabular-nums">
                                                {compactTokens(totalInputTokens)} ↑ ·{" "}
                                                {compactTokens(session.outputTokens)} ↓
                                            </span>
                                        </div>
                                    ) : null}
                                    {cachePercent !== undefined ? (
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-muted-foreground">Cache</span>
                                            <span
                                                className={cn(
                                                    "tabular-nums",
                                                    cachePercent >= 50
                                                        ? "font-medium text-(--success)"
                                                        : "text-foreground",
                                                )}
                                            >
                                                {cachePercent}%
                                            </span>
                                        </div>
                                    ) : null}
                                    {session !== undefined && session.totalCost > 0 ? (
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-muted-foreground">Cost</span>
                                            <span className="text-foreground tabular-nums">
                                                {formatCost(session.totalCost)}
                                            </span>
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                    ) : null}

                    {showContextSection && provider !== undefined ? <Separator /> : null}

                    {provider !== undefined ? (
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                    <span className="truncate text-sm font-medium text-foreground">
                                        {provider.serviceName}
                                    </span>
                                    {provider.planName !== undefined &&
                                    provider.planName.trim() !== "" ? (
                                        <Badge variant="secondary">{provider.planName}</Badge>
                                    ) : null}
                                    {provider.exhausted ? (
                                        <Badge variant="destructive">Limit reached</Badge>
                                    ) : null}
                                </div>
                                {provider.refreshing ? (
                                    <Spinner className="size-3.5 text-muted-foreground" />
                                ) : null}
                            </div>

                            {provider.windows.length > 0 ? (
                                <div className="flex flex-col gap-2.5">
                                    {provider.windows.map((quotaWindow) => {
                                        const share = usageShare(quotaWindow.usedPercent, measure);
                                        const windowTone = usageWindowTone(100 - share.left);
                                        const resetLine =
                                            [
                                                quotaWindow.amount,
                                                formatResetLine(quotaWindow.resetsAt, props.now),
                                            ]
                                                .filter((part) => part !== undefined)
                                                .join(" · ") || undefined;
                                        return (
                                            <div
                                                className="flex flex-col gap-1"
                                                key={quotaWindow.id}
                                            >
                                                <div className="flex items-baseline justify-between gap-2 text-xs">
                                                    <span className="font-medium text-foreground">
                                                        {quotaWindow.label}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            "shrink-0 tabular-nums",
                                                            windowTone === "critical"
                                                                ? "font-medium text-destructive"
                                                                : "text-muted-foreground",
                                                        )}
                                                    >
                                                        {share.label}
                                                    </span>
                                                </div>
                                                <Progress
                                                    aria-label={`${quotaWindow.label} limit`}
                                                    className={cn(
                                                        "gap-0 [&_[data-slot=progress-track]]:h-1.5",
                                                        quotaBarClass(windowTone),
                                                    )}
                                                    getAriaValueText={() => share.label}
                                                    value={share.percent}
                                                />
                                                {resetLine !== undefined ? (
                                                    <span className="text-xs text-muted-foreground">
                                                        {resetLine}
                                                    </span>
                                                ) : null}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : provider.signedOut ? (
                                <span className="text-xs text-muted-foreground">Signed out</span>
                            ) : null}

                            {showCreditsBar ? (
                                <div className="flex flex-col gap-1">
                                    <div className="flex items-baseline justify-between gap-2 text-xs">
                                        <span className="font-medium text-foreground">
                                            {credits.label}
                                        </span>
                                        <span className="shrink-0 text-muted-foreground tabular-nums">
                                            {creditsShare.label}
                                        </span>
                                    </div>
                                    <Progress
                                        aria-label={credits.label}
                                        className={cn(
                                            "gap-0 [&_[data-slot=progress-track]]:h-1.5",
                                            quotaBarClass(usageWindowTone(100 - creditsShare.left)),
                                        )}
                                        getAriaValueText={() => creditsShare.label}
                                        value={creditsShare.percent}
                                    />
                                    {credits.value === undefined ? null : (
                                        <span className="text-xs text-muted-foreground">
                                            {credits.value}
                                        </span>
                                    )}
                                </div>
                            ) : showCreditsRow ? (
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="text-muted-foreground">{credits.label}</span>
                                    <span className="text-foreground tabular-nums">
                                        {creditsValue}
                                    </span>
                                </div>
                            ) : null}

                            {provider.refreshError !== undefined ? (
                                <p className="text-xs break-words text-destructive">
                                    {provider.windows.length > 0
                                        ? `Couldn't refresh: ${provider.refreshError}`
                                        : provider.refreshError}
                                </p>
                            ) : null}

                            {showAccountLabel || updatedAge !== undefined ? (
                                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                    {showAccountLabel ? (
                                        <span className="min-w-0 truncate">
                                            {provider.accountLabel}
                                        </span>
                                    ) : (
                                        <span />
                                    )}
                                    {updatedAge !== undefined ? (
                                        <span className="shrink-0 tabular-nums">{updatedAge}</span>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                    ) : null}
                </PopoverContent>
            </Popover>
        </span>
    );
}
