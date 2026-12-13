import { type CSSProperties } from "react";
import { Badge } from "./components/ui/badge";
import { Progress } from "./components/ui/progress";
import { Tooltip, TooltipContent, TooltipTrigger } from "./components/ui/tooltip";
import {
    contextCompactFraction,
    contextTokensFormat as tokensFormat,
    contextWindowTone,
} from "./contextWindowTone";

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

/**
 * ContextMeter — how much of the model's context window the conversation has
 * spent: a short stock Progress at the end of the composer's control row, with
 * the percentage and token counts in a stock Tooltip on hover.
 *
 * It belongs to the message being written: the reader is about to type one
 * more and wants to know whether it still fits. At rest only the bar shows.
 * Once compaction is close, a Badge beside it says how full the window is —
 * outline while there is still room to finish a thought, destructive when the
 * next turn compacts.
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
    return (
        <span
            className={["inline-flex flex-none items-center gap-2", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="context-meter"
            data-testid={props["data-testid"]}
            data-tone={tone}
            style={props.style}
        >
            {measured && tone !== "ample" ? (
                <Badge
                    data-happy-desktop-ui="context-meter-badge"
                    variant={tone === "critical" ? "destructive" : "outline"}
                >
                    {percentText} used
                </Badge>
            ) : null}
            <Tooltip>
                <TooltipTrigger
                    render={
                        <Progress
                            aria-label={label}
                            className="w-16"
                            data-happy-desktop-ui="context-meter-track"
                            value={measured ? percent : null}
                        />
                    }
                />
                <TooltipContent data-happy-desktop-ui="context-meter-readout">
                    {measured
                        ? `${percentText} · ${tokensFormat(used)}/${tokensFormat(total)} tokens${compactNote}`
                        : `Waiting for the first measurement · ${tokensFormat(total)} token window${compactNote}`}
                    {tone === "critical"
                        ? " — the next turn compacts the conversation"
                        : tone === "compact"
                          ? " — compaction is close"
                          : ""}
                </TooltipContent>
            </Tooltip>
        </span>
    );
}
