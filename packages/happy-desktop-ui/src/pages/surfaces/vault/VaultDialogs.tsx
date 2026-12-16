import { FolderIcon, PlusIcon, TriangleAlertIcon, VaultIcon, XIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import {
    happyAgentVaultNameShown,
    happyAgentVaultNameProblem,
    happyAgentVaultRetentionEqual,
    happyAgentVaultRetentionPreset,
    happyAgentVaultRetentionPresetApply,
    happyAgentVaultRetentionProblem,
    type HappyAgentVaultItem,
    type HappyAgentVaultItemId,
    type HappyAgentVaultRetention,
    type HappyAgentVaultRetentionPreset,
    type HappyAgentVaultSettings,
} from "happy-desktop-state";
import { Alert, AlertDescription, AlertTitle } from "../../../components/ui/alert";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "../../../components/ui/dialog";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSet,
    FieldTitle,
} from "../../../components/ui/field";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { RadioGroup, RadioGroupItem } from "../../../components/ui/radio-group";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../../../components/ui/select";
import { Spinner } from "../../../components/ui/spinner";
import { Switch } from "../../../components/ui/switch";
import { ScrollArea } from "../../../Scrollbar";

/**
 * A name asked for once: a new folder's, or an entry's new one. The vault's
 * name rules are checked as it is typed, so an artifact keeps its
 * `.artifact` and nothing else takes it.
 */
export function VaultNameDialog(props: {
    title: string;
    action: string;
    initialName: string;
    kind: HappyAgentVaultItem["kind"];
    /** One line under the field about what is being made. */
    note?: string;
    onSubmit: (name: string) => void;
    onClose: () => void;
}) {
    const [name, setName] = useState(props.initialName);
    const nameId = useId();
    const clean = name.trim();
    const problem = clean === "" ? undefined : happyAgentVaultNameProblem(clean, props.kind);
    const ready = clean.length > 0 && clean !== props.initialName && problem === undefined;
    const submit = () => {
        if (ready) props.onSubmit(name.trim());
    };
    return (
        <VaultDialog onClose={props.onClose} testId="happy-vault-name-dialog" title={props.title}>
            <Field data-invalid={problem === undefined ? undefined : "true"}>
                <FieldLabel htmlFor={nameId}>Name</FieldLabel>
                <Input
                    aria-invalid={problem === undefined ? undefined : true}
                    autoFocus
                    id={nameId}
                    onChange={(event) => setName(event.currentTarget.value)}
                    onKeyDown={(event) => {
                        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        submit();
                    }}
                    value={name}
                />
                {problem === undefined ? null : <FieldError>{problem}</FieldError>}
                {props.note ? <FieldDescription>{props.note}</FieldDescription> : null}
            </Field>
            <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <Button disabled={!ready} onClick={submit}>
                    {props.action}
                </Button>
            </DialogFooter>
        </VaultDialog>
    );
}

/** A stock Dialog, open while it is mounted, that closes through its owner. */
function VaultDialog(props: {
    title: string;
    testId: string;
    onClose: () => void;
    children: ReactNode;
}) {
    return (
        <Dialog
            onOpenChange={(open) => {
                if (!open) props.onClose();
            }}
            open
        >
            <DialogContent data-testid={props.testId}>
                <DialogHeader>
                    <DialogTitle>{props.title}</DialogTitle>
                </DialogHeader>
                {props.children}
            </DialogContent>
        </Dialog>
    );
}

/** One folder the picker offers, at its depth under the root. */
interface MoveTarget {
    readonly id: HappyAgentVaultItemId | null;
    readonly name: string;
    readonly depth: number;
}

/**
 * Every folder an item could move into, in the order the vault shows them:
 * the root, then each folder above its own folders. The item itself and,
 * for a folder, everything inside it are left out, since nothing goes inside
 * itself.
 */
function moveTargets(
    rootName: string,
    item: HappyAgentVaultItem,
    children: ReadonlyMap<HappyAgentVaultItemId | null, readonly HappyAgentVaultItem[]>,
): MoveTarget[] {
    const targets: MoveTarget[] = [{ id: null, name: rootName, depth: 0 }];
    const visit = (parentId: HappyAgentVaultItemId | null, depth: number): void => {
        for (const child of children.get(parentId) ?? []) {
            if (child.kind !== "folder" || child.id === item.id) continue;
            targets.push({ id: child.id, name: happyAgentVaultNameShown(child.name), depth });
            visit(child.id, depth + 1);
        }
    };
    visit(null, 1);
    return targets;
}

/**
 * Where an item goes, picked from the vault's folders, so moving never
 * depends on dragging. The folder it is in now is shown but cannot be picked.
 */
export function VaultMoveDialog(props: {
    item: HappyAgentVaultItem;
    rootName: string;
    /** The vault's live items by the folder holding them, each folder's in the order it lists them. */
    folders: ReadonlyMap<HappyAgentVaultItemId | null, readonly HappyAgentVaultItem[]>;
    onSubmit: (folderId: HappyAgentVaultItemId | null) => void;
    onClose: () => void;
}) {
    const [picked, setPicked] = useState<{ readonly id: HappyAgentVaultItemId | null }>();
    const targets = moveTargets(props.rootName, props.item, props.folders);
    const baseId = useId();
    /* A radio's value is a string; the vault's own root has no folder id. */
    const valueOf = (id: HappyAgentVaultItemId | null): string => (id === null ? "" : id);
    const ready = picked !== undefined && picked.id !== props.item.parentId;
    const submit = () => {
        if (ready) props.onSubmit(picked.id);
    };
    return (
        <VaultDialog
            onClose={props.onClose}
            testId="happy-vault-move-dialog"
            title={`Move “${happyAgentVaultNameShown(props.item.name)}”`}
        >
            {/* The vault's folders as one stock RadioGroup, a radio and its
                label per folder as the radio-group docs lay them out; the folder
                the item is in now is the docs' disabled row. Nesting is only the
                indent of the plain column each row sits in. */}
            <ScrollArea className="max-h-80" viewportClassName="flex flex-col">
                <RadioGroup
                    aria-label="Folders"
                    onValueChange={(value) => {
                        const target = targets.find((candidate) => valueOf(candidate.id) === value);
                        if (target !== undefined) setPicked({ id: target.id });
                    }}
                    value={picked === undefined ? null : valueOf(picked.id)}
                >
                    {targets.map((target, index) => {
                        const here = target.id === props.item.parentId;
                        const id = `${baseId}-${String(index)}`;
                        return (
                            <div
                                className="flex min-w-0"
                                key={target.id ?? ""}
                                style={{ paddingLeft: `${String(target.depth * 18)}px` }}
                            >
                                <Field
                                    data-disabled={here ? true : undefined}
                                    onDoubleClick={() => {
                                        if (!here) props.onSubmit(target.id);
                                    }}
                                    orientation="horizontal"
                                >
                                    <RadioGroupItem
                                        disabled={here}
                                        id={id}
                                        value={valueOf(target.id)}
                                    />
                                    <FieldLabel className="min-w-0" htmlFor={id}>
                                        {target.id === null ? (
                                            <VaultIcon className="size-4 flex-none" />
                                        ) : (
                                            <FolderIcon className="size-4 flex-none" />
                                        )}
                                        <span className="min-w-0 truncate">{target.name}</span>
                                        {here ? (
                                            <Badge variant="outline">Current folder</Badge>
                                        ) : null}
                                    </FieldLabel>
                                </Field>
                            </div>
                        );
                    })}
                </RadioGroup>
            </ScrollArea>
            <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <Button disabled={!ready} onClick={submit}>
                    Move
                </Button>
            </DialogFooter>
        </VaultDialog>
    );
}

const PRESETS: readonly {
    readonly value: HappyAgentVaultRetentionPreset;
    readonly label: string;
    readonly description: string;
    readonly default?: true;
}[] = [
    {
        value: "timeMachine",
        label: "Time Machine",
        description: "Every version for a day, then daily for a month, then weekly",
        default: true,
    },
    { value: "everything", label: "Keep everything", description: "Never remove old versions" },
    {
        value: "lastTen",
        label: "Last 10 versions",
        description: "Keep the 10 newest versions of each file",
    },
    { value: "custom", label: "Custom", description: "Set the rules yourself" },
];

const TRASH_DAYS = [7, 14, 30, 60, 90, 180, 365];

/** A whole number typed into a field, or `NaN` while it is empty or not a number. */
function numberRead(value: string): number {
    return value.trim() === "" ? Number.NaN : Number(value);
}

function numberText(value: number): string {
    return Number.isNaN(value) ? "" : String(value);
}

/** A small number field set into a sentence. */
function DaysField(props: { label: string; value: number; onChange: (value: number) => void }) {
    return (
        <Input
            aria-label={props.label}
            className="w-18 flex-none"
            inputMode="numeric"
            onChange={(event) => props.onChange(numberRead(event.currentTarget.value))}
            value={numberText(props.value)}
        />
    );
}

/** One line of the custom rules: words and fields in a sentence. */
function Sentence(props: { children: ReactNode }) {
    return (
        <div className="flex min-h-8 flex-wrap items-center gap-2 text-sm">{props.children}</div>
    );
}

/**
 * The vault's settings: which earlier versions it keeps, and how long the
 * Trash holds what is deleted. A named policy is one choice; Custom opens the
 * rules themselves. What is typed is the dialog's own until it is saved.
 */
export function VaultSettingsDialog(props: {
    settings: HappyAgentVaultSettings;
    onSave: (retention: HappyAgentVaultRetention) => void;
    onClose: () => void;
}) {
    const settings = props.settings;
    return (
        <Dialog
            onOpenChange={(open) => {
                if (!open) props.onClose();
            }}
            open
        >
            <DialogContent className="sm:max-w-lg" data-testid="happy-vault-settings">
                <DialogHeader>
                    <DialogTitle>Vault settings</DialogTitle>
                </DialogHeader>
                {settings.status === "ready" ? (
                    <VaultSettingsForm
                        onClose={props.onClose}
                        onSave={props.onSave}
                        retention={settings.retention}
                    />
                ) : (
                    <>
                        {settings.status === "loading" ? (
                            <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground">
                                <Spinner />
                                Reading the settings…
                            </p>
                        ) : (
                            <Alert>
                                <TriangleAlertIcon />
                                <AlertTitle>The settings could not be read</AlertTitle>
                                <AlertDescription>{settings.error.message}</AlertDescription>
                            </Alert>
                        )}
                        <DialogFooter>
                            <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

function VaultSettingsForm(props: {
    retention: HappyAgentVaultRetention;
    onSave: (retention: HappyAgentVaultRetention) => void;
    onClose: () => void;
}) {
    const [draft, setDraft] = useState(props.retention);
    const baseId = useId();
    const [custom, setCustom] = useState(
        () => happyAgentVaultRetentionPreset(props.retention) === "custom",
    );
    const preset = custom ? "custom" : happyAgentVaultRetentionPreset(draft);
    const problem = happyAgentVaultRetentionProblem(draft);
    const changed = !happyAgentVaultRetentionEqual(draft, props.retention);
    const update = (change: Partial<HappyAgentVaultRetention>) => setDraft({ ...draft, ...change });
    const trashOptions = [
        ...TRASH_DAYS.map((days) => ({ value: String(days), label: `${String(days)} days` })),
        ...(draft.trashDays !== null && !TRASH_DAYS.includes(draft.trashDays)
            ? [{ value: String(draft.trashDays), label: `${String(draft.trashDays)} days` }]
            : []),
        { value: "forever", label: "Forever" },
    ];
    return (
        <>
            <FieldGroup>
                <FieldSet>
                    <FieldLegend variant="label">Earlier versions</FieldLegend>
                    <RadioGroup
                        aria-label="Which earlier versions the vault keeps"
                        onValueChange={(value) => {
                            if (value === "custom") {
                                setCustom(true);
                                return;
                            }
                            setCustom(false);
                            setDraft(
                                happyAgentVaultRetentionPresetApply(
                                    draft,
                                    value as Exclude<HappyAgentVaultRetentionPreset, "custom">,
                                ),
                            );
                        }}
                        value={preset}
                    >
                        {PRESETS.map((option) => (
                            <FieldLabel
                                data-happy-desktop-ui="vault-settings-preset"
                                htmlFor={`${baseId}-${option.value}`}
                                key={option.value}
                            >
                                <Field orientation="horizontal">
                                    <RadioGroupItem
                                        id={`${baseId}-${option.value}`}
                                        value={option.value}
                                    />
                                    <FieldContent>
                                        <FieldTitle>
                                            {option.label}
                                            {option.default ? (
                                                <Badge variant="outline">Default</Badge>
                                            ) : null}
                                        </FieldTitle>
                                        <FieldDescription>{option.description}</FieldDescription>
                                    </FieldContent>
                                </Field>
                            </FieldLabel>
                        ))}
                    </RadioGroup>
                    <FieldDescription>Pinned versions are always kept.</FieldDescription>
                    {custom ? (
                        <div
                            className="flex flex-col gap-2 pl-6"
                            data-happy-desktop-ui="vault-settings-custom"
                        >
                            <Sentence>
                                <span>Keep every version for</span>
                                <DaysField
                                    label="Days every version is kept"
                                    onChange={(keepAllDays) => update({ keepAllDays })}
                                    value={draft.keepAllDays}
                                />
                                <span>days</span>
                            </Sentence>
                            {draft.thinning.map((tier, index) => (
                                // A step has no identity but its place in the list.
                                <Sentence key={index}>
                                    <span>After</span>
                                    <DaysField
                                        label={`Days before step ${String(index + 1)} starts`}
                                        onChange={(afterDays) =>
                                            update({
                                                thinning: draft.thinning.map((item, at) =>
                                                    at === index ? { ...item, afterDays } : item,
                                                ),
                                            })
                                        }
                                        value={tier.afterDays}
                                    />
                                    <span>days, keep one every</span>
                                    <DaysField
                                        label={`Days between versions kept in step ${String(index + 1)}`}
                                        onChange={(everyDays) =>
                                            update({
                                                thinning: draft.thinning.map((item, at) =>
                                                    at === index ? { ...item, everyDays } : item,
                                                ),
                                            })
                                        }
                                        value={tier.everyDays}
                                    />
                                    <span>days</span>
                                    <Button
                                        aria-label={`Remove step ${String(index + 1)}`}
                                        onClick={() =>
                                            update({
                                                thinning: draft.thinning.filter(
                                                    (_, at) => at !== index,
                                                ),
                                            })
                                        }
                                        size="icon-sm"
                                        variant="ghost"
                                    >
                                        <XIcon />
                                    </Button>
                                </Sentence>
                            ))}
                            {draft.thinning.length < 8 ? (
                                <Sentence>
                                    <Button
                                        onClick={() => {
                                            const last = draft.thinning.at(-1);
                                            const after = Math.max(
                                                draft.keepAllDays,
                                                (last?.afterDays ?? 0) + 1,
                                            );
                                            update({
                                                thinning: [
                                                    ...draft.thinning,
                                                    {
                                                        afterDays: Number.isNaN(after) ? 7 : after,
                                                        everyDays: 7,
                                                    },
                                                ],
                                            });
                                        }}
                                        size="sm"
                                        variant="ghost"
                                    >
                                        <PlusIcon data-icon="inline-start" />
                                        Add a step
                                    </Button>
                                </Sentence>
                            ) : null}
                            <Sentence>
                                <Switch
                                    checked={draft.maxVersions !== null}
                                    id={`${baseId}-max-versions`}
                                    onCheckedChange={(on) =>
                                        update({ maxVersions: on ? 100 : null })
                                    }
                                    size="sm"
                                />
                                <Label htmlFor={`${baseId}-max-versions`}>Keep at most</Label>
                                {draft.maxVersions === null ? null : (
                                    <>
                                        <DaysField
                                            label="Versions kept at most"
                                            onChange={(maxVersions) => update({ maxVersions })}
                                            value={draft.maxVersions}
                                        />
                                        <span>versions of each file</span>
                                    </>
                                )}
                            </Sentence>
                            <Sentence>
                                <Switch
                                    checked={draft.maxAgeDays !== null}
                                    id={`${baseId}-max-age`}
                                    onCheckedChange={(on) =>
                                        update({ maxAgeDays: on ? 365 : null })
                                    }
                                    size="sm"
                                />
                                <Label htmlFor={`${baseId}-max-age`}>
                                    Drop versions older than
                                </Label>
                                {draft.maxAgeDays === null ? null : (
                                    <>
                                        <DaysField
                                            label="Days after which versions are dropped"
                                            onChange={(maxAgeDays) => update({ maxAgeDays })}
                                            value={draft.maxAgeDays}
                                        />
                                        <span>days</span>
                                    </>
                                )}
                            </Sentence>
                        </div>
                    ) : null}
                </FieldSet>
                <FieldSet>
                    <FieldLegend variant="label">Trash</FieldLegend>
                    <Sentence>
                        <span>Keep deleted items for</span>
                        <Select
                            items={trashOptions}
                            onValueChange={(value) => {
                                if (typeof value !== "string") return;
                                update({ trashDays: value === "forever" ? null : Number(value) });
                            }}
                            value={draft.trashDays === null ? "forever" : String(draft.trashDays)}
                        >
                            <SelectTrigger
                                aria-label="How long the Trash keeps deleted items"
                                className="w-32"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {trashOptions.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                        {option.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Sentence>
                </FieldSet>
                {problem === undefined ? null : <FieldError role="alert">{problem}</FieldError>}
            </FieldGroup>
            <DialogFooter>
                <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
                <Button
                    disabled={!changed || problem !== undefined}
                    onClick={() => props.onSave(draft)}
                >
                    Save
                </Button>
            </DialogFooter>
        </>
    );
}
