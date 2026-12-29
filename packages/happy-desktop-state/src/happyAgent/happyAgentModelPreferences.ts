import type { UserSettingValue } from "@slopus/happy-agent-client";
import {
    HAPPY_AGENT_MODEL_PROFILES_MAX,
    happyAgentModelProfileNormalize,
    type HappyAgentModelPreference,
    type HappyAgentModelPreferenceDocument,
    type HappyAgentModelPreferenceIdentity,
    type HappyAgentModelPreferencePersistence,
    type HappyAgentModelProfile,
    type HappyAgentNewSessionStart,
} from "./happyAgentModelStore.js";
import { deepEqual } from "./happyAgentSupport.js";
import {
    HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
    type HappyAgentThinkingLevel,
    type HappyAgentPermissionMode,
} from "./happyAgentTypes.js";
import {
    happyAgentUserSettingsCreate,
    type HappyAgentUserSettingsPersistence,
    type HappyAgentUserSettingsSource,
} from "./happyAgentUserSettings.js";

// Independent defaults are separate LWW keys. Model IDs stay inside values, so
// arbitrary provider IDs and slash-containing model IDs need no key encoding.
// The default names a model alone; the provider picked last is its own key.
const DEFAULT_MODEL = "happy-desktop.model.default";
const DEFAULT_EFFORT = "happy-desktop.model.effort";
const DEFAULT_ACCESS = "happy-desktop.model.access";
const PROVIDER = "happy-desktop.model.provider";
const MEMORY = "happy-desktop.model.memory";
const START = "happy-desktop.model.start";
const PROFILES = "happy-desktop.model.profiles";
const KEYS = new Set([
    DEFAULT_MODEL,
    DEFAULT_EFFORT,
    DEFAULT_ACCESS,
    PROVIDER,
    MEMORY,
    START,
    PROFILES,
]);
const EMPTY: HappyAgentModelPreferenceDocument = {
    defaultEffort: HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
    defaultPermissionMode: "auto",
    preferences: {},
};
const CONNECTION = "connection";
const MAX_SETTING_BYTES = 48 * 1024;
const TEXT_ENCODER = new TextEncoder();

function object(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}
function effortParse(value: unknown): HappyAgentThinkingLevel | undefined {
    switch (value) {
        case "off":
        case "on":
        case "minimal":
        case "low":
        case "medium":
        case "high":
        case "xhigh":
        case "max":
        case "ultra":
            return value;
        default:
            return undefined;
    }
}
function accessParse(value: unknown): HappyAgentPermissionMode | undefined {
    switch (value) {
        case "auto":
        case "workspace_write":
        case "read_only":
        case "full_access":
            return value;
        default:
            return undefined;
    }
}
function startParse(value: unknown): HappyAgentNewSessionStart | undefined {
    return value === "lastStarted" || value === "default" ? value : undefined;
}
function identityParse(value: unknown): HappyAgentModelPreferenceIdentity | undefined {
    const entry = object(value);
    if (
        !entry ||
        typeof entry["providerId"] !== "string" ||
        !entry["providerId"] ||
        typeof entry["modelId"] !== "string" ||
        !entry["modelId"]
    )
        return undefined;
    return {
        providerId: entry["providerId"],
        modelId: entry["modelId"],
    };
}
function idParse(value: unknown): string | undefined {
    return typeof value === "string" && value ? value : undefined;
}
function profilesParse(value: unknown): readonly HappyAgentModelProfile[] | undefined {
    if (!Array.isArray(value)) return undefined;
    const profiles: HappyAgentModelProfile[] = [];
    const seen = new Set<string>();
    for (const raw of value) {
        const entry = object(raw);
        if (!entry) continue;
        const normalized = happyAgentModelProfileNormalize({
            id: idParse(entry["id"]),
            name: idParse(entry["name"]),
            providerId: idParse(entry["providerId"]),
            modelId: idParse(entry["modelId"]),
            harnessId: idParse(entry["harnessId"]),
            effort: effortParse(entry["effort"]),
            permissionMode: accessParse(entry["permissionMode"]),
            serviceTier: idParse(entry["serviceTier"]),
        });
        if (!normalized || seen.has(normalized.id)) continue;
        seen.add(normalized.id);
        profiles.push(normalized);
        if (profiles.length >= HAPPY_AGENT_MODEL_PROFILES_MAX) break;
    }
    return profiles.length > 0 ? profiles : undefined;
}
function documentParse(value: unknown): HappyAgentModelPreferenceDocument {
    const entry = object(value);
    if (!entry) return EMPTY;
    const defaultModelId = idParse(entry["defaultModelId"]);
    const lastPickedProviderId = idParse(entry["lastPickedProviderId"]);
    // Legacy defaults embedded an effort in the model. Move that choice into
    // the separate effort field before import, where an existing daemon key wins.
    const defaultEffort =
        effortParse(object(entry["defaultSelection"])?.["effort"]) ??
        effortParse(entry["defaultEffort"]);
    const defaultPermissionMode = accessParse(entry["defaultPermissionMode"]);
    const newSessionStart = startParse(entry["newSessionStart"]);
    const preferences: Record<string, Record<string, HappyAgentModelPreference>> = Object.create(
        null,
    );
    for (const [providerId, models] of Object.entries(object(entry["preferences"]) ?? {})) {
        const provider: Record<string, HappyAgentModelPreference> = Object.create(null);
        for (const [modelId, raw] of Object.entries(object(models) ?? {})) {
            const preference = object(raw);
            if (!preference) continue;
            const effort = effortParse(preference["effort"]);
            const tier = preference["serviceTier"];
            provider[modelId] = {
                ...(effort ? { effort } : preference["effort"] === null ? { effort: null } : {}),
                ...(typeof tier === "string" || tier === null ? { serviceTier: tier } : {}),
            };
        }
        preferences[providerId] = provider;
    }
    const profiles = profilesParse(entry["profiles"]);
    return {
        ...(defaultModelId ? { defaultModelId } : {}),
        ...(lastPickedProviderId ? { lastPickedProviderId } : {}),
        defaultEffort: defaultEffort ?? HAPPY_AGENT_DEFAULT_THINKING_LEVEL,
        defaultPermissionMode: defaultPermissionMode ?? "auto",
        ...(newSessionStart === "default" ? { newSessionStart } : {}),
        preferences,
        ...(profiles ? { profiles } : {}),
    };
}

/** Picker memory is capped at 256 entries and 48 KiB, below the daemon's 64 KiB value limit. */
function memoryValue(document: HappyAgentModelPreferenceDocument): UserSettingValue {
    const entries: {
        providerId: string;
        modelId: string;
        effort?: HappyAgentThinkingLevel | null;
        serviceTier?: string | null;
    }[] = [];
    let bytes = 2;
    for (const [providerId, models] of Object.entries(document.preferences).reverse()) {
        for (const [modelId, preference] of Object.entries(models ?? {}).reverse()) {
            if (!preference) continue;
            const entry = { providerId, modelId, ...preference };
            const size = TEXT_ENCODER.encode(JSON.stringify(entry)).length + 1;
            if (entries.length >= 256 || bytes + size > MAX_SETTING_BYTES) continue;
            entries.push(entry);
            bytes += size;
        }
    }
    return entries.length ? entries.reverse() : null;
}
/** Saved profiles are capped at 64 entries and 48 KiB, retaining the most recently added entries. */
function profilesValue(document: HappyAgentModelPreferenceDocument): UserSettingValue {
    if (!document.profiles || document.profiles.length === 0) return null;
    const kept: Record<string, string>[] = [];
    let bytes = 2;
    for (const raw of [...document.profiles].reverse()) {
        const normalized = happyAgentModelProfileNormalize(raw);
        if (!normalized) continue;
        const entry: Record<string, string> = {
            id: normalized.id,
            name: normalized.name,
            providerId: normalized.providerId,
            modelId: normalized.modelId,
            ...(normalized.harnessId ? { harnessId: normalized.harnessId } : {}),
            ...(normalized.effort ? { effort: normalized.effort } : {}),
            ...(normalized.permissionMode ? { permissionMode: normalized.permissionMode } : {}),
            ...(normalized.serviceTier ? { serviceTier: normalized.serviceTier } : {}),
        };
        const size = TEXT_ENCODER.encode(JSON.stringify(entry)).length + 1;
        if (kept.length >= HAPPY_AGENT_MODEL_PROFILES_MAX || bytes + size > MAX_SETTING_BYTES) {
            continue;
        }
        kept.push(entry);
        bytes += size;
    }
    return kept.length > 0 ? kept.reverse() : null;
}
function encode(
    document: HappyAgentModelPreferenceDocument,
): ReadonlyMap<string, UserSettingValue> {
    return new Map<string, UserSettingValue>([
        [DEFAULT_MODEL, document.defaultModelId ? { modelId: document.defaultModelId } : null],
        [
            DEFAULT_EFFORT,
            document.defaultEffort === HAPPY_AGENT_DEFAULT_THINKING_LEVEL
                ? null
                : (document.defaultEffort ?? null),
        ],
        [
            DEFAULT_ACCESS,
            document.defaultPermissionMode === "auto"
                ? null
                : (document.defaultPermissionMode ?? null),
        ],
        [PROVIDER, document.lastPickedProviderId ?? null],
        [MEMORY, memoryValue(document)],
        [START, document.newSessionStart === "default" ? "default" : null],
        [PROFILES, profilesValue(document)],
    ]);
}
function decode(values: ReadonlyMap<string, UserSettingValue>): HappyAgentModelPreferenceDocument {
    const preferences: Record<string, Record<string, HappyAgentModelPreference>> = Object.create(
        null,
    );
    const memory = values.get(MEMORY);
    if (Array.isArray(memory))
        for (const raw of memory) {
            const identity = identityParse(raw),
                entry = object(raw);
            if (!identity || !entry) continue;
            const provider = preferences[identity.providerId] ?? Object.create(null);
            provider[identity.modelId] = entry;
            preferences[identity.providerId] = provider;
        }
    return documentParse({
        defaultModelId: object(values.get(DEFAULT_MODEL))?.["modelId"],
        defaultEffort: values.get(DEFAULT_EFFORT),
        defaultPermissionMode: values.get(DEFAULT_ACCESS),
        lastPickedProviderId: values.get(PROVIDER),
        newSessionStart: values.get(START),
        preferences,
        profiles: values.get(PROFILES),
    });
}

/** A connection's typed preference adapter backed by the same driver as attention. Opens no transport. */
export function happyAgentModelPreferencesOwnedCreate(options: {
    readonly legacy: HappyAgentModelPreferencePersistence;
    readonly cache?: HappyAgentUserSettingsPersistence;
    readonly now?: () => number;
}): {
    readonly preferences: HappyAgentModelPreferencePersistence;
    readonly connectionFollow: (source: HappyAgentUserSettingsSource) => () => void;
    /** Forgets every choice and its stored copy, as when the server's sign-in ended. */
    readonly erase: () => void;
} {
    const driver = happyAgentUserSettingsCreate<HappyAgentModelPreferenceDocument>({
        empty: EMPTY,
        equal: deepEqual,
        keyAccept: (key) => KEYS.has(key),
        encode,
        decode,
        deviceParse: documentParse,
        deviceSerialize: (document) => document,
        now: options.now,
        persistence: {
            read: () =>
                options.cache?.read() ?? {
                    connections: { [CONNECTION]: { device: options.legacy.read() ?? EMPTY } },
                },
            write(document) {
                options.cache?.write(document);
                const connection = document.connections[CONNECTION];
                if (connection && connection.userSettings !== "supported")
                    options.legacy.write(documentParse(connection.device));
            },
        },
    });
    return {
        preferences: {
            read: () => driver.choicesRead(CONNECTION),
            write: (document) => driver.choicesUpdate(CONNECTION, documentParse(document)),
            subscribe: driver.subscribe,
        },
        connectionFollow: (source) => driver.connectionFollow(CONNECTION, source),
        erase: () => driver.connectionForget(CONNECTION),
    };
}
