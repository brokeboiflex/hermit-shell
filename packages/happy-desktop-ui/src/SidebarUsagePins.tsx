import type {
    HappyAgentProviderUsageEntry,
    HappyAgentProviderUsageSnapshot,
    UsageDisplaySnapshot,
    UsageMeasure,
    UsagePin,
} from "happy-desktop-state";
import { usageAccountRank } from "happy-desktop-state";
import { TriangleAlertIcon } from "lucide-react";
import { use } from "react";
import { Button } from "./components/ui/button";
import { Progress } from "./components/ui/progress";
import {
    composerModelUsageWindows,
    type ComposerModelAccountUsage,
    type ComposerModelUsageWindow,
} from "./ComposerModelUsage";
import { happyAgentComposerModelUsageProject } from "./happyAgentComposerModelControl";
import { cn } from "./lib/utils";
import { Tooltip } from "./Tooltip";
import type { UsageCreditsLabel } from "./usageLimitLabel";
import { UsageMeasureContext, usageCreditsValue, usageShare } from "./usageMeasure";
import { usageRingTone } from "./UsageRing";

export interface SidebarUsagePin {
    readonly limitId: string;
    /** The limit, such as "Week". */
    readonly label: string;
    /** Absent for a balance, and while the limit has not been read. */
    readonly window?: ComposerModelUsageWindow;
    /** The balance, where that is what is pinned. */
    readonly credits?: UsageCreditsLabel;
}

/** One account and the limits of it that are pinned. */
export interface SidebarUsageAccount {
    readonly providerId: string;
    readonly name: string;
    readonly pins: readonly SidebarUsagePin[];
    /** Why the figures may be old or missing. */
    readonly problem?: string;
}

export interface SidebarUsagePinsProps {
    readonly accounts: readonly SidebarUsageAccount[];
    /** Opens the Usage settings, where limits are pinned and unpinned. */
    readonly onOpen: () => void;
}

/** How many limits share a line; a balance has one to itself. Fixed, so a longer figure adds none. */
const PINS_PER_LINE = 2;

/**
 * SidebarUsagePins: the pinned limits above the sidebar's status bar, one line
 * per account, and one more for every further two of its limits. An account with
 * a single pin has room for its meter. A pin stands from the moment it is
 * pinned, with a dash until its account has been read, so a reading that
 * arrives moves nothing. The button lies under its account's figures, so they
 * keep their stock Progress, which a button may not hold.
 */
export function SidebarUsagePins(props: SidebarUsagePinsProps) {
    const measure = use(UsageMeasureContext);
    if (props.accounts.length === 0) return null;
    return (
        <div className="flex w-full flex-col py-1" data-happy-desktop-ui="sidebar-usage-pins">
            {props.accounts.map((account) => {
                const sentence = accountSentence(account, measure);
                return (
                    <div
                        className="relative"
                        data-happy-desktop-ui="sidebar-usage-account"
                        key={account.providerId}
                    >
                        <Tooltip className="absolute inset-0" label={sentence}>
                            <Button
                                aria-label={`Usage: ${sentence}`}
                                className="size-full active:not-aria-[haspopup]:translate-y-0"
                                onClick={props.onOpen}
                                variant="ghost"
                            />
                        </Tooltip>
                        <SidebarUsageAccountLines account={account} measure={measure} />
                    </div>
                );
            })}
        </div>
    );
}

function accountSentence(account: SidebarUsageAccount, measure: UsageMeasure): string {
    const pins = account.pins.map((pin) => {
        const value = pin.window
            ? usageShare(pin.window.usedPercent, measure).label
            : pin.credits && usageCreditsValue(pin.credits, measure);
        const resets = pin.window?.resets ? ` (${pin.window.resets})` : "";
        return `${pin.label} ${value ?? "unknown"}${resets}`;
    });
    return [`${account.name} ${pins.join(", ")}`, account.problem]
        .filter((part) => part !== undefined)
        .join(", ");
}

function SidebarUsageAccountLines(props: { account: SidebarUsageAccount; measure: UsageMeasure }) {
    const { account, measure } = props;
    const lines: SidebarUsagePin[][] = [];
    for (const pin of account.pins) {
        const last = lines.at(-1);
        if (
            last === undefined ||
            last.length === PINS_PER_LINE ||
            pin.limitId === "credits" ||
            last[0]!.limitId === "credits"
        )
            lines.push([pin]);
        else last.push(pin);
    }
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none relative flex min-w-0 flex-col px-2 text-xs"
        >
            {lines.map((pins, line) => (
                <div
                    className={cn("flex h-5 min-w-0 items-center gap-2", line > 0 && "justify-end")}
                    key={pins[0]!.limitId}
                >
                    {line === 0 ? (
                        <span className="min-w-12 flex-1 truncate">{account.name}</span>
                    ) : null}
                    {line === 0 && account.problem !== undefined ? (
                        <TriangleAlertIcon className="size-3 shrink-0 text-sidebar-foreground/70" />
                    ) : null}
                    {pins.map((pin) => (
                        <SidebarUsagePinValue
                            key={pin.limitId}
                            measure={measure}
                            metered={account.pins.length === 1}
                            pin={pin}
                        />
                    ))}
                </div>
            ))}
        </div>
    );
}

function SidebarUsagePinValue(props: {
    pin: SidebarUsagePin;
    measure: UsageMeasure;
    metered: boolean;
}) {
    const { pin, measure } = props;
    const share = pin.window && usageShare(pin.window.usedPercent, measure);
    const tone = share && usageRingTone(share.left, pin.window?.blocking === true);
    return (
        <div className="flex min-w-0 items-center gap-1" data-happy-desktop-ui="sidebar-usage-pin">
            <span className="max-w-20 min-w-0 truncate text-sidebar-foreground/70">
                {pin.label}
            </span>
            {props.metered && pin.limitId !== "credits" ? (
                <div className="w-10 shrink-0">
                    {share ? (
                        <Progress
                            className={cn(
                                tone === "critical" &&
                                    "[&_[data-slot=progress-indicator]]:bg-destructive",
                                tone === "low" &&
                                    "[&_[data-slot=progress-indicator]]:bg-(--status-warning)",
                            )}
                            value={share.percent}
                        />
                    ) : null}
                </div>
            ) : null}
            <span
                className={cn(
                    "min-w-8 truncate text-right tabular-nums",
                    // A figure is always whole; a balance in words may give way.
                    pin.credits === undefined && "shrink-0",
                    tone === "critical" && "text-destructive",
                    tone === "low" && "text-(--status-warning)",
                )}
            >
                {share
                    ? `${String(share.percent)}%`
                    : pin.credits
                      ? usageCreditsValue(pin.credits, measure)
                      : "—"}
            </span>
        </div>
    );
}

/**
 * What is pinned: the reader's own choice or, until they make one, each
 * account's week and session, or its first limit when it has neither. An account
 * whose limits cannot be read now keeps the ones it had, and before any account
 * is known the last ones shown hold their place.
 */
export function happyAgentUsagePins(
    display: UsageDisplaySnapshot,
    providers: readonly HappyAgentProviderUsageEntry[],
    projected?: ReadonlyMap<string, ComposerModelAccountUsage>,
): readonly UsagePin[] {
    if (display.pinsChosen || providers.length === 0) return display.pins;
    const usage =
        projected ?? happyAgentComposerModelUsageProject({ providers, loading: false }, 0);
    return providers.flatMap(({ providerId }) => {
        const windows = composerModelUsageWindows(usage.get(providerId));
        if (windows.length === 0)
            return display.pins.filter((pin) => pin.providerId === providerId);
        const main = windows.filter(({ id }) => id === "weekly" || id === "fiveHour");
        return (main.length > 0 ? main : windows.slice(0, 1)).map(({ id, label }) => ({
            providerId,
            limitId: id,
            label,
        }));
    });
}

/**
 * The pins this machine can answer, by account in the reader's order. A pin for
 * an account it does not have, or one the reader hid, is left out.
 */
export function happyAgentSidebarUsageAccounts(
    display: UsageDisplaySnapshot,
    snapshot: HappyAgentProviderUsageSnapshot,
    accountName: (providerId: string) => string,
    now: number,
): readonly SidebarUsageAccount[] {
    const usage = happyAgentComposerModelUsageProject(snapshot, now);
    const accounts = new Set(snapshot.providers.map((provider) => provider.providerId));
    const pinned = happyAgentUsagePins(display, snapshot.providers, usage);
    return [...new Set(pinned.map((pin) => pin.providerId))]
        .filter(
            (providerId) =>
                !display.hiddenAccounts.includes(providerId) &&
                (snapshot.loadedAt === undefined
                    ? snapshot.forbidden !== true
                    : accounts.has(providerId)),
        )
        .sort(
            (left, right) =>
                usageAccountRank(display.accountOrder, left) -
                usageAccountRank(display.accountOrder, right),
        )
        .map((providerId) => {
            const account = usage.get(providerId);
            const windows = composerModelUsageWindows(account);
            const problem = account?.signedOut ? "Signed out" : account?.refreshError;
            return {
                providerId,
                name: accountName(providerId),
                pins: pinned
                    .filter((pin) => pin.providerId === providerId)
                    .map(({ limitId, label }) => {
                        const window = windows.find(({ id }) => id === limitId);
                        const credits = limitId === "credits" ? account?.credits : undefined;
                        return {
                            limitId,
                            label: window?.label ?? credits?.label ?? label,
                            ...(window === undefined ? {} : { window }),
                            ...(credits === undefined ? {} : { credits }),
                        };
                    }),
                ...(problem === undefined ? {} : { problem }),
            };
        });
}
