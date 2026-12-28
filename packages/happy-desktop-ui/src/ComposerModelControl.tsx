import {
    Fragment,
    use,
    useCallback,
    useRef,
    useState,
    type CSSProperties,
    type WheelEvent as ReactWheelEvent,
} from "react";
import { ChevronDownIcon, TriangleAlertIcon } from "lucide-react";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "./components/ui/popover";
import { Spinner } from "./components/ui/spinner";
import { Textarea } from "./components/ui/textarea";
import {
    COMPOSER_MODEL_USAGE_TONE_BADGE,
    ComposerModelAccountGauge,
    ComposerModelAccountUsageDetails,
    ComposerModelHeaderUsage,
    composerModelUsageWarning,
    type ComposerModelAccountUsage,
    type ComposerModelUsage,
    type ComposerModelUsageWatch,
    type ComposerModelUsageWindow,
} from "./ComposerModelUsage";
import { cn } from "./lib/utils";
import { Tooltip } from "./Tooltip";
import { UsageMeasureContext } from "./usageMeasure";

export {
    ComposerModelAccountGauge,
    ComposerModelAccountUsageDetails,
    type ComposerModelAccountUsage,
    type ComposerModelUsage,
    type ComposerModelUsageWatch,
    type ComposerModelUsageWindow,
};

export type ComposerModelEffort = {
    id: string;
    label: string;
};
export type ComposerModelChoice = {
    id: string;
    label: string;
    /** Every effort the model supports, least to most. Empty shows no effort. */
    efforts: readonly ComposerModelEffort[];
    /** The effort the model starts on when picked without one. */
    effort?: string;
    disabled?: boolean;
};
/** One account a pool routes through, listed under the pool for its state alone. */
export type ComposerModelPoolMember = {
    id: string;
    label: string;
};
export type ComposerModelAccount = {
    id: string;
    label: string;
    /** The service's own account, named "Default account" rather than by its id. */
    default?: boolean;
    /** The models this account offers, in catalog order. */
    models: readonly ComposerModelChoice[];
    /**
     * A pool's accounts, in the order it routes through them. They are nested
     * under the pool so a signed-out or spent one can be told apart, and are
     * never picked from there: a hidden one stays reachable only through its
     * pool, and a visible one is its own row in the list as well.
     */
    members?: readonly ComposerModelPoolMember[];
};
export type ComposerModelService = {
    id: string;
    label: string;
    /** The account whose models the service lists until another is picked. */
    account: string;
    accounts: readonly ComposerModelAccount[];
};
export type ComposerModelSelection = {
    service: string;
    account: string;
    model: string;
    effort?: string;
};
/**
 * Why the selected account is shown beside the pill although it is not one of
 * the choices. A `hidden` account still works and stays selected; it is only
 * kept out of the lists. An `unavailable` one no longer serves the
 * conversation, and comes with a prepared request for help.
 */
export type ComposerModelAccountNotice =
    | { kind: "hidden" }
    | {
          kind: "unavailable";
          /** One line saying what happened to the account. */
          explanation: string;
          /** The exact text `onAsk` hands over, shown before it is asked. */
          request: string;
          /** Asks for help. A rejection's message is shown beside the button. */
          onAsk(): Promise<void>;
      };
/** The menu's own two rows, and the list each of them opens beside it. */
export type ComposerModelPanel = "main" | "model" | "effort";
/**
 * States rendered directly, so a blueprint or test can show them without
 * driving a pointer. Each value only seeds the control's local state; a seeded
 * menu is not modal, so a page can hold several open at once. Which row is
 * highlighted stays the stock menu's own.
 */
export type ComposerModelControlPreview = {
    /** The open menu, and which of its lists is open beside it. */
    panel?: ComposerModelPanel;
    /** Service whose account list is open; it opens the model list too. */
    accounts?: string;
    /** Account whose usage the account list shows. */
    accountHover?: string;
    /** A pool's account whose usage the account list shows, in place of `accountHover`. */
    poolMemberHover?: { pool: string; member: string };
    /** The account notice's tooltip or popover, shown open. */
    accountNoticeOpen?: boolean;
    /** The pill's usage warning label, shown open. */
    usageWarningOpen?: boolean;
};
export type ComposerModelControlProps = {
    className?: string;
    "data-testid"?: string;
    disabled?: boolean;
    services: readonly ComposerModelService[];
    selection?: ComposerModelSelection;
    /**
     * The selected model when its account is not among `services`' choices —
     * hidden, switched off, or gone — so the pill can still name it and offer
     * its efforts.
     */
    selectionModel?: ComposerModelChoice;
    /** Shown beside the pill when the selected account is not an ordinary choice. */
    accountNotice?: ComposerModelAccountNotice;
    /** The Chief of Staff bot's live name, which help is asked of. Defaults to "Chief of Staff". */
    chiefOfStaffName?: string;
    /**
     * Each service names its account but cannot change it. Settings picks a
     * default model this way: the account is whichever one was picked last in
     * a conversation's model menu.
     */
    accountsReadOnly?: boolean;
    /**
     * Adds "Manage accounts" to the model list's footer. The
     * menu closes once it settles; a rejection's message is shown under it.
     */
    onAccountsManage?(): Promise<void>;
    /**
     * A model, its account, its effort, or several changed. Picking from a list
     * closes the menu; stepping with horizontal scroll keeps it open.
     */
    onSelect?(selection: ComposerModelSelection): void;
    /** Must keep one identity while its source is unchanged: a new one restarts the watch. */
    usageWatch?: ComposerModelUsageWatch;
    preview?: ComposerModelControlPreview;
    style?: CSSProperties;
};

/** Horizontal scroll that steps an effort or account once. */
const STEP_SCROLL = 48;
/** After a step, momentum still arriving from the same flick is ignored this long. */
const STEP_COOLDOWN = 140;
/** A pause this long between scroll events starts a new gesture. */
const GESTURE_IDLE = 200;
/** Firefox reports a wheel notch in lines. */
const WHEEL_LINE_HEIGHT = 16;

type Row = {
    key: string;
    service: string;
    account: string;
    model: ComposerModelChoice;
    selected: boolean;
};

function rowKey(service: string, account: string, model: string) {
    return `${service}\n${account}\n${model}`;
}

function memberKey(pool: string, member: string) {
    return `${pool}\n${member}`;
}

/** Horizontal scroll, or a vertical wheel with Shift, in pixels; 0 for plain vertical scroll. */
function horizontalDelta(event: ReactWheelEvent) {
    const scale = event.deltaMode === 1 ? WHEEL_LINE_HEIGHT : 1;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return event.deltaX * scale;
    return event.shiftKey ? event.deltaY * scale : 0;
}

/**
 * Every account a menu of these services lists, and the selected one: the
 * accounts whose usage is worth reading again when that menu opens.
 */
export function composerModelListedAccounts(
    services: readonly ComposerModelService[],
    selection: ComposerModelSelection | undefined,
): readonly string[] {
    const listed = new Set(
        services.flatMap((service) =>
            service.accounts.flatMap((account) => [
                account.id,
                ...(account.members ?? []).map((member) => member.id),
            ]),
        ),
    );
    if (selection) listed.add(selection.account);
    return [...listed];
}

/**
 * The model an account is switched onto: the same model when it offers it,
 * otherwise its top model. An account offering neither is no switch at all.
 */
export function composerModelAccountModel(
    account: ComposerModelAccount,
    model: string | undefined,
): ComposerModelChoice | undefined {
    return (
        account.models.find((candidate) => candidate.id === model && !candidate.disabled) ??
        account.models.find((candidate) => !candidate.disabled)
    );
}

function failureMessage(error: unknown, fallback: string) {
    return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * The mark beside the pill for a selected account that is not an ordinary
 * choice. A hidden one is a quiet triangle that explains itself in a stock
 * Tooltip. An unavailable one is a destructive icon Button opening a stock
 * Popover, as the popover examples compose one: a header with what happened,
 * the exact request, read-only, and the one Button that asks for it.
 */
function AccountNotice(props: {
    notice: ComposerModelAccountNotice;
    open?: boolean;
    chiefOfStaffName: string;
}) {
    const notice = props.notice;
    const [open, setOpen] = useState(props.open ?? false);
    const [ask, setAsk] = useState<{ pending: boolean; error?: string }>({ pending: false });
    if (notice.kind === "hidden")
        return (
            <Tooltip label="Hidden account" open={props.open}>
                <TriangleAlertIcon
                    aria-label="Hidden account"
                    className="size-4 text-muted-foreground"
                    data-happy-desktop-ui="composer-model-control-notice"
                    data-kind="hidden"
                    role="img"
                />
            </Tooltip>
        );
    return (
        <Popover onOpenChange={setOpen} open={open}>
            {/* While its popover is open, the bubble would only repeat the
                popover's own title over it. */}
            <Tooltip label="Account unavailable" open={open ? false : undefined}>
                <PopoverTrigger
                    aria-label="Account unavailable"
                    data-happy-desktop-ui="composer-model-control-notice"
                    data-kind="unavailable"
                    render={<Button size="icon-sm" variant="destructive" />}
                >
                    <TriangleAlertIcon />
                </PopoverTrigger>
            </Tooltip>
            <PopoverContent
                align="end"
                className="w-80"
                data-happy-desktop-ui="composer-model-control-notice-popover"
                // Seeded open with its page, it leaves focus where it is, as
                // the seeded menu does.
                initialFocus={props.open === undefined ? undefined : false}
                side="top"
            >
                <PopoverHeader>
                    <PopoverTitle>Account unavailable</PopoverTitle>
                    <PopoverDescription>{notice.explanation}</PopoverDescription>
                </PopoverHeader>
                <Textarea
                    aria-label="Request"
                    data-happy-desktop-ui="composer-model-control-notice-request"
                    readOnly
                    value={notice.request}
                />
                <Button
                    className="self-start"
                    disabled={ask.pending}
                    onClick={() => {
                        setAsk({ pending: true });
                        notice.onAsk().then(
                            () => {
                                setAsk({ pending: false });
                                setOpen(false);
                            },
                            (error: unknown) =>
                                setAsk({
                                    pending: false,
                                    error: failureMessage(
                                        error,
                                        `Could not ask ${props.chiefOfStaffName}.`,
                                    ),
                                }),
                        );
                    }}
                    size="sm"
                >
                    {ask.pending ? <Spinner data-icon="inline-start" /> : null}
                    Ask {props.chiefOfStaffName}
                </Button>
                {ask.error ? (
                    <Alert variant="destructive">
                        <AlertDescription>{ask.error}</AlertDescription>
                    </Alert>
                ) : null}
            </PopoverContent>
        </Popover>
    );
}

/**
 * C-145 ComposerModelControl — the composer's model picker, on shadcn's stock
 * DropdownMenu as its examples build one. An outline Button names the model
 * and its effort. Its menu holds two submenus, Model and Effort, each naming
 * its current choice: Model lists the catalog by service, each service's
 * models a radio group under a submenu that names and switches its account;
 * Effort lists the chosen model's efforts as a radio group. Base UI places
 * every list and runs its keys, hover and dismissal. Horizontal scroll over
 * the Effort row or a service header steps the effort or account in place.
 * Selection stays controlled; local state only holds which lists are open.
 */
export function ComposerModelControl(props: ComposerModelControlProps) {
    const preview = props.preview;
    const selection = props.selection;
    const seeded = preview?.accounts ? "model" : preview?.panel;
    const [open, setOpen] = useState(seeded !== undefined);
    /** Which of the menu's two lists is open beside it. */
    const [panel, setPanel] = useState<"model" | "effort" | null>(
        seeded === "model" || seeded === "effort" ? seeded : null,
    );
    /** The service whose account list is open. */
    const [accounts, setAccounts] = useState<string | null>(preview?.accounts ?? null);
    /** Accounts picked for services that do not hold the selection; they only change the list. */
    const [accountShown, setAccountShown] = useState<ReadonlyMap<string, string>>(() => new Map());
    const accountOf = (service: ComposerModelService) =>
        service.id === selection?.service &&
        service.accounts.some((account) => account.id === selection.account)
            ? selection.account
            : (accountShown.get(service.id) ?? service.account);
    // A pool's account may be listed on its own as well, so pointing at it
    // under the pool names the pool too.
    const [accountHover, setAccountHover] = useState<string | null>(() =>
        preview?.poolMemberHover
            ? memberKey(preview.poolMemberHover.pool, preview.poolMemberHover.member)
            : (preview?.accountHover ?? null),
    );
    const [liveUsage, setLiveUsage] = useState<ComposerModelUsage | null>(null);
    const [remembered, setRemembered] = useState<ReadonlyMap<string, string>>(() => new Map());
    const [manage, setManage] = useState<{ pending: boolean; error?: string }>({
        pending: false,
    });
    const gesture = useRef({ target: "", scrolled: 0, last: 0, cooldownUntil: 0 });
    const hasModels =
        props.selectionModel !== undefined ||
        props.services.some((service) =>
            service.accounts.some((account) => account.models.length > 0),
        );
    const measure = use(UsageMeasureContext);
    const usageWatch = props.usageWatch;
    // Identity contract: the watch runs exactly as long as the control is
    // mounted, so the closed pill can warn of a running-out account and the
    // menu opens on usage already at hand. This callback may only change when
    // the watch itself does — an ordinary re-render must not restart the
    // owner's usage reads.
    const rootAttach = useCallback(
        (_node: HTMLDivElement) => {
            const release = usageWatch?.subscribe(setLiveUsage);
            return () => {
                if (release === undefined) return;
                release();
                setLiveUsage(null);
            };
        },
        [usageWatch],
    );
    // A removed catalog closes the picker; restoring it must not reopen an old menu.
    if (!hasModels && open) {
        setOpen(false);
        setPanel(null);
        setAccounts(null);
    }

    const selectedService = props.services.find((service) => service.id === selection?.service);
    const selectedAccount = selectedService?.accounts.find(
        (account) => account.id === selection?.account,
    );
    const selectedModel =
        selectedAccount?.models.find((model) => model.id === selection?.model) ??
        props.selectionModel;
    const effortIndex = (row: Row) => {
        const ids = row.model.efforts.map((effort) => effort.id);
        const candidates = row.selected
            ? [selection?.effort, remembered.get(row.key), row.model.effort]
            : [remembered.get(row.key), row.model.effort];
        for (const candidate of candidates) {
            const index = candidate === undefined ? -1 : ids.indexOf(candidate);
            if (index >= 0) return index;
        }
        return 0;
    };
    const sections = props.services.map((service) => {
        const account = accountOf(service);
        const models = service.accounts.find((candidate) => candidate.id === account)?.models;
        const rows: Row[] = (models ?? []).map((model) => ({
            key: rowKey(service.id, account, model.id),
            service: service.id,
            account,
            model,
            selected:
                service.id === selection?.service &&
                account === selection.account &&
                model.id === selection.model,
        }));
        return { service, rows };
    });
    // A selection on an account the lists do not offer has no row of its own;
    // it still names its model and steps its effort from the menu.
    const selectedRow =
        sections.flatMap((section) => section.rows).find((row) => row.selected) ??
        (selection && props.selectionModel
            ? {
                  key: rowKey(selection.service, selection.account, props.selectionModel.id),
                  service: selection.service,
                  account: selection.account,
                  model: props.selectionModel,
                  selected: true,
              }
            : undefined);
    const modelLabel = !hasModels
        ? "Models not configured"
        : (selectedModel?.label ?? selection?.model ?? "");
    const effortCurrent = selectedRow ? effortIndex(selectedRow) : -1;
    const effortLabel = selectedRow?.model.efforts[effortCurrent]?.label;
    const warning = selection
        ? composerModelUsageWarning(liveUsage?.accounts.get(selection.account), measure)
        : undefined;
    const chiefOfStaffName = props.chiefOfStaffName ?? "Chief of Staff";

    const close = () => {
        setOpen(false);
        setPanel(null);
        setAccounts(null);
    };
    /** Opening the menu is the moment to ask for current usage of every account it lists. */
    const menuOpenChange = (next: boolean) => {
        if (!next) {
            close();
            return;
        }
        setOpen(true);
        props.usageWatch?.refresh(composerModelListedAccounts(props.services, selection));
    };
    const panelOpenChange = (which: "model" | "effort", next: boolean) => {
        setPanel((current) => (next ? which : current === which ? null : current));
        if (!next && which === "model") setAccounts(null);
    };
    const accountsOpenChange = (service: string, next: boolean) => {
        if (next) setAccountHover(null);
        setAccounts((current) => (next ? service : current === service ? null : current));
    };
    /** A selection moved onto another account asks for that account's current usage. */
    const select = (next: ComposerModelSelection) => {
        if (next.account !== selection?.account) props.usageWatch?.refresh([next.account]);
        props.onSelect?.(next);
    };
    /** Moves a row to an effort, which also makes its model the selected one. */
    const effortPick = (row: Row, index: number) => {
        const effort = row.model.efforts[index];
        if (effort === undefined || row.model.disabled) return;
        setRemembered((current) => new Map(current).set(row.key, effort.id));
        if (row.selected && effort.id === selection?.effort) return;
        select({
            service: row.service,
            account: row.account,
            model: row.model.id,
            effort: effort.id,
        });
    };
    const effortStep = (row: Row, direction: number) => {
        const next = effortIndex(row) + direction;
        if (next >= 0 && next < row.model.efforts.length) effortPick(row, next);
    };
    const modelPick = (row: Row) => {
        if (row.model.disabled) return;
        if (!row.selected)
            select({
                service: row.service,
                account: row.account,
                model: row.model.id,
                effort: row.model.efforts[effortIndex(row)]?.id,
            });
        close();
    };

    /**
     * Switching the account of the service that holds the selection moves the
     * selected model onto it. An account without that model is never refused:
     * the selection moves to the account's top model, on its remembered or
     * default effort. Elsewhere a switch only changes which account's models
     * the service lists.
     */
    const accountApply = (service: ComposerModelService, account: ComposerModelAccount) => {
        if (service.id !== selection?.service) {
            setAccountShown((current) => new Map(current).set(service.id, account.id));
            return;
        }
        if (account.id === selection.account) return;
        const model = composerModelAccountModel(account, selection.model);
        if (model === undefined) return;
        const same = model.id === selection.model;
        const efforts = model.efforts.map((effort) => effort.id);
        const effort = [
            same ? selection.effort : undefined,
            remembered.get(rowKey(service.id, account.id, model.id)),
            model.effort,
            efforts[0],
        ].find((candidate) => candidate !== undefined && efforts.includes(candidate));
        select({ service: service.id, account: account.id, model: model.id, effort });
    };
    /** Steps to the neighbouring account, stopping at either end. */
    const accountStep = (service: ComposerModelService, direction: number) => {
        const current = service.accounts.findIndex((account) => account.id === accountOf(service));
        const account = service.accounts[current + direction];
        if (account !== undefined) accountApply(service, account);
    };

    /**
     * Horizontal scroll steps one choice per 48px. After a step, momentum still
     * arriving from the same flick is dropped, so one flick moves one step.
     */
    const scrollStep = (event: ReactWheelEvent, target: string) => {
        const delta = horizontalDelta(event);
        if (delta === 0) return 0;
        const state = gesture.current;
        if (state.target !== target || event.timeStamp - state.last > GESTURE_IDLE) {
            state.target = target;
            state.scrolled = 0;
        }
        state.last = event.timeStamp;
        if (event.timeStamp < state.cooldownUntil) return 0;
        state.scrolled += delta;
        if (Math.abs(state.scrolled) < STEP_SCROLL) return 0;
        const direction = Math.sign(state.scrolled);
        state.scrolled = 0;
        state.cooldownUntil = event.timeStamp + STEP_COOLDOWN;
        return direction;
    };

    const usageOf = (id: string) => liveUsage?.accounts.get(id);
    /** An account says that it is one: the service's own is its default, any other is its id. */
    const accountName = (account: ComposerModelAccount) =>
        account.default ? "Default account" : account.label;
    /** The header names the account after its service; its full usage belongs to the account list. */
    const accountSummary = (service: ComposerModelService) => {
        const account = service.accounts.find((candidate) => candidate.id === accountOf(service));
        if (account === undefined) return accountOf(service);
        return account.default ? "default account" : account.label;
    };
    /** What the header is called: its account, then the window it warns of. */
    const headerLabel = (service: ComposerModelService) => {
        const warning = composerModelUsageWarning(usageOf(accountOf(service)), measure);
        const account = `${service.label} account: ${accountSummary(service)}`;
        return warning ? `${account}, ${warning.label}` : account;
    };

    /**
     * A service's accounts: a radio group of its accounts, each with its usage
     * badge, a pool's accounts inset under it, then the usage of the account
     * the pointer or focus is on. Picking an account keeps the menu open on its
     * models.
     */
    const renderAccounts = (service: ComposerModelService) => {
        const shownMember = service.accounts
            .flatMap((pool) =>
                (pool.members ?? []).map((member) => ({
                    key: memberKey(pool.id, member.id),
                    member,
                })),
            )
            .find((entry) => entry.key === accountHover)?.member;
        const shown =
            shownMember ??
            service.accounts.find((account) => account.id === accountHover) ??
            service.accounts.find((account) => account.id === accountOf(service));
        return (
            <DropdownMenuSubContent
                aria-label={`${service.label} account`}
                className="w-72"
                data-happy-desktop-ui="composer-model-control-accounts"
                side="left"
            >
                <DropdownMenuRadioGroup
                    onValueChange={(id: string) => {
                        const account = service.accounts.find((candidate) => candidate.id === id);
                        if (!account) return;
                        accountApply(service, account);
                        // Picking an account is not the last step: its list
                        // closes onto that account's models, still open.
                        setAccounts(null);
                    }}
                    value={accountOf(service)}
                >
                    {service.accounts.map((account) => (
                        <Fragment key={account.id}>
                            <DropdownMenuRadioItem
                                data-happy-desktop-ui="composer-model-control-account"
                                onFocus={() => setAccountHover(account.id)}
                                value={account.id}
                            >
                                <span className="min-w-0 flex-1 truncate">
                                    {accountName(account)}
                                </span>
                                <ComposerModelAccountGauge usage={usageOf(account.id)} />
                            </DropdownMenuRadioItem>
                            {account.members === undefined ||
                            account.members.length === 0 ? null : (
                                <DropdownMenuGroup
                                    aria-label={`${accountName(account)} accounts`}
                                    data-happy-desktop-ui="composer-model-control-members"
                                >
                                    {account.members.map((member) => (
                                        // A pool's account is not a choice: pointing at it
                                        // shows its usage below the list.
                                        <DropdownMenuItem
                                            closeOnClick={false}
                                            data-happy-desktop-ui="composer-model-control-member"
                                            inset
                                            key={member.id}
                                            onFocus={() =>
                                                setAccountHover(memberKey(account.id, member.id))
                                            }
                                        >
                                            <span className="min-w-0 flex-1 truncate">
                                                {member.label}
                                            </span>
                                            {/* A plain item has no check column, so its badge keeps
                                                clear of where a radio item's check sits (pr-8 against
                                                px-1.5), level with the accounts' badges. */}
                                            <ComposerModelAccountGauge
                                                className="mr-6.5"
                                                usage={usageOf(member.id)}
                                            />
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuGroup>
                            )}
                        </Fragment>
                    ))}
                </DropdownMenuRadioGroup>
                {shown ? (
                    <>
                        <DropdownMenuSeparator />
                        <ComposerModelAccountUsageDetails
                            now={liveUsage?.now}
                            reserve={service.accounts.flatMap((account) => [
                                usageOf(account.id),
                                ...(account.members ?? []).map((member) => usageOf(member.id)),
                            ])}
                            usage={usageOf(shown.id)}
                        />
                    </>
                ) : null}
            </DropdownMenuSubContent>
        );
    };

    /**
     * A service's part of the model list: its header names the service and
     * its account, and opens the accounts unless they are read-only; its
     * models are a radio group under it.
     */
    const renderService = (service: ComposerModelService, rows: readonly Row[]) => {
        const selectedKey = rows.find((row) => row.selected)?.key ?? null;
        return (
            <DropdownMenuGroup
                aria-label={service.label}
                data-happy-desktop-ui="composer-model-control-service"
            >
                {props.accountsReadOnly ? (
                    <DropdownMenuLabel data-happy-desktop-ui="composer-model-control-account-label">
                        {`${service.label} · ${accountSummary(service)}`}{" "}
                        <ComposerModelHeaderUsage usage={usageOf(accountOf(service))} />
                    </DropdownMenuLabel>
                ) : (
                    <DropdownMenuSub
                        onOpenChange={(next) => accountsOpenChange(service.id, next)}
                        open={accounts === service.id}
                    >
                        <DropdownMenuSubTrigger
                            aria-label={headerLabel(service)}
                            data-happy-desktop-ui="composer-model-control-account-label"
                            data-service-header={service.id}
                            onWheel={(event) => {
                                const direction = scrollStep(event, service.id);
                                if (direction !== 0) accountStep(service, direction);
                            }}
                        >
                            <span>{service.label}</span>
                            <span className="min-w-0 flex-1 truncate text-muted-foreground">
                                {accountSummary(service)}
                            </span>
                            <ComposerModelHeaderUsage usage={usageOf(accountOf(service))} />
                        </DropdownMenuSubTrigger>
                        <DropdownMenuPortal>{renderAccounts(service)}</DropdownMenuPortal>
                    </DropdownMenuSub>
                )}
                <DropdownMenuRadioGroup
                    onValueChange={(key: string) => {
                        const row = rows.find((candidate) => candidate.key === key);
                        if (row) modelPick(row);
                    }}
                    value={selectedKey}
                >
                    {rows.map((row) => (
                        <DropdownMenuRadioItem
                            closeOnClick
                            data-happy-desktop-ui="composer-model-control-row"
                            disabled={row.model.disabled}
                            key={row.key}
                            value={row.key}
                        >
                            {row.model.label}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
        );
    };

    return (
        <div
            className={cn("flex max-w-full min-w-0 items-center gap-1", props.className)}
            data-happy-desktop-ui="composer-model-control"
            data-open={open ? "" : undefined}
            data-testid={props["data-testid"]}
            ref={rootAttach}
            style={props.style}
        >
            {props.accountNotice ? (
                <AccountNotice
                    chiefOfStaffName={chiefOfStaffName}
                    notice={props.accountNotice}
                    open={preview?.accountNoticeOpen}
                />
            ) : null}
            <DropdownMenu
                // A seeded menu shares its page with others; a real one is modal, as stock.
                modal={preview === undefined}
                onOpenChange={menuOpenChange}
                open={hasModels && open}
            >
                <DropdownMenuTrigger
                    aria-label={
                        hasModels
                            ? `Model: ${modelLabel}.${effortLabel ? ` Effort: ${effortLabel}.` : ""}${warning ? ` ${warning.label}.` : ""}`
                            : modelLabel
                    }
                    data-happy-desktop-ui="composer-model-control-trigger"
                    disabled={props.disabled === true || !hasModels}
                    render={<Button className="relative max-w-full" variant="outline" />}
                >
                    {warning ? (
                        /* The label answers the whole pill, not only the badge:
                           its hit area is stretched over the button, while the
                           bubble still rises from the badge. The open menu
                           covers where it would rise, and says more. */
                        <Tooltip
                            className="after:absolute after:inset-0"
                            label={warning.label}
                            open={open ? false : preview?.usageWarningOpen}
                        >
                            <Badge
                                data-happy-desktop-ui="composer-model-control-warning"
                                data-tone={warning.tone}
                                variant={COMPOSER_MODEL_USAGE_TONE_BADGE[warning.tone]}
                            >
                                {`${String(warning.share.percent)}%`}
                            </Badge>
                        </Tooltip>
                    ) : null}
                    <span className="min-w-0 truncate">{modelLabel}</span>
                    {hasModels && effortLabel ? (
                        <span className="text-muted-foreground">{effortLabel}</span>
                    ) : null}
                    {hasModels ? <ChevronDownIcon data-icon="inline-end" /> : null}
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    aria-label="Model configuration"
                    className="min-w-56"
                    data-happy-desktop-ui="composer-model-control-menu"
                    side="top"
                >
                    <DropdownMenuGroup>
                        <DropdownMenuSub
                            onOpenChange={(next) => panelOpenChange("model", next)}
                            open={panel === "model"}
                        >
                            <DropdownMenuSubTrigger data-happy-desktop-ui="composer-model-control-model-setting">
                                <span className="flex-1">Model</span>
                                <span className="min-w-0 truncate text-muted-foreground">
                                    {modelLabel}
                                </span>
                            </DropdownMenuSubTrigger>
                            <DropdownMenuPortal>
                                {/* One width whatever the account is called, so
                                    switching to a longer-named account never
                                    resizes the open list; the name truncates. */}
                                <DropdownMenuSubContent
                                    aria-label="Select model"
                                    className="w-56"
                                    data-happy-desktop-ui="composer-model-control-models"
                                    side="left"
                                >
                                    {sections.map(({ service, rows }, index) => (
                                        <Fragment key={service.id}>
                                            {index > 0 ? <DropdownMenuSeparator /> : null}
                                            {renderService(service, rows)}
                                        </Fragment>
                                    ))}
                                    {props.onAccountsManage ? (
                                        <>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem
                                                closeOnClick={false}
                                                data-happy-desktop-ui="composer-model-control-accounts-manage"
                                                disabled={manage.pending}
                                                onClick={() => {
                                                    const accountsManage = props.onAccountsManage;
                                                    if (!accountsManage) return;
                                                    setManage({ pending: true });
                                                    accountsManage().then(
                                                        () => {
                                                            setManage({ pending: false });
                                                            close();
                                                        },
                                                        (error: unknown) =>
                                                            setManage({
                                                                pending: false,
                                                                error: failureMessage(
                                                                    error,
                                                                    `Could not open ${chiefOfStaffName}.`,
                                                                ),
                                                            }),
                                                    );
                                                }}
                                            >
                                                Manage accounts
                                            </DropdownMenuItem>
                                            {manage.error ? (
                                                <Alert className="mt-1" variant="destructive">
                                                    <AlertDescription>
                                                        {manage.error}
                                                    </AlertDescription>
                                                </Alert>
                                            ) : null}
                                        </>
                                    ) : null}
                                </DropdownMenuSubContent>
                            </DropdownMenuPortal>
                        </DropdownMenuSub>
                        {selectedRow && effortLabel ? (
                            <DropdownMenuSub
                                onOpenChange={(next) => panelOpenChange("effort", next)}
                                open={panel === "effort"}
                            >
                                <DropdownMenuSubTrigger
                                    data-happy-desktop-ui="composer-model-control-effort-setting"
                                    onWheel={(event) => {
                                        const direction = scrollStep(event, "effort");
                                        if (direction !== 0) effortStep(selectedRow, direction);
                                    }}
                                >
                                    <span className="flex-1">Effort</span>
                                    <span className="min-w-0 truncate text-muted-foreground">
                                        {effortLabel}
                                    </span>
                                </DropdownMenuSubTrigger>
                                <DropdownMenuPortal>
                                    <DropdownMenuSubContent
                                        aria-label="Select effort"
                                        data-happy-desktop-ui="composer-model-control-efforts"
                                        side="left"
                                    >
                                        <DropdownMenuRadioGroup
                                            onValueChange={(id: string) =>
                                                effortPick(
                                                    selectedRow,
                                                    selectedRow.model.efforts.findIndex(
                                                        (effort) => effort.id === id,
                                                    ),
                                                )
                                            }
                                            value={
                                                selectedRow.model.efforts[effortCurrent]?.id ?? null
                                            }
                                        >
                                            {selectedRow.model.efforts.map((effort) => (
                                                <DropdownMenuRadioItem
                                                    closeOnClick
                                                    key={effort.id}
                                                    value={effort.id}
                                                >
                                                    {effort.label}
                                                </DropdownMenuRadioItem>
                                            ))}
                                        </DropdownMenuRadioGroup>
                                    </DropdownMenuSubContent>
                                </DropdownMenuPortal>
                            </DropdownMenuSub>
                        ) : null}
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
