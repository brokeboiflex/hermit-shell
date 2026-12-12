import {
    ArrowLeftIcon,
    ArrowRightIcon,
    BluetoothIcon,
    CircleAlertIcon,
    CircleCheckIcon,
    CircleMinusIcon,
    UsbIcon,
    type LucideIcon,
} from "lucide-react";
import {
    useState,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
    type ReactNode,
} from "react";
import type {
    HappyAgentDeviceBridgeCapability,
    HappyAgentDeviceBridgeItem,
    HappyAgentDeviceBridgesSnapshot,
    HappyAgentLocalUsbDevice,
} from "happy-desktop-state";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
    FieldLegend,
    FieldSet,
} from "./components/ui/field";
import { Input } from "./components/ui/input";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import { ScrollArea } from "./components/ui/scroll-area";
import { Spinner } from "./components/ui/spinner";
import { cn } from "./lib/utils";

export type HappyAgentDevicesPanelProps = {
    /** One workspace's bridges, as its store projects them. */
    devices: HappyAgentDeviceBridgesSnapshot;
    onUsbAttach: (busId: string) => void;
    /** Programs in the workspace reach `localPort` on this Mac at `workspacePort`. */
    onWorkspaceToLocalOpen: (localPort: number, workspacePort: number) => void;
    /** This Mac reaches `workspacePort` in the workspace at `localPort`. */
    onLocalToWorkspaceOpen: (workspacePort: number, localPort: number) => void;
    onBridgeClose: (id: string) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const STATUS_LABELS: Record<HappyAgentDeviceBridgeItem["status"], string> = {
    connecting: "Connecting…",
    open: "Open",
    reconnecting: "Reconnecting…",
    failed: "Stopped",
    closing: "Closing…",
};

/** A typed port, or the port it defaults to when left empty. */
function portRead(text: string, fallback?: number): number {
    const trimmed = text.trim();
    if (trimmed.length === 0) return fallback ?? Number.NaN;
    return /^\d+$/u.test(trimmed) ? Number(trimmed) : Number.NaN;
}

function Capability(props: { label: string; capability: HappyAgentDeviceBridgeCapability }) {
    const available = props.capability.available;
    const Mark = available ? CircleCheckIcon : CircleMinusIcon;
    return (
        <Item
            data-available={available ? "" : undefined}
            data-happy-desktop-ui="happy-agent-devices-capability"
            role="listitem"
            size="sm"
            variant="outline"
        >
            <ItemMedia variant="icon">
                <Mark
                    aria-hidden="true"
                    className={available ? undefined : "text-muted-foreground"}
                />
            </ItemMedia>
            <ItemContent>
                <ItemTitle>{props.label}</ItemTitle>
                {props.capability.available ? null : (
                    <ItemDescription>{props.capability.reason}</ItemDescription>
                )}
            </ItemContent>
            <span className="sr-only">{available ? "Available" : "Not available"}</span>
        </Item>
    );
}

function Row(props: {
    icon: LucideIcon;
    title: string;
    detail: readonly string[];
    error?: string | null;
    trailing?: ReactNode;
    tone?: "failed";
}) {
    const Mark = props.icon;
    return (
        <Item
            data-happy-desktop-ui="happy-agent-devices-row"
            data-tone={props.tone}
            role="listitem"
            size="sm"
            variant="outline"
        >
            <ItemMedia variant="icon">
                <Mark
                    aria-hidden="true"
                    className={props.tone === "failed" ? "text-destructive" : undefined}
                />
            </ItemMedia>
            <ItemContent className="min-w-0">
                <ItemTitle title={props.title}>{props.title}</ItemTitle>
                {props.detail.length > 0 ? (
                    <ItemDescription>{props.detail.join(" · ")}</ItemDescription>
                ) : null}
                {props.error ? (
                    <p className="text-sm text-destructive" role="status">
                        {props.error}
                    </p>
                ) : null}
            </ItemContent>
            {props.trailing ? <ItemActions>{props.trailing}</ItemActions> : null}
        </Item>
    );
}

/** One block of the tab: a stock FieldSet whose legend names it, its rows, then any note. */
function Section(props: { title: string; children: ReactNode; note?: ReactNode }) {
    return (
        <FieldSet className="min-w-0" data-happy-desktop-ui="happy-agent-devices-section">
            <FieldLegend>{props.title}</FieldLegend>
            {props.children}
            {props.note ? <FieldDescription>{props.note}</FieldDescription> : null}
        </FieldSet>
    );
}

function bridgeRow(
    bridge: HappyAgentDeviceBridgeItem,
    onClose: (id: string) => void,
    actionable: boolean,
): ReactNode {
    const status = STATUS_LABELS[bridge.status];
    const closing = bridge.status === "closing";
    const close = (
        <Button
            disabled={!actionable || closing}
            onClick={() => onClose(bridge.id)}
            size="sm"
            variant="ghost"
        >
            {closing ? <Spinner data-icon="inline-start" /> : null}
            Close
        </Button>
    );
    const elsewhere = bridge.heldHere ? [] : ["From another device"];
    if (bridge.kind === "usb") {
        const held =
            bridge.heldInterfaces.length === 0
                ? []
                : [
                      `This Mac kept interface${bridge.heldInterfaces.length === 1 ? "" : "s"} ${bridge.heldInterfaces.join(", ")}`,
                  ];
        return (
            <Row
                detail={[status, `${bridge.vendorId}:${bridge.productId}`, ...elsewhere, ...held]}
                error={bridge.error}
                icon={bridge.bluetooth ? BluetoothIcon : UsbIcon}
                key={bridge.id}
                title={bridge.name}
                tone={bridge.status === "failed" ? "failed" : undefined}
                trailing={close}
            />
        );
    }
    const connections =
        bridge.connections === null
            ? []
            : [`${String(bridge.connections)} connection${bridge.connections === 1 ? "" : "s"}`];
    if (bridge.kind === "workspaceToLocal") {
        const workspacePort = bridge.workspacePort === null ? "…" : String(bridge.workspacePort);
        // Where another device sends it is that device's to know.
        const local = bridge.localPort === null ? "" : ` → Mac :${String(bridge.localPort)}`;
        return (
            <Row
                detail={[status, ...connections, ...elsewhere]}
                error={bridge.error}
                icon={ArrowLeftIcon}
                key={bridge.id}
                title={`Workspace :${workspacePort}${local}`}
                tone={bridge.status === "failed" ? "failed" : undefined}
                trailing={close}
            />
        );
    }
    return (
        <Row
            detail={[status, ...connections]}
            error={bridge.error}
            icon={ArrowRightIcon}
            key={bridge.id}
            title={`Mac :${String(bridge.localPort)} → Workspace :${String(bridge.workspacePort)}`}
            tone={bridge.status === "failed" ? "failed" : undefined}
            trailing={close}
        />
    );
}

function PortForm(props: {
    id: string;
    firstLabel: string;
    secondLabel: string;
    description: (first: string, second: string) => string;
    pending: boolean;
    error?: string;
    disabled: boolean;
    onSubmit: (first: number, second: number) => void;
}) {
    const [first, setFirst] = useState("");
    const [second, setSecond] = useState("");
    const firstPort = portRead(first);
    const secondShown = second.trim().length > 0 ? second.trim() : first.trim();
    const submit = () => {
        if (props.disabled || props.pending) return;
        props.onSubmit(firstPort, portRead(second, firstPort));
    };
    const submitOnEnter = (event: ReactKeyboardEvent<HTMLInputElement>) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        submit();
    };
    return (
        <div className="flex flex-col gap-3" data-happy-desktop-ui="happy-agent-devices-form">
            <FieldDescription>
                {props.description(first.trim() || "N", secondShown || "N")}
            </FieldDescription>
            <div className="flex items-end gap-2">
                <Field className="min-w-0 flex-1" data-disabled={props.disabled || undefined}>
                    <FieldLabel htmlFor={`${props.id}-first`}>{props.firstLabel}</FieldLabel>
                    <Input
                        disabled={props.disabled}
                        id={`${props.id}-first`}
                        inputMode="numeric"
                        onChange={(event) => setFirst(event.currentTarget.value)}
                        onKeyDown={submitOnEnter}
                        placeholder="3000"
                        value={first}
                    />
                </Field>
                <Field className="min-w-0 flex-1" data-disabled={props.disabled || undefined}>
                    <FieldLabel htmlFor={`${props.id}-second`}>{props.secondLabel}</FieldLabel>
                    <Input
                        disabled={props.disabled}
                        id={`${props.id}-second`}
                        inputMode="numeric"
                        onChange={(event) => setSecond(event.currentTarget.value)}
                        onKeyDown={submitOnEnter}
                        placeholder="Same"
                        value={second}
                    />
                </Field>
                <Button
                    disabled={props.disabled || props.pending || first.trim().length === 0}
                    onClick={submit}
                    variant="outline"
                >
                    {props.pending ? <Spinner data-icon="inline-start" /> : null}
                    Forward
                </Button>
            </div>
            {props.error ? <FieldError role="status">{props.error}</FieldError> : null}
        </div>
    );
}

/**
 * HappyAgentDevicesPanel — a workspace's Devices tab: what the workspace's
 * machine can take from this Mac, the USB devices and Bluetooth adapters
 * plugged in here, the two directions a port can be forwarded, and every
 * bridge open to the workspace, with a way to close each.
 *
 * Presentational only: the snapshot carries every state, and each control
 * reports what was asked for. The port fields are the only state it keeps,
 * because what someone is typing belongs to the field until they submit it.
 */
export function HappyAgentDevicesPanel(props: HappyAgentDevicesPanelProps) {
    const { devices } = props;
    const capabilities = devices.capabilities;
    const hostReady = devices.host.status === "ready";
    const actionable = devices.support === "supported" && hostReady;
    const attachedHere = new Set(
        devices.bridges.flatMap((bridge) =>
            bridge.kind === "usb" && bridge.heldHere && bridge.busId !== null ? [bridge.busId] : [],
        ),
    );
    const usb = devices.usb;
    const deviceRow = (device: HappyAgentLocalUsbDevice): ReactNode => {
        const capability = device.bluetooth ? capabilities?.bluetooth : capabilities?.usb;
        const attached = attachedHere.has(device.busId);
        const attaching = devices.attaching.includes(device.busId);
        return (
            <Row
                detail={[
                    ...(device.manufacturer ? [device.manufacturer] : []),
                    `${device.vendorId}:${device.productId}`,
                ]}
                error={devices.usbError?.busId === device.busId ? devices.usbError.message : null}
                icon={device.bluetooth ? BluetoothIcon : UsbIcon}
                key={device.busId}
                title={device.name}
                trailing={
                    attached ? (
                        <Badge variant="secondary">Attached</Badge>
                    ) : (
                        <Button
                            disabled={!actionable || capability?.available !== true || attaching}
                            onClick={() => props.onUsbAttach(device.busId)}
                            size="sm"
                            variant="outline"
                        >
                            {attaching ? <Spinner data-icon="inline-start" /> : null}
                            Attach
                        </Button>
                    )
                }
            />
        );
    };
    const usbList = (bluetooth: boolean, empty: string): ReactNode => {
        if (!usb) return <FieldDescription>Looking for devices on this Mac…</FieldDescription>;
        if (!usb.available) return <FieldDescription>{usb.reason}</FieldDescription>;
        const listed = usb.devices.filter((device) => device.bluetooth === bluetooth);
        if (listed.length === 0) return <FieldDescription>{empty}</FieldDescription>;
        return <ItemGroup>{listed.map(deviceRow)}</ItemGroup>;
    };

    const content = (
        <div
            className="flex w-full flex-col gap-6"
            data-happy-desktop-ui="happy-agent-devices-panel"
        >
            {devices.support === "unsupported" ? (
                <p className="text-sm text-muted-foreground">
                    The Hermit Agent this workspace runs on cannot bridge devices or ports. Updating
                    it adds them.
                </p>
            ) : (
                <>
                    {devices.host.status === "appOutdated" ? (
                        <Alert role="status">
                            <CircleAlertIcon />
                            <AlertDescription>
                                Update Hermit to attach devices and forward ports.
                            </AlertDescription>
                        </Alert>
                    ) : devices.host.status === "error" ? (
                        <Alert role="status" variant="destructive">
                            <CircleAlertIcon />
                            <AlertDescription>{devices.host.message}</AlertDescription>
                        </Alert>
                    ) : null}
                    {devices.error ? (
                        <Alert role="status" variant="destructive">
                            <CircleAlertIcon />
                            <AlertDescription>{devices.error}</AlertDescription>
                        </Alert>
                    ) : null}
                    <Section title="What the workspace can use">
                        {capabilities ? (
                            <ItemGroup>
                                <Capability capability={capabilities.usb} label="USB devices" />
                                <Capability
                                    capability={capabilities.bluetooth}
                                    label="Bluetooth adapters"
                                />
                                <Capability
                                    capability={capabilities.workspaceToLocal}
                                    label="The workspace can reach this Mac"
                                />
                                <Capability
                                    capability={capabilities.localToWorkspace}
                                    label="This Mac can reach the workspace"
                                />
                            </ItemGroup>
                        ) : (
                            <FieldDescription>Checking the workspace’s machine…</FieldDescription>
                        )}
                    </Section>
                    {/* An app too old to hold bridges has nothing to offer from
                    this Mac, so only what Happy Agent itself knows is shown. */}
                    {devices.host.status === "appOutdated" ? null : (
                        <>
                            <Section title="USB devices">
                                {usbList(false, "No USB devices are plugged into this Mac.")}
                            </Section>
                            <Section
                                note="An attached adapter becomes the workspace’s own Bluetooth controller. A spare USB adapter works best: macOS keeps the one it is using."
                                title="Bluetooth adapters"
                            >
                                {usbList(
                                    true,
                                    "No USB Bluetooth adapters are plugged into this Mac.",
                                )}
                            </Section>
                            <Section title="Workspace to this Mac">
                                <PortForm
                                    description={(local, workspace) =>
                                        `Programs in the workspace connect to 127.0.0.1:${workspace} and reach localhost:${local} on this Mac.`
                                    }
                                    disabled={
                                        !actionable ||
                                        capabilities?.workspaceToLocal.available !== true
                                    }
                                    error={devices.workspaceToLocal.error}
                                    firstLabel="This Mac"
                                    id="happy-agent-devices-workspace-to-local"
                                    onSubmit={props.onWorkspaceToLocalOpen}
                                    pending={devices.workspaceToLocal.pending}
                                    secondLabel="Workspace"
                                />
                            </Section>
                            <Section title="This Mac to the workspace">
                                <PortForm
                                    description={(workspace, local) =>
                                        `Open localhost:${local} on this Mac to reach port ${workspace} in the workspace.`
                                    }
                                    disabled={
                                        !actionable ||
                                        capabilities?.localToWorkspace.available !== true
                                    }
                                    error={devices.localToWorkspace.error}
                                    firstLabel="Workspace"
                                    id="happy-agent-devices-local-to-workspace"
                                    onSubmit={props.onLocalToWorkspaceOpen}
                                    pending={devices.localToWorkspace.pending}
                                    secondLabel="This Mac"
                                />
                            </Section>
                        </>
                    )}
                    <Section title="Open">
                        {devices.bridges.length === 0 ? (
                            <FieldDescription>Nothing is bridged yet.</FieldDescription>
                        ) : (
                            <ItemGroup>
                                {devices.bridges.map((bridge) =>
                                    bridgeRow(
                                        bridge,
                                        props.onBridgeClose,
                                        // Another device's bridge is closed through Happy
                                        // Agent alone; one held here, through this Mac.
                                        bridge.heldHere
                                            ? hostReady
                                            : devices.support === "supported",
                                    ),
                                )}
                            </ItemGroup>
                        )}
                    </Section>
                </>
            )}
        </div>
    );
    return (
        // The tab's whole height: a plain flex item whose one grid cell, sized
        // minmax(0, 1fr) both ways, stretches the stock ScrollArea to it and
        // keeps wide rows from widening it (Base UI pins the root's own
        // position, so the area cannot be placed absolutely).
        <div
            className={cn(
                "grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]",
                props.className,
            )}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ScrollArea data-happy-desktop-ui="happy-agent-devices-scroll">
                <div className="flex w-full flex-col px-3 py-4">{content}</div>
            </ScrollArea>
        </div>
    );
}
