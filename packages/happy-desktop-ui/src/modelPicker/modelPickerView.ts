/**
 * Pure two-pane desktop model picker state, reducer, projection, and keyboard controller
 * ported directly from Paseo (`model-browser-panes-view.ts` & `model-browser-view.ts`).
 */

import {
    partitionProviderModels,
    type ModelFoldKind,
    type ModelPickerRow,
    type ProviderModelPartition,
} from "./modelCuration";
import { compareMatchScores, scoreTextFields, type MatchScore } from "./textMatch";

export const MODEL_PICKER_PROFILES_RAIL_KEY = "profiles";
export const MODEL_PICKER_CREATE_PROFILE_KEY = "create-profile";

export type ModelPickerLayout = "twoPane" | "singlePane";
export type ModelPickerFocus = "rail" | "list";

export interface ModelPickerProfileRow {
    readonly id: string;
    readonly name: string;
    readonly summary: string;
    readonly runtimeId: string;
    readonly accountId: string;
    readonly modelId: string;
    readonly effort?: string;
    readonly permissionMode?: string;
    readonly serviceTier?: string;
}

export interface ModelPickerRuntime {
    readonly id: string;
    readonly label: string;
    readonly status: "ready" | "error";
    readonly errorMessage?: string;
    readonly rows: readonly ModelPickerRow[];
    readonly shownModels?: readonly string[];
}

export interface ModelPickerInput {
    readonly runtimes: readonly ModelPickerRuntime[];
    /** `null` when the surface does not offer profiles (e.g. a settings default-model field). */
    readonly profiles: readonly ModelPickerProfileRow[] | null;
    readonly canManageProfiles: boolean;
    readonly selectedRuntimeId: string;
    readonly selectedAccountId: string;
    readonly selectedModelId: string;
}

export interface ModelPickerState {
    readonly query: string;
    readonly railKey: string;
    readonly focus: ModelPickerFocus;
    readonly activeKey: string | null;
    readonly foldOverrides: Readonly<Record<string, boolean>>;
}

export type ModelPickerAction =
    | { readonly kind: "query"; readonly query: string }
    | { readonly kind: "selectRail"; readonly railKey: string }
    | { readonly kind: "activate"; readonly key: string }
    | { readonly kind: "toggleFold"; readonly runtimeId: string; readonly expanded: boolean };

export type ModelPickerRailItem =
    | { readonly kind: "profiles"; readonly key: typeof MODEL_PICKER_PROFILES_RAIL_KEY }
    | {
          readonly kind: "runtime";
          readonly key: string;
          readonly runtimeId: string;
          readonly label: string;
          readonly status: "ready" | "error";
          readonly startsErrorGroup: boolean;
      };

export type ModelPickerListItem =
    | {
          readonly kind: "model";
          readonly key: string;
          readonly row: ModelPickerRow;
          readonly tag: ModelFoldKind;
      }
    | {
          readonly kind: "fold";
          readonly key: string;
          readonly runtimeId: string;
          readonly foldKind: "older" | "all";
          readonly count: number;
          readonly expanded: boolean;
      }
    | {
          readonly kind: "profile";
          readonly key: string;
          readonly profile: ModelPickerProfileRow;
      }
    | {
          readonly kind: "createProfile";
          readonly key: typeof MODEL_PICKER_CREATE_PROFILE_KEY;
      };

export type ModelPickerPane =
    | {
          readonly kind: "runtime";
          readonly runtimeId: string;
          readonly label: string;
          readonly items: readonly ModelPickerListItem[];
      }
    | {
          readonly kind: "runtimeError";
          readonly runtimeId: string;
          readonly label: string;
          readonly message: string;
          readonly items: readonly [];
      }
    | {
          readonly kind: "profiles";
          readonly items: readonly ModelPickerListItem[];
      }
    | {
          readonly kind: "search";
          readonly profiles: readonly ModelPickerListItem[];
          readonly models: readonly ModelPickerListItem[];
          readonly items: readonly ModelPickerListItem[];
      }
    | {
          readonly kind: "noMatches";
          readonly query: string;
          readonly items: readonly [];
      };

export interface ModelPickerProjection {
    readonly layout: ModelPickerLayout;
    readonly rail: readonly ModelPickerRailItem[];
    readonly railKey: string;
    readonly focus: ModelPickerFocus;
    readonly pane: ModelPickerPane;
    readonly activeKey: string | null;
}

export interface ModelPickerKeyEvent {
    readonly key: string;
    readonly metaKey?: boolean;
    readonly ctrlKey?: boolean;
    readonly altKey?: boolean;
    readonly shiftKey?: boolean;
}

export type ModelPickerKeyResult =
    | { readonly kind: "state"; readonly state: ModelPickerState }
    | { readonly kind: "selectModel"; readonly row: ModelPickerRow }
    | { readonly kind: "applyProfile"; readonly profile: ModelPickerProfileRow }
    | { readonly kind: "createProfile" }
    | null;

export function modelPickerModelKey(rowKey: string): string {
    return `model:${rowKey}`;
}

export function modelPickerProfileKey(profileId: string): string {
    return `profile:${profileId}`;
}

export function modelPickerFoldKey(runtimeId: string): string {
    return `fold:${runtimeId}`;
}

export function resolveModelPickerLayout(input: ModelPickerInput): ModelPickerLayout {
    if (input.runtimes.length > 1) return "twoPane";
    if (input.profiles !== null && (input.profiles.length > 0 || input.canManageProfiles)) {
        return "twoPane";
    }
    return "singlePane";
}

export function createModelPickerState(
    input: ModelPickerInput,
    initialRailKey?: string,
): ModelPickerState {
    return {
        query: "",
        railKey: initialRailKey ?? resolveInitialRailKey(input),
        focus: "list",
        activeKey: null,
        foldOverrides: {},
    };
}

export function reduceModelPicker(
    state: ModelPickerState,
    action: ModelPickerAction,
): ModelPickerState {
    switch (action.kind) {
        case "query":
            return { ...state, query: action.query, activeKey: null };
        case "selectRail":
            return { ...state, railKey: action.railKey, activeKey: null };
        case "activate":
            return { ...state, activeKey: action.key, focus: "list" };
        case "toggleFold":
            return {
                ...state,
                foldOverrides: {
                    ...state.foldOverrides,
                    [action.runtimeId]: action.expanded,
                },
            };
    }
}

export function projectModelPicker(
    input: ModelPickerInput,
    state: ModelPickerState,
): ModelPickerProjection {
    const layout = resolveModelPickerLayout(input);
    const rail = layout === "twoPane" ? buildRail(input) : [];
    const railKey = resolveRailKey(input, state, layout, rail);
    const normalizedQuery = state.query.trim().toLowerCase();
    const pane =
        normalizedQuery.length > 0
            ? buildSearchPane(input, normalizedQuery, state.query.trim())
            : buildBrowsePane(input, state, railKey);
    const focus: ModelPickerFocus =
        layout === "twoPane" && normalizedQuery.length === 0 && state.focus === "rail"
            ? "rail"
            : "list";
    return {
        layout,
        rail,
        railKey,
        focus,
        pane,
        activeKey: focus === "list" ? resolveActiveKey(input, state, pane) : null,
    };
}

export function resolveModelPickerKey(
    input: ModelPickerInput,
    state: ModelPickerState,
    options: { readonly event: ModelPickerKeyEvent; readonly focusedControlOwnsEnter: boolean },
): ModelPickerKeyResult {
    const { event } = options;
    if (event.metaKey || event.ctrlKey || event.altKey) return null;
    const projection = projectModelPicker(input, state);

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        return moveActive(projection, state, event.key);
    }
    if (event.shiftKey) return null;

    if (event.key === "Escape") {
        return state.query.length > 0
            ? { kind: "state", state: reduceModelPicker(state, { kind: "query", query: "" }) }
            : null;
    }

    if (event.key === "Enter") {
        if (options.focusedControlOwnsEnter) return null;
        if (projection.focus === "rail") return enterList(projection, state);
        return activateItem(projection, state);
    }

    const browsingTwoPanes = projection.layout === "twoPane" && state.query.length === 0;
    if (!browsingTwoPanes) return null;
    if (event.key === "ArrowRight" && projection.focus === "rail") {
        return enterList(projection, state);
    }
    if (event.key === "ArrowLeft" && projection.focus === "list") {
        return { kind: "state", state: { ...state, focus: "rail", activeKey: null } };
    }
    return null;
}

export function filterAndRankProfileRows(
    rows: readonly ModelPickerProfileRow[],
    normalizedQuery: string,
): ModelPickerProfileRow[] {
    if (!normalizedQuery) return [...rows];
    return rows
        .map((row) => ({
            row,
            score: scoreTextFields(normalizedQuery, [row.name, row.summary], {
                typoTolerant: true,
            }),
        }))
        .filter((entry): entry is { row: ModelPickerProfileRow; score: MatchScore } =>
            Boolean(entry.score),
        )
        .sort(
            (a, b) => compareMatchScores(a.score, b.score) || a.row.name.localeCompare(b.row.name),
        )
        .map((entry) => entry.row);
}

export function scoreModelRow(row: ModelPickerRow, normalizedQuery: string): MatchScore | null {
    return scoreTextFields(
        normalizedQuery,
        [
            row.modelLabel,
            row.rawSlug,
            row.modelId,
            row.runtimeLabel,
            row.accountLabel,
            row.description,
        ],
        { typoTolerant: true },
    );
}

function moveActive(
    projection: ModelPickerProjection,
    state: ModelPickerState,
    key: "ArrowDown" | "ArrowUp",
): ModelPickerKeyResult {
    if (projection.focus === "rail") {
        const nextKey = stepKey(
            projection.rail.map((item) => item.key),
            projection.railKey,
            key,
        );
        return nextKey
            ? {
                  kind: "state",
                  state: reduceModelPicker(state, { kind: "selectRail", railKey: nextKey }),
              }
            : null;
    }
    const nextKey = stepKey(
        projection.pane.items.map((item) => item.key),
        projection.activeKey,
        key,
    );
    return nextKey
        ? { kind: "state", state: reduceModelPicker(state, { kind: "activate", key: nextKey }) }
        : null;
}

function stepKey(
    keys: readonly string[],
    currentKey: string | null,
    key: "ArrowDown" | "ArrowUp",
): string | null {
    if (keys.length === 0) return null;
    const currentIndex = currentKey ? keys.indexOf(currentKey) : -1;
    if (currentIndex < 0) {
        return key === "ArrowDown" ? (keys[0] ?? null) : (keys[keys.length - 1] ?? null);
    }
    const delta = key === "ArrowDown" ? 1 : -1;
    const nextIndex = (currentIndex + delta + keys.length) % keys.length;
    return keys[nextIndex] ?? null;
}

function enterList(
    projection: ModelPickerProjection,
    state: ModelPickerState,
): ModelPickerKeyResult {
    if (projection.pane.items.length === 0) return null;
    return { kind: "state", state: { ...state, focus: "list", activeKey: null } };
}

function activateItem(
    projection: ModelPickerProjection,
    state: ModelPickerState,
): ModelPickerKeyResult {
    const item = projection.pane.items.find((entry) => entry.key === projection.activeKey);
    if (!item) return null;
    switch (item.kind) {
        case "model":
            if (item.row.disabled) return null;
            return { kind: "selectModel", row: item.row };
        case "profile":
            return { kind: "applyProfile", profile: item.profile };
        case "createProfile":
            return { kind: "createProfile" };
        case "fold":
            return {
                kind: "state",
                state: reduceModelPicker(
                    { ...state, activeKey: item.key },
                    {
                        kind: "toggleFold",
                        runtimeId: item.runtimeId,
                        expanded: !item.expanded,
                    },
                ),
            };
    }
}

function resolveActiveKey(
    input: ModelPickerInput,
    state: ModelPickerState,
    pane: ModelPickerPane,
): string | null {
    const { items } = pane;
    if (items.length === 0) return null;
    if (state.activeKey && items.some((item) => item.key === state.activeKey)) {
        return state.activeKey;
    }
    if (pane.kind === "runtime") {
        const selected = items.find(
            (item) =>
                item.kind === "model" &&
                item.row.runtimeId === input.selectedRuntimeId &&
                item.row.accountId === input.selectedAccountId &&
                item.row.modelId === input.selectedModelId,
        );
        if (selected) return selected.key;
    }
    return items[0]!.key;
}

function resolveInitialRailKey(input: ModelPickerInput): string {
    const selected = input.runtimes.find((runtime) => runtime.id === input.selectedRuntimeId);
    if (selected) return selected.id;
    if (resolveModelPickerLayout(input) === "twoPane" && (input.profiles?.length ?? 0) > 0) {
        return MODEL_PICKER_PROFILES_RAIL_KEY;
    }
    const ready = input.runtimes.find((runtime) => runtime.status === "ready");
    return (ready ?? input.runtimes[0])?.id ?? MODEL_PICKER_PROFILES_RAIL_KEY;
}

function resolveRailKey(
    input: ModelPickerInput,
    state: ModelPickerState,
    layout: ModelPickerLayout,
    rail: readonly ModelPickerRailItem[],
): string {
    if (layout === "singlePane") return input.runtimes[0]?.id ?? MODEL_PICKER_PROFILES_RAIL_KEY;
    if (rail.some((item) => item.key === state.railKey)) return state.railKey;
    return rail[0]?.key ?? MODEL_PICKER_PROFILES_RAIL_KEY;
}

export function orderRuntimesForPicker(runtimes: readonly ModelPickerRuntime[]): {
    readonly ordered: readonly ModelPickerRuntime[];
    readonly firstErroredId: string | null;
} {
    const working = runtimes.filter((runtime) => runtime.status !== "error");
    const errored = runtimes.filter((runtime) => runtime.status === "error");
    return {
        ordered: [...working, ...errored],
        firstErroredId: working.length > 0 ? (errored[0]?.id ?? null) : null,
    };
}

function buildRail(input: ModelPickerInput): ModelPickerRailItem[] {
    const { ordered, firstErroredId } = orderRuntimesForPicker(input.runtimes);
    const runtimeItems: ModelPickerRailItem[] = ordered.map((runtime) => ({
        kind: "runtime",
        key: runtime.id,
        runtimeId: runtime.id,
        label: runtime.label,
        status: runtime.status,
        startsErrorGroup: runtime.id === firstErroredId,
    }));
    if (input.profiles === null) return runtimeItems;
    return [{ kind: "profiles", key: MODEL_PICKER_PROFILES_RAIL_KEY }, ...runtimeItems];
}

function buildBrowsePane(
    input: ModelPickerInput,
    state: ModelPickerState,
    railKey: string,
): ModelPickerPane {
    if (railKey === MODEL_PICKER_PROFILES_RAIL_KEY) {
        return { kind: "profiles", items: buildProfileItems(input) };
    }
    const runtime = input.runtimes.find((entry) => entry.id === railKey);
    if (!runtime) return { kind: "profiles", items: buildProfileItems(input) };
    if (runtime.status === "error") {
        return {
            kind: "runtimeError",
            runtimeId: runtime.id,
            label: runtime.label,
            message: runtime.errorMessage ?? `${runtime.label} has no enabled models.`,
            items: [],
        };
    }
    const partition = partitionFor(input, runtime);
    const runtimeModels = buildRuntimeItems(runtime.id, partition, state);
    return {
        kind: "runtime",
        runtimeId: runtime.id,
        label: runtime.label,
        items: runtimeModels,
    };
}

function buildRuntimeItems(
    runtimeId: string,
    partition: ProviderModelPartition,
    state: ModelPickerState,
): ModelPickerListItem[] {
    const primary: ModelPickerListItem[] = partition.primary.map((row) => ({
        kind: "model",
        key: modelPickerModelKey(row.key),
        row,
        tag: null,
    }));
    if (partition.foldKind === null) return primary;
    const expanded = state.foldOverrides[runtimeId] ?? partition.defaultExpanded;
    const fold: ModelPickerListItem = {
        kind: "fold",
        key: modelPickerFoldKey(runtimeId),
        runtimeId,
        foldKind: partition.foldKind,
        count: partition.folded.length,
        expanded,
    };
    const folded: ModelPickerListItem[] = expanded
        ? partition.folded.map((row) => ({
              kind: "model",
              key: modelPickerModelKey(row.key),
              row,
              tag: null,
          }))
        : [];
    return [...primary, fold, ...folded];
}

function buildProfileItems(input: ModelPickerInput): ModelPickerListItem[] {
    const profiles = input.profiles ?? [];
    const items: ModelPickerListItem[] = profiles.map((profile) => ({
        kind: "profile",
        key: modelPickerProfileKey(profile.id),
        profile,
    }));
    if (input.canManageProfiles) {
        items.push({ kind: "createProfile", key: MODEL_PICKER_CREATE_PROFILE_KEY });
    }
    return items;
}

function buildSearchPane(
    input: ModelPickerInput,
    normalizedQuery: string,
    displayQuery: string,
): ModelPickerPane {
    const profiles: ModelPickerListItem[] = filterAndRankProfileRows(
        input.profiles ?? [],
        normalizedQuery,
    ).map((profile) => ({
        kind: "profile",
        key: modelPickerProfileKey(profile.id),
        profile,
    }));

    const candidates: { row: ModelPickerRow; tag: ModelFoldKind; score: MatchScore }[] = [];
    for (const runtime of input.runtimes) {
        if (runtime.status === "error") continue;
        const partition = partitionFor(input, runtime);
        for (const row of partition.primary) {
            const score = scoreModelRow(row, normalizedQuery);
            if (score) candidates.push({ row, tag: null, score });
        }
        for (const row of partition.folded) {
            const score = scoreModelRow(row, normalizedQuery);
            if (score) candidates.push({ row, tag: partition.foldKind, score });
        }
    }
    candidates.sort(
        (a, b) =>
            compareMatchScores(a.score, b.score) ||
            Number(a.tag !== null) - Number(b.tag !== null) ||
            a.row.modelLabel.localeCompare(b.row.modelLabel),
    );
    const models: ModelPickerListItem[] = candidates.map(({ row, tag }) => ({
        kind: "model",
        key: modelPickerModelKey(row.key),
        row,
        tag,
    }));

    if (profiles.length === 0 && models.length === 0) {
        return { kind: "noMatches", query: displayQuery, items: [] };
    }
    return { kind: "search", profiles, models, items: [...profiles, ...models] };
}

function partitionFor(
    input: ModelPickerInput,
    runtime: ModelPickerRuntime,
): ProviderModelPartition {
    const selectedAccount =
        runtime.id === input.selectedRuntimeId ? input.selectedAccountId : undefined;
    const selectedModel =
        runtime.id === input.selectedRuntimeId ? input.selectedModelId : undefined;
    return partitionProviderModels(
        runtime.rows,
        runtime.shownModels,
        selectedAccount,
        selectedModel,
    );
}
