import { TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "./components/ui/card";
import { ItemDescription } from "./components/ui/item";
import { Spinner } from "./components/ui/spinner";
import {
    MobileDirectPairingPanel,
    mobileDirectPairingEngaged,
    type MobileDirectConnectorState,
} from "./MobileDirectConnection";
import {
    PairingActions,
    PairingCode,
    PairingCodePlaceholder,
    PairingExpiry,
    PairingNote,
    PairingResult,
} from "./MobilePairingParts";
import { SegmentedControl, type SegmentedControlSegment } from "./SegmentedControl";

/** The Happy relay attempt, as its own slot shows it. */
export type MobileRelayPairingState =
    | { readonly kind: "starting" }
    | { readonly kind: "waiting"; readonly data: string; readonly expiresAt: number }
    /** This computer is already linked through the relay. */
    | { readonly kind: "connected" }
    | { readonly kind: "disabled" }
    /** The Happy Agent reports no relay integration. */
    | { readonly kind: "unavailable" }
    | { readonly kind: "failed"; readonly message: string };

/**
 * A card with its own heading in a Settings page, bare columns in setup, or
 * the body of a dialog that draws the title and close.
 */
export type MobilePairingOptionsLayout = "settings" | "setup" | "dialog";

/** Through the Happy server (relay), or a direct connection to this computer over Tailcat. */
export type MobilePairingMethod = "relay" | "direct";

export interface MobilePairingOptionsProps {
    readonly layout: MobilePairingOptionsLayout;
    /**
     * Shows one method at a time, chosen with a Direct | Relay control at the
     * top: its code stands alone, without a method heading, and its countdown
     * sits under it. Absent shows both side by side.
     */
    readonly method?: MobilePairingMethod;
    onMethodSelect?(method: MobilePairingMethod): void;
    /**
     * `method` is the only one this Happy Agent offers, because it reports the
     * other turned off, so the Direct | Relay control is left out.
     */
    readonly methodFixed?: boolean;
    readonly now: number;
    /** Why actions cannot currently reach this Happy Agent. */
    readonly unavailable?: string;
    readonly relay: MobileRelayPairingState;
    readonly relayStarting?: boolean;
    onRelayRetry?(): void;
    readonly direct: MobileDirectConnectorState;
    readonly directStarting?: boolean;
    readonly directConfirming?: boolean;
    readonly directCancelling?: boolean;
    readonly directActionError?: string;
    onDirectStart(): void;
    onDirectConfirm(): void;
    onDirectReject(): void;
    onDirectErrorAssist?(): void;
    /**
     * Closes the pairing UI; its owner cancels whatever is still pending. In
     * Settings it brings the card's own heading and Close; a page whose header
     * already names it and leads back passes none.
     */
    onClose?(): void;
    readonly "data-testid"?: string;
}

const RELAY_TITLE = "Happy server";
const RELAY_DETAIL = "Through the Happy server, end-to-end encrypted. Works with older phone apps.";
const DIRECT_TITLE = "Direct connection";
const DIRECT_DETAIL =
    "Straight to this computer over Tailcat. Needs the latest phone app; you check emoji.";

/** The code's edge in px. Setup may shrink it to fit a short window (`--happy-qr-code-size`). */
const CODE_SIZE: Record<MobilePairingOptionsLayout, number> = {
    settings: 224,
    setup: 224,
    dialog: 224,
};

/** Direct leads, tagged new; Relay is tagged as the way for older apps. */
const METHOD_SEGMENTS: SegmentedControlSegment[] = [
    {
        value: "direct",
        label: "Direct connection",
        tag: { label: "New" },
        title: DIRECT_DETAIL,
    },
    {
        value: "relay",
        label: "Relay connection",
        tag: { label: "Older clients" },
        title: RELAY_DETAIL,
    },
];

/**
 * C-299 MobilePairingOptions — the ways to pair a phone: the Happy relay code
 * and the direct Tailcat code. Each slot shows its own state, so one method
 * being unavailable never blocks the other. Once a phone has connected
 * directly, its emoji step takes the whole surface. With `method` one slot
 * shows at a time, in the same place, under a Direct | Relay control, each
 * with a tag on its corner.
 *
 * In Settings it is a stock Card (CardHeader with CardTitle and CardAction
 * holding Close); in setup and in a dialog its slots stand bare. Two slots sit
 * side by side and stack once the surface is narrower than 600px.
 */
export function MobilePairingOptions(props: MobilePairingOptionsProps) {
    const method = props.method;
    const single = method !== undefined;
    const engaged = method !== "relay" && mobileDirectPairingEngaged(props.direct);
    // Setup sets each heading beside its code, with the countdown under the
    // heading, so two codes take no more height than one. A code alone keeps
    // its countdown under it.
    const setup = props.layout === "setup";
    const headed = setup && !single;
    const directPairing = props.direct.kind === "ready" ? props.direct.connector.pairing : null;
    const directExpiry =
        headed && directPairing?.status === "waiting" && directPairing.qr !== null
            ? directPairing.expiresAt
            : undefined;
    const relayExpiry =
        headed && props.relay.kind === "waiting" ? props.relay.expiresAt : undefined;
    const codeSize = CODE_SIZE[props.layout];
    const switchable = method !== undefined && !props.methodFixed;
    // The code stands over its copy link in a dialog and in setup, where a
    // code's 160px column has no room beside it; beside it otherwise, where one
    // method's side column keeps its width.
    const stacked = props.layout === "dialog" || setup;
    const direct = (
        <MobileDirectPairingPanel
            {...(props.directActionError ? { actionError: props.directActionError } : {})}
            cancelling={props.directCancelling}
            codeCountdown={!headed}
            {...(switchable || props.layout === "dialog"
                ? {
                      codeAside: (
                          <>
                              {props.layout === "dialog" ? (
                                  <span className="mt-2 text-sm">
                                      On your phone, tap + and scan this code.
                                  </span>
                              ) : null}
                              {/* Setup has no height to spare; its control names Relay for older apps. */}
                              {switchable && !setup ? (
                                  <div
                                      className={
                                          stacked
                                              ? "mt-3 flex flex-col items-center"
                                              : "mt-3 flex flex-col items-start"
                                      }
                                      data-happy-desktop-ui="mobile-pairing-options-fallback"
                                  >
                                      <ItemDescription>Older phone app?</ItemDescription>
                                      <Button
                                          data-testid="mobile-pairing-use-relay"
                                          onClick={() => props.onMethodSelect?.("relay")}
                                          size="sm"
                                          variant="ghost"
                                      >
                                          Use Relay
                                      </Button>
                                  </div>
                              ) : null}
                          </>
                      ),
                  }
                : {})}
            codeSize={codeSize}
            codeStacked={stacked}
            codeSideFixed={single && !stacked}
            density={setup ? "compact" : "regular"}
            confirming={props.directConfirming}
            connector={props.direct}
            now={props.now}
            onConfirm={props.onDirectConfirm}
            {...(props.onDirectErrorAssist ? { onErrorAssist: props.onDirectErrorAssist } : {})}
            onReject={props.onDirectReject}
            onStart={props.onDirectStart}
            starting={props.directStarting}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
    const completed =
        method !== "relay" &&
        props.direct.kind === "ready" &&
        props.direct.connector.pairing?.status === "completed";
    const slots = (
        <div
            className={
                setup
                    ? "flex w-full justify-center gap-6"
                    : "flex w-full flex-col items-stretch gap-4 @min-[600px]/pairing:flex-row"
            }
        >
            {engaged || method === "direct" ? null : (
                <PairingSlot
                    detail={RELAY_DETAIL}
                    expiresAt={relayExpiry}
                    fill={!setup || single || engaged}
                    heading={!single}
                    method="relay"
                    now={props.now}
                    setup={setup}
                    title={RELAY_TITLE}
                >
                    <RelaySlot
                        {...props}
                        codeSideFixed={single && !stacked}
                        codeSize={codeSize}
                        codeStacked={stacked}
                        countdown={!headed}
                    />
                </PairingSlot>
            )}
            {method === "relay" ? null : (
                <PairingSlot
                    detail={DIRECT_DETAIL}
                    expiresAt={directExpiry}
                    fill={!setup || single || engaged}
                    now={props.now}
                    // Setup has no height to spare once the emoji step leads; its question names it.
                    heading={!single && !(engaged && setup)}
                    method="direct"
                    setup={setup}
                    title={DIRECT_TITLE}
                >
                    {direct}
                </PairingSlot>
            )}
        </div>
    );
    const control = !switchable ? null : (
        <SegmentedControl
            aria-label="Pairing method"
            className="self-center"
            data-testid="mobile-pairing-method"
            onChange={(value) => {
                const next = value === "direct" ? "direct" : "relay";
                if (next !== method) props.onMethodSelect?.(next);
            }}
            segments={METHOD_SEGMENTS}
            size="small"
            value={method}
        />
    );
    const unavailable =
        props.layout !== "setup" && props.unavailable ? (
            <Alert>
                <TriangleAlertIcon />
                <AlertTitle>Hermit Agent unavailable</AlertTitle>
                <AlertDescription>{props.unavailable}</AlertDescription>
            </Alert>
        ) : null;
    const attributes = {
        "data-engaged": engaged ? "" : undefined,
        "data-happy-desktop-ui": "mobile-pairing-options",
        "data-layout": props.layout,
        "data-method": method,
        "data-testid": props["data-testid"],
    };
    const qrSizing =
        "data-[layout=setup]:[--happy-qr-code-size:var(--happy-setup-pairing-qr-size,136px)] data-[layout=setup]:data-method:[--happy-qr-code-size:var(--happy-setup-pairing-single-qr-size,168px)]";
    if (props.layout === "settings")
        return (
            <Card {...attributes} className="w-full">
                {props.onClose ? (
                    <CardHeader>
                        <CardTitle>Connect a phone</CardTitle>
                        <CardAction>
                            <Button
                                onClick={props.onClose}
                                size="sm"
                                variant={completed ? "default" : "ghost"}
                            >
                                {completed ? "Done" : "Close"}
                            </Button>
                        </CardAction>
                    </CardHeader>
                ) : null}
                <CardContent>
                    <div className="@container/pairing flex flex-col gap-4">
                        {unavailable}
                        {control}
                        {slots}
                    </div>
                </CardContent>
            </Card>
        );
    return (
        <div
            {...attributes}
            className={`@container/pairing flex w-full flex-col gap-4 ${qrSizing}`}
        >
            {unavailable}
            {control}
            {slots}
        </div>
    );
}

function PairingSlot(props: {
    readonly children: ReactNode;
    readonly detail: string;
    readonly expiresAt: number | undefined;
    /** The slot takes its share of the row; in setup two headed slots keep their own width. */
    readonly fill: boolean;
    readonly heading: boolean;
    readonly method: "relay" | "direct";
    readonly now: number;
    /** Setup sets the heading beside the code, its countdown under it. */
    readonly setup: boolean;
    readonly title: string;
}) {
    return (
        <section
            aria-label={props.title}
            className={
                props.setup
                    ? props.fill
                        ? "flex min-w-0 flex-auto flex-row-reverse items-center gap-4"
                        : "flex min-w-0 flex-1 flex-row-reverse items-center justify-center gap-4"
                    : "flex min-w-0 flex-1 flex-col items-center gap-4"
            }
            data-happy-desktop-ui="mobile-pairing-options-slot"
            data-method={props.method}
        >
            {props.heading ? (
                <div
                    className={
                        props.setup
                            ? "flex max-w-32 min-w-0 flex-1 flex-col items-start gap-0.5 text-start"
                            : "flex max-w-70 flex-col items-center gap-0.5 text-center"
                    }
                >
                    <h3 className="text-sm leading-snug font-medium text-foreground">
                        {props.title}
                    </h3>
                    <p
                        className={
                            props.setup
                                ? "text-left text-xs leading-normal text-muted-foreground"
                                : "text-center text-xs leading-normal text-muted-foreground"
                        }
                    >
                        {props.detail}
                    </p>
                    {props.expiresAt === undefined ? null : (
                        <PairingExpiry expiresAt={props.expiresAt} now={props.now} />
                    )}
                </div>
            ) : null}
            <div
                className={
                    props.setup && !props.fill
                        ? "flex max-w-40 flex-none flex-col items-center justify-center"
                        : "flex w-full flex-auto flex-col items-center justify-center"
                }
            >
                {props.children}
            </div>
        </section>
    );
}

function RelaySlot(
    props: MobilePairingOptionsProps & {
        readonly codeSideFixed: boolean;
        readonly codeSize: number;
        readonly codeStacked: boolean;
        readonly countdown: boolean;
    },
) {
    const { relay } = props;
    switch (relay.kind) {
        case "starting":
            return <PairingCodePlaceholder countdown={props.countdown} size={props.codeSize} />;
        case "waiting":
            return (
                <PairingCode
                    countdown={props.countdown}
                    data={relay.data}
                    expiresAt={relay.expiresAt}
                    label="QR code to pair through Happy relay"
                    // Setup shows it plain, like the download code before it.
                    {...(props.layout === "setup" ? {} : { mark: "link" as const })}
                    now={props.now}
                    sideFixed={props.codeSideFixed}
                    size={props.codeSize}
                    stacked={props.codeStacked}
                    testId="happy-mobile-relay"
                />
            );
        case "connected":
            return (
                <PairingResult
                    detail="Every phone signed in to your Happy account already sees this computer."
                    icon="link-outline"
                    title="Already connected"
                    tone="neutral"
                />
            );
        case "disabled":
            return (
                <PairingNote
                    detail="Happy Mobile integration is turned off for this Hermit Agent."
                    title="Happy relay is off"
                />
            );
        case "unavailable":
            return (
                <PairingNote
                    detail="This Hermit Agent doesn't report a Happy relay connection."
                    title="Not available"
                />
            );
        case "failed":
            return (
                <PairingResult
                    detail={relay.message}
                    icon="close-circle"
                    title="Couldn't get a code"
                    tone="danger"
                >
                    {props.onRelayRetry ? (
                        <PairingActions>
                            <Button
                                disabled={props.unavailable !== undefined || props.relayStarting}
                                onClick={props.onRelayRetry}
                                size="sm"
                            >
                                {props.relayStarting ? <Spinner data-icon="inline-start" /> : null}
                                Try again
                            </Button>
                        </PairingActions>
                    ) : null}
                </PairingResult>
            );
    }
}
