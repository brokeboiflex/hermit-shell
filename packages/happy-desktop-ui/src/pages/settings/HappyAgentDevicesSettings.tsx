import { LockIcon, MonitorIcon, PlusIcon } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Card, CardContent } from "../../components/ui/card";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemFooter,
    ItemGroup,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import { EmptyState } from "../../EmptyState";
import { relativeTime } from "../../relativeTime";
import { systemMonitorBytes } from "../surfaces/systemMonitorFormat";
import {
    HappyAgentDeviceAddDialog,
    type HappyAgentDeviceAddSide,
    type HappyAgentDeviceAdding,
    type HappyAgentDevicePhonePairing,
} from "./HappyAgentDeviceAddDialog";
import {
    HappyAgentDeviceRemoveDialog,
    type HappyAgentDeviceRemoval,
} from "./HappyAgentDeviceRemoveDialog";
import { HappyAgentTransfers, type HappyAgentTransfersState } from "./HappyAgentTransfers";
import { HappyAgentSettingsPending } from "./HappyAgentSettingsPending";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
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
    /** Plain-text summary of the link's control direction for the list view. */
    readonly controlSummary?: string;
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
    /** Optional visual device map composed above the list. */
    readonly deviceMap?: ReactNode;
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
    /** Direct phone pairing state for the Add device dialog's "Use your phone" tab. */
    readonly addingPhone?: HappyAgentDevicePhonePairing;
    onDeviceAddOpen?(): void;
    onDeviceAddClose?(): void;
    onDeviceAddSideSelect?(side: HappyAgentDeviceAddSide): void;
    onPhoneStart?(): void;
    onPhoneConfirm?(): void;
    onPhoneReject?(): void;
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
 * Each list is a stock ItemGroup of Items, ruled by ItemSeparators, in the
 * section's Card. A row keeps one size through every state: the Wake and
 * Remove buttons' places are held while they are not offered, what a computer
 * offers has its lines before it has said, and what waking would do, is doing,
 * or did always takes two lines' height at the foot of the row. Add a device is
 * the first row of the group, so it stays where it is when the first computer
 * arrives.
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
            {props.deviceMap ? (
                <HappyAgentSettingsSection rows="cards" title="Device map">
                    {props.deviceMap}
                </HappyAgentSettingsSection>
            ) : null}
            {devices.kind === "ready" ? (
                <>
                    {devices.self ? (
                        <HappyAgentSettingsSection rows="cards" title="This computer">
                            <Card>
                                <CardContent>
                                    <ItemGroup aria-label="This computer">
                                        <SelfRow
                                            device={devices.self}
                                            now={props.now}
                                            unavailable={props.unavailable}
                                        />
                                    </ItemGroup>
                                </CardContent>
                            </Card>
                        </HappyAgentSettingsSection>
                    ) : null}
                    <HappyAgentSettingsSection rows="cards" title="Linked computers">
                        {linkable || devices.linked.length > 0 ? (
                            <Card>
                                <CardContent>
                                    <ItemGroup aria-label="Linked computers">
                                        {/* The first row, as Mobile access adds a phone: it stays put while computers come and go under it. */}
                                        {linkable ? (
                                            <Item role="listitem">
                                                <ItemMedia variant="icon">
                                                    <PlusIcon />
                                                </ItemMedia>
                                                <ItemContent className="min-w-56">
                                                    <ItemTitle>Add a device</ItemTitle>
                                                    <ItemDescription>
                                                        Link another computer using your phone or a
                                                        one-time code
                                                    </ItemDescription>
                                                </ItemContent>
                                                <ItemActions>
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
                                                </ItemActions>
                                            </Item>
                                        ) : null}
                                        {devices.linked.map((device, index) => (
                                            <Fragment key={device.id}>
                                                {linkable || index > 0 ? <ItemSeparator /> : null}
                                                <LinkedRow
                                                    device={device}
                                                    linkable={linkable}
                                                    now={props.now}
                                                    onDeviceRemoveRequest={
                                                        props.onDeviceRemoveRequest
                                                    }
                                                    onDeviceWake={props.onDeviceWake}
                                                    onWakeAssist={props.onWakeAssist}
                                                    unavailable={props.unavailable}
                                                />
                                            </Fragment>
                                        ))}
                                    </ItemGroup>
                                </CardContent>
                            </Card>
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
            ) : props.deviceMap ? null : (
                <HappyAgentSettingsSection rows="cards">
                    {devices.kind === "loading" ? (
                        <HappyAgentSettingsPending label="Reading devices…" />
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
                    {...(props.addingPhone ? { phone: props.addingPhone } : {})}
                    onClose={() => props.onDeviceAddClose?.()}
                    onCodeCancel={() => props.onCodeCancel?.()}
                    onCodeChange={(code) => props.onCodeChange?.(code)}
                    onCodeShow={() => props.onCodeShow?.()}
                    onCodeSubmit={() => props.onCodeSubmit?.()}
                    onPhoneConfirm={() => props.onPhoneConfirm?.()}
                    onPhoneReject={() => props.onPhoneReject?.()}
                    onPhoneStart={() => props.onPhoneStart?.()}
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
        <Item data-happy-desktop-ui="happy-agent-computer" role="listitem">
            <ItemMedia variant="icon">
                <MonitorIcon />
            </ItemMedia>
            <DeviceIdentity
                device={device}
                since={
                    device.since === undefined
                        ? undefined
                        : `Started ${relativeTime(device.since, props.now)}`
                }
            />
            <ItemActions>
                {/* Online is the Happy Agent's word for itself; unreached, it has not said so. */}
                {props.unavailable === undefined ? (
                    <HappyAgentSettingsStatus label="Online" variant="success" />
                ) : (
                    <HappyAgentSettingsStatus label="Unavailable" variant="neutral" />
                )}
            </ItemActions>
            <DeviceOffers details={device.details} />
        </Item>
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
        <Item
            data-happy-desktop-ui="happy-agent-computer"
            data-online={device.online ? "" : undefined}
            role="listitem"
        >
            <ItemMedia variant="icon">
                <MonitorIcon />
            </ItemMedia>
            <DeviceIdentity
                controlSummary={device.controlSummary}
                device={device}
                since={linkedSince(device, props.now)}
            />
            <ItemActions>
                <HappyAgentSettingsStatus
                    label={device.online ? "Online" : "Offline"}
                    variant={device.online ? "success" : "neutral"}
                />
                {/* The button's box is held while it is not offered, so the row never resizes. */}
                <span className={wakeOffered ? "flex" : "invisible flex"}>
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
                </span>
                {props.linkable ? (
                    <DeviceRemove
                        device={device}
                        onDeviceRemoveRequest={props.onDeviceRemoveRequest}
                        unavailable={props.unavailable}
                    />
                ) : null}
            </ItemActions>
            <DeviceOffers details={device.details} held />
            <ItemFooter data-happy-desktop-ui="happy-agent-wake">
                <div className="flex w-full items-start gap-2">
                    <p
                        className={
                            waking.problem
                                ? "line-clamp-2 min-h-[2lh] flex-1 text-sm text-destructive"
                                : "line-clamp-2 min-h-[2lh] flex-1 text-sm text-muted-foreground"
                        }
                        data-tone={waking.problem ? "problem" : undefined}
                        role="status"
                        title={waking.text}
                    >
                        {waking.text}
                    </p>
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
                </div>
            </ItemFooter>
        </Item>
    );
}

const SETTINGS_FILE_REASON =
    "Added in this computer’s settings file (happy.toml). Remove it from that file.";

/**
 * Remove, at the row's trailing edge in every row of a list that offers it. A
 * computer that cannot be removed keeps the box, a small icon button's square:
 * empty, or holding a lock that says why when it comes from the settings file.
 */
function DeviceRemove(props: {
    readonly device: HappyAgentLinkedDevice;
    readonly unavailable: string | undefined;
    readonly onDeviceRemoveRequest: ((id: string) => void) | undefined;
}) {
    const { device } = props;
    if (device.removable !== true)
        return (
            <span
                className="flex size-7 items-center justify-center text-muted-foreground"
                data-happy-desktop-ui="happy-agent-remove"
            >
                {device.fromSettingsFile ? (
                    <span aria-label={SETTINGS_FILE_REASON} role="img" title={SETTINGS_FILE_REASON}>
                        <LockIcon className="size-3.5" />
                    </span>
                ) : null}
            </span>
        );
    return (
        <Button
            aria-label={`Remove ${device.name}`}
            data-happy-desktop-ui="happy-agent-remove"
            disabled={props.unavailable !== undefined}
            icon="trash"
            iconOnly
            onClick={() => props.onDeviceRemoveRequest?.(device.id)}
            size="small"
            title={props.unavailable ?? "Remove"}
            variant="ghost"
        />
    );
}

const PLATFORM_LABELS: Record<string, string> = {
    darwin: "Mac",
    win32: "Windows PC",
    linux: "Linux computer",
};

/** The name, the kind of machine, and since when it has been in its state. */
function DeviceIdentity(props: {
    readonly device: HappyAgentDevice;
    readonly since: string | undefined;
    readonly controlSummary?: string;
}) {
    const { details } = props.device;
    return (
        <ItemContent className="min-w-56">
            <ItemTitle
                className="max-w-full"
                data-happy-desktop-ui="happy-agent-computer-name"
                title={props.device.name}
            >
                <span className="truncate">{props.device.name}</span>
            </ItemTitle>
            <ItemDescription title={details ? details.hostname : undefined}>
                {details
                    ? `${PLATFORM_LABELS[details.platform] ?? "Computer"} · ${details.hostname}`
                    : "Hasn’t shared its details yet"}
            </ItemDescription>
            {props.since === undefined ? null : <ItemDescription>{props.since}</ItemDescription>}
            {props.controlSummary === undefined ? null : (
                <ItemDescription>{props.controlSummary}</ItemDescription>
            )}
        </ItemContent>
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

/** One line of what a computer offers: its name in the muted column, then the value. */
function Offer(props: { readonly label: string; readonly children: ReactNode }) {
    return (
        <>
            <dt className="text-muted-foreground">{props.label}</dt>
            <dd className="flex min-w-0 flex-col [overflow-wrap:anywhere]">{props.children}</dd>
        </>
    );
}

/**
 * What the computer offers, in the words a person would use for it, at the
 * row's foot. `held` keeps the lines of a computer that has not said yet: one
 * that was just linked says a moment later, and its row is already the size it
 * will be.
 */
function DeviceOffers(props: {
    readonly details: HappyAgentDeviceDetails | undefined;
    readonly held?: boolean;
}) {
    const { details } = props;
    if (!details && !props.held) return null;
    return (
        <ItemFooter>
            <dl className="grid w-full grid-cols-[5rem_1fr] gap-x-3 gap-y-0.5 text-sm">
                {!details ? (
                    UNSHARED.map((label) => (
                        <Offer key={label} label={label}>
                            <span aria-label="Not shared yet" className="text-muted-foreground">
                                —
                            </span>
                        </Offer>
                    ))
                ) : (
                    <>
                        <Offer label="Processor">
                            <span>
                                {details.processor.model} · {details.processor.cores}{" "}
                                {details.processor.cores === 1 ? "core" : "cores"}
                            </span>
                        </Offer>
                        <Offer label="Memory">
                            <span>{systemMonitorBytes(details.memoryBytes)}</span>
                        </Offer>
                        {/* Always a line: a computer reports its cards a moment after it is first read. */}
                        <Offer label="Graphics">
                            {details.graphics.length === 0 ? (
                                <span className="text-muted-foreground">None reported</span>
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
                        </Offer>
                        {/* Always a line: ComfyUI comes and goes with the computer, and its row keeps its size. */}
                        <Offer label="Images">
                            {details.comfyui === undefined ? (
                                <span className="text-muted-foreground">Not available</span>
                            ) : (
                                <span>{comfyuiText(details.comfyui)}</span>
                            )}
                        </Offer>
                    </>
                )}
            </dl>
        </ItemFooter>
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
