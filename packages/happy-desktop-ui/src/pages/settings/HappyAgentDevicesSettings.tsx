import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { IconTile, type IconTileTone } from "../../IconTile";
import { relativeTime } from "../../relativeTime";
import { Spinner } from "../../Spinner";
import type { IoniconName } from "../../vectorIcons/VectorIcon";
import { systemMonitorBytes } from "../surfaces/systemMonitorFormat";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

/** One graphics card, with its own memory when the computer reports it. */
export interface HappyAgentDeviceGraphics {
    readonly name: string;
    readonly memoryBytes?: number;
}

/** What a computer said about itself the last time it described itself. */
export interface HappyAgentDeviceDetails {
    /** The runtime's own platform name: `darwin`, `win32`, `linux`, or another. */
    readonly platform: string;
    readonly hostname: string;
    readonly processor: { readonly model: string; readonly cores: number };
    readonly memoryBytes: number;
    readonly graphics: readonly HappyAgentDeviceGraphics[];
    /** What it runs for the others beyond its hardware, by name. */
    readonly services: readonly string[];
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
}

/**
 * C-352 HappyAgentDevicesSettings — the Devices category: this computer, then
 * each computer linked with it, with what kind of machine it is, whether it is
 * online, what it offers, and waking one that is offline.
 *
 * A row keeps one size through every state. The Wake button's place is held
 * while it is not offered, and what waking would do, is doing, or did always
 * takes the same two lines' height at the foot of the row.
 */
export function HappyAgentDevicesSettings(props: HappyAgentDevicesSettingsProps) {
    const { devices } = props;
    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Happy Agent unavailable">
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
                    {/* Adding a device starts here: a first row of the group, as Mobile access adds a phone. */}
                    <HappyAgentSettingsSection rows="cards" title="Linked computers">
                        {devices.linked.length === 0 ? (
                            <EmptyState
                                description="Computers you link appear here with what they offer, such as their processor, memory and graphics cards. One that is asleep can be woken from this page."
                                icon="link"
                                size="inline"
                                title="No linked computers yet"
                            />
                        ) : (
                            <HappyAgentSettingsGroup>
                                <ul aria-label="Linked computers" className="happy-agent-computers">
                                    {devices.linked.map((device) => (
                                        <LinkedRow
                                            device={device}
                                            key={device.id}
                                            now={props.now}
                                            onDeviceWake={props.onDeviceWake}
                                            onWakeAssist={props.onWakeAssist}
                                            unavailable={props.unavailable}
                                        />
                                    ))}
                                </ul>
                            </HappyAgentSettingsGroup>
                        )}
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
                            description="The Happy Agent on this computer can’t link devices yet. Update it to see your computers here and wake one that is asleep."
                            icon="link"
                            size="inline"
                            title="Devices need a newer Happy Agent"
                        />
                    ) : (
                        <Banner tone="danger" title="Devices unavailable">
                            {devices.message}
                        </Banner>
                    )}
                </HappyAgentSettingsSection>
            )}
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
    readonly now: number;
    readonly unavailable: string | undefined;
    onDeviceWake(id: string): void;
    readonly onWakeAssist: ((id: string) => Promise<void>) | undefined;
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
                </Box>
            </Box>
            <DeviceOffers details={device.details} />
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

/** What the computer offers, in the words a person would use for it. */
function DeviceOffers(props: { readonly details: HappyAgentDeviceDetails | undefined }) {
    const { details } = props;
    if (!details) return null;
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
            {details.services.length === 0 ? null : (
                <Box className="happy-agent-computer__offer">
                    <dt>Services</dt>
                    <dd>
                        {details.services.map((service) => (
                            <span key={service}>{service}</span>
                        ))}
                    </dd>
                </Box>
            )}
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
