/**
 * Provider/runtime model curation and fold partitioning ported from Paseo (`model-curation.ts`).
 */

export type ModelFoldKind = "all" | "older" | null;

export interface ModelPickerRow {
    readonly key: string;
    readonly runtimeId: string;
    readonly runtimeLabel: string;
    readonly accountId: string;
    readonly accountLabel: string;
    readonly serviceId: string;
    readonly modelId: string;
    readonly modelLabel: string;
    readonly rawSlug: string;
    readonly description: string;
    readonly disabled: boolean;
    readonly legacy?: boolean;
    readonly defaultEffort?: string;
    readonly efforts: readonly { readonly id: string; readonly label: string }[];
    readonly serviceTierOptions?: readonly { readonly id: string; readonly label: string }[];
}

export function findModelPickerRow(
    rows: readonly ModelPickerRow[],
    service: string | undefined,
    account: string | undefined,
    model: string | undefined,
    options?: { readonly allowModelOnlyFallback?: boolean },
): ModelPickerRow | undefined {
    if (!model) return undefined;
    return (
        (service && account
            ? rows.find(
                  (row) =>
                      row.runtimeId === service &&
                      row.accountId === account &&
                      row.modelId === model,
              )
            : undefined) ??
        (account
            ? rows.find((row) => row.accountId === account && row.modelId === model)
            : undefined) ??
        (options?.allowModelOnlyFallback ? rows.find((row) => row.modelId === model) : undefined)
    );
}

export interface ProviderModelPartition {
    readonly primary: ModelPickerRow[];
    readonly folded: ModelPickerRow[];
    readonly foldKind: ModelFoldKind;
    /** Auto-expands when the active selection sits inside the folded set. */
    readonly defaultExpanded: boolean;
}

const DEFAULT_PRIMARY_PER_RUNTIME = 4;

/**
 * Splits one runtime's models into primary rows and rows behind a fold (`All models (N)` or
 * `Older models (N)`). Matches Paseo's `partitionProviderModels` behavior:
 * 1. Explicit `shownModels` picks win (`All models (N)` fold for the rest).
 * 2. Otherwise `legacy: true` rows fold behind `Older models (N)`.
 * 3. Otherwise large catalogs (> 5 models) keep top flagship rows primary (1–2 per vendor family
 *    up to `DEFAULT_PRIMARY_PER_RUNTIME`) and fold remaining rows behind `All models (N)`.
 */
export function partitionProviderModels(
    rows: readonly ModelPickerRow[],
    shownModels: readonly string[] | undefined,
    selectedAccountId: string | undefined,
    selectedModelId: string | undefined,
): ProviderModelPartition {
    const isSelected = (row: ModelPickerRow): boolean =>
        row.modelId === selectedModelId &&
        (selectedAccountId === undefined || row.accountId === selectedAccountId);

    if (shownModels && shownModels.length > 0) {
        const pickedSet = new Set(shownModels);
        const picked = rows.filter((row) => pickedSet.has(row.modelId));
        if (picked.length > 0 && picked.length < rows.length) {
            return withFold(
                picked,
                rows.filter((row) => !pickedSet.has(row.modelId)),
                "all",
                isSelected,
            );
        }
    }

    const current = rows.filter((row) => row.legacy !== true);
    if (current.length > 0 && current.length < rows.length) {
        return withFold(
            current,
            rows.filter((row) => row.legacy === true),
            "older",
            isSelected,
        );
    }

    if (rows.length > 5) {
        const primary = pickFlagshipRows(rows, DEFAULT_PRIMARY_PER_RUNTIME);
        const primaryKeys = new Set(primary.map((row) => row.key));
        const folded = rows.filter((row) => !primaryKeys.has(row.key));
        if (primary.length > 0 && folded.length > 0) {
            return withFold(primary, folded, "all", isSelected);
        }
    }

    return {
        primary: [...rows],
        folded: [],
        foldKind: null,
        defaultExpanded: false,
    };
}

function pickFlagshipRows(rows: readonly ModelPickerRow[], limit: number): ModelPickerRow[] {
    const enabledRows = rows.filter((row) => !row.disabled);
    if (enabledRows.length === 0) {
        return rows.slice(0, Math.min(3, limit));
    }
    const byFamily = new Map<string, ModelPickerRow[]>();
    for (const row of enabledRows) {
        const family = row.serviceId || row.runtimeId;
        const bucket = byFamily.get(family) ?? [];
        bucket.push(row);
        byFamily.set(family, bucket);
    }
    if (byFamily.size <= 1) {
        return enabledRows.slice(0, Math.min(3, limit));
    }
    const picked: ModelPickerRow[] = [];
    let round = 0;
    while (picked.length < limit) {
        let added = false;
        for (const bucket of byFamily.values()) {
            const candidate = bucket[round];
            if (candidate !== undefined) {
                picked.push(candidate);
                added = true;
                if (picked.length >= limit) break;
            }
        }
        if (!added) break;
        round += 1;
    }
    return picked.length > 0 ? picked : enabledRows.slice(0, limit);
}

function withFold(
    primary: ModelPickerRow[],
    folded: ModelPickerRow[],
    foldKind: ModelFoldKind,
    isSelected: (row: ModelPickerRow) => boolean,
): ProviderModelPartition {
    if (folded.length === 0) {
        return { primary, folded, foldKind: null, defaultExpanded: false };
    }
    return {
        primary,
        folded,
        foldKind,
        defaultExpanded: folded.some(isSelected),
    };
}
