import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { happyLogoBlackUrl } from "./assets";
import { CardDescription, CardTitle } from "./components/ui/card";
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
    type CarouselApi,
} from "./components/ui/carousel";
import { cn } from "./lib/utils";
import { LottieScene, type LottieSceneName } from "./LottieScene";
import { reducedMotionGet, reducedMotionSubscribe } from "./lottie/dotLottieRuntime";

/** What one slide shows above its words. */
export type WelcomeSlideArt =
    | { readonly kind: "logo" }
    | { readonly kind: "scene"; readonly name: LottieSceneName };

export interface WelcomeSlide {
    /** Stable identity for this slide; also the React key. */
    readonly id: string;
    readonly art: WelcomeSlideArt;
    readonly title: string;
    readonly copy: string;
}

/**
 * Which surface the deck is drawn on. `sky` is the brand-scene presentation for
 * a deck over the native grain gradient: appearance-matched words and controls.
 */
export type WelcomeDeckTint = "surface" | "sky";

export interface WelcomeDeckProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    /** Names what the carousel steps through; the deck has no visible heading. */
    readonly label: string;
    /** At least one. The first is shown first. */
    readonly slides: readonly WelcomeSlide[];
    readonly tint?: WelcomeDeckTint;
    /**
     * A press anywhere on the art's square. It is not announced: it is for
     * flows that hide something behind the picture.
     */
    readonly onArtPress?: () => void;
}

/**
 * How long one slide holds before the deck moves on. Fifteen seconds, because
 * five was measured against how long a slogan takes to *see* rather than how
 * long it takes to read one, notice the art, and look back — a reader who is
 * still on a slide when it changes has been interrupted, not paced. It is long
 * enough that the deck is something a reader can sit with, and still short
 * enough that anyone who stays on this screen learns it is a deck.
 */
const ADVANCE_MS = 15000;

/**
 * The art box, in CSS pixels. It is the same square for both slide kinds (the
 * stage's `size-40`): the stage is what keeps a logo slide and a scene slide
 * from putting the words at two different heights.
 */
const ART_SIZE = 160;

/**
 * C-276 WelcomeDeck — big art, a title, a slogan, and the stock Carousel that
 * steps through them. It is what introduces the product on first run; the
 * words are the caller's, the layout and the timing are ours.
 *
 * The words are the stock Carousel, composed as its docs' API example is: a
 * CarouselItem per slide, CarouselPrevious and CarouselNext, and "Slide n of
 * N" under it from the carousel's API. It loops, and its own Left/Right keys
 * step it. The items share one flex row, so the block is as tall as the
 * longest copy and whatever the host puts beneath it never shifts.
 *
 * The art sits in a fixed square stage above the carousel, so a logo slide and
 * a Lottie slide put their titles at exactly the same y, and a scene is
 * remounted by key on every visit, so coming back to a slide plays it again.
 *
 * The deck advances on its own every fifteen seconds and wraps. Any move,
 * whether the clock's or the reader's, restarts the clock, because being
 * yanked off the slide you just asked for is worse than no slideshow at all.
 * A reader who asked for reduced motion never sees it advance by itself: the
 * preference is read from the same store `LottieScene` plays from.
 */
export function WelcomeDeck(props: WelcomeDeckProps) {
    /* The stock Carousel's embla API, handed over through its `setApi`. */
    const [api, setApi] = useState<CarouselApi>();
    /*
     * Which slide is on screen, read from the carousel itself as an external
     * store: nothing here mirrors it.
     */
    const activeIndex = useSyncExternalStore(
        (changed) => {
            if (!api) return () => {};
            api.on("select", changed);
            return () => {
                api.off("select", changed);
            };
        },
        () => api?.selectedScrollSnap() ?? 0,
        () => 0,
    );
    /*
     * Read at render time rather than mirrored into state, because it decides
     * what moves: the effect below reads the same value, so turning the
     * preference on stops the deck without remounting it. The pessimistic
     * server snapshot means nothing advances before the preference can be
     * asked for.
     */
    const reducedMotion = useSyncExternalStore(
        reducedMotionSubscribe,
        reducedMotionGet,
        () => true,
    );
    const count = props.slides.length;
    const active = props.slides[activeIndex < count ? activeIndex : 0];

    /*
     * A timer is a browser resource, not a value a render can derive. It is one
     * timeout per slide rather than a repeating interval, so the effect's own
     * dependencies do the restarting: every move changes `activeIndex`, which
     * tears the pending tick down and starts a full fifteen seconds afresh.
     */
    // eslint-disable-next-line happy-react/no-layout-effect -- the auto-advance clock is a browser timer with no event to hang it on
    useLayoutEffect(() => {
        if (!api || reducedMotion || count < 2) return;
        const timer = globalThis.setTimeout(() => api.scrollNext(), ADVANCE_MS);
        return () => {
            globalThis.clearTimeout(timer);
        };
    }, [api, activeIndex, count, reducedMotion]);

    return (
        <div
            className={cn("flex w-full flex-none flex-col items-center gap-6", props.className)}
            data-happy-desktop-ui="welcome-deck"
            data-testid={props["data-testid"]}
            data-tint={props.tint === "sky" ? "sky" : undefined}
        >
            {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events -- a hidden, pointer-only gesture by design */}
            <div
                className="flex size-40 flex-none items-center justify-center"
                data-happy-desktop-ui="welcome-stage"
                onClick={props.onArtPress}
            >
                {active ? welcomeArt(active) : null}
            </div>

            <Carousel
                aria-label={props.label}
                // As wide as the docs' example, and narrow enough that the
                // Previous and Next buttons beside it stay inside the deck.
                className="w-full max-w-[min(20rem,calc(100%-6rem))]"
                data-happy-desktop-ui="welcome-panels"
                opts={{ loop: true }}
                setApi={setApi}
            >
                <CarouselContent>
                    {props.slides.map((slide, position) => (
                        <CarouselItem
                            data-active={position === activeIndex ? "" : undefined}
                            data-happy-desktop-ui="welcome-panel"
                            key={slide.id}
                        >
                            <div className="flex flex-col items-center gap-2 text-center">
                                <CardTitle>
                                    <h1 data-happy-desktop-ui="welcome-title">{slide.title}</h1>
                                </CardTitle>
                                <CardDescription data-happy-desktop-ui="welcome-copy">
                                    {slide.copy}
                                </CardDescription>
                            </div>
                        </CarouselItem>
                    ))}
                </CarouselContent>
                {count > 1 ? (
                    <>
                        <CarouselPrevious />
                        <CarouselNext />
                    </>
                ) : null}
            </Carousel>
            {count > 1 ? (
                <p
                    className="text-center text-sm text-muted-foreground"
                    data-happy-desktop-ui="welcome-position"
                >
                    Slide {activeIndex + 1} of {count}
                </p>
            ) : null}
        </div>
    );
}

/**
 * The picture above the words. The logo is drawn at full strength rather than
 * the splash screen's muted mark: this screen *is* the brand moment, where that
 * one means "still waking up". A scene keeps its `on-appear` default so it plays
 * once as its slide arrives — the deck remounts it by key on every visit, which
 * is what makes coming back to a slide show the animation again instead of a
 * held final frame.
 */
function welcomeArt(slide: WelcomeSlide) {
    if (slide.art.kind === "logo")
        return (
            <img
                alt=""
                aria-hidden="true"
                className="happy-brand-logo size-30 object-contain [content:var(--happy-brand-logo-source)]"
                data-happy-desktop-ui="welcome-mark"
                src={happyLogoBlackUrl}
            />
        );
    return (
        <LottieScene
            key={slide.id}
            name={slide.art.name}
            replayLabel={`Play the ${slide.title} animation again`}
            size={ART_SIZE}
        />
    );
}
