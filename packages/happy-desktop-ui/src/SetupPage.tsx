import { type CSSProperties, type ReactNode } from "react";
import { Alert, AlertAction, AlertDescription } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import { Progress, ProgressLabel, ProgressValue } from "./components/ui/progress";
import { Spinner } from "./components/ui/spinner";
import { cn } from "./lib/utils";
import { LottieScene, type LottieSceneName } from "./LottieScene";
import { OnboardingSky } from "./OnboardingSky";
import { SetupCommand } from "./SetupCommand";
import type { ThemeMode } from "./ThemeScope";
import { WindowDragRegion } from "./TitleBar";

/** Keep the workspace mounted while first-run draft preparation finishes. */
export function SetupHandoff(props: {
    readonly children: ReactNode;
    readonly error?: string;
    readonly busy?: boolean;
    readonly onRetry: () => void;
}) {
    return (
        <div
            className="flex size-full min-h-0 min-w-0 flex-1 flex-col"
            data-happy-desktop-ui="setup-handoff"
        >
            {props.error ? (
                <Alert className="m-3 w-auto">
                    <AlertDescription>{props.error}</AlertDescription>
                    {props.busy ? null : (
                        <AlertAction>
                            <Button onClick={props.onRetry} size="sm" variant="outline">
                                Try again
                            </Button>
                        </AlertAction>
                    )}
                </Alert>
            ) : null}
            <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col">{props.children}</div>
        </div>
    );
}

/**
 * How far a running action has got, for the few that can say.
 *
 * Most of setup's actions are a request and an answer with nothing in between,
 * and those keep the spinner. This is for the one kind that takes long enough to
 * be watched — bytes arriving — and it is deliberately not a general "percent
 * complete": `waiting` is the honest state for work that is running but has
 * nothing measured yet, and it is a state every such action passes through both
 * before and after the part that counts.
 */
export type SetupPageProgress =
    | { readonly kind: "waiting" }
    | {
          readonly kind: "measured";
          /** What has arrived, in the flow's own words, beside the label. */
          readonly detail?: string;
          /** The share provably done, 0 to 1. */
          readonly fraction: number;
      };

/**
 * The live line under the page's words: what is happening right now, and how
 * far it has got. Every page that is waiting on something says so in this one
 * place instead of wherever its body has room.
 */
export interface SetupPageStatus {
    readonly label: string;
    /** A bar, for work that has a length. Omitted for a plain line. */
    readonly progress?: SetupPageProgress;
    /** A spinner beside a plain line, while the page waits on something outside it. */
    readonly busy?: boolean;
}

/** The one thing this page is asking for, if it is asking for anything. */
export interface SetupPageAction {
    readonly label: string;
    readonly disabled?: boolean;
    /**
     * This action is running. The spinner goes on the button and the page keeps
     * everything else exactly where it was: an attempt started from here is not
     * a new step, and swapping the page for a waiting screen would take away the
     * error the person is still reading.
     */
    readonly busy?: boolean;
    /**
     * Reported instead of the spinner while this action is busy, when the flow
     * has something measurable to report. The button gives way to the bar in
     * place, so pressing it changes what the page says rather than where
     * anything sits.
     */
    readonly progress?: SetupPageProgress;
    /** Takes focus with the page, so Enter answers it. */
    readonly autoFocus?: boolean;
    onSelect(): void;
}

/** The quiet way out under the primary action, such as skipping an optional step. */
export interface SetupPageSecondaryAction {
    readonly label: string;
    readonly disabled?: boolean;
    onSelect(): void;
}

export interface SetupPageProps {
    /** A retained, compact stage indicator above the page's card. */
    readonly steps?: ReactNode;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    /** Optional first-run scenery. Other setup-shaped system screens stay plain. */
    readonly backdrop?: { readonly appearance: ThemeMode; readonly kind: "sky" };
    /** Ambient pictures between the backdrop and the page, never information. */
    readonly decoration?: ReactNode;
    /**
     * Stable identity of the setup stage. Changing it dissolves the new card
     * into the retained frame; updates within one stage stay still.
     */
    readonly transitionKey?: string;
    /** The animation that says what is happening. Omitted by a page that is a choice. */
    readonly scene?: LottieSceneName;
    /**
     * A press anywhere on the scene's square. It is not announced: it is for
     * flows that hide something behind the picture.
     */
    readonly onScenePress?: () => void;
    /**
     * `line` (the default) shows the scene above the title; `centered` is a
     * page that is a choice rather than a report, and draws no scene.
     */
    readonly placement?: "line" | "centered";
    /**
     * How wide the card is: `default` is the login card's measure, `wide` is
     * for a page whose content sits side by side, such as two pairing codes.
     */
    readonly size?: "default" | "wide";
    readonly title: string;
    /** One short line under the title; may carry an inline link. */
    readonly copy?: ReactNode;
    readonly status?: SetupPageStatus;
    /** Keep the main content anchored while status/errors appear, wrap, or clear. */
    readonly statusReserved?: boolean;
    /**
     * A command the reader is meant to run themselves, shown selectable in the
     * monospace face. Present only when there is genuinely something to type: a
     * page that offers a command it does not need is a page that looks broken.
     */
    readonly command?: string;
    /** What the page is for, under its words: a list, a QR code, a form. */
    readonly children?: ReactNode;
    /** The card's primary action. */
    readonly action?: SetupPageAction;
    /** Under the primary action: a quiet way out. */
    readonly secondary?: SetupPageSecondaryAction;
    /**
     * One quiet line under the card when it offers no way out, such as why the
     * primary action is not available yet.
     */
    readonly footnote?: string;
    /** Pinned to the bottom-right corner of the window. */
    readonly help?: ReactNode;
    /** Pinned top-left where the connection rail's first tile stands: whose setup this is. */
    readonly identity?: ReactNode;
}

/**
 * C-252 SetupPage — one step of setup, as the login block draws a sign-in: a
 * stock Card centred on a painted background.
 *
 * The background is the onboarding sky when the page has one; the card holds
 * the scene, the title and its line (CardHeader), the live status, a command
 * and whatever the step is for (CardContent), and the primary action with a
 * quiet way out under it (CardFooter). The step bar stands above the card, as
 * login-03's mark does; the identity tile and help sit in the window corners.
 *
 * The scene is illustration and never information: `LottieScene` renders
 * nothing until its worker runtime arrives, so the title and copy carry the
 * whole meaning of every page.
 *
 * It fills the window of an Electron app that draws no native title bar, so it
 * owns the drag lane across its own top edge, out of the flow.
 *
 * Props only: what a step means and what its action does belong to the flow.
 */
export function SetupPage(props: SetupPageProps) {
    const centered = props.placement === "centered";
    const status = props.status ? <SetupStatus status={props.status} /> : null;
    const statusBlock = props.statusReserved ? (
        <div
            aria-label="Status"
            className="flex h-15 flex-none flex-col justify-center-safe overflow-auto wrap-anywhere"
            data-happy-desktop-ui="setup-page-status-slot"
            role="region"
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- long recovery messages scroll in this bounded region, which keyboard users must be able to focus
            tabIndex={props.status ? 0 : -1}
        >
            {status}
        </div>
    ) : (
        status
    );
    const content =
        statusBlock !== null || props.command !== undefined || props.children !== undefined;
    const action = props.action;
    const footer = action !== undefined || props.secondary !== undefined;
    return (
        <div
            className={cn(
                "relative flex size-full flex-col overflow-hidden bg-background text-foreground",
                props.className,
            )}
            data-backdrop={props.backdrop?.kind}
            data-happy-desktop-ui="setup-page"
            data-identity={props.identity ? "true" : undefined}
            data-placement={centered ? "centered" : undefined}
            data-steps={props.steps ? "true" : undefined}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.backdrop ? <OnboardingSky appearance={props.backdrop.appearance} /> : null}
            {props.decoration}
            <WindowDragRegion />
            <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto [scrollbar-gutter:stable_both-edges]">
                <div
                    className={cn(
                        "flex flex-[1_0_auto] flex-col items-center px-6 pb-16",
                        // Clear of the drag lane, and of the step bar when there is one.
                        props.steps ? "pt-28" : "pt-16",
                    )}
                >
                    <div
                        className={cn(
                            "my-auto flex w-full flex-col gap-4",
                            props.size === "wide" ? "max-w-2xl" : "max-w-sm",
                            props.transitionKey !== undefined &&
                                "animate-in duration-300 fade-in motion-reduce:animate-none",
                        )}
                        data-happy-desktop-ui="setup-page-body"
                        key={props.transitionKey}
                    >
                        <Card>
                            <CardHeader>
                                {/* Centred, as login-03 centres its card's header. */}
                                <div className="flex flex-col items-center gap-1 text-center">
                                    {!centered && props.scene ? (
                                        /* eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a hidden, pointer-only gesture by design */
                                        <div
                                            className="mb-2 flex size-16 items-center justify-center"
                                            data-happy-desktop-ui="setup-page-stage"
                                            onClick={props.onScenePress}
                                        >
                                            <LottieScene
                                                name={props.scene}
                                                // The picture repeats what the title already says, so
                                                // the only thing worth offering is one more play.
                                                replayLabel={props.title}
                                                size={64}
                                            />
                                        </div>
                                    ) : null}
                                    <CardTitle>
                                        <h1 data-happy-desktop-ui="setup-page-title">
                                            {props.title}
                                        </h1>
                                    </CardTitle>
                                    {props.copy === undefined ? null : (
                                        <CardDescription data-happy-desktop-ui="setup-page-copy">
                                            {props.copy}
                                        </CardDescription>
                                    )}
                                </div>
                            </CardHeader>
                            {content ? (
                                <CardContent>
                                    <div
                                        className="flex flex-col gap-4"
                                        data-happy-desktop-ui="setup-page-core"
                                    >
                                        {statusBlock}
                                        {props.command === undefined ? null : (
                                            <SetupCommand command={props.command} label="command" />
                                        )}
                                        {props.children}
                                    </div>
                                </CardContent>
                            ) : null}
                            {footer ? (
                                <CardFooter
                                    className="flex-col gap-2"
                                    data-happy-desktop-ui="setup-page-footer"
                                >
                                    {action ? (
                                        action.busy && action.progress ? (
                                            <SetupProgress
                                                label={action.label}
                                                progress={action.progress}
                                            />
                                        ) : (
                                            <Button
                                                autoFocus={action.autoFocus}
                                                className="w-full"
                                                disabled={action.disabled || action.busy}
                                                onClick={action.onSelect}
                                                size="lg"
                                            >
                                                {action.busy ? (
                                                    <Spinner data-icon="inline-start" />
                                                ) : null}
                                                {action.label}
                                            </Button>
                                        )
                                    ) : null}
                                    {props.secondary ? (
                                        <Button
                                            className="w-full"
                                            disabled={props.secondary.disabled}
                                            onClick={props.secondary.onSelect}
                                            size="lg"
                                            variant="ghost"
                                        >
                                            {props.secondary.label}
                                        </Button>
                                    ) : null}
                                </CardFooter>
                            ) : null}
                        </Card>
                        {props.footnote && !props.secondary ? (
                            <p
                                className="px-6 text-center text-sm text-muted-foreground"
                                data-happy-desktop-ui="setup-page-footnote"
                            >
                                {props.footnote}
                            </p>
                        ) : null}
                    </div>
                </div>
            </div>
            {props.steps ? (
                <div
                    className={cn(
                        "absolute inset-x-0 top-0 z-10 flex justify-center pt-[calc(var(--happy-window-controls-height)+16px)] pb-2",
                        props.identity ? "px-17" : "px-8",
                    )}
                    data-happy-desktop-ui="setup-page-steps"
                >
                    {props.steps}
                </div>
            ) : null}
            {props.help ? (
                <div
                    className="absolute right-6 bottom-6 z-10"
                    data-happy-desktop-ui="setup-page-help"
                >
                    {props.help}
                </div>
            ) : null}
            {props.identity ? (
                <div
                    className="absolute top-[calc(var(--happy-window-controls-height)+8px)] left-3.5 z-10 flex"
                    data-happy-desktop-ui="setup-page-identity"
                >
                    {props.identity}
                </div>
            ) : null}
        </div>
    );
}

/** The card's live line: a bar when the work has a length, a quiet line otherwise. */
function SetupStatus(props: { readonly status: SetupPageStatus }) {
    const { status } = props;
    if (status.progress) return <SetupProgress label={status.label} progress={status.progress} />;
    return (
        <p
            className="flex items-center gap-2 text-sm text-muted-foreground"
            data-happy-desktop-ui="setup-page-status"
            role="status"
        >
            {status.busy ? <Spinner aria-hidden="true" /> : null}
            <span>{status.label}</span>
        </p>
    );
}

/**
 * A download's progress, as the stock Progress with its label: the share that
 * has arrived and both sizes once bytes are counted, and a spinner beside the
 * label while nothing is measured yet — before the first byte and while what
 * arrived is checked — so an empty bar never reads as a stalled one.
 */
export interface SetupProgressProps {
    readonly label: string;
    readonly progress: SetupPageProgress;
    /** Kept for callers that drew the bar on a dark backdrop; the stock bar has one look. */
    readonly tone?: "default" | "inverse";
}

export function SetupProgress(props: SetupProgressProps) {
    const measured = props.progress.kind === "measured" ? props.progress : undefined;
    const fraction = measured ? Math.min(1, Math.max(0, measured.fraction)) : 0;
    return (
        <Progress
            aria-label={props.label}
            className="w-full"
            data-happy-desktop-ui="setup-page-progress"
            data-state={props.progress.kind}
            // Absent while nothing is measured, which is what tells a screen
            // reader this is indeterminate rather than stalled at zero.
            value={measured ? Math.round(fraction * 100) : null}
        >
            <ProgressLabel>{props.label}</ProgressLabel>
            {measured === undefined ? (
                <Spinner aria-hidden="true" className="ml-auto" />
            ) : measured.detail === undefined ? (
                <ProgressValue />
            ) : (
                <ProgressValue>{() => measured.detail}</ProgressValue>
            )}
        </Progress>
    );
}
