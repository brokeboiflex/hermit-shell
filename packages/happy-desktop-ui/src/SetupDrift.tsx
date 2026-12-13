import { useState, useSyncExternalStore } from "react";
import { reducedMotionGet, reducedMotionSubscribe } from "./lottie/dotLottieRuntime";
import { LottieScene, type LottieSceneName } from "./LottieScene";

export interface SetupDriftProps {
    /** The scenes to scatter, half down each side of the window. */
    readonly scenes: readonly LottieSceneName[];
}

interface DriftPlacement {
    readonly name: LottieSceneName;
    readonly x: string;
    readonly y: string;
    readonly dx: number;
    readonly dy: number;
    readonly delayMs: number;
    readonly durationMs: number;
    readonly size: number;
}

/** A uniform number in [min, max). */
function between(min: number, max: number): number {
    return min + Math.random() * (max - min);
}

/**
 * Every scene gets its own band of height on its side, so two never land on
 * each other, and somewhere random inside it: the side strips stay clear of
 * the centred column at any window width.
 */
function driftPlace(scenes: readonly LottieSceneName[]): DriftPlacement[] {
    const left = Math.ceil(scenes.length / 2);
    return scenes.map((name, index) => {
        const onLeft = index < left;
        const slot = onLeft ? index : index - left;
        const slots = onLeft ? left : scenes.length - left;
        const band = 66 / slots;
        return {
            name,
            x: `${between(onLeft ? 5 : 81, onLeft ? 19 : 95).toFixed(1)}%`,
            y: `${(14 + band * slot + between(0.2, 0.8) * band).toFixed(1)}%`,
            dx: Math.round(between(-36, 36)),
            dy: Math.round(between(-48, 48)),
            delayMs: Math.round(between(200, 2400)),
            durationMs: Math.round(between(16_000, 28_000)),
            size: Math.round(between(64, 104)),
        };
    });
}

function driftAnimate(element: HTMLSpanElement, placement: DriftPlacement): () => void {
    const fadeIn = element.animate([{ opacity: 0 }, { opacity: 0.9 }], {
        delay: placement.delayMs,
        duration: 1600,
        easing: "ease-out",
        fill: "forwards",
    });
    const wander = element.animate(
        [
            { translate: "-50% -50%" },
            { translate: `calc(-50% + ${placement.dx}px) calc(-50% + ${placement.dy}px)` },
        ],
        {
            delay: placement.delayMs,
            direction: "alternate",
            duration: placement.durationMs,
            easing: "ease-in-out",
            iterations: Number.POSITIVE_INFINITY,
        },
    );
    return () => {
        fadeIn.cancel();
        wander.cancel();
    };
}

/**
 * Ambient scenes down both sides of a setup page: each one fades in after its
 * own short wait and then wanders slowly back and forth, looping as it goes.
 * Pure decoration behind the page, so it is hidden from assistive technology,
 * never takes a pointer or focus, and holds still under reduced motion.
 *
 * Placement is drawn once per mount; a page that stays up keeps its layout.
 */
export function SetupDrift(props: SetupDriftProps) {
    const [placements] = useState(() => driftPlace(props.scenes));
    const reducedMotion = useSyncExternalStore(
        reducedMotionSubscribe,
        reducedMotionGet,
        () => true,
    );
    return (
        <div
            aria-hidden
            /* A narrow window has no sides to spare beside the centred column. */
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden @max-[900px]:hidden"
            data-happy-desktop-ui="setup-drift"
            inert
        >
            {placements.map((placement) => (
                <span
                    className="absolute"
                    key={placement.name}
                    ref={(element) => {
                        if (!element || reducedMotion) return;
                        return driftAnimate(element, placement);
                    }}
                    style={{
                        height: placement.size,
                        left: placement.x,
                        opacity: reducedMotion ? 0.9 : 0,
                        top: placement.y,
                        translate: "-50% -50%",
                        width: placement.size,
                    }}
                >
                    <LottieScene loop name={placement.name} replayLabel="" size={placement.size} />
                </span>
            ))}
        </div>
    );
}
