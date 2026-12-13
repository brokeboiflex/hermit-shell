import { useContext, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { cn } from "./lib/utils";
import { ThemeAppearanceContext, type ThemeMode } from "./ThemeScope";
import { reducedMotionGet, reducedMotionSubscribe } from "./lottie/dotLottieRuntime";
import { onboardingGrainRenderer } from "./onboardingGrainRenderer";

const systemDarkGet = () => window.matchMedia("(prefers-color-scheme: dark)").matches;
const systemDarkSubscribe = (listener: () => void) => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
};

interface WindowControlsOverlay extends EventTarget {
    readonly visible: boolean;
    getTitlebarAreaRect(): DOMRect;
}

const windowControlsOverlay = () =>
    (navigator as Navigator & { windowControlsOverlay?: WindowControlsOverlay })
        .windowControlsOverlay;

/**
 * Whether the window's caption buttons are drawn over its top-right corner, as
 * Windows draws them. The overlay's title-bar area is the window minus those
 * buttons, so they sit at whichever end it leaves the wider gap. macOS and
 * Linux report no visible overlay here.
 */
const captionTrailingGet = () => {
    const overlay = windowControlsOverlay();
    if (overlay?.visible !== true) return false;
    const area = overlay.getTitlebarAreaRect();
    return window.innerWidth - area.right > area.left;
};
const captionTrailingSubscribe = (listener: () => void) => {
    const overlay = windowControlsOverlay();
    overlay?.addEventListener("geometrychange", listener);
    return () => overlay?.removeEventListener("geometrychange", listener);
};

interface OnboardingSkyProps {
    readonly appearance: ThemeMode;
    readonly className?: string;
}

/**
 * The native iOS/Android Grain Gradient behind first-run onboarding.
 * Its palette and procedural grain match native, with corner fields at 70% of
 * native's inward reach. It moves at a third of native's speed, and not at all
 * without GPU acceleration.
 * Where the caption buttons sit top-right, the gradient is mirrored so its
 * dense corners are top-left and bottom-right, clear of them.
 * The CSS corner glows remain underneath if WebGL is unavailable or lost.
 */
export function OnboardingSky(props: OnboardingSkyProps) {
    const scopeAppearance = useContext(ThemeAppearanceContext);
    const requestedAppearance = scopeAppearance ?? props.appearance;
    const systemDark = useSyncExternalStore(systemDarkSubscribe, systemDarkGet, () => false);
    const appearance =
        requestedAppearance === "system" ? (systemDark ? "dark" : "light") : requestedAppearance;
    const reducedMotion = useSyncExternalStore(
        reducedMotionSubscribe,
        reducedMotionGet,
        () => true,
    );
    const captionTrailing = useSyncExternalStore(
        captionTrailingSubscribe,
        captionTrailingGet,
        () => false,
    );
    const canvas = useRef<HTMLCanvasElement>(null);
    // Appearance changes update the palette without rewinding the native motion.
    const clock = useRef({ seconds: 0 });
    // eslint-disable-next-line happy-react/no-layout-effect -- The committed canvas owns a WebGL program, observers and animation clock, all released together.
    useLayoutEffect(() => {
        if (canvas.current === null) return;
        return onboardingGrainRenderer(canvas.current, !reducedMotion, clock.current);
    }, [appearance, reducedMotion]);
    return (
        <div
            aria-hidden="true"
            /* Shared native scenery stays outside layout and underneath every control,
               with corner glows matching the shader's 70% inward reach and a calm veil
               under the centre column and step bar. Mirrored as one picture when
               Windows caption buttons occupy top-right. */
            className={cn(
                "happy-onboarding-sky pointer-events-none absolute inset-0 z-0 overflow-hidden bg-(--onboarding-grain-back) bg-[radial-gradient(circle_at_100%_24.5%,color-mix(in_srgb,var(--onboarding-grain-3)_70%,transparent),transparent_52.5%),radial-gradient(circle_at_0%_72%,color-mix(in_srgb,var(--onboarding-grain-2)_70%,transparent),transparent_52.5%),radial-gradient(circle_at_100%_0%,color-mix(in_srgb,var(--onboarding-grain-1)_70%,transparent),transparent_52.5%),radial-gradient(circle_at_0%_100%,color-mix(in_srgb,var(--onboarding-grain-0)_70%,transparent),transparent_52.5%)] data-mirrored:-scale-x-100 after:pointer-events-none after:absolute after:inset-0 after:bg-[radial-gradient(ellipse_44%_52%_at_50%_52%,color-mix(in_srgb,var(--onboarding-grain-back)_72%,transparent),color-mix(in_srgb,var(--onboarding-grain-back)_40%,transparent)_60%,transparent),linear-gradient(to_bottom,color-mix(in_srgb,var(--onboarding-grain-back)_56%,transparent),transparent_128px)] after:content-['']",
                props.className,
            )}
            data-appearance={appearance}
            data-happy-desktop-ui="onboarding-sky"
            data-mirrored={captionTrailing ? "" : undefined}
        >
            <canvas
                ref={canvas}
                className="block size-full"
                data-motion={reducedMotion ? "still" : "full"}
            />
        </div>
    );
}
