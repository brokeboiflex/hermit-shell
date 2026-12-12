import { CircleCheckIcon, CircleXIcon, ClockIcon, LinkIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "./components/ui/empty";
import { Skeleton } from "./components/ui/skeleton";
import { Spinner } from "./components/ui/spinner";
import { CopyButton } from "./CopyButton";
import { QRCode, type QRCodeMark } from "./QRCode";

/*
 * The parts both phone-pairing methods draw with: a code with its copy link and
 * countdown, the code's place while it is on its way, a short note, and how an
 * attempt ended. Shared so the two methods read as one surface side by side.
 * A note and a result are stock Empty compositions; the code is the QR code
 * beside (or, `stacked`, over) a column holding its copy link and countdown.
 */

/** `4:05` until a code stops working, never below zero. */
export function pairingCountdown(expiresAt: number, now: number): string {
    const seconds = Math.max(0, Math.ceil((expiresAt - now) / 1000));
    return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
}

export function PairingCode(props: {
    /** Opaque payload: drawn as a QR code or copied as is, never read. */
    readonly data: string;
    readonly expiresAt: number;
    readonly label: string;
    readonly mark?: QRCodeMark;
    readonly now: number;
    readonly size: number;
    readonly testId: string;
    /** False where the countdown is drawn beside the code instead of under it. */
    readonly countdown?: boolean;
    /** Drawn last beside the code, under the copy link and countdown. */
    readonly aside?: ReactNode;
    /** The copy link and countdown stand centred under the code, not beside it. */
    readonly stacked?: boolean;
    /**
     * The column beside the code keeps one width, so a line arriving in it
     * (the fallback to the relay) never moves the code.
     */
    readonly sideFixed?: boolean;
}) {
    return (
        <div
            className={
                props.stacked
                    ? "flex flex-col items-center gap-3"
                    : "flex flex-row items-start gap-4"
            }
            data-happy-desktop-ui="mobile-pairing-code"
        >
            <QRCode
                className="shadow-none"
                data={props.data}
                data-testid={`${props.testId}-qr`}
                label={props.label}
                {...(props.mark ? { mark: props.mark } : {})}
                size={props.size}
            />
            <div
                className={
                    props.stacked
                        ? "flex min-w-0 flex-col items-center gap-1 text-center"
                        : props.sideFixed
                          ? "flex w-32 min-w-0 flex-col items-start gap-1"
                          : "flex min-w-0 flex-col items-start gap-1"
                }
            >
                <CopyButton
                    caption="Copy auth link"
                    copiedCaption="Link copied"
                    data-testid={`${props.testId}-copy`}
                    label="Copy auth link"
                    text={props.data}
                />
                {props.countdown === false ? null : (
                    <PairingExpiry expiresAt={props.expiresAt} now={props.now} />
                )}
                {props.aside}
            </div>
        </div>
    );
}

export function PairingExpiry(props: { readonly expiresAt: number; readonly now: number }) {
    return (
        <span
            className="text-xs text-muted-foreground tabular-nums"
            data-happy-desktop-ui="mobile-pairing-expiry"
        >
            Expires in {pairingCountdown(props.expiresAt, props.now)}
        </span>
    );
}

/**
 * The code's place while it is on its way: a stock Skeleton at the code's own
 * size with a Spinner on it, and, under it, the line the countdown will take,
 * as tall as the copy link and countdown it stands for, so nothing moves when
 * the code arrives.
 */
export function PairingCodePlaceholder(props: {
    readonly size: number;
    readonly countdown?: boolean;
}) {
    return (
        <div className="flex flex-col items-center gap-3">
            <div
                aria-hidden
                className="relative flex-none"
                data-happy-desktop-ui="mobile-pairing-placeholder"
                style={{
                    height: `var(--happy-qr-code-size, ${String(props.size)}px)`,
                    width: `var(--happy-qr-code-size, ${String(props.size)}px)`,
                }}
            >
                <Skeleton className="aspect-square w-full" />
                <span className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                    <Spinner />
                </span>
            </div>
            {props.countdown === false ? null : (
                <div className="flex h-12 items-start justify-center">
                    <span className="text-xs leading-7 text-muted-foreground">Getting a code…</span>
                </div>
            )}
        </div>
    );
}

export function PairingNote(props: {
    readonly busy?: boolean;
    readonly children?: ReactNode;
    readonly detail?: string;
    readonly title: string;
}) {
    return (
        <Empty data-happy-desktop-ui="mobile-pairing-note">
            <EmptyHeader>
                {props.busy ? (
                    <EmptyMedia variant="icon">
                        <Spinner />
                    </EmptyMedia>
                ) : null}
                <EmptyTitle>{props.title}</EmptyTitle>
                {props.detail ? <EmptyDescription>{props.detail}</EmptyDescription> : null}
            </EmptyHeader>
            {props.children ? <EmptyContent>{props.children}</EmptyContent> : null}
        </Empty>
    );
}

export type PairingResultTone = "success" | "danger" | "neutral";

const RESULT_ICONS = {
    "checkmark-circle": CircleCheckIcon,
    "close-circle": CircleXIcon,
    "time-outline": ClockIcon,
    "link-outline": LinkIcon,
} as const;

export function PairingResult(props: {
    readonly children?: ReactNode;
    readonly detail: string;
    readonly icon: "checkmark-circle" | "close-circle" | "time-outline" | "link-outline";
    readonly title: string;
    readonly tone: PairingResultTone;
}) {
    const Glyph = RESULT_ICONS[props.icon];
    return (
        <Empty data-happy-desktop-ui="mobile-pairing-result" data-tone={props.tone}>
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <Glyph className={props.tone === "danger" ? "text-destructive" : undefined} />
                </EmptyMedia>
                <EmptyTitle>{props.title}</EmptyTitle>
                <EmptyDescription>{props.detail}</EmptyDescription>
            </EmptyHeader>
            {props.children ? <EmptyContent>{props.children}</EmptyContent> : null}
        </Empty>
    );
}

/** A row of a pairing's own actions, centred under what they answer. */
export function PairingActions(props: { readonly children: ReactNode }) {
    return <div className="flex flex-wrap items-center justify-center gap-2">{props.children}</div>;
}
