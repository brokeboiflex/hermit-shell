import { useId } from "react";
import { ArrowLeftIcon, LayersIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "../components/ui/button";
import { Field, FieldGroup, FieldLabel } from "../components/ui/field";
import { Input } from "../components/ui/input";
import { cn } from "../lib/utils";
import { ScrollArea } from "../Scrollbar";
import { Select } from "../Select";
import { findModelPickerRow, type ModelPickerRow } from "./modelCuration";

export type ProfileDraft = {
    readonly id: string;
    readonly isNew: boolean;
    readonly name: string;
    readonly service: string;
    readonly account: string;
    readonly model: string;
    readonly effort: string;
    readonly permissionMode: string;
    readonly serviceTier?: string;
};

export interface ProfileEditorSavedProfile {
    readonly id: string;
    readonly name: string;
}

export function ProfileEditorPane(props: {
    readonly draft: ProfileDraft;
    readonly profiles: readonly ProfileEditorSavedProfile[];
    readonly allRows: readonly ModelPickerRow[];
    readonly permissionOptions: readonly { readonly id: string; readonly label: string }[];
    readonly autoFocus?: boolean;
    readonly onChange: (next: ProfileDraft) => void;
    readonly onSave: () => void;
    readonly onDelete?: () => void;
    readonly onBack: () => void;
    readonly onSelectExisting: (profileId: string) => void;
    readonly onNewDraft: () => void;
}) {
    const nameId = useId();
    const selectedRow = findModelPickerRow(
        props.allRows,
        props.draft.service,
        props.draft.account,
        props.draft.model,
        { allowModelOnlyFallback: true },
    );
    const efforts = selectedRow?.efforts ?? [];
    const serviceTiers =
        selectedRow?.serviceTierOptions && selectedRow.serviceTierOptions.length > 1
            ? selectedRow.serviceTierOptions
            : [];
    const modelOptions = props.allRows
        .filter((row) => !row.disabled || row.key === selectedRow?.key)
        .map((row) => ({
            value: row.key,
            label: `${row.runtimeLabel} · ${row.modelLabel}`,
            disabled: row.disabled,
        }));
    const effortOptions = efforts.map((effort) => ({
        value: effort.id,
        label: effort.label,
    }));
    const serviceTierSelectOptions = serviceTiers.map((tier) => ({
        value: tier.id,
        label: tier.label,
    }));
    const permissionSelectOptions = props.permissionOptions.map((perm) => ({
        value: perm.id,
        label: perm.label,
    }));

    return (
        <div
            className="flex h-full min-h-0 w-full flex-col"
            data-happy-desktop-ui="model-profile-editor"
            onKeyDown={(event) => {
                if (
                    event.key === "Escape" &&
                    !event.defaultPrevented &&
                    event.target instanceof Node &&
                    event.currentTarget.contains(event.target)
                ) {
                    event.preventDefault();
                    event.stopPropagation();
                    props.onBack();
                }
            }}
        >
            <div className="flex h-11 flex-none items-center justify-between gap-2 border-b border-border px-2.5">
                <div className="flex items-center gap-1.5">
                    <Button
                        aria-label="Back to models"
                        onClick={props.onBack}
                        size="icon-xs"
                        variant="ghost"
                    >
                        <ArrowLeftIcon />
                    </Button>
                    <span className="text-sm font-medium text-foreground">
                        {props.draft.isNew ? "New profile" : "Edit profile"}
                    </span>
                </div>
                <div className="flex items-center gap-1.5">
                    {props.profiles.length > 0 && !props.draft.isNew ? (
                        <Button onClick={props.onNewDraft} size="xs" variant="ghost">
                            <PlusIcon data-icon="inline-start" />
                            New
                        </Button>
                    ) : null}
                    {props.onDelete ? (
                        <Button
                            aria-label="Delete profile"
                            onClick={props.onDelete}
                            size="icon-xs"
                            variant="ghost"
                        >
                            <Trash2Icon />
                        </Button>
                    ) : null}
                    <Button
                        disabled={!props.draft.name.trim() || !props.draft.model}
                        onClick={props.onSave}
                        size="xs"
                    >
                        Save profile
                    </Button>
                </div>
            </div>

            <div className="flex min-h-0 flex-1">
                {props.profiles.length > 0 ? (
                    <div className="flex w-44 shrink-0 flex-col border-r border-border">
                        <ScrollArea className="min-h-0 flex-1">
                            <div className="flex flex-col gap-0.5 p-1.5">
                                {props.profiles.map((profile) => (
                                    <button
                                        className={cn(
                                            "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                            !props.draft.isNew && props.draft.id === profile.id
                                                ? "bg-accent font-medium text-accent-foreground"
                                                : "text-foreground hover:bg-accent/50",
                                        )}
                                        key={profile.id}
                                        onClick={() => props.onSelectExisting(profile.id)}
                                        type="button"
                                    >
                                        <LayersIcon className="size-3.5 shrink-0 text-muted-foreground" />
                                        <span className="truncate">{profile.name}</span>
                                    </button>
                                ))}
                            </div>
                        </ScrollArea>
                    </div>
                ) : null}

                <ScrollArea className="min-h-0 flex-1">
                    <div className="flex flex-col p-3.5">
                        <FieldGroup>
                            <Field>
                                <FieldLabel htmlFor={nameId}>Profile name</FieldLabel>
                                <Input
                                    autoFocus={props.autoFocus}
                                    id={nameId}
                                    onChange={(event) =>
                                        props.onChange({
                                            ...props.draft,
                                            name: event.target.value,
                                        })
                                    }
                                    placeholder="e.g. Fast review, Deep architecture"
                                    value={props.draft.name}
                                />
                            </Field>

                            <Select
                                fullWidth
                                label="Runtime & model"
                                onValueChange={(val) => {
                                    const match = props.allRows.find((row) => row.key === val);
                                    if (!match) return;
                                    const sameModel =
                                        match.runtimeId === props.draft.service &&
                                        match.accountId === props.draft.account &&
                                        match.modelId === props.draft.model;
                                    const preserveServiceTier =
                                        props.draft.serviceTier !== undefined &&
                                        match.serviceTierOptions !== undefined &&
                                        match.serviceTierOptions.length > 1 &&
                                        match.serviceTierOptions.some(
                                            (tier) => tier.id === props.draft.serviceTier,
                                        );
                                    const { serviceTier: _serviceTier, ...withoutTier } =
                                        props.draft;
                                    props.onChange({
                                        ...(sameModel || preserveServiceTier
                                            ? props.draft
                                            : withoutTier),
                                        service: match.runtimeId,
                                        account: match.accountId,
                                        model: match.modelId,
                                        effort: match.defaultEffort ?? match.efforts[0]?.id ?? "",
                                    });
                                }}
                                options={modelOptions}
                                placeholder="Choose a model"
                                value={selectedRow?.key ?? ""}
                            />

                            <div className="flex gap-2.5">
                                {effortOptions.length > 0 ? (
                                    <Select
                                        className="min-w-0 flex-1"
                                        fullWidth
                                        label="Effort"
                                        onValueChange={(val) =>
                                            props.onChange({
                                                ...props.draft,
                                                effort: val,
                                            })
                                        }
                                        options={effortOptions}
                                        value={
                                            efforts.some((e) => e.id === props.draft.effort)
                                                ? props.draft.effort
                                                : (efforts[0]?.id ?? "")
                                        }
                                    />
                                ) : null}

                                {serviceTierSelectOptions.length > 1 ? (
                                    <Select
                                        className="min-w-0 flex-1"
                                        fullWidth
                                        label="Speed"
                                        onValueChange={(val) => {
                                            const { serviceTier: _prev, ...rest } = props.draft;
                                            props.onChange(
                                                val ? { ...rest, serviceTier: val } : rest,
                                            );
                                        }}
                                        options={serviceTierSelectOptions}
                                        value={props.draft.serviceTier ?? ""}
                                    />
                                ) : null}

                                <Select
                                    className="min-w-0 flex-1"
                                    fullWidth
                                    label="Permissions"
                                    onValueChange={(val) =>
                                        props.onChange({
                                            ...props.draft,
                                            permissionMode: val,
                                        })
                                    }
                                    options={permissionSelectOptions}
                                    value={props.draft.permissionMode}
                                />
                            </div>
                        </FieldGroup>
                    </div>
                </ScrollArea>
            </div>
        </div>
    );
}
