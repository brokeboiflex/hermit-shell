import { type CSSProperties } from "react";
import { Button } from "./components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./components/ui/popover";
import { Progress } from "./components/ui/progress";
import {
    contextCompactFraction,
    contextTokensFormat as tokensFormat,
    contextWindowTone,
} from "./contextWindowTone";
import { cn } from "./lib/utils";

export interface ContextMeterProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    /** Layout placement only (margin, position). */
    readonly style?: CSSProperties;
    /** Tokens already spent in the window. */
    readonly usedTokens: number;
    /** The whole context window. */
    readonly totalTokens: number;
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
}

const RING_RADIUS = 7;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * ContextMeter — how much of the model's context window the conversation has
 * spent: a compact circular ring gauge inside the composer toolbar, opening a
 * context-window readout popover on hover or press.
 */
export function ContextMeter(props: ContextMeterProps) {
    const total = Math.max(0, props.totalTokens);
    const measured = props.measured !== false;
    const used = measured ? Math.max(0, Math.min(props.usedTokens, total)) : 0;
    const fraction = total === 0 ? 0 : used / total;
    const percent = Math.round(fraction * 100);
    const compactFraction = contextCompactFraction(total, props.compactTokens);
    const tone = contextWindowTone(fraction, compactFraction);
    const compactNote =
        props.compactTokens === undefined
            ? ""
            : ` · compacts at ${tokensFormat(props.compactTokens)}`;
    const percentText = measured ? `${props.approximate ? "~" : ""}${String(percent)}%` : "—";
    const label = measured
        ? `${tokensFormat(used)} of ${tokensFormat(total)} context tokens used${props.approximate ? ", approximate" : ""}${compactNote}`
        : `Context measurement pending for a ${tokensFormat(total)} token window${compactNote}`;
    const strokeClass =
        tone === "critical"
            ? "stroke-destructive"
            : tone === "compact"
              ? "stroke-(--status-warning)"
              : "stroke-foreground";
    const dashOffset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, fraction)));

    return (
        <span
            className={cn("inline-flex flex-none items-center", props.className)}
            data-happy-desktop-ui="context-meter"
            data-testid={props["data-testid"]}
            data-tone={tone}
            style={props.style}
        >
            <Popover>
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
                    <svg aria-hidden="true" className="size-[18px] -rotate-90" viewBox="0 0 18 18">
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
                </PopoverTrigger>
                <PopoverContent
                    align="end"
                    className="w-64 gap-2 p-3"
                    data-happy-desktop-ui="context-meter-readout"
                    side="top"
                    sideOffset={8}
                >
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">Context window</span>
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
                            {measured ? `${percentText} used` : "No context data"}
                        </span>
                    </div>
                    <Progress value={measured ? percent : 0} />
                    <div className="flex flex-col gap-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-muted-foreground">Tokens</span>
                            <span className="text-foreground tabular-nums">
                                {measured
                                    ? `${tokensFormat(used)} / ${tokensFormat(total)}`
                                    : `— / ${tokensFormat(total)}`}
                            </span>
                        </div>
                        {props.compactTokens !== undefined ? (
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-muted-foreground">Compacts at</span>
                                <span className="text-foreground tabular-nums">
                                    {tokensFormat(props.compactTokens)}
                                </span>
                            </div>
                        ) : null}
                    </div>
                    {tone === "critical" ? (
                        <p className="text-xs text-destructive">
                            The next turn compacts the conversation.
                        </p>
                    ) : tone === "compact" ? (
                        <p className="text-xs text-(--status-warning)">Compaction is close.</p>
                    ) : null}
                </PopoverContent>
            </Popover>
        </span>
    );
}
