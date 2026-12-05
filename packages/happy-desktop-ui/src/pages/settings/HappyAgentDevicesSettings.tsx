import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { Icon } from "../../Icon";
import { IconTile, type IconTileTone } from "../../IconTile";
import { relativeTime } from "../../relativeTime";
import { Spinner } from "../../Spinner";
import type { IoniconName } from "../../vectorIcons/VectorIcon";
import { systemMonitorBytes } from "../surfaces/systemMonitorFormat";
import {
    HappyAgentDeviceAddDialog,
    type HappyAgentDeviceAddSide,
    type HappyAgentDeviceAdding,
} from "./HappyAgentDeviceAddDialog";
import {
    HappyAgentDeviceRemoveDialog,
    type HappyAgentDeviceRemoval,
} from "./HappyAgentDeviceRemoveDialog";
import { HappyAgentTransfers, type HappyAgentTransfersState } from "./HappyAgentTransfers";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

/** One graphics card, with its own memory when the computer reports it. */
export interface HappyAgentDeviceGraphics {
    readonly name: string;
    readonly memoryBytes?: number;
}

/** One kind of model file the ComfyUI of a computer has installed. */
export interface HappyAgentDeviceComfyuiModels {
    /** ComfyUI's own folder name: `checkpoints`, `loras`, `upscale_models`, and so on. */
    readonly kind: string;
    /** How many files of this kind are installed, all of them. */
    readonly total: number;
    /** The list of their names was cut short. */
    readonly truncated: boolean;
}

/** A ComfyUI that answers on a computer, which can then generate images. */
export interface HappyAgentDeviceComfyui {
    readonly version: string;
    readonly models: readonly HappyAgentDeviceComfyuiModels[];
}

/** What a computer said about itself the last time it described itself. */
export interface HappyAgentDeviceDetails {
    /** The runtime's own platform name: `darwin`, `win32`, `linux`, or another. */
    readonly platform: string;
    readonly hostname: string;
    readonly processor: { readonly model: string; readonly cores: number };
    readonly memoryBytes: number;
    readonly graphics: readonly HappyAgentDeviceGraphics[];
    /** Present only while ComfyUI answers on it. */
    readonly comfyui?: HappyAgentDeviceComfyui;
}

/** One computer: this one, or one linked with it. */
export interface HappyAgentDevice {
    readonly name: string;
    /**
     * Epoch milliseconds. For this computer, when its Happy Agent started; for
     * a linked one that is online, when it connected; for an offline one, when
     * it was last online. Absent when it has never been seen.
     */
    readonly since?: number;
    /** Absent until the computer has described itself. */
    readonly details?: HappyAgentDeviceDetails;
}

/** A computer that sent the wake signal. */
export interface HappyAgentDeviceWakeSender {
    readonly name: string;
    /** It was this computer. */
    readonly self: boolean;
}

/**
 * Why no wake signal was sent, in the Happy Agent's own terms: `no_record`, it
 * has no details of the computer; `no_interfaces`, the computer has no
 * connection a signal can reach; `no_node_on_subnet`, no computer that is on
 * shares its network; `send_failed`, the one that tried was refused by its
 * system; `self`, a computer cannot wake itself; `other`, a reason this build
 * does not know.
 */
export type HappyAgentDeviceWakeRefusal =
    | "self"
    | "no_record"
    | "no_interfaces"
    | "no_node_on_subnet"
    | "send_failed"
    | "other";

/** The last wake asked of an offline computer. */
export type HappyAgentDeviceWake =
    | { readonly status: "pending" }
    /** The signal left. The computer shows online only when its link is back. */
    | { readonly status: "sent"; readonly senders: readonly HappyAgentDeviceWakeSender[] }
    | { readonly status: "unsent"; readonly reason: HappyAgentDeviceWakeRefusal }
    /** The request itself failed, in the words it was refused with. */
    | { readonly status: "failed"; readonly message: string };

export interface HappyAgentLinkedDevice extends HappyAgentDevice {
    /** The ID the Happy Agent addresses this computer by; it keys the row. */
    readonly id: string;
    readonly online: boolean;
    /** Whether it has shared a connection a wake signal can be aimed at. */
    readonly wakeable: boolean;
    readonly wake?: HappyAgentDeviceWake;
    /** Whether the Happy Agent can remove it. Absent, it cannot. */
    readonly removable?: boolean;
    /**
     * It was written into this computer's settings file by hand, which is why
     * it is removed there and not here.
     */
    readonly fromSettingsFile?: boolean;
}

/** What is known of this computer and the ones linked with it. */
export type HappyAgentDevicesState =
    | { readonly kind: "loading" }
    /** The Happy Agent on this computer cannot link devices. */
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    | {
          readonly kind: "ready";
          readonly self?: HappyAgentDevice;
          readonly linked: readonly HappyAgentLinkedDevice[];
          /**
           * The Happy Agent can link another computer with a code, and remove
           * one. Absent, Add device and Remove are left out rather than shown
           * leading nowhere.
           */
          readonly linkable?: boolean;
      };

export interface HappyAgentDevicesSettingsProps {
    readonly devices: HappyAgentDevicesState;
    /** The reference time "connected 5 minutes ago" is drawn against (epoch ms). */
    readonly now: number;
    /** Why actions cannot currently reach this Happy Agent. */
    readonly unavailable?: string;
    onDeviceWake(id: string): void;
    /**
     * Hands a wake that was not sent to the Chief of Staff, and rejects when
     * the Chief of Staff cannot be asked. Absent where there is none to ask.
     */
    onWakeAssist?(id: string): Promise<void>;
    /** The open Add device dialog, if any. */
    readonly adding?: HappyAgentDeviceAdding;
    onDeviceAddOpen?(): void;
    onDeviceAddClose?(): void;
    onDeviceAddSideSelect?(side: HappyAgentDeviceAddSide): void;
    /** Asks for a code to show on this computer. */
    onCodeShow?(): void;
    onCodeCancel?(): void;
    /** The code typed or pasted so far, from another computer. */
    onCodeChange?(code: string): void;
    onCodeSubmit?(): void;
    /** Hands a failed half of adding a device to the Chief of Staff. */
    onDeviceAddAssist?(side: HappyAgentDeviceAddSide): Promise<void>;
    /** The open Remove dialog, if any. */
    readonly removal?: HappyAgentDeviceRemoval;
    onDeviceRemoveRequest?(id: string): void;
    onDeviceRemoveConfirm?(): void;
    onDeviceRemoveClose?(): void;
    /** Hands a refused removal to the Chief of Staff. */
    onDeviceRemoveAssist?(): Promise<void>;
    /**
     * The file transfers between the computers. Absent where the Happy Agent
     * keeps none, when the group is left out rather than shown empty.
     */
    readonly transfers?: HappyAgentTransfersState;
    onTransferCancel?(id: string): void;
}

/**
 * C-352 HappyAgentDevicesSettings — the Devices category: this computer, then
 * each computer linked with it, with what kind of machine it is, whether it is
 * online, what it offers, waking one that is offline, adding one with a code,
 * and removing one.
 *
 * A row keeps one size through every state. The Wake and Remove buttons' places
 * are held while they are not offered, what a computer offers has its lines
 * before it has said, and what waking would do, is doing, or did always takes
 * the same two lines' height at the foot of the row. Add a device is the first
 * row of the group, so it stays where it is when the first computer arrives.
 */
export function HappyAgentDevicesSettings(props: HappyAgentDevicesSettingsProps) {
    const { devices } = props;
    const linkable = devices.kind === "ready" && devices.linkable === true;
    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Hermit Agent unavailable">
                    {props.unavailable}
                </Banner>
            ) : null}
            {devices.kind === "ready" ? (
                <>
                    {devices.self ? (
                        <HappyAgentSettingsSection rows="cards" title="This computer">
                            <HappyAgentSettingsGroup>
                                <ul aria-label="This computer" className="happy-agent-computers">
                                    <SelfRow
                                        device={devices.self}
                                        now={props.now}
                                        unavailable={props.unavailable}
                                    />
                                </ul>
                            </HappyAgentSettingsGroup>
                        </HappyAgentSettingsSection>
                    ) : null}
                    <HappyAgentSettingsSection rows="cards" title="Linked computers">
                        {linkable || devices.linked.length > 0 ? (
                            <HappyAgentSettingsGroup>
                                {/* The first row, as Mobile access adds a phone: it stays put while computers come and go under it. */}
                                {linkable ? (
                                    <FormRow
                                        control={
                                            <Button
                                                disabled={props.unavailable !== undefined}
                                                icon="plus"
                                                onClick={() => props.onDeviceAddOpen?.()}
                                                size="small"
                                                title={props.unavailable}
                                                variant="primary"
                                            >
                                                Add device
                                            </Button>
                                        }
                                        description="Link another of your computers with a one-time code"
                                        icon={<IconTile ionicon="add-outline" tone="green" />}
                                        label="Add a device"
                                    />
                                ) : null}
                                {devices.linked.length === 0 ? null : (
                                    <ul
                                        aria-label="Linked computers"
                                        className="happy-agent-computers"
                                    >
                                        {devices.linked.map((device) => (
                                            <LinkedRow
                                                device={device}
                                                key={device.id}
                                                linkable={linkable}
                                                now={props.now}
                                                onDeviceRemoveRequest={props.onDeviceRemoveRequest}
                                                onDeviceWake={props.onDeviceWake}
                                                onWakeAssist={props.onWakeAssist}
                                                unavailable={props.unavailable}
                                            />
                                        ))}
                                    </ul>
                                )}
                            </HappyAgentSettingsGroup>
                        ) : null}
                        {devices.linked.length === 0 ? (
                            <EmptyState
                                description={
                                    linkable
                                        ? "Add a device to link another of your computers. It then appears here with what it offers, and one that is asleep can be woken from this page."
                                        : "Computers you link appear here with what they offer, such as their processor, memory and graphics cards. One that is asleep can be woken from this page."
                                }
                                icon="link"
                                size="inline"
                                title="No linked computers yet"
                            />
                        ) : null}
                    </HappyAgentSettingsSection>
                </>
            ) : (
                <HappyAgentSettingsSection rows="cards">
                    {devices.kind === "loading" ? (
                        <Box className="happy-agent-settings__pending">
                            <Spinner size={16} />
                            <span>Reading devices…</span>
                        </Box>
                    ) : devices.kind === "unsupported" ? (
                        <EmptyState
                            description="The Hermit Agent on this computer can’t link devices yet. Update it to see your computers here and wake one that is asleep."
                            icon="link"
                            size="inline"
                            title="Devices need a newer Hermit Agent"
                        />
                    ) : (
                        <Banner tone="danger" title="Devices unavailable">
                            {devices.message}
                        </Banner>
                    )}
                </HappyAgentSettingsSection>
            )}
            {props.transfers ? (
                <HappyAgentTransfers
                    now={props.now}
                    onTransferCancel={(id) => props.onTransferCancel?.(id)}
                    transfers={props.transfers}
                    {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
                />
            ) : null}
            {linkable && props.adding ? (
                <HappyAgentDeviceAddDialog
                    adding={props.adding}
                    onClose={() => props.onDeviceAddClose?.()}
                    onCodeCancel={() => props.onCodeCancel?.()}
                    onCodeChange={(code) => props.onCodeChange?.(code)}
                    onCodeShow={() => props.onCodeShow?.()}
                    onCodeSubmit={() => props.onCodeSubmit?.()}
                    onSideSelect={(side) => props.onDeviceAddSideSelect?.(side)}
                    {...(props.onDeviceAddAssist
                        ? { onFailureAssist: props.onDeviceAddAssist }
                        : {})}
                    {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
                />
            ) : null}
            {props.removal ? (
                <HappyAgentDeviceRemoveDialog
                    onClose={() => props.onDeviceRemoveClose?.()}
                    onConfirm={() => props.onDeviceRemoveConfirm?.()}
                    removal={props.removal}
                    {...(props.onDeviceRemoveAssist
                        ? { onFailureAssist: props.onDeviceRemoveAssist }
                        : {})}
                    {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
                />
            ) : null}
        </>
    );
}

function SelfRow(props: {
    readonly device: HappyAgentDevice;
    readonly now: number;
    readonly unavailable: string | undefined;
}) {
    const { device } = props;
    return (
        <li className="happy-agent-computer" data-happy-desktop-ui="happy-agent-computer">
            <Box className="happy-agent-computer__head">
                <DeviceTile details={device.details} />
                <DeviceIdentity
                    device={device}
                    since={
                        device.since === undefined
                            ? undefined
                            : `Started ${relativeTime(device.since, props.now)}`
                    }
                />
                <Box className="happy-agent-computer__state">
                    {/* Online is the Happy Agent's word for itself; unreached, it has not said so. */}
                    {props.unavailable === undefined ? (
                        <HappyAgentSettingsStatus label="Online" variant="success" />
                    ) : (
                        <HappyAgentSettingsStatus label="Unavailable" variant="neutral" />
                    )}
                </Box>
            </Box>
            <DeviceOffers details={device.details} />
        </li>
    );
}

function LinkedRow(props: {
    readonly device: HappyAgentLinkedDevice;
    /** The list offers Remove, so every row holds its place. */
    readonly linkable: boolean;
    readonly now: number;
    readonly unavailable: string | undefined;
    onDeviceWake(id: string): void;
    readonly onWakeAssist: ((id: string) => Promise<void>) | undefined;
    readonly onDeviceRemoveRequest: ((id: string) => void) | undefined;
}) {
    const { device } = props;
    // A wake only speaks for a computer that is still offline.
    const wake = device.online ? undefined : device.wake;
    const wakeOffered = !device.online && device.wakeable;
    // Asking the Chief of Staff is this row's own short errand: a refused one
    // takes the button away rather than leaving one that leads nowhere.
    const [asking, setAsking] = useState<"idle" | "pending" | "refused">("idle");
    const assist =
        (wake?.status === "unsent" || wake?.status === "failed") && asking !== "refused"
            ? props.onWakeAssist
            : undefined;
    const waking = wakeText(device, wake);
    return (
        <li
            className="happy-agent-computer"
            data-happy-desktop-ui="happy-agent-computer"
            data-online={device.online ? "" : undefined}
        >
            <Box className="happy-agent-computer__head">
                <DeviceTile details={device.details} />
                <DeviceIdentity device={device} since={linkedSince(device, props.now)} />
                <Box className="happy-agent-computer__state">
                    <HappyAgentSettingsStatus
                        label={device.online ? "Online" : "Offline"}
                        variant={device.online ? "success" : "neutral"}
                    />
                    <Box className="happy-agent-computer__actions">
                        {/* The button's box is held while it is not offered, so the row never resizes. */}
                        <Box
                            className="happy-agent-computer__action"
                            data-shown={wakeOffered ? "true" : "false"}
                        >
                            <Button
                                aria-label={`Wake ${device.name}`}
                                disabled={!wakeOffered || props.unavailable !== undefined}
                                icon="zap"
                                loading={wakeOffered && wake?.status === "pending"}
                                onClick={() => props.onDeviceWake(device.id)}
                                size="small"
                                title={props.unavailable}
                                variant="secondary"
                            >
                                Wake
                            </Button>
                        </Box>
                        {props.linkable ? (
                            <DeviceRemove
                                device={device}
                                onDeviceRemoveRequest={props.onDeviceRemoveRequest}
                                unavailable={props.unavailable}
                            />
                        ) : null}
                    </Box>
                </Box>
            </Box>
            <DeviceOffers details={device.details} held />
            <Box className="happy-agent-computer__wake" data-happy-desktop-ui="happy-agent-wake">
                <span
                    className="happy-agent-computer__wake-text"
                    data-tone={waking.problem ? "problem" : undefined}
                    role="status"
                    title={waking.text}
                >
                    {waking.text}
                </span>
                {assist ? (
                    <Button
                        disabled={asking === "pending"}
                        onClick={() => {
                            setAsking("pending");
                            assist(device.id).then(
                                () => setAsking("idle"),
                                () => setAsking("refused"),
                            );
                        }}
                        size="small"
                        variant="ghost"
                    >
                        Ask Chief of Staff
                    </Button>
                ) : null}
            </Box>
        </li>
    );
}

const SETTINGS_FILE_REASON =
    "Added in this computer’s settings file (happy.toml). Remove it from that file.";

/**
 * Remove, at the row's trailing edge in every row of a list that offers it. A
 * computer that cannot be removed keeps the box: empty, or holding a lock that
 * says why when it comes from the settings file.
 */
function DeviceRemove(props: {
    readonly device: HappyAgentLinkedDevice;
    readonly unavailable: string | undefined;
    readonly onDeviceRemoveRequest: ((id: string) => void) | undefined;
}) {
    const { device } = props;
    if (device.removable !== true)
        return (
            <Box
                className="happy-agent-computer__remove"
                data-happy-desktop-ui="happy-agent-remove"
            >
                {device.fromSettingsFile ? (
                    <span
                        aria-label={SETTINGS_FILE_REASON}
                        className="happy-agent-computer__fixed"
                        role="img"
                        title={SETTINGS_FILE_REASON}
                    >
                        <Icon name="lock" size={14} />
                    </span>
                ) : null}
            </Box>
        );
    return (
        <Box className="happy-agent-computer__remove" data-happy-desktop-ui="happy-agent-remove">
            <Button
                aria-label={`Remove ${device.name}`}
                disabled={props.unavailable !== undefined}
                icon="trash"
                iconOnly
                onClick={() => props.onDeviceRemoveRequest?.(device.id)}
                size="small"
                title={props.unavailable ?? "Remove"}
                variant="ghost"
            />
        </Box>
    );
}

const PLATFORM_LABELS: Record<string, string> = {
    darwin: "Mac",
    win32: "Windows PC",
    linux: "Linux computer",
};

const PLATFORM_GLYPHS: Record<string, IoniconName> = {
    darwin: "logo-apple",
    win32: "logo-windows",
    linux: "logo-tux",
};

const PLATFORM_TONES: Record<string, IconTileTone> = {
    darwin: "gray",
    win32: "blue",
    linux: "orange",
};

function DeviceTile(props: { readonly details: HappyAgentDeviceDetails | undefined }) {
    const platform = props.details?.platform ?? "";
    return (
        <IconTile
            ionicon={PLATFORM_GLYPHS[platform] ?? "desktop-outline"}
            tone={PLATFORM_TONES[platform] ?? "gray"}
        />
    );
}

/** The name, the kind of machine, and since when it has been in its state. */
function DeviceIdentity(props: {
    readonly device: HappyAgentDevice;
    readonly since: string | undefined;
}) {
    const { details } = props.device;
    return (
        <Box className="happy-agent-computer__identity">
            <span
                className="happy-agent-computer__name"
                data-happy-desktop-ui="happy-agent-computer-name"
                title={props.device.name}
            >
                {props.device.name}
            </span>
            {details ? (
                <span className="happy-agent-computer__kind">
                    <span className="happy-agent-computer__kind-label">
                        {PLATFORM_LABELS[details.platform] ?? "Computer"}
                        {" · "}
                    </span>
                    <span className="happy-agent-computer__hostname" title={details.hostname}>
                        {details.hostname}
                    </span>
                </span>
            ) : (
                <span className="happy-agent-computer__kind">Hasn’t shared its details yet</span>
            )}
            {props.since === undefined ? null : (
                <span className="happy-agent-computer__since">{props.since}</span>
            )}
        </Box>
    );
}

const UNSHARED = ["Processor", "Memory", "Graphics", "Images"] as const;

const COMFYUI_MODEL_WORDS: Record<string, readonly [string, string]> = {
    checkpoints: ["checkpoint", "checkpoints"],
    diffusion_models: ["diffusion model", "diffusion models"],
    loras: ["LoRA", "LoRAs"],
    vae: ["VAE", "VAEs"],
    text_encoders: ["text encoder", "text encoders"],
    controlnet: ["ControlNet", "ControlNets"],
    upscale_models: ["upscaler", "upscalers"],
    background_removal: ["background remover", "background removers"],
};

/**
 * What ComfyUI gives a person to work with, in one line: that it generates
 * images, its version and how
 * many models of each kind it has. A kind this build has no word for, and a
 * list that was cut short, are "and more": no count is passed off as the whole.
 */
function comfyuiText(comfyui: HappyAgentDeviceComfyui): string {
    const counted = comfyui.models.flatMap((models) => {
        const words = COMFYUI_MODEL_WORDS[models.kind];
        if (words === undefined || models.total === 0) return [];
        return [
            `${models.total.toLocaleString("en-US")} ${models.total === 1 ? words[0] : words[1]}`,
        ];
    });
    const more = comfyui.models.some(
        (models) => models.truncated || COMFYUI_MODEL_WORDS[models.kind] === undefined,
    );
    const models =
        counted.length === 0
            ? more
                ? "more models"
                : "no models yet"
            : `${counted.join(", ")}${more ? " and more" : ""}`;
    return `Can generate images with ComfyUI ${comfyui.version} · ${models}`;
}

/**
 * What the computer offers, in the words a person would use for it. `held`
 * keeps the lines of a computer that has not said yet: one that was just
 * linked says a moment later, and its row is already the size it will be.
 */
function DeviceOffers(props: {
    readonly details: HappyAgentDeviceDetails | undefined;
    readonly held?: boolean;
}) {
    const { details } = props;
    if (!details)
        return props.held ? (
            <dl className="happy-agent-computer__offers">
                {UNSHARED.map((label) => (
                    <Box className="happy-agent-computer__offer" key={label}>
                        <dt>{label}</dt>
                        <dd>
                            <span
                                aria-label="Not shared yet"
                                className="happy-agent-computer__none"
                            >
                                —
                            </span>
                        </dd>
                    </Box>
                ))}
            </dl>
        ) : null;
    return (
        <dl className="happy-agent-computer__offers">
            <Box className="happy-agent-computer__offer">
                <dt>Processor</dt>
                <dd>
                    <span>
                        {details.processor.model} · {details.processor.cores}{" "}
                        {details.processor.cores === 1 ? "core" : "cores"}
                    </span>
                </dd>
            </Box>
            <Box className="happy-agent-computer__offer">
                <dt>Memory</dt>
                <dd>
                    <span>{systemMonitorBytes(details.memoryBytes)}</span>
                </dd>
            </Box>
            {/* Always a line: a computer reports its cards a moment after it is first read. */}
            <Box className="happy-agent-computer__offer">
                <dt>Graphics</dt>
                <dd>
                    {details.graphics.length === 0 ? (
                        <span className="happy-agent-computer__none">None reported</span>
                    ) : (
                        details.graphics.map((card, index) => (
                            // Cards have no identity of their own and two can share a name.
                            <span key={index}>
                                {card.name}
                                {card.memoryBytes === undefined
                                    ? ""
                                    : ` · ${systemMonitorBytes(card.memoryBytes)}`}
                            </span>
                        ))
                    )}
                </dd>
            </Box>
            {/* Always a line: ComfyUI comes and goes with the computer, and its row keeps its size. */}
            <Box className="happy-agent-computer__offer">
                <dt>Images</dt>
                <dd>
                    {details.comfyui === undefined ? (
                        <span className="happy-agent-computer__none">Not available</span>
                    ) : (
                        <span>{comfyuiText(details.comfyui)}</span>
                    )}
                </dd>
            </Box>
        </dl>
    );
}

function linkedSince(device: HappyAgentLinkedDevice, now: number): string {
    if (device.since === undefined)
        return device.online ? "Connected" : "Never seen by this computer";
    const when = relativeTime(device.since, now);
    return device.online ? `Connected ${when}` : `Last seen ${when}`;
}

/** Why a wake signal cannot be aimed at a computer. */
function unwakeableReason(device: HappyAgentLinkedDevice): string {
    return device.details
        ? "it has no connection a wake signal can reach"
        : "its network address isn’t known yet";
}

/*
 * Each reads whole on two lines beside the Chief of Staff button at the
 * narrowest window, so none is longer than about fifty characters.
 */
const REFUSALS: Record<HappyAgentDeviceWakeRefusal, string | undefined> = {
    self: "a computer can’t wake itself",
    no_record: "its network address isn’t known yet",
    no_interfaces: "it has no connection a wake signal can reach",
    no_node_on_subnet: "no computer that is on shares its network",
    send_failed: "the computer on its network couldn’t send it",
    other: undefined,
};

function sendersText(senders: readonly HappyAgentDeviceWakeSender[]): string | undefined {
    const names = senders.map((sender) => (sender.self ? "this computer" : sender.name));
    if (names.length === 0) return undefined;
    if (names.length === 1) return names[0];
    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * What waking this computer would do, is doing, or did. The fixed words come
 * first and a name or a reported error last, so a long one is what the two
 * lines cut short.
 */
function wakeText(
    device: HappyAgentLinkedDevice,
    wake: HappyAgentDeviceWake | undefined,
): { readonly text: string; readonly problem: boolean } {
    if (device.online)
        return {
            text: device.wakeable
                ? "Can be woken from here when it is asleep."
                : `Can’t be woken: ${unwakeableReason(device)}.`,
            problem: false,
        };
    if (wake?.status === "pending") return { text: "Sending a wake signal…", problem: false };
    if (wake?.status === "sent") {
        const from = sendersText(wake.senders);
        return {
            text: `Wake signal sent. It can take a minute to come online.${from === undefined ? "" : ` Sent from ${from}.`}`,
            problem: false,
        };
    }
    if (wake?.status === "unsent") {
        const reason = REFUSALS[wake.reason];
        return {
            text: reason === undefined ? "No wake signal was sent." : `Not sent: ${reason}.`,
            problem: true,
        };
    }
    if (wake?.status === "failed") return { text: `Not sent: ${wake.message}`, problem: true };
    return {
        text: device.wakeable
            ? "Asleep or turned off. Wake it to bring it online."
            : `Can’t be woken: ${unwakeableReason(device)}.`,
        problem: false,
    };
}
