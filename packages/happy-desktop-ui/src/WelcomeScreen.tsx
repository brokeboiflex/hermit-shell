import { partitionComponentProps } from "./componentProps";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { type CSSProperties, type ReactNode } from "react";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "./components/ui/card";
import { cn } from "./lib/utils";
import { NightSkyShader, type NightSkyShaderMotion } from "./NightSkyShader";
import { OnboardingSky } from "./OnboardingSky";
import { ScrollArea } from "./Scrollbar";
import { WelcomeDeck, type WelcomeSlide } from "./WelcomeDeck";
/*
 * The same triple the settings surface offers, deliberately reused rather than
 * respelled here: an appearance chosen on this screen and one chosen in Settings
 * are the same window setting, and two declarations of it would eventually
 * disagree about what the third option is called.
 */
import type { HappyAgentAppearanceChoice } from "./pages/settings/HappyAgentGeneralSettings";
import { WindowDragRegion } from "./TitleBar";

export type WelcomeScreenBackdrop =
    | {
          readonly kind: "night-sky";
          /** `still` is the deterministic Blueprint and reduced-motion presentation. */
          readonly motion?: NightSkyShaderMotion;
      }
    /** Native iOS/Android grain gradient, with the matching light/dark palette. */
    | { readonly kind: "sky" };

export interface WelcomeScreenProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    /** At least one. The first is shown first. */
    readonly slides: readonly WelcomeSlide[];
    /** Primary action label. Defaults to "Go Happy". */
    readonly actionLabel?: string;
    readonly actionDisabled?: boolean;
    /** The primary action takes focus with the screen, so Enter answers it. */
    readonly actionAutoFocus?: boolean;
    /** Optional decorative scenery behind the welcome deck. */
    readonly backdrop?: WelcomeScreenBackdrop;
    /** Ambient pictures between the backdrop and the deck, never information. */
    readonly decoration?: ReactNode;
    onAction(): void;
    /** A quieter second way in, under the primary action. */
    readonly secondaryAction?: {
        readonly label: string;
        readonly disabled?: boolean;
        onAction(): void;
    };
    /** Between the deck and the actions, for what a flow reveals there. */
    readonly children?: ReactNode;
    /** A hidden, pointer-only press on the deck's art. */
    readonly onArtPress?: () => void;
    /** Which appearance this window is on. */
    readonly appearance: HappyAgentAppearanceChoice;
    /** Omit to leave out the corner switcher, on a screen inside the app. */
    onAppearanceChange?(appearance: HappyAgentAppearanceChoice): void;
}

/**
 * The appearance cycle, and what the one button that drives it is called.
 *
 * A single control has to say two things a segmented group says by showing
 * them: which appearance the window is on, and which one pressing it produces.
 * A reader who cannot see the glyph gets both from the name; a reader who can
 * still gets the promise of what happens next, which "Theme" never gave them.
 */
const APPEARANCE_CYCLE: Record<
    HappyAgentAppearanceChoice,
    { readonly next: HappyAgentAppearanceChoice; readonly label: string }
> = {
    system: { next: "light", label: "Appearance follows the system. Switch to light." },
    light: { next: "dark", label: "Appearance is light. Switch to dark." },
    dark: { next: "system", label: "Appearance is dark. Switch to following the system." },
};

/**
 * C-250 WelcomeScreen — the first thing a new reader sees, as the login block
 * draws a sign-in: one stock Card centred on the scenery, its header the deck
 * (big art, a title, a slogan, a row of dots) and its footer the single button
 * that leaves, with a quieter second way under it.
 *
 * The deck itself is C-276 WelcomeDeck, which owns the slides, their timing, and
 * the promise that nothing under the reader's pointer moves while it advances.
 * This screen is what that deck is standing in: the window it fills, the scenery
 * behind it, and the one button that leaves.
 *
 * It fills the window of an Electron app that draws no native title bar, so it
 * owns the drag lane across its own top 56px the way every other full-window
 * state does. The lane is an absolutely positioned overlay outside the flex
 * flow: the centred column is laid out as if it were not there, and it stays
 * pinned to the window's top edge rather than scrolling away with the content
 * at the minimum window height.
 *
 * The optional backdrop is also outside that flow: either one full-window
 * decorative WebGL canvas or the appearance-matched grain gradient, below every
 * control. Both are quietest behind the central copy, so the chosen light or
 * dark appearance remains authoritative.
 *
 * The appearance switcher in the opposite corner is out of that flow for the
 * same reason and one more: it exists on a screen whose whole argument is that
 * nothing moves under the pointer, so it must not be able to take a pixel from
 * the column no matter which of the three glyphs it is showing. It is the
 * bottom-right corner precisely because the drag lane owns the top, and the two
 * can never contend for the same 56px.
 *
 * Props only: the words are the app's, the layout and the timing are ours.
 */
export function WelcomeScreen(props: WelcomeScreenProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "slides",
        "actionLabel",
        "actionDisabled",
        "actionAutoFocus",
        "backdrop",
        "decoration",
        "onAction",
        "secondaryAction",
        "children",
        "onArtPress",
        "appearance",
        "onAppearanceChange",
    ]);
    return (
        <div
            className={cn(
                "relative flex size-full flex-col overflow-hidden bg-background text-foreground",
                local.className,
            )}
            data-happy-desktop-ui="welcome-screen"
            data-appearance={local.appearance}
            data-backdrop={local.backdrop?.kind}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            {/* The window has no native title bar behind this screen, so the
                screen itself has to provide somewhere to pick the window up. */}
            <WindowDragRegion />
            {local.backdrop?.kind === "night-sky" ? (
                <NightSkyShader className="absolute inset-0" motion={local.backdrop.motion} />
            ) : null}
            {/* Decorative native scenery stays beneath the card. */}
            {local.backdrop?.kind === "sky" ? (
                <OnboardingSky appearance={local.appearance} />
            ) : null}
            {local.decoration}
            <ScrollArea
                className="relative min-h-0 flex-1"
                data-happy-desktop-ui="welcome-view"
                viewportClassName="flex flex-col"
            >
                <div
                    className="flex flex-[1_0_auto] flex-col items-center px-6 py-16"
                    data-happy-desktop-ui="welcome-body"
                >
                    <div className="my-auto flex w-full max-w-sm flex-col">
                        <Card>
                            <CardHeader>
                                <WelcomeDeck
                                    label="Welcome slides"
                                    onArtPress={local.onArtPress}
                                    slides={local.slides}
                                    tint={local.backdrop?.kind === "sky" ? "sky" : "surface"}
                                />
                            </CardHeader>
                            {local.children === undefined ? null : (
                                <CardContent>{local.children}</CardContent>
                            )}
                            <CardFooter className="flex-col gap-2">
                                <Button
                                    // A screen that asks one thing starts the keyboard there.
                                    autoFocus={local.actionAutoFocus}
                                    className="w-full"
                                    disabled={local.actionDisabled}
                                    onClick={local.onAction}
                                    size="lg"
                                >
                                    {local.actionLabel ?? "Go Hermit"}
                                </Button>
                                {local.secondaryAction ? (
                                    <Button
                                        className="w-full"
                                        disabled={local.secondaryAction.disabled}
                                        onClick={local.secondaryAction.onAction}
                                        variant="ghost"
                                    >
                                        {local.secondaryAction.label}
                                    </Button>
                                ) : null}
                            </CardFooter>
                        </Card>
                    </div>
                </div>
            </ScrollArea>

            {/* A corner of the window rather than the last item of the column:
                it stays in that corner while a short window scrolls. */}
            {local.onAppearanceChange ? (
                <Button
                    aria-label={APPEARANCE_CYCLE[local.appearance].label}
                    className="absolute right-6 bottom-6 z-10"
                    data-appearance={local.appearance}
                    onClick={() =>
                        local.onAppearanceChange?.(APPEARANCE_CYCLE[local.appearance].next)
                    }
                    size="icon-sm"
                    variant="ghost"
                >
                    {appearanceGlyph(local.appearance)}
                </Button>
            ) : null}
        </div>
    );
}

/**
 * The glyph for the appearance the window is on now — the state, not the
 * destination: the button's own name already says where pressing it goes, and a
 * glyph showing the next state would contradict the name beside it.
 *
 * The three are the lucide Sun, Moon and Monitor glyphs Settings' Mode toggle
 * shows for Light, Dark and System, so the corner and Settings name each mode
 * with the same mark.
 */
function appearanceGlyph(appearance: HappyAgentAppearanceChoice) {
    if (appearance === "light") return <SunIcon />;
    if (appearance === "dark") return <MoonIcon />;
    return <MonitorIcon />;
}
