import {
    Fragment,
    use,
    useCallback,
    useRef,
    useState,
    type ComponentProps,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
    BotIcon,
    CheckIcon,
    ChevronDownIcon,
    ChevronRightIcon,
    CompassIcon,
    CpuIcon,
    LayersIcon,
    PencilIcon,
    PlusIcon,
    SearchIcon,
    SparklesIcon,
    SquareTerminalIcon,
    TerminalIcon,
    TriangleAlertIcon,
    XIcon,
} from "lucide-react";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
} from "./components/ui/input-group";
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "./components/ui/popover";
import { Separator } from "./components/ui/separator";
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
import { UsageMeasureContext } from "./usageMeasure";
import { cn } from "./lib/utils";
import { findModelPickerRow, type ModelPickerRow } from "./modelPicker/modelCuration";
import { fallbackModelSlug } from "./modelPicker/harnessRuntime";
import {
    MODEL_PICKER_PROFILES_RAIL_KEY,
    createModelPickerState,
    projectModelPicker,
    reduceModelPicker,
    resolveModelPickerKey,
    resolveModelPickerLayout,
    type ModelPickerInput,
    type ModelPickerListItem,
    type ModelPickerPane,
    type ModelPickerProfileRow,
    type ModelPickerProjection,
    type ModelPickerRailItem,
    type ModelPickerRuntime,
    type ModelPickerState,
} from "./modelPicker/modelPickerView";
import { ProfileEditorPane, type ProfileDraft } from "./modelPicker/ProfileEditorPane";
import { ScrollArea } from "./Scrollbar";
import { Tooltip } from "./Tooltip";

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
    /** Clean slug shown beside the model name (e.g. `gemini-4-carbon`, `claude-opus-5-5`). */
    rawSlug?: string;
    /** Underlying provider account ID when a runtime aggregates multiple provider accounts. */
    accountId?: string;
    /** Underlying vendor family (`"claude"`, `"codex"`, `"grok"`, ...) for multi-account grouping. */
    providerType?: string;
    /** Authoritative harness runtime ID (`"happy"`, `"claude_code"`, `"codex_cli"`, ...). */
    harnessId?: string;
    /** Every effort the model supports, least to most. Empty shows no effort. */
    efforts: readonly ComposerModelEffort[];
    /** Service tiers ("Speed") this model offers when more than the default tier exists. */
    readonly serviceTierOptions?: readonly { readonly id: string; readonly label: string }[];
    /** The effort the model starts on when picked without one. */
    effort?: string;
    disabled?: boolean;
    /** Folded behind `Older models (N)` when newer generations exist. */
    legacy?: boolean;
};

export type ComposerModelPoolMember = {
    id: string;
    label: string;
};

export type ComposerModelAccount = {
    id: string;
    label: string;
    /** Vendor family (`"claude"`, `"codex"`, ...) when multiple families share one runtime. */
    family?: string;
    /** Human-readable vendor family title (`"Claude"`, `"Codex"`, ...). */
    familyLabel?: string;
    default?: boolean;
    models: readonly ComposerModelChoice[];
    members?: readonly ComposerModelPoolMember[];
};

export type ComposerModelService = {
    id: string;
    label: string;
    account: string;
    accounts: readonly ComposerModelAccount[];
    /** Optional explicit primary model IDs; remaining models fold behind `All models (N)`. */
    shownModels?: readonly string[];
    /** Error message when a runtime is unavailable or signed out. */
    errorMessage?: string;
};

export type ComposerModelSelection = {
    service: string;
    account: string;
    model: string;
    effort?: string;
};

export type ComposerModelProfile = {
    readonly id: string;
    readonly name: string;
    readonly service: string;
    readonly account: string;
    readonly model: string;
    readonly effort?: string;
    readonly permissionMode?: string;
    readonly serviceTier?: string;
};

export type ComposerModelAccountNotice =
    | { kind: "hidden" }
    | {
          kind: "unavailable";
          explanation: string;
          request: string;
          onAsk(): Promise<void>;
      };

export type ComposerModelControlPreview = {
    /** Seeds the Paseo model picker popover open on mount. */
    open?: boolean;
    /** Seeded active left-rail key (`"profiles"` or a runtime ID). */
    railKey?: string;
    /** Seeded search query for Blueprint specimens. */
    query?: string;
    /** Seeded fold expansion overrides by runtime ID. */
    foldExpanded?: Readonly<Record<string, boolean>>;
    /** Seeded profile editor state for Blueprint specimens. */
    editingProfiles?: boolean;
    accountNoticeOpen?: boolean;
    usageWarningOpen?: boolean;
};

export type ComposerModelControlProps = {
    className?: string;
    "data-testid"?: string;
    disabled?: boolean;
    /** `ghost` renders Paseo's quiet composer-toolbar pill; `outline` renders a boxed field button. */
    variant?: "outline" | "ghost";
    /** Suppresses the trailing effort word on the trigger button when a sibling effort picker is rendered beside it. */
    readonly hideEffortLabel?: boolean;
    side?: "top" | "bottom";
    align?: "start" | "end";
    services: readonly ComposerModelService[];
    selection?: ComposerModelSelection;
    selectionModel?: ComposerModelChoice;
    accountNotice?: ComposerModelAccountNotice;
    chiefOfStaffName?: string;
    accountsReadOnly?: boolean;
    onAccountsManage?(): Promise<void>;
    /** Opens Settings › Inference when the user clicks the runtime header's pencil button. */
    onOpenSettings?(): void;
    /** Saved model + effort + access presets shown under `Profiles` at the top of the rail. */
    profiles?: readonly ComposerModelProfile[];
    permissionOptions?: readonly { readonly id: string; readonly label: string }[];
    currentPermissionMode?: string;
    readonly currentServiceTier?: string;
    onProfileApply?(profile: ComposerModelProfile): void;
    onProfileSave?(profile: ComposerModelProfile): void;
    onProfileRemove?(profileId: string): void;
    onSelect?(selection: ComposerModelSelection): void;
    usageWatch?: ComposerModelUsageWatch;
    preview?: ComposerModelControlPreview;
    style?: CSSProperties;
};

interface ServiceFamilyGroup {
    readonly family: string;
    readonly label: string;
    readonly accounts: readonly ComposerModelAccount[];
    readonly activeAccountId: string;
    readonly activeAccount: ComposerModelAccount;
}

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

export function composerModelAccountModel(
    account: ComposerModelAccount,
    model: string | undefined,
): ComposerModelChoice | undefined {
    return (
        account.models.find((candidate) => candidate.id === model && !candidate.disabled) ??
        account.models.find((candidate) => !candidate.disabled)
    );
}

function failureMessage(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
}

function formatFamilyLabel(family: string, explicit?: string): string {
    if (explicit) return explicit;
    if (!family) return "Accounts";
    return `${family.charAt(0).toUpperCase()}${family.slice(1)}`;
}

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

export function RuntimeGlyph(props: {
    runtimeId: string;
    className?: string;
    "data-icon"?: "inline-start" | "inline-end";
}) {
    const id = props.runtimeId.toLowerCase();
    const className = cn("shrink-0 text-muted-foreground", props.className);
    const dataIcon = props["data-icon"];
    if (id === "happy" || id === "hermit") {
        return <BotIcon className={className} data-icon={dataIcon} />;
    }
    if (id === "claude_code" || id === "claude-code" || id === "claude") {
        return <SparklesIcon className={className} data-icon={dataIcon} />;
    }
    if (id === "codex_cli" || id === "codex-cli" || id === "codex") {
        return <TerminalIcon className={className} data-icon={dataIcon} />;
    }
    if (id === "opencode") {
        return <SquareTerminalIcon className={className} data-icon={dataIcon} />;
    }
    if (id === "antigravity" || id === "gemini") {
        return <CompassIcon className={className} data-icon={dataIcon} />;
    }
    return <CpuIcon className={className} data-icon={dataIcon} />;
}

const DEFAULT_PERMISSION_OPTIONS = [
    { id: "auto", label: "Auto" },
    { id: "workspace_write", label: "Workspace write" },
    { id: "read_only", label: "Read only" },
    { id: "full_access", label: "Full access" },
] as const;

/**
 * Paseo two-pane searchable model & runtime browser in stock shadcn/ui (`base-nova`).
 *
 * Keeps a fixed height (`392px` in two-pane mode) for the lifetime of the open popover so
 * switching runtimes (`Profiles`, `Hermit`, `Claude Code`, `Codex`, `OpenCode`, `Antigravity`),
 * expanding `All models (N)` / `Older models (N)`, or typing a cross-runtime search query never
 * shifts or resizes the surface ("Nothing jumps").
 */
export function ComposerModelControl(props: ComposerModelControlProps) {
    const preview = props.preview;
    const selection = props.selection;
    const ghost = props.variant === "ghost";
    const seededOpen =
        preview?.open === true ||
        preview?.railKey !== undefined ||
        preview?.query !== undefined ||
        preview?.editingProfiles === true;
    const [open, setOpen] = useState(seededOpen);
    const [liveUsage, setLiveUsage] = useState<ComposerModelUsage | null>(null);
    /** Per-(service:family) active account choice when multiple accounts exist. */
    const [accountChoices, setAccountChoices] = useState<ReadonlyMap<string, string>>(
        () => new Map(),
    );
    const selectionKey = selection
        ? `${selection.service}\0${selection.account}\0${selection.model}`
        : "";
    const [prevSelectionKey, setPrevSelectionKey] = useState(selectionKey);
    if (prevSelectionKey !== selectionKey) {
        setPrevSelectionKey(selectionKey);
        if (selection && accountChoices.size > 0) {
            setAccountChoices((prev) => {
                const serviceObj = props.services.find(
                    (candidate) => candidate.id === selection.service,
                );
                if (!serviceObj) return prev;
                let changed = false;
                const next = new Map(prev);
                for (const [key, chosenId] of prev) {
                    if (
                        !key.startsWith(`${selection.service}:`) ||
                        chosenId === selection.account
                    ) {
                        continue;
                    }
                    const family = key.slice(selection.service.length + 1);
                    const inFamily = serviceObj.accounts.some(
                        (account) =>
                            (account.family ?? serviceObj.id) === family &&
                            account.id === selection.account,
                    );
                    if (inFamily) {
                        next.delete(key);
                        changed = true;
                    }
                }
                return changed ? next : prev;
            });
        }
    }

    const usageWatch = props.usageWatch;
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

    const hasModels =
        props.selectionModel !== undefined ||
        props.services.some((service) =>
            service.accounts.some((account) => account.models.length > 0),
        );

    if (!hasModels && open && !seededOpen) {
        setOpen(false);
    }

    const activeAccountForFamily = (
        service: ComposerModelService,
        family: string,
        accounts: readonly ComposerModelAccount[],
    ): string => {
        const chosen = accountChoices.get(`${service.id}:${family}`);
        if (chosen && accounts.some((account) => account.id === chosen)) return chosen;
        if (
            service.id === selection?.service &&
            accounts.some((account) => account.id === selection.account)
        ) {
            return selection.account;
        }
        if (accounts.some((account) => account.id === service.account)) return service.account;
        return accounts[0]?.id ?? service.account;
    };

    const runtimes: ModelPickerRuntime[] = [];
    const allRows: ModelPickerRow[] = [];
    const familiesByService = new Map<string, readonly ServiceFamilyGroup[]>();

    for (const service of props.services) {
        const rawFamilies = new Map<string, ComposerModelAccount[]>();
        for (const account of service.accounts) {
            const family = account.family ?? service.id;
            const list = rawFamilies.get(family) ?? [];
            list.push(account);
            rawFamilies.set(family, list);
        }

        const resolvedFamilies: ServiceFamilyGroup[] = [];
        const rows: ModelPickerRow[] = [];

        for (const [family, accounts] of rawFamilies) {
            const activeAccountId = activeAccountForFamily(service, family, accounts);
            const activeAccount =
                accounts.find((candidate) => candidate.id === activeAccountId) ?? accounts[0];
            if (!activeAccount) continue;
            resolvedFamilies.push({
                family,
                label: formatFamilyLabel(family, activeAccount.familyLabel ?? service.label),
                accounts,
                activeAccountId: activeAccount.id,
                activeAccount,
            });
            for (const model of activeAccount.models) {
                const accountId = model.accountId ?? activeAccount.id;
                const rawSlug = model.rawSlug ?? fallbackModelSlug(model.id);
                const row: ModelPickerRow = {
                    key: `${service.id}:${accountId}:${model.id}`,
                    runtimeId: service.id,
                    runtimeLabel: service.label,
                    accountId,
                    accountLabel: activeAccount.label,
                    serviceId: model.providerType ?? family,
                    modelId: model.id,
                    modelLabel: model.label,
                    rawSlug,
                    description: rawSlug,
                    disabled: Boolean(model.disabled),
                    ...(model.legacy === true ? { legacy: true } : {}),
                    ...(model.effort === undefined ? {} : { defaultEffort: model.effort }),
                    efforts: model.efforts,
                    ...(model.serviceTierOptions === undefined
                        ? {}
                        : { serviceTierOptions: model.serviceTierOptions }),
                };
                rows.push(row);
                allRows.push(row);
            }
        }

        familiesByService.set(service.id, resolvedFamilies);
        runtimes.push({
            id: service.id,
            label: service.label,
            status: service.errorMessage || rows.length === 0 ? "error" : "ready",
            ...(service.errorMessage ? { errorMessage: service.errorMessage } : {}),
            rows,
            ...(service.shownModels ? { shownModels: service.shownModels } : {}),
        });
    }

    const permissionOptions =
        props.permissionOptions && props.permissionOptions.length > 0
            ? props.permissionOptions
            : DEFAULT_PERMISSION_OPTIONS;

    const profileRows: readonly ModelPickerProfileRow[] | null =
        props.profiles === undefined && props.onProfileSave === undefined
            ? null
            : (props.profiles ?? []).map((profile) => {
                  const matchedRow = findModelPickerRow(
                      allRows,
                      profile.service,
                      profile.account,
                      profile.model,
                      { allowModelOnlyFallback: true },
                  );
                  const runtimeLabel =
                      matchedRow?.runtimeLabel ??
                      props.services.find((service) => service.id === profile.service)?.label ??
                      profile.service;
                  const modelLabel = matchedRow?.modelLabel ?? fallbackModelSlug(profile.model);
                  const effortLabel = profile.effort
                      ? (matchedRow?.efforts.find((entry) => entry.id === profile.effort)?.label ??
                        profile.effort)
                      : undefined;
                  const permLabel = profile.permissionMode
                      ? (permissionOptions.find((entry) => entry.id === profile.permissionMode)
                            ?.label ?? profile.permissionMode)
                      : undefined;
                  const tierLabel = profile.serviceTier
                      ? (matchedRow?.serviceTierOptions?.find(
                            (entry) => entry.id === profile.serviceTier,
                        )?.label ?? profile.serviceTier)
                      : undefined;
                  const parts = [
                      runtimeLabel,
                      modelLabel,
                      effortLabel,
                      tierLabel,
                      permLabel,
                  ].filter((part): part is string => Boolean(part));
                  return {
                      id: profile.id,
                      name: profile.name,
                      summary: parts.join(" · "),
                      runtimeId: matchedRow?.runtimeId ?? profile.service,
                      accountId: profile.account,
                      modelId: profile.model,
                      ...(profile.effort ? { effort: profile.effort } : {}),
                      ...(profile.permissionMode ? { permissionMode: profile.permissionMode } : {}),
                      ...(profile.serviceTier ? { serviceTier: profile.serviceTier } : {}),
                  };
              });

    const selectedRow = selection
        ? findModelPickerRow(allRows, selection.service, selection.account, selection.model)
        : undefined;

    let foundChoice: ComposerModelChoice | undefined;
    for (const service of props.services) {
        for (const account of service.accounts) {
            const found = account.models.find(
                (model) =>
                    (model.accountId ?? account.id) === selection?.account &&
                    model.id === selection?.model,
            );
            if (found) {
                foundChoice = found;
                break;
            }
        }
        if (foundChoice) break;
    }
    const selectedModelChoice = foundChoice ?? props.selectionModel;

    const modelLabel = !hasModels
        ? "Models not configured"
        : (selectedRow?.modelLabel ??
          selectedModelChoice?.label ??
          selection?.model ??
          "Select model");
    const effortsForLabel = selectedRow?.efforts ?? selectedModelChoice?.efforts ?? [];
    const targetEffortId =
        selection?.effort ?? selectedRow?.defaultEffort ?? selectedModelChoice?.effort;
    const effortLabel =
        ghost || props.hideEffortLabel || effortsForLabel.length === 0
            ? undefined
            : (effortsForLabel.find((entry) => entry.id === targetEffortId) ?? effortsForLabel[0])
                  ?.label;

    const selectedRuntimeId =
        selectedRow?.runtimeId ??
        selectedModelChoice?.harnessId ??
        selection?.service ??
        runtimes[0]?.id ??
        "happy";

    const pickerInput: ModelPickerInput = {
        runtimes,
        profiles: profileRows,
        canManageProfiles: Boolean(props.onProfileSave),
        selectedRuntimeId,
        selectedAccountId: selection?.account ?? "",
        selectedModelId: selection?.model ?? "",
    };

    const measure = use(UsageMeasureContext);
    const warning = selection
        ? composerModelUsageWarning(liveUsage?.accounts.get(selection.account), measure)
        : undefined;
    const chiefOfStaffName = props.chiefOfStaffName ?? "Chief of Staff";

    const handleOpenChange: NonNullable<ComponentProps<typeof Popover>["onOpenChange"]> = (
        next,
        details,
    ) => {
        if (!next && details.reason === "escape-key" && details.event.defaultPrevented) {
            details.cancel();
            return;
        }
        setOpen(next);
        if (next) {
            props.usageWatch?.refresh(composerModelListedAccounts(props.services, selection));
        }
    };

    const handleSelectRow = (row: ModelPickerRow) => {
        if (row.disabled) return;
        const nextEffort =
            row.efforts.find((entry) => entry.id === selection?.effort)?.id ??
            row.defaultEffort ??
            row.efforts[0]?.id;
        if (row.accountId !== selection?.account) {
            props.usageWatch?.refresh([row.accountId]);
        }
        props.onSelect?.({
            service: row.runtimeId,
            account: row.accountId,
            model: row.modelId,
            ...(nextEffort === undefined ? {} : { effort: nextEffort }),
        });
        if (!seededOpen) setOpen(false);
    };

    const handleApplyProfile = (profileId: string) => {
        const found = props.profiles?.find((entry) => entry.id === profileId);
        if (!found) return;
        if (props.onProfileApply) {
            props.onProfileApply(found);
        } else {
            props.onSelect?.({
                service: found.service,
                account: found.account,
                model: found.model,
                ...(found.effort ? { effort: found.effort } : {}),
            });
        }
        if (!seededOpen) setOpen(false);
    };

    const handleAccountSwitch = (
        service: ComposerModelService,
        family: string,
        nextAccountId: string,
    ) => {
        setAccountChoices((prev) => {
            const next = new Map(prev);
            next.set(`${service.id}:${family}`, nextAccountId);
            return next;
        });
        props.usageWatch?.refresh([nextAccountId]);

        const familyAccounts =
            familiesByService.get(service.id)?.find((group) => group.family === family)?.accounts ??
            [];
        const selectionInSwitchedFamily =
            selection !== undefined &&
            service.id === selectedRuntimeId &&
            familyAccounts.some((account) => account.id === selection.account);

        if (selection && selectionInSwitchedFamily) {
            const nextAccount = familyAccounts.find((account) => account.id === nextAccountId);
            if (!nextAccount) return;
            const targetModel = composerModelAccountModel(nextAccount, selection.model);
            if (!targetModel) return;
            const nextEffort =
                targetModel.efforts.find((entry) => entry.id === selection.effort)?.id ??
                targetModel.effort ??
                targetModel.efforts[0]?.id;
            props.onSelect?.({
                service: service.id,
                account: targetModel.accountId ?? nextAccount.id,
                model: targetModel.id,
                ...(nextEffort === undefined ? {} : { effort: nextEffort }),
            });
        }
    };

    const popoverSide = props.side ?? (ghost ? "top" : "bottom");
    const popoverAlign = props.align ?? "start";
    const isTwoPane = resolveModelPickerLayout(pickerInput) === "twoPane";

    return (
        <div
            className={cn("inline-flex min-w-0 items-center gap-1.5", props.className)}
            data-happy-desktop-ui="composer-model-control"
            data-open={open ? "" : undefined}
            data-testid={props["data-testid"]}
            data-variant={ghost ? "ghost" : "outline"}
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
            <Popover modal={!seededOpen} onOpenChange={handleOpenChange} open={open}>
                <Tooltip
                    label={warning?.label ?? ""}
                    open={warning === undefined ? false : open ? false : preview?.usageWarningOpen}
                >
                    <PopoverTrigger
                        render={
                            <Button
                                aria-label={[
                                    modelLabel,
                                    ...(effortLabel === undefined ? [] : [effortLabel]),
                                    ...(warning === undefined ? [] : [warning.label]),
                                ].join(", ")}
                                className="min-w-0 shrink"
                                data-happy-desktop-ui="composer-model-control-trigger"
                                disabled={props.disabled || !hasModels}
                                size={ghost ? "xs" : "sm"}
                                variant={ghost ? "ghost" : "outline"}
                            />
                        }
                    >
                        {hasModels ? (
                            <RuntimeGlyph data-icon="inline-start" runtimeId={selectedRuntimeId} />
                        ) : null}
                        <span
                            className="truncate"
                            data-happy-desktop-ui="composer-model-control-model"
                        >
                            {modelLabel}
                        </span>
                        {effortLabel === undefined ? null : (
                            <span
                                className="text-muted-foreground"
                                data-happy-desktop-ui="composer-model-control-effort"
                            >
                                {effortLabel}
                            </span>
                        )}
                        {warning === undefined ? null : (
                            <Badge
                                data-happy-desktop-ui="composer-model-control-warning"
                                data-tone={warning.tone}
                                data-window={warning.kind}
                                variant={COMPOSER_MODEL_USAGE_TONE_BADGE[warning.tone]}
                            >
                                {`${String(warning.share.percent)}%`}
                            </Badge>
                        )}
                        <ChevronDownIcon data-icon="inline-end" />
                    </PopoverTrigger>
                </Tooltip>
                {open ? (
                    <PopoverContent
                        align={popoverAlign}
                        className={cn(
                            "gap-0 overflow-hidden p-0",
                            isTwoPane ? "h-98 w-140" : "h-80 w-90",
                        )}
                        data-happy-desktop-ui="composer-model-control-menu"
                        initialFocus={seededOpen ? false : undefined}
                        side={popoverSide}
                        sideOffset={8}
                    >
                        <ModelPickerPopoverBody
                            accountsReadOnly={props.accountsReadOnly}
                            allRows={allRows}
                            currentEffort={selection?.effort}
                            currentPermissionMode={props.currentPermissionMode}
                            currentServiceTier={props.currentServiceTier}
                            familiesByService={familiesByService}
                            input={pickerInput}
                            liveUsage={liveUsage}
                            onAccountSwitch={handleAccountSwitch}
                            onAccountsManage={props.onAccountsManage}
                            onApplyProfile={handleApplyProfile}
                            onClose={() => {
                                if (!seededOpen) setOpen(false);
                            }}
                            onOpenSettings={props.onOpenSettings}
                            onProfileRemove={props.onProfileRemove}
                            onProfileSave={props.onProfileSave}
                            onSelectRow={handleSelectRow}
                            permissionOptions={permissionOptions}
                            preview={preview}
                            profiles={props.profiles ?? []}
                            seededOpen={seededOpen}
                            services={props.services}
                        />
                    </PopoverContent>
                ) : null}
            </Popover>
        </div>
    );
}

function ModelPickerPopoverBody(props: {
    input: ModelPickerInput;
    services: readonly ComposerModelService[];
    familiesByService: ReadonlyMap<string, readonly ServiceFamilyGroup[]>;
    allRows: readonly ModelPickerRow[];
    profiles: readonly ComposerModelProfile[];
    permissionOptions: readonly { readonly id: string; readonly label: string }[];
    currentEffort?: string;
    currentPermissionMode?: string;
    currentServiceTier?: string;
    accountsReadOnly?: boolean;
    liveUsage: ComposerModelUsage | null;
    seededOpen: boolean;
    preview?: ComposerModelControlPreview;
    onSelectRow: (row: ModelPickerRow) => void;
    onApplyProfile: (profileId: string) => void;
    onProfileSave?: (profile: ComposerModelProfile) => void;
    onProfileRemove?: (profileId: string) => void;
    onAccountSwitch: (service: ComposerModelService, family: string, nextAccountId: string) => void;
    onOpenSettings?: () => void;
    onAccountsManage?: () => Promise<void>;
    onClose: () => void;
}) {
    const pickerRootRef = useRef<HTMLDivElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const [state, setState] = useState<ModelPickerState>(() => {
        const base = createModelPickerState(props.input, props.preview?.railKey);
        return {
            ...base,
            ...(props.preview?.query ? { query: props.preview.query } : {}),
            ...(props.preview?.foldExpanded ? { foldOverrides: props.preview.foldExpanded } : {}),
        };
    });
    const [profileEditor, setProfileEditor] = useState<ProfileDraft | null>(() => {
        if (!props.preview?.editingProfiles) return null;
        const first = props.allRows[0];
        const seedTier =
            props.currentServiceTier &&
            first?.serviceTierOptions !== undefined &&
            first.serviceTierOptions.length > 1 &&
            first.serviceTierOptions.some((entry) => entry.id === props.currentServiceTier)
                ? props.currentServiceTier
                : undefined;
        return normalizeProfileDraftValues(props.allRows, props.permissionOptions, {
            id: `profile-${Date.now()}`,
            isNew: true,
            name: first?.modelLabel ?? "Fast review",
            service: first?.runtimeId ?? "happy",
            account: first?.accountId ?? "",
            model: first?.modelId ?? "",
            effort: first?.defaultEffort ?? first?.efforts[0]?.id ?? "",
            permissionMode: props.currentPermissionMode ?? "auto",
            ...(seedTier ? { serviceTier: seedTier } : {}),
        });
    });
    const [managePending, setManagePending] = useState(false);
    const [manageError, setManageError] = useState<string | null>(null);

    const projection = projectModelPicker(props.input, state);

    const scrollKeyIntoView = (attr: "data-rail-key" | "data-list-key", key: string | null) => {
        if (!key) return;
        requestAnimationFrame(() => {
            const root = pickerRootRef.current;
            if (!root) return;
            for (const el of root.querySelectorAll<HTMLElement>(`[${attr}]`)) {
                if (el.getAttribute(attr) === key) {
                    el.scrollIntoView({ block: "nearest" });
                    break;
                }
            }
        });
    };

    const openNewProfileDraft = (seedRow?: ModelPickerRow) => {
        const targetRow =
            seedRow ??
            findModelPickerRow(
                props.allRows,
                props.input.selectedRuntimeId,
                props.input.selectedAccountId,
                props.input.selectedModelId,
            ) ??
            props.allRows[0];
        if (!targetRow) return;
        const seedTier =
            props.currentServiceTier &&
            targetRow.serviceTierOptions !== undefined &&
            targetRow.serviceTierOptions.length > 1 &&
            targetRow.serviceTierOptions.some((entry) => entry.id === props.currentServiceTier)
                ? props.currentServiceTier
                : undefined;
        setProfileEditor(
            normalizeProfileDraftValues(props.allRows, props.permissionOptions, {
                id: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                isNew: true,
                name: targetRow.modelLabel,
                service: targetRow.runtimeId,
                account: targetRow.accountId,
                model: targetRow.modelId,
                effort: props.currentEffort ?? targetRow.defaultEffort ?? "",
                permissionMode: props.currentPermissionMode ?? "auto",
                ...(seedTier ? { serviceTier: seedTier } : {}),
            }),
        );
    };

    const openEditProfileDraft = (profileId: string) => {
        const existing = props.profiles.find((entry) => entry.id === profileId);
        if (!existing) {
            openNewProfileDraft();
            return;
        }
        setProfileEditor(
            normalizeProfileDraftValues(props.allRows, props.permissionOptions, {
                id: existing.id,
                isNew: false,
                name: existing.name,
                service: existing.service,
                account: existing.account,
                model: existing.model,
                effort: existing.effort ?? "",
                permissionMode: existing.permissionMode ?? "auto",
                ...(existing.serviceTier ? { serviceTier: existing.serviceTier } : {}),
            }),
        );
    };

    const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (event.defaultPrevented) return;
        if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) {
            return;
        }
        const activeEl = event.currentTarget.ownerDocument.activeElement;
        const focusedControlOwnsEnter = activeEl instanceof HTMLButtonElement;
        const result = resolveModelPickerKey(props.input, state, {
            event,
            focusedControlOwnsEnter,
        });
        if (!result) return;
        event.preventDefault();
        event.stopPropagation();
        switch (result.kind) {
            case "state": {
                setState(result.state);
                searchInputRef.current?.focus();
                const nextProjection = projectModelPicker(props.input, result.state);
                if (nextProjection.focus === "rail") {
                    scrollKeyIntoView("data-rail-key", nextProjection.railKey);
                } else {
                    scrollKeyIntoView("data-list-key", nextProjection.activeKey);
                }
                return;
            }
            case "selectModel":
                props.onSelectRow(result.row);
                return;
            case "applyProfile":
                props.onApplyProfile(result.profile.id);
                return;
            case "createProfile":
                openNewProfileDraft();
                return;
        }
    };

    if (profileEditor !== null) {
        return (
            <ProfileEditorPane
                allRows={props.allRows}
                autoFocus={!props.seededOpen}
                draft={profileEditor}
                onBack={() => setProfileEditor(null)}
                onChange={setProfileEditor}
                onDelete={
                    !profileEditor.isNew && props.onProfileRemove
                        ? () => {
                              props.onProfileRemove?.(profileEditor.id);
                              setProfileEditor(null);
                          }
                        : undefined
                }
                onNewDraft={() => openNewProfileDraft()}
                onSave={() => {
                    const normalized = normalizeProfileDraftValues(
                        props.allRows,
                        props.permissionOptions,
                        profileEditor,
                    );
                    if (!normalized.name.trim() || !normalized.model) return;
                    props.onProfileSave?.({
                        id: normalized.id,
                        name: normalized.name.trim(),
                        service: normalized.service,
                        account: normalized.account,
                        model: normalized.model,
                        ...(normalized.effort ? { effort: normalized.effort } : {}),
                        ...(normalized.permissionMode
                            ? { permissionMode: normalized.permissionMode }
                            : {}),
                        ...(normalized.serviceTier ? { serviceTier: normalized.serviceTier } : {}),
                    });
                    setProfileEditor(null);
                    setState((prev) =>
                        reduceModelPicker(prev, {
                            kind: "selectRail",
                            railKey: MODEL_PICKER_PROFILES_RAIL_KEY,
                        }),
                    );
                }}
                onSelectExisting={openEditProfileDraft}
                permissionOptions={props.permissionOptions}
                profiles={props.profiles}
            />
        );
    }

    const isSearching = projection.pane.kind === "search" || projection.pane.kind === "noMatches";
    const showRail = !isSearching && projection.layout === "twoPane";
    const searchPlaceholder =
        (props.input.profiles?.length ?? 0) > 0
            ? "Search models and profiles..."
            : "Search models...";

    const handleCustomizeRuntime = () => {
        if (props.onOpenSettings) {
            props.onOpenSettings();
            props.onClose();
            return;
        }
        if (props.onAccountsManage && !managePending) {
            setManageError(null);
            setManagePending(true);
            void props.onAccountsManage().then(
                () => {
                    setManagePending(false);
                    props.onClose();
                },
                (error: unknown) => {
                    setManagePending(false);
                    setManageError(failureMessage(error, "Could not open Chief of Staff."));
                },
            );
        }
    };

    return (
        <div
            className="flex h-full min-h-0 w-full flex-col"
            data-happy-desktop-ui="model-picker"
            onKeyDown={handleKeyDown}
            ref={pickerRootRef}
        >
            <div className="flex-none border-b">
                <InputGroup className="h-11 rounded-none border-0 bg-transparent px-1 shadow-none ring-0! dark:bg-transparent">
                    <InputGroupAddon align="inline-start">
                        <SearchIcon />
                    </InputGroupAddon>
                    <InputGroupInput
                        aria-label="Search models"
                        autoFocus={!props.seededOpen}
                        data-happy-desktop-ui="model-picker-search"
                        onChange={(event) =>
                            setState((current) =>
                                reduceModelPicker(current, {
                                    kind: "query",
                                    query: event.target.value,
                                }),
                            )
                        }
                        placeholder={searchPlaceholder}
                        ref={searchInputRef}
                        type="text"
                        value={state.query}
                    />
                    {state.query.length > 0 ? (
                        <InputGroupAddon align="inline-end">
                            <InputGroupButton
                                aria-label="Clear search"
                                onClick={() => {
                                    setState((current) =>
                                        reduceModelPicker(current, { kind: "query", query: "" }),
                                    );
                                    searchInputRef.current?.focus();
                                }}
                                size="icon-xs"
                            >
                                <XIcon />
                            </InputGroupButton>
                        </InputGroupAddon>
                    ) : null}
                </InputGroup>
            </div>

            <div className="flex min-h-0 flex-1">
                {showRail ? (
                    <ModelPickerRail
                        onSelectRail={(railKey) => {
                            setState((current) => ({
                                ...reduceModelPicker(current, { kind: "selectRail", railKey }),
                                focus: "list",
                            }));
                            searchInputRef.current?.focus();
                        }}
                        projection={projection}
                    />
                ) : null}
                <ModelPickerListPane
                    accountsReadOnly={props.accountsReadOnly}
                    canCustomizeRuntime={Boolean(props.onOpenSettings || props.onAccountsManage)}
                    canManageProfiles={Boolean(props.onProfileSave)}
                    familiesByService={props.familiesByService}
                    inSearch={isSearching}
                    input={props.input}
                    liveUsage={props.liveUsage}
                    manageError={manageError}
                    managePending={managePending}
                    onAccountSwitch={props.onAccountSwitch}
                    onActivate={(key) =>
                        setState((current) => reduceModelPicker(current, { kind: "activate", key }))
                    }
                    onApplyProfile={props.onApplyProfile}
                    onCreateProfile={(seedRow) => openNewProfileDraft(seedRow)}
                    onCustomizeRuntime={handleCustomizeRuntime}
                    onEditProfile={openEditProfileDraft}
                    onEditProfiles={() => {
                        const first = props.profiles[0];
                        if (first) openEditProfileDraft(first.id);
                        else openNewProfileDraft();
                    }}
                    onSelectRow={props.onSelectRow}
                    onToggleFold={(runtimeId, expanded, key) => {
                        setState((current) =>
                            reduceModelPicker(
                                reduceModelPicker(current, { kind: "activate", key }),
                                { kind: "toggleFold", runtimeId, expanded },
                            ),
                        );
                        searchInputRef.current?.focus();
                        scrollKeyIntoView("data-list-key", key);
                    }}
                    projection={projection}
                    services={props.services}
                />
            </div>
        </div>
    );
}

function ModelPickerRail(props: {
    projection: ModelPickerProjection;
    onSelectRail: (railKey: string) => void;
}) {
    return (
        <div
            className="flex w-48 shrink-0 flex-col border-r border-border"
            data-happy-desktop-ui="model-picker-rail"
        >
            <ScrollArea className="min-h-0 flex-1">
                <div
                    aria-label="Model runtimes"
                    aria-orientation="vertical"
                    className="flex flex-col gap-0.5 p-1.5"
                    role="tablist"
                >
                    {props.projection.rail.map((item) => (
                        <div className="flex flex-col" key={item.key}>
                            {item.kind === "runtime" && item.startsErrorGroup ? (
                                <Separator className="my-1" />
                            ) : null}
                            <RailRowButton
                                focused={props.projection.focus === "rail"}
                                item={item}
                                onSelect={props.onSelectRail}
                                selected={item.key === props.projection.railKey}
                            />
                            {item.kind === "profiles" ? <Separator className="my-1" /> : null}
                        </div>
                    ))}
                </div>
            </ScrollArea>
        </div>
    );
}

function RailRowButton(props: {
    item: ModelPickerRailItem;
    selected: boolean;
    focused: boolean;
    onSelect: (railKey: string) => void;
}) {
    const { item, selected, focused } = props;
    const isError = item.kind === "runtime" && item.status === "error";
    return (
        <button
            aria-selected={selected}
            className={cn(
                "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm transition-colors outline-none",
                selected
                    ? focused
                        ? "bg-accent font-medium text-accent-foreground"
                        : "bg-accent/70 font-medium text-foreground"
                    : "hover:bg-accent/50",
                isError ? "text-muted-foreground" : "text-foreground",
            )}
            data-active={selected ? "" : undefined}
            data-happy-desktop-ui={
                item.kind === "profiles"
                    ? "model-picker-rail-profiles"
                    : `model-picker-rail-${item.runtimeId}`
            }
            data-rail-key={item.key}
            onClick={() => props.onSelect(item.key)}
            role="tab"
            tabIndex={-1}
            type="button"
        >
            {item.kind === "profiles" ? (
                <LayersIcon className="size-4 shrink-0 text-muted-foreground" />
            ) : (
                <RuntimeGlyph className="size-4" runtimeId={item.runtimeId} />
            )}
            <span className="min-w-0 flex-1 truncate">
                {item.kind === "profiles" ? "Profiles" : item.label}
            </span>
            {isError ? (
                <TriangleAlertIcon className="size-3.5 shrink-0 text-muted-foreground" />
            ) : null}
        </button>
    );
}

function normalizeProfileDraftValues(
    allRows: readonly ModelPickerRow[],
    permissionOptions: readonly { readonly id: string; readonly label: string }[],
    draft: ProfileDraft,
): ProfileDraft {
    const matchedRow = findModelPickerRow(allRows, draft.service, draft.account, draft.model, {
        allowModelOnlyFallback: true,
    });
    const efforts = matchedRow?.efforts ?? [];
    const effort =
        efforts.length === 0
            ? ""
            : efforts.some((entry) => entry.id === draft.effort)
              ? draft.effort
              : (matchedRow?.defaultEffort ?? efforts[0]?.id ?? "");
    const permissionMode = permissionOptions.some((entry) => entry.id === draft.permissionMode)
        ? draft.permissionMode
        : (permissionOptions[0]?.id ?? draft.permissionMode);
    const validServiceTier =
        draft.serviceTier &&
        (!matchedRow ||
            (matchedRow.serviceTierOptions !== undefined &&
                matchedRow.serviceTierOptions.length > 1 &&
                matchedRow.serviceTierOptions.some((entry) => entry.id === draft.serviceTier)))
            ? draft.serviceTier
            : undefined;
    const { serviceTier: _prevTier, ...draftWithoutTier } = draft;
    return {
        ...draftWithoutTier,
        ...(matchedRow
            ? {
                  service: matchedRow.runtimeId,
                  account: matchedRow.accountId,
                  model: matchedRow.modelId,
              }
            : {}),
        effort,
        permissionMode,
        ...(validServiceTier ? { serviceTier: validServiceTier } : {}),
    };
}

function ModelPickerListPane(props: {
    projection: ModelPickerProjection;
    input: ModelPickerInput;
    services: readonly ComposerModelService[];
    familiesByService: ReadonlyMap<string, readonly ServiceFamilyGroup[]>;
    liveUsage: ComposerModelUsage | null;
    accountsReadOnly?: boolean;
    inSearch: boolean;
    canManageProfiles: boolean;
    canCustomizeRuntime: boolean;
    managePending: boolean;
    manageError: string | null;
    onSelectRow: (row: ModelPickerRow) => void;
    onApplyProfile: (profileId: string) => void;
    onCreateProfile: (seedRow?: ModelPickerRow) => void;
    onEditProfile: (profileId: string) => void;
    onEditProfiles: () => void;
    onCustomizeRuntime: () => void;
    onAccountSwitch: (service: ComposerModelService, family: string, nextAccountId: string) => void;
    onToggleFold: (runtimeId: string, expanded: boolean, key: string) => void;
    onActivate: (key: string) => void;
}) {
    const { pane, activeKey } = props.projection;
    const activeService =
        pane.kind === "runtime" || pane.kind === "runtimeError"
            ? props.services.find((service) => service.id === pane.runtimeId)
            : undefined;
    const activeServiceFamilies = activeService
        ? (props.familiesByService.get(activeService.id) ?? [])
        : [];

    const profiledByModel = new Map<string, ModelPickerProfileRow[]>();
    for (const profile of props.input.profiles ?? []) {
        const key = `${profile.runtimeId}:${profile.accountId}:${profile.modelId}`;
        const list = profiledByModel.get(key) ?? [];
        list.push(profile);
        profiledByModel.set(key, list);
    }

    const renderItem = (item: ModelPickerListItem, inSearchMode: boolean) => (
        <ListItemView
            active={item.key === activeKey}
            canManageProfiles={props.canManageProfiles}
            inSearch={inSearchMode}
            input={props.input}
            item={item}
            key={item.key}
            onActivate={props.onActivate}
            onApplyProfile={props.onApplyProfile}
            onCreateProfile={props.onCreateProfile}
            onEditProfile={props.onEditProfile}
            onSelectRow={props.onSelectRow}
            onToggleFold={props.onToggleFold}
            profiledByModel={profiledByModel}
        />
    );

    return (
        <div
            className="flex min-h-0 min-w-0 flex-1 flex-col"
            data-happy-desktop-ui="model-picker-list"
        >
            {!props.inSearch ? (
                <ListPaneHeader
                    accountsReadOnly={props.accountsReadOnly}
                    canCustomizeRuntime={props.canCustomizeRuntime}
                    canManageProfiles={props.canManageProfiles}
                    families={activeServiceFamilies}
                    liveUsage={props.liveUsage}
                    managePending={props.managePending}
                    onAccountSwitch={props.onAccountSwitch}
                    onCustomizeRuntime={props.onCustomizeRuntime}
                    onEditProfiles={props.onEditProfiles}
                    pane={pane}
                    service={activeService}
                />
            ) : null}
            {props.manageError ? (
                <div className="px-2.5 pb-1">
                    <Alert variant="destructive">
                        <AlertDescription>{props.manageError}</AlertDescription>
                    </Alert>
                </div>
            ) : null}

            <ScrollArea className="min-h-0 flex-1">
                <div
                    aria-label="Models"
                    className="flex flex-col gap-0.5 px-1.5 pt-0.5 pb-2"
                    role="group"
                >
                    {pane.kind === "noMatches" ? (
                        <div
                            className="flex flex-col items-center justify-center gap-1 py-12 text-center"
                            data-happy-desktop-ui="model-picker-empty"
                        >
                            <p className="text-sm font-medium text-foreground">
                                No matching models
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Nothing matched “{pane.query}”.
                            </p>
                        </div>
                    ) : pane.kind === "runtimeError" ? (
                        <div
                            className="flex flex-col items-start gap-2 px-2 py-6"
                            data-happy-desktop-ui="model-picker-runtime-error"
                        >
                            <p className="text-sm text-muted-foreground">{pane.message}</p>
                            {props.canCustomizeRuntime ? (
                                <Button
                                    onClick={props.onCustomizeRuntime}
                                    size="xs"
                                    variant="outline"
                                >
                                    Open inference settings
                                </Button>
                            ) : null}
                        </div>
                    ) : pane.kind === "search" ? (
                        <>
                            {pane.profiles.length > 0 ? (
                                <>
                                    <SectionHeading title="Profiles" />
                                    {pane.profiles.map((item) => renderItem(item, true))}
                                    {pane.models.length > 0 ? (
                                        <SectionHeading title="Models" />
                                    ) : null}
                                </>
                            ) : null}
                            {pane.models.map((item) => renderItem(item, true))}
                        </>
                    ) : pane.items.length === 0 && pane.kind === "profiles" ? (
                        <div className="flex flex-col items-start gap-2 px-2 py-6">
                            <p className="text-sm text-muted-foreground">
                                Save model, effort, and access combinations for one-click switching.
                            </p>
                            {props.canManageProfiles ? (
                                <Button
                                    onClick={() => props.onCreateProfile()}
                                    size="xs"
                                    variant="outline"
                                >
                                    <PlusIcon data-icon="inline-start" />
                                    Create profile
                                </Button>
                            ) : null}
                        </div>
                    ) : (
                        pane.items.map((item) => renderItem(item, false))
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}

function SectionHeading(props: { title: string }) {
    return (
        <div
            aria-hidden="true"
            className="flex h-8 items-center px-2.5 text-xs font-medium text-muted-foreground"
        >
            {props.title}
        </div>
    );
}

function ListPaneHeader(props: {
    pane: ModelPickerPane;
    service: ComposerModelService | undefined;
    families: readonly ServiceFamilyGroup[];
    liveUsage: ComposerModelUsage | null;
    accountsReadOnly?: boolean;
    canManageProfiles: boolean;
    canCustomizeRuntime: boolean;
    managePending: boolean;
    onEditProfiles: () => void;
    onCustomizeRuntime: () => void;
    onAccountSwitch: (service: ComposerModelService, family: string, nextAccountId: string) => void;
}) {
    const [hoveredAccountId, setHoveredAccountId] = useState<string | null>(null);
    const { pane, service, families } = props;
    if (pane.kind === "search" || pane.kind === "noMatches") return null;

    if (pane.kind === "profiles") {
        return (
            <div className="flex h-9 flex-none items-center justify-between gap-2 pr-1.5 pl-3">
                <span className="truncate text-xs font-medium text-muted-foreground">Profiles</span>
                {props.canManageProfiles ? (
                    <Tooltip label="Edit profiles">
                        <Button
                            aria-label="Edit profiles"
                            data-happy-desktop-ui="model-profiles-edit"
                            onClick={props.onEditProfiles}
                            size="icon-xs"
                            variant="ghost"
                        >
                            <PencilIcon />
                        </Button>
                    </Tooltip>
                ) : null}
            </div>
        );
    }

    const switchableFamilies = families.filter(
        (group) =>
            group.accounts.length > 1 ||
            group.accounts.some((account) => (account.members?.length ?? 0) > 0),
    );
    const serviceActiveFamily = families.find(
        (group) => group.activeAccountId === service?.account,
    );
    const preferredAccountId =
        serviceActiveFamily?.activeAccountId ?? families[0]?.activeAccountId ?? service?.account;
    const preferredUsage =
        preferredAccountId !== undefined
            ? props.liveUsage?.accounts.get(preferredAccountId)
            : undefined;
    const measure = use(UsageMeasureContext);
    const familyWarnedUsage =
        composerModelUsageWarning(preferredUsage, measure) !== undefined
            ? preferredUsage
            : families
                  .map((group) => props.liveUsage?.accounts.get(group.activeAccountId))
                  .find((usage) => composerModelUsageWarning(usage, measure) !== undefined);
    const primaryAccountUsage = familyWarnedUsage ?? preferredUsage;
    const singleSwitchableAccountId =
        switchableFamilies.length === 1 ? switchableFamilies[0]!.activeAccountId : undefined;
    const switcherWarning =
        singleSwitchableAccountId !== undefined
            ? composerModelUsageWarning(
                  props.liveUsage?.accounts.get(singleSwitchableAccountId),
                  measure,
              )
            : composerModelUsageWarning(primaryAccountUsage, measure);
    const inspectedAccountId =
        hoveredAccountId ?? switchableFamilies[0]?.activeAccountId ?? preferredAccountId;
    const inspectedUsage =
        inspectedAccountId !== undefined
            ? props.liveUsage?.accounts.get(inspectedAccountId)
            : undefined;
    const reservedAccountUsages = props.liveUsage
        ? switchableFamilies.flatMap((group) =>
              group.accounts.flatMap((account) => [
                  props.liveUsage?.accounts.get(account.id),
                  ...(account.members ?? []).map((member) =>
                      props.liveUsage?.accounts.get(member.id),
                  ),
              ]),
          )
        : undefined;
    const switcherAccountName =
        switchableFamilies.length === 1 ? switchableFamilies[0]!.activeAccount.label : "Accounts";
    const switcherAriaLabel = [
        `${pane.label} account: ${switcherAccountName}`,
        ...(switcherWarning ? [switcherWarning.label] : []),
    ].join(", ");

    return (
        <div className="flex h-9 flex-none items-center justify-between gap-2 pr-1.5 pl-3">
            <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate text-xs font-medium text-muted-foreground">
                    {pane.label}
                </span>
                <ComposerModelHeaderUsage usage={primaryAccountUsage} />
            </div>
            <div className="flex shrink-0 items-center gap-1">
                {service && !props.accountsReadOnly && switchableFamilies.length > 0 ? (
                    <DropdownMenu
                        onOpenChange={(nextOpen) => {
                            if (!nextOpen) setHoveredAccountId(null);
                        }}
                    >
                        <DropdownMenuTrigger
                            render={
                                <Button
                                    aria-label={switcherAriaLabel}
                                    data-happy-desktop-ui="composer-model-control-account-label"
                                    size="xs"
                                    variant="ghost"
                                />
                            }
                        >
                            <span className="max-w-28 truncate text-xs text-muted-foreground">
                                {switcherAccountName}
                            </span>
                            <ChevronDownIcon data-icon="inline-end" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="w-64"
                            data-happy-desktop-ui="composer-model-control-accounts"
                        >
                            {switchableFamilies.map((group, idx) => (
                                <DropdownMenuGroup key={group.family}>
                                    {idx > 0 ? <DropdownMenuSeparator /> : null}
                                    <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                                    <DropdownMenuRadioGroup
                                        onValueChange={(nextId) =>
                                            props.onAccountSwitch(
                                                service,
                                                group.family,
                                                String(nextId),
                                            )
                                        }
                                        value={group.activeAccountId}
                                    >
                                        {group.accounts.map((account) => (
                                            <Fragment key={account.id}>
                                                <DropdownMenuRadioItem
                                                    closeOnClick
                                                    data-happy-desktop-ui="composer-model-control-account"
                                                    onFocus={() => setHoveredAccountId(account.id)}
                                                    onPointerEnter={() =>
                                                        setHoveredAccountId(account.id)
                                                    }
                                                    value={account.id}
                                                >
                                                    <span className="min-w-0 flex-1 truncate">
                                                        {account.label}
                                                    </span>
                                                    <ComposerModelAccountGauge
                                                        usage={props.liveUsage?.accounts.get(
                                                            account.id,
                                                        )}
                                                    />
                                                </DropdownMenuRadioItem>
                                                {account.members && account.members.length > 0 ? (
                                                    <div
                                                        aria-label={`${account.label} accounts`}
                                                        className="flex flex-col"
                                                        data-happy-desktop-ui="composer-model-control-members"
                                                        role="group"
                                                    >
                                                        {account.members.map((member) => (
                                                            <DropdownMenuItem
                                                                className="justify-between gap-2 text-xs text-muted-foreground"
                                                                closeOnClick={false}
                                                                data-happy-desktop-ui="composer-model-control-member"
                                                                inset
                                                                key={`${account.id}:${member.id}`}
                                                                onFocus={() =>
                                                                    setHoveredAccountId(member.id)
                                                                }
                                                                onPointerEnter={() =>
                                                                    setHoveredAccountId(member.id)
                                                                }
                                                            >
                                                                <span className="min-w-0 flex-1 truncate">
                                                                    {member.label}
                                                                </span>
                                                                <ComposerModelAccountGauge
                                                                    className="mr-6.5"
                                                                    usage={props.liveUsage?.accounts.get(
                                                                        member.id,
                                                                    )}
                                                                />
                                                            </DropdownMenuItem>
                                                        ))}
                                                    </div>
                                                ) : null}
                                            </Fragment>
                                        ))}
                                    </DropdownMenuRadioGroup>
                                </DropdownMenuGroup>
                            ))}
                            {props.liveUsage ? (
                                <>
                                    <DropdownMenuSeparator />
                                    <ComposerModelAccountUsageDetails
                                        now={props.liveUsage.now}
                                        reserve={reservedAccountUsages}
                                        usage={inspectedUsage}
                                    />
                                </>
                            ) : null}
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : null}
                {props.canCustomizeRuntime ? (
                    <Tooltip label={`Configure ${pane.label}`}>
                        <Button
                            aria-label={`Configure ${pane.label}`}
                            data-happy-desktop-ui={`model-picker-settings-${pane.runtimeId}`}
                            disabled={props.managePending}
                            onClick={props.onCustomizeRuntime}
                            size="icon-xs"
                            variant="ghost"
                        >
                            {props.managePending ? <Spinner /> : <PencilIcon />}
                        </Button>
                    </Tooltip>
                ) : null}
            </div>
        </div>
    );
}

function ListItemView(props: {
    item: ModelPickerListItem;
    active: boolean;
    inSearch: boolean;
    canManageProfiles: boolean;
    input: ModelPickerInput;
    profiledByModel: ReadonlyMap<string, readonly ModelPickerProfileRow[]>;
    onSelectRow: (row: ModelPickerRow) => void;
    onApplyProfile: (profileId: string) => void;
    onCreateProfile: (seedRow?: ModelPickerRow) => void;
    onEditProfile: (profileId: string) => void;
    onToggleFold: (runtimeId: string, expanded: boolean, key: string) => void;
    onActivate: (key: string) => void;
}) {
    const { item, active } = props;

    if (item.kind === "fold") {
        const FoldChevron = item.expanded ? ChevronDownIcon : ChevronRightIcon;
        const label =
            item.foldKind === "older"
                ? `Older models (${String(item.count)})`
                : `All models (${String(item.count)})`;
        return (
            <button
                aria-expanded={item.expanded}
                className={cn(
                    "flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-left text-xs text-muted-foreground transition-colors outline-none",
                    active ? "bg-accent text-foreground" : "hover:bg-accent/50",
                )}
                data-happy-desktop-ui={`model-fold-${item.runtimeId}`}
                data-list-key={item.key}
                onClick={() => props.onToggleFold(item.runtimeId, !item.expanded, item.key)}
                onPointerEnter={() => props.onActivate(item.key)}
                tabIndex={-1}
                type="button"
            >
                <FoldChevron className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{label}</span>
            </button>
        );
    }

    if (item.kind === "createProfile") {
        return (
            <button
                className={cn(
                    "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm text-muted-foreground transition-colors outline-none",
                    active ? "bg-accent text-foreground" : "hover:bg-accent/50",
                )}
                data-happy-desktop-ui="model-profiles-create"
                data-list-key={item.key}
                onClick={() => props.onCreateProfile()}
                onPointerEnter={() => props.onActivate(item.key)}
                tabIndex={-1}
                type="button"
            >
                <PlusIcon className="size-4 shrink-0 text-muted-foreground" />
                <span className="truncate">Create profile</span>
            </button>
        );
    }

    if (item.kind === "profile") {
        return (
            <button
                className={cn(
                    "flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-sm transition-colors outline-none",
                    active ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
                )}
                data-happy-desktop-ui={`model-profile-row-${item.profile.id}`}
                data-list-key={item.key}
                onClick={() => props.onApplyProfile(item.profile.id)}
                onPointerEnter={() => props.onActivate(item.key)}
                tabIndex={-1}
                type="button"
            >
                <RuntimeGlyph className="size-4" runtimeId={item.profile.runtimeId} />
                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                    <span className="shrink-0 font-medium text-foreground">
                        {item.profile.name}
                    </span>
                    <span className="min-w-0 truncate text-xs text-muted-foreground">
                        {item.profile.summary}
                    </span>
                </div>
            </button>
        );
    }

    const row = item.row;
    const isSelected =
        row.runtimeId === props.input.selectedRuntimeId &&
        row.accountId === props.input.selectedAccountId &&
        row.modelId === props.input.selectedModelId;
    const description = props.inSearch ? `${row.runtimeLabel} · ${row.rawSlug}` : row.rawSlug;
    const existingProfiles =
        props.profiledByModel.get(`${row.runtimeId}:${row.accountId}:${row.modelId}`) ?? [];
    const tagLabel = item.tag === "older" ? "Older" : item.tag === "all" ? "All models" : undefined;

    return (
        <div
            className={cn(
                "group flex h-9 w-full items-center gap-1.5 rounded-md pr-2.5 transition-colors",
                active ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
                row.disabled ? "opacity-50" : "",
            )}
            data-list-key={item.key}
            onPointerEnter={() => props.onActivate(item.key)}
        >
            <button
                aria-pressed={isSelected}
                className={cn(
                    "flex h-full min-w-0 flex-1 items-center gap-2.5 pl-2.5 text-left text-sm outline-none",
                    row.disabled ? "cursor-not-allowed" : "",
                )}
                data-active={active ? "" : undefined}
                data-happy-desktop-ui="composer-model-row"
                data-model-id={row.modelId}
                data-selected={isSelected ? "" : undefined}
                disabled={row.disabled}
                onClick={() => props.onSelectRow(row)}
                tabIndex={-1}
                type="button"
            >
                <RuntimeGlyph className="size-3.5" runtimeId={row.runtimeId} />
                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                    <span className="shrink-0 truncate font-normal text-foreground">
                        {row.modelLabel}
                    </span>
                    {tagLabel ? <Badge variant="secondary">{tagLabel}</Badge> : null}
                    <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                        {description}
                    </span>
                </div>
            </button>
            {props.canManageProfiles && !row.disabled ? (
                <Tooltip
                    label={
                        existingProfiles.length > 0
                            ? `Edit profile (${existingProfiles[0]!.name})`
                            : "Save as profile"
                    }
                >
                    <Button
                        aria-label={
                            existingProfiles.length > 0
                                ? `Edit profile ${existingProfiles[0]!.name}`
                                : `Save ${row.modelLabel} as profile`
                        }
                        className="pointer-events-none shrink-0 opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"
                        onClick={() => {
                            if (existingProfiles.length > 0) {
                                props.onEditProfile(existingProfiles[0]!.id);
                            } else {
                                props.onCreateProfile(row);
                            }
                        }}
                        size="icon-xs"
                        variant="ghost"
                    >
                        {existingProfiles.length > 0 ? <LayersIcon /> : <PlusIcon />}
                    </Button>
                </Tooltip>
            ) : null}
            {isSelected ? (
                <div className="flex size-4 shrink-0 items-center justify-center">
                    <CheckIcon className="size-4 text-foreground" />
                </div>
            ) : null}
        </div>
    );
}
