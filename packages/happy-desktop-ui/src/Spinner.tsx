import { Spinner as ShadcnSpinner } from "./components/ui/spinner";

/**
 * The names of the terminal ASCII loaders Spinner used to draw. Every one now
 * draws shadcn's stock Spinner; the names stay only so existing callers and
 * `SPINNER_FRAMES` keep compiling until they are removed.
 */
export type SpinnerVariant =
    | "braille-2"
    | "braille-9"
    | "braille-10"
    | "braille-11"
    | "braille-13"
    | "braille-sand"
    | "line"
    | "arc"
    | "circle"
    | "blocks"
    | "bar"
    | "bounce"
    | "dots"
    | "toggle"
    | "pulse"
    | "grow-vertical"
    | "grow-horizontal"
    | "triangle"
    | "quadrant"
    | "box-bounce"
    | "hamburger"
    | "noise"
    | "arrow";

/** @deprecated The stock Spinner inherits the surrounding ink; a tone no longer changes it. */
export type SpinnerTone = "default" | "muted" | "accent" | "inverse";

/** Every variant name, in the order the blueprint used to present them. */
export const SPINNER_VARIANTS: readonly SpinnerVariant[] = [
    "braille-2",
    "braille-9",
    "braille-10",
    "braille-11",
    "braille-13",
    "braille-sand",
    "line",
    "arc",
    "circle",
    "blocks",
    "bar",
    "bounce",
    "dots",
    "toggle",
    "pulse",
    "grow-vertical",
    "grow-horizontal",
    "triangle",
    "quadrant",
    "box-bounce",
    "hamburger",
    "noise",
    "arrow",
];

/** @deprecated How many parked positions each old loader had; the stock Spinner never parks. */
export const SPINNER_FRAMES: Record<SpinnerVariant, number> = {
    "braille-2": 8,
    "braille-9": 8,
    "braille-10": 7,
    "braille-11": 8,
    "braille-13": 8,
    "braille-sand": 35,
    line: 4,
    arc: 4,
    circle: 4,
    blocks: 4,
    bar: 8,
    bounce: 10,
    dots: 4,
    toggle: 2,
    pulse: 4,
    "grow-vertical": 6,
    "grow-horizontal": 7,
    triangle: 4,
    quadrant: 4,
    "box-bounce": 4,
    hamburger: 3,
    noise: 3,
    arrow: 8,
};

export type SpinnerProps = {
    /** Layout placement only (margin, alignment, position). */
    className?: string;
    /** @deprecated Ignored: the stock Spinner always turns. */
    frame?: number;
    /** Accessible name; the spinner is a live `status` region. */
    label?: string;
    /** @deprecated Ignored: the stock Spinner is `size-4`, or the size its shadcn parent gives it. */
    size?: number;
    /** @deprecated Ignored: the stock Spinner inherits the surrounding ink. */
    tone?: SpinnerTone;
    /** @deprecated Ignored: every variant draws the stock Spinner. */
    variant?: SpinnerVariant;
};

/**
 * Spinner — shadcn/ui's stock Spinner (Lucide's `Loader2Icon`, `size-4`,
 * `animate-spin`, `role="status"`), unchanged. Only its accessible name and a
 * layout className pass through.
 */
export function Spinner(props: SpinnerProps) {
    return (
        <ShadcnSpinner
            aria-label={props.label ?? "Loading"}
            className={props.className}
            data-happy-desktop-ui="spinner"
        />
    );
}
