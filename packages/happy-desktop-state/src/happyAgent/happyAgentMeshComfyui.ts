import type { MeshNodeRecord } from "@slopus/happy-agent-client";

/** One kind of model file the ComfyUI of a computer has installed. */
export interface HappyAgentMeshComfyuiModels {
    /** ComfyUI's own folder name: `checkpoints`, `loras`, `upscale_models`, and so on. */
    readonly kind: string;
    /** How many files of this kind are installed, all of them. */
    readonly total: number;
    /** The Happy Agent cut the list of names it sent; `total` still counts every file. */
    readonly truncated: boolean;
}

/** A ComfyUI that answers on a computer, as that computer's record describes it. */
export interface HappyAgentMeshComfyui {
    readonly version: string;
    readonly models: readonly HappyAgentMeshComfyuiModels[];
}

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The ComfyUI a computer offers, or `undefined` when its record carries none.
 * The Happy Agent puts `services.comfyui` in a record only while ComfyUI
 * answers (`MeshComfyuiService` in its mesh module), but its client has not
 * typed that property yet and types `services` as empty. This is the one
 * boundary where the property is read from what the client leaves untyped; it
 * reads only what the Devices page shows, and a property that is not there as
 * the Happy Agent defines it is a ComfyUI that is not offered.
 */
export function happyAgentMeshComfyui(record: MeshNodeRecord): HappyAgentMeshComfyui | undefined {
    const services: unknown = record.services;
    if (!isObject(services)) return undefined;
    const comfyui = services["comfyui"];
    if (!isObject(comfyui) || typeof comfyui["version"] !== "string") return undefined;
    const listed = comfyui["models"];
    const models: HappyAgentMeshComfyuiModels[] = [];
    for (const entry of Array.isArray(listed) ? (listed as unknown[]) : []) {
        if (
            isObject(entry) &&
            typeof entry["kind"] === "string" &&
            typeof entry["total"] === "number" &&
            typeof entry["truncated"] === "boolean"
        )
            models.push({
                kind: entry["kind"],
                total: entry["total"],
                truncated: entry["truncated"],
            });
    }
    return { version: comfyui["version"], models };
}
