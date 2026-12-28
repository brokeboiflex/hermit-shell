import type {
    HappyAgentDailyUsage,
    HappyAgentProviderModelTokenUsage,
    HappyAgentProviderTokenCounts,
    HappyAgentProviderUsageEntry,
    UsageDisplaySnapshot,
    UsageMeasure,
    UsagePin,
    UserError,
} from "happy-desktop-state";
import { usageAccountRank, usageDisplayStoreNoop } from "happy-desktop-state";
import { GripVerticalIcon } from "lucide-react";
import { Fragment, useId, useState } from "react";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldLabel,
    FieldTitle,
} from "../../components/ui/field";
import {
    Item,
    ItemContent,
    ItemDescription,
    ItemFooter,
    ItemGroup,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import { Switch } from "../../components/ui/switch";
import { ComposerModelAccountUsageDetails } from "../../ComposerModelControl";
import { EmptyState } from "../../EmptyState";
import { happyAgentComposerModelUsageProject } from "../../happyAgentComposerModelControl";
import { UsageActivityGrid, type UsageActivityDay } from "../../UsageActivityGrid";
import { REORDERING_LIST_STATIC, ReorderingList } from "../../ReorderingList";
import { SegmentedControl } from "../../SegmentedControl";
import { happyAgentUsagePins } from "../../SidebarUsagePins";
import { usageEntryTells } from "../../usageLimitLabel";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { providerAccountName } from "./providerAccountName";

export interface HappyAgentUsageSettingsProps {
    /** Every configured provider account, in the order they should be read. */
    providers: readonly HappyAgentUsageProviderRow[];
    /** True before the first reading arrives, so "no accounts" is not claimed early. */
    loading?: boolean;
    /** The reading itself failed. It is said only where nothing was ever read. */
    error?: UserError;
    /**
     * The days that spent tokens, for the activity grid. Absent where the
     * server keeps no daily history, which shows no grid at all.
     */
    history?: HappyAgentDailyUsage;
    /** Whether providers are asked about usage. Absent, there is no switch. */
    checksEnabled?: boolean;
    /** Why the last change to `checksEnabled` was refused. */
    checksError?: UserError;
    onChecksEnabledChange?: (enabled: boolean) => void;
    /** Now, in milliseconds: resets and ages are told from it. Absent, no age is told. */
    currentTime?: number;
    /** How the reader set usage to show; as it comes when absent. */
    display?: UsageDisplaySnapshot;
    onMeasureSelect?: (measure: UsageMeasure) => void;
    /** `shown` is every pin the reader sees now, theirs or not yet. */
    onPinToggle?: (pin: UsagePin, shown: readonly UsagePin[]) => void;
    onAccountShownChange?: (providerId: string, shown: boolean) => void;
    onAccountOrderChange?: (providerIds: readonly string[]) => void;
}

const MEASURE_SEGMENTS: { value: UsageMeasure; label: string }[] = [
    { value: "left", label: "Left" },
    { value: "used", label: "Used" },
];

/** Usage joined to the authoritative provider catalog by its stable routing ID. */
export interface HappyAgentUsageProviderRow extends HappyAgentProviderUsageEntry {
    readonly name?: string;
    readonly typeName?: string;
}

/** The rolling windows a model's tokens are reported for, in the order they are read. */
const TOKEN_WINDOWS = [
    { key: "day", label: "day" },
    { key: "week", label: "week" },
    { key: "month", label: "month" },
] as const;

const TOKENS = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/**
 * The Usage category: how much of each provider account's plan is left, one
 * section per service and one row per account in it.
 *
 * An account reads the way the model menu's account list reads it: its name and
 * plan, the week and the session with when each starts over and the share left
 * as a number and a bar, then how current the numbers are. Under that,
 * one quiet line per model the account actually spent tokens on; a model with
 * nothing in any window is left out.
 *
 * An account that could not be read says why, and when it is read next if that
 * is known; a reading it already had stays beside it. An account with nothing
 * to show and nothing wrong is left out, and a service with no account loses
 * its section.
 *
 * The reader chooses whether limits tell what is left or what is used, pins
 * limits to the sidebar, and arranges and hides accounts in a list that takes
 * the readings' place, so nothing on the page moves under a drag. The most used
 * come first until they are arranged.
 *
 * The reader can stop providers from being asked at all. The readings already
 * held stay, and usage a provider reports with a reply still arrives.
 *
 * It renders exactly what it is handed. It reads nothing and refreshes nothing:
 * the owner keeps the readings current for as long as this category is open.
 */
export function HappyAgentUsageSettings(props: HappyAgentUsageSettingsProps) {
    const providers = props.providers;
    // Without a clock, resets name their day and no age is told.
    const now = props.currentTime;
    const display = props.display ?? usageDisplayStoreNoop.get();
    // An account still being read for the first time has nothing to show yet.
    const readings = providers.map(({ refreshing, ...rest }) =>
        refreshing && usageEntryTells(rest) ? { ...rest, refreshing } : rest,
    );
    const usage = happyAgentComposerModelUsageProject(
        { providers: readings, loading: false },
        now ?? 0,
    );
    const [arranging, setArranging] = useState(false);
    const history = props.history;
    const today =
        history === undefined
            ? undefined
            : now === undefined
              ? (history.days.at(-1)?.date ?? history.since)
              : localDate(now);
    const year =
        history && today
            ? activityDays(history, laterOf(history.since, dateAdd(today, -YEAR_DAYS)), today)
            : [];
    const accountTokens = new Map<string, number>();
    for (const day of history?.days ?? [])
        for (const [providerId, models] of day.providers)
            accountTokens.set(
                providerId,
                (accountTokens.get(providerId) ?? 0) +
                    [...models.values()].reduce((sum, counts) => sum + countedTokens(counts), 0),
            );
    const pins = happyAgentUsagePins(display, providers, usage);
    // Whatever the reader pinned can be unpinned here, even once its account reports nothing.
    const pinned = (id: string) => display.pinsChosen && pins.some((pin) => pin.providerId === id);
    const known = providers.filter(
        (provider) =>
            usage.has(provider.providerId) ||
            pinned(provider.providerId) ||
            (provider.usage?.models ?? []).some(modelUsed) ||
            (accountTokens.get(provider.providerId) ?? 0) > 0,
    );
    const groups = serviceGroups(
        known.filter((account) => !display.hiddenAccounts.includes(account.providerId)),
        accountTokens,
        display.accountOrder,
    );
    // As the page reads until the reader arranges it, then exactly as they left it.
    const arranged = serviceGroups(known, accountTokens, display.accountOrder)
        .flatMap(([, accounts]) => accounts)
        .sort(
            (left, right) =>
                usageAccountRank(display.accountOrder, left.providerId) -
                usageAccountRank(display.accountOrder, right.providerId),
        );
    const checksId = useId();
    const arrangeable =
        props.onAccountOrderChange !== undefined || props.onAccountShownChange !== undefined;
    const checksShown = props.checksEnabled !== undefined && props.onChecksEnabledChange;
    const limitsShown = known.length > 0 && (props.onMeasureSelect || arrangeable);
    const yearTokens = year.reduce((sum, day) => sum + day.tokens, 0);
    return (
        <>
            {year.length > 0 && yearTokens > 0 ? (
                <HappyAgentSettingsSection
                    description={activityDescription(yearTokens, year[0]!.date, history!.since)}
                    title="Activity"
                >
                    <div className="flex">
                        <UsageActivityGrid aria-label="Tokens used each day" days={year} />
                    </div>
                </HappyAgentSettingsSection>
            ) : null}
            {checksShown || limitsShown ? (
                <HappyAgentSettingsSection title="Limits">
                    {checksShown ? (
                        <Field
                            data-invalid={props.checksError ? true : undefined}
                            orientation="horizontal"
                        >
                            <FieldContent>
                                <FieldLabel htmlFor={checksId}>Check usage</FieldLabel>
                                <FieldDescription id={`${checksId}-description`}>
                                    Asks your providers how much of each plan is left. Never uses
                                    tokens. Off, usage updates only when a provider reports it with
                                    a reply.
                                </FieldDescription>
                                <FieldError id={`${checksId}-error`}>
                                    {props.checksError?.message}
                                </FieldError>
                            </FieldContent>
                            <Switch
                                aria-describedby={
                                    props.checksError
                                        ? `${checksId}-description ${checksId}-error`
                                        : `${checksId}-description`
                                }
                                aria-invalid={props.checksError ? true : undefined}
                                checked={props.checksEnabled}
                                id={checksId}
                                onCheckedChange={(enabled) =>
                                    props.onChecksEnabledChange?.(enabled)
                                }
                            />
                        </Field>
                    ) : null}
                    {limitsShown && props.onMeasureSelect ? (
                        <Field orientation="horizontal">
                            <FieldTitle>Show limits as</FieldTitle>
                            <SegmentedControl
                                aria-label="Show limits as"
                                onChange={(value) => props.onMeasureSelect?.(value as UsageMeasure)}
                                segments={MEASURE_SEGMENTS}
                                size="small"
                                value={display.measure}
                            />
                        </Field>
                    ) : null}
                    {limitsShown && arrangeable ? (
                        <Field orientation="horizontal">
                            <FieldTitle>Accounts</FieldTitle>
                            <Button
                                aria-label={
                                    arranging ? "Done arranging accounts" : "Arrange accounts"
                                }
                                className="w-24"
                                onClick={() => setArranging(!arranging)}
                                size="sm"
                                variant="outline"
                            >
                                {arranging ? "Done" : "Arrange"}
                            </Button>
                        </Field>
                    ) : null}
                </HappyAgentSettingsSection>
            ) : null}
            {known.length === 0 && yearTokens === 0 ? (
                <EmptyState
                    animation={props.loading ? "snail" : undefined}
                    description={
                        props.loading
                            ? "Reading what this machine's provider accounts have spent."
                            : (props.error?.message ??
                              (props.checksEnabled === false
                                  ? "Usage checks are off. An account appears here once it spends tokens."
                                  : "Once an account reports its plan or spends tokens, it appears here."))
                    }
                    icon={props.loading ? "clock" : "zap"}
                    title={
                        props.loading
                            ? "Loading usage…"
                            : props.error
                              ? "Couldn't read usage"
                              : "No usage yet"
                    }
                />
            ) : arranging && known.length > 0 ? (
                <AccountsArrange
                    accounts={arranged}
                    hidden={display.hiddenAccounts}
                    onOrderChange={props.onAccountOrderChange}
                    onShownChange={props.onAccountShownChange}
                />
            ) : known.length > 0 && groups.length === 0 ? (
                <EmptyState
                    description="Turn an account on in Arrange to see its usage here and in the sidebar."
                    icon="zap"
                    title="Every account is hidden"
                />
            ) : (
                groups.map(([service, accounts]) => (
                    <HappyAgentSettingsSection key={service} rows="cards" title={service}>
                        <Card>
                            <CardContent>
                                <ItemGroup aria-label={service}>
                                    {accounts.map((provider, index) => {
                                        const models = (provider.usage?.models ?? []).filter(
                                            modelUsed,
                                        );
                                        const month =
                                            history && today
                                                ? activityDays(
                                                      history,
                                                      laterOf(
                                                          history.since,
                                                          dateAdd(today, -(MONTH_DAYS - 1)),
                                                      ),
                                                      today,
                                                      provider.providerId,
                                                  )
                                                : [];
                                        const name = providerAccountName(
                                            provider.providerId,
                                            provider.name,
                                        );
                                        const id = provider.providerId;
                                        return (
                                            <Fragment key={provider.providerId}>
                                                {index > 0 ? <ItemSeparator /> : null}
                                                <Item
                                                    data-happy-desktop-ui="happy-agent-usage-settings-provider"
                                                    data-provider={provider.providerId}
                                                    role="listitem"
                                                >
                                                    <ItemContent className="min-w-0">
                                                        <ItemTitle data-happy-desktop-ui="happy-agent-usage-settings-provider-name">
                                                            {name}
                                                        </ItemTitle>
                                                        {provider.usage?.planName ? (
                                                            <ItemDescription>
                                                                {provider.usage.planName}
                                                            </ItemDescription>
                                                        ) : null}
                                                    </ItemContent>
                                                    <ItemFooter>
                                                        <div className="flex w-full min-w-0 flex-col gap-3">
                                                            {month.some((day) => day.tokens > 0) ? (
                                                                <UsageActivityGrid
                                                                    aria-label={`Tokens ${name} used each day`}
                                                                    days={month}
                                                                    variant="strip"
                                                                />
                                                            ) : null}
                                                            {usage.has(id) || pinned(id) ? (
                                                                <ComposerModelAccountUsageDetails
                                                                    failureExplained
                                                                    now={now}
                                                                    pinning={
                                                                        props.onPinToggle && {
                                                                            pins: pins.filter(
                                                                                (pin) =>
                                                                                    pin.providerId ===
                                                                                    id,
                                                                            ),
                                                                            onToggle: (
                                                                                limitId,
                                                                                label,
                                                                            ) =>
                                                                                props.onPinToggle?.(
                                                                                    {
                                                                                        providerId:
                                                                                            id,
                                                                                        limitId,
                                                                                        label,
                                                                                    },
                                                                                    pins,
                                                                                ),
                                                                        }
                                                                    }
                                                                    usage={usage.get(
                                                                        provider.providerId,
                                                                    )}
                                                                />
                                                            ) : null}
                                                            {models.length > 0 ? (
                                                                <ul
                                                                    aria-label="Tokens by model"
                                                                    className="flex flex-col gap-0.5 text-xs text-muted-foreground"
                                                                >
                                                                    {models.map((model) => (
                                                                        <li
                                                                            className="flex min-w-0 items-baseline justify-between gap-3"
                                                                            data-happy-desktop-ui="happy-agent-usage-settings-model"
                                                                            key={model.modelId}
                                                                        >
                                                                            <span className="truncate font-mono">
                                                                                {model.modelId}
                                                                            </span>
                                                                            <span className="shrink-0 whitespace-nowrap tabular-nums">
                                                                                {modelTokens(model)}
                                                                            </span>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            ) : null}
                                                        </div>
                                                    </ItemFooter>
                                                </Item>
                                            </Fragment>
                                        );
                                    })}
                                </ItemGroup>
                            </CardContent>
                        </Card>
                    </HappyAgentSettingsSection>
                ))
            )}
        </>
    );
}

/** Every row of the arranging list is this tall, which is what lets a drag place rows by slot. */
const ARRANGE_ROW_HEIGHT = 40;

/**
 * Every account in one list, in place of the readings: dragged by its row, or
 * moved with Alt+Up and Alt+Down, and shown or hidden by its switch.
 */
function AccountsArrange(props: {
    accounts: readonly HappyAgentUsageProviderRow[];
    hidden: readonly string[];
    onOrderChange?: (providerIds: readonly string[]) => void;
    onShownChange?: (providerId: string, shown: boolean) => void;
}) {
    const { accounts } = props;
    const onOrderChange = accounts.length > 1 ? props.onOrderChange : undefined;
    return (
        <HappyAgentSettingsSection
            description={
                onOrderChange
                    ? "Drag accounts into the order you want. Turn one off to leave it out here and in the sidebar."
                    : "Turn an account off to leave it out here and in the sidebar."
            }
            rows="cards"
            title="Accounts"
        >
            {/* A dragged row grows past the card, which would clip it. */}
            <Card className="overflow-visible">
                <CardContent>
                    <ReorderingList
                        aria-label="Accounts"
                        gap={0}
                        itemHeight={ARRANGE_ROW_HEIGHT}
                        itemKey={(account) => account.providerId}
                        items={accounts}
                        onMove={
                            onOrderChange &&
                            ((key, toIndex) => {
                                const ids = accounts
                                    .map((account) => account.providerId)
                                    .filter((id) => id !== key);
                                ids.splice(toIndex, 0, key);
                                onOrderChange(ids);
                            })
                        }
                        renderItem={(account) => {
                            const name = providerAccountName(account.providerId, account.name);
                            return (
                                <div className="flex w-full min-w-0 items-center gap-2 px-1">
                                    {onOrderChange ? (
                                        <Button
                                            aria-label={`Move ${name}: drag, or press Alt+Up or Alt+Down`}
                                            className="cursor-[inherit] active:not-aria-[haspopup]:translate-y-0"
                                            size="icon-sm"
                                            variant="ghost"
                                        >
                                            <GripVerticalIcon />
                                        </Button>
                                    ) : null}
                                    <span className="min-w-0 truncate text-sm">{name}</span>
                                    {account.typeName && account.typeName !== name ? (
                                        <span className="shrink-0 text-sm text-muted-foreground">
                                            {account.typeName}
                                        </span>
                                    ) : null}
                                    {props.onShownChange ? (
                                        <span className="ml-auto flex" {...REORDERING_LIST_STATIC}>
                                            <Switch
                                                aria-label={`Show ${name}`}
                                                checked={!props.hidden.includes(account.providerId)}
                                                onCheckedChange={(shown) =>
                                                    props.onShownChange?.(account.providerId, shown)
                                                }
                                                size="sm"
                                            />
                                        </span>
                                    ) : null}
                                </div>
                            );
                        }}
                    />
                </CardContent>
            </Card>
        </HappyAgentSettingsSection>
    );
}

/**
 * Services and their accounts: the ones the reader arranged in their order,
 * then the most used first by the daily history's tokens; without one, or on a
 * tie, in the order each first appears.
 */
function serviceGroups(
    providers: readonly HappyAgentUsageProviderRow[],
    tokens: ReadonlyMap<string, number>,
    order: readonly string[],
) {
    const rank = (provider: HappyAgentUsageProviderRow) =>
        usageAccountRank(order, provider.providerId);
    const used = (provider: HappyAgentUsageProviderRow) => tokens.get(provider.providerId) ?? 0;
    const groups = new Map<string, HappyAgentUsageProviderRow[]>();
    for (const provider of [...providers].sort(
        (left, right) => rank(left) - rank(right) || used(right) - used(left),
    )) {
        const service = provider.typeName ?? "Other accounts";
        const group = groups.get(service);
        if (group) group.push(provider);
        else groups.set(service, [provider]);
    }
    const total = (accounts: readonly HappyAgentUsageProviderRow[]) =>
        accounts.reduce((sum, provider) => sum + used(provider), 0);
    return [...groups].sort(
        ([, left], [, right]) => rank(left[0]!) - rank(right[0]!) || total(right) - total(left),
    );
}

/** The year grid's days back from today, and the account strip's. */
const YEAR_DAYS = 364;
const MONTH_DAYS = 30;

const SINCE = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
});

/** Tokens as the grid counts them: cache reads would flatten every other day. */
function countedTokens(counts: HappyAgentProviderTokenCounts): number {
    return counts.inputTokens + counts.outputTokens + counts.cacheWriteTokens;
}

function localDate(ms: number): string {
    const date = new Date(ms);
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dateAdd(date: string, days: number): string {
    const day = new Date(`${date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + days);
    return day.toISOString().slice(0, 10);
}

function laterOf(left: string, right: string): string {
    return left > right ? left : right;
}

/**
 * Every day from `from` to `today`, filling the days the history does not
 * list with nothing: a missing day after `since` is a day that spent nothing.
 */
function activityDays(
    history: HappyAgentDailyUsage,
    from: string,
    today: string,
    providerId?: string,
): UsageActivityDay[] {
    const listed = new Map(history.days.map((day) => [day.date, day]));
    const days: UsageActivityDay[] = [];
    for (let date = from; date <= today; date = dateAdd(date, 1)) {
        const models = new Map<string, number>();
        for (const [id, byModel] of listed.get(date)?.providers ?? []) {
            if (providerId !== undefined && id !== providerId) continue;
            for (const [modelId, counts] of byModel)
                models.set(modelId, (models.get(modelId) ?? 0) + countedTokens(counts));
        }
        const ranked = [...models]
            .filter(([, tokens]) => tokens > 0)
            .sort(([, left], [, right]) => right - left)
            .map(([modelId, tokens]) => ({ modelId, tokens }));
        days.push({
            date,
            tokens: ranked.reduce((sum, model) => sum + model.tokens, 0),
            models: ranked,
        });
    }
    return days;
}

/** "1.4B tokens in the last year", or since the first day known when that is later. */
function activityDescription(tokens: number, from: string, since: string): string {
    const amount = `${TOKENS.format(tokens)} tokens`;
    return from === since
        ? `${amount} since ${SINCE.format(new Date(`${since}T00:00:00Z`))}`
        : `${amount} in the last year`;
}

function tokensTotal(counts: HappyAgentProviderTokenCounts | undefined): number {
    if (counts === undefined) return 0;
    return (
        counts.inputTokens + counts.outputTokens + counts.cacheReadTokens + counts.cacheWriteTokens
    );
}

/** A model the account spent anything on, in any window. */
function modelUsed(model: HappyAgentProviderModelTokenUsage): boolean {
    return (
        tokensTotal(model.hour) +
            tokensTotal(model.day) +
            tokensTotal(model.week) +
            tokensTotal(model.month) >
        0
    );
}

/** "5.7M day · 37.4M week · 134.7M month", leaving out windows with nothing in them. */
function modelTokens(model: HappyAgentProviderModelTokenUsage): string {
    return TOKEN_WINDOWS.flatMap(({ key, label }) => {
        const total = tokensTotal(model[key]);
        return total > 0 ? [`${TOKENS.format(total)} ${label}`] : [];
    }).join(" · ");
}
