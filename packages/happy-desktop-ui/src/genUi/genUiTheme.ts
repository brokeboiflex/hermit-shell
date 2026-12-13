import type { GenUiMarker, GenUiPlotColor, GenUiTone } from "./genUiRender";

type GenUiMarkerStatus = GenUiMarker["status"];

/*
 * Gen UI tones, colour names and chart series come from the active shadcn
 * theme tokens (`shadcn.css` and `src/themes/*.css`), so every Gen UI surface
 * automatically adapts to light, dark, midnight, t3-chat, and any other
 * palette without raw hex values.
 */

type Swatch = { readonly ink: string; readonly text: string; readonly fill: string };

const SWATCHES: Readonly<Record<GenUiTone, Swatch>> = {
    neutral: { ink: "var(--foreground)", text: "var(--muted-foreground)", fill: "var(--muted)" },
    accent: { ink: "var(--primary)", text: "var(--primary)", fill: "var(--accent)" },
    success: { ink: "var(--chart-2)", text: "var(--chart-2)", fill: "var(--muted)" },
    warning: { ink: "var(--chart-4)", text: "var(--chart-4)", fill: "var(--muted)" },
    danger: { ink: "var(--destructive)", text: "var(--destructive)", fill: "var(--muted)" },
    muted: {
        ink: "var(--muted-foreground)",
        text: "var(--muted-foreground)",
        fill: "var(--muted)",
    },
    red: { ink: "var(--destructive)", text: "var(--destructive)", fill: "var(--muted)" },
    orange: { ink: "var(--chart-4)", text: "var(--chart-4)", fill: "var(--muted)" },
    yellow: { ink: "var(--chart-5)", text: "var(--chart-5)", fill: "var(--muted)" },
    green: { ink: "var(--chart-2)", text: "var(--chart-2)", fill: "var(--muted)" },
    teal: { ink: "var(--chart-2)", text: "var(--chart-2)", fill: "var(--muted)" },
    cyan: { ink: "var(--chart-1)", text: "var(--chart-1)", fill: "var(--muted)" },
    blue: { ink: "var(--chart-1)", text: "var(--chart-1)", fill: "var(--muted)" },
    indigo: { ink: "var(--primary)", text: "var(--primary)", fill: "var(--accent)" },
    purple: { ink: "var(--chart-3)", text: "var(--chart-3)", fill: "var(--muted)" },
    pink: { ink: "var(--chart-5)", text: "var(--chart-5)", fill: "var(--muted)" },
    brown: { ink: "var(--chart-4)", text: "var(--chart-4)", fill: "var(--muted)" },
    gray: {
        ink: "var(--muted-foreground)",
        text: "var(--muted-foreground)",
        fill: "var(--muted)",
    },
};

/** The colour that paints a tone's icons, bars, sparklines and markers. */
export function genUiInk(tone: GenUiTone): string {
    return SWATCHES[tone].ink;
}

/** Text in a tone, pill labels included. */
export function genUiText(tone: GenUiTone): string {
    return SWATCHES[tone].text;
}

/** The tone a step marker is painted in, by its status. */
export const genUiMarkerTones: Readonly<Record<GenUiMarkerStatus, GenUiTone>> = {
    done: "success",
    failed: "danger",
    active: "accent",
    pending: "muted",
};

/** The background of a pill or notice in a tone. */
export function genUiFill(tone: GenUiTone): string {
    return SWATCHES[tone].fill;
}

const CHART_PALETTE = [
    "var(--chart-1)",
    "var(--chart-2)",
    "var(--chart-3)",
    "var(--chart-4)",
    "var(--chart-5)",
] as const;

/** How many colours the shadcn chart palette has; colour N wraps past the end. */
export const GEN_UI_PALETTE_SIZE = CHART_PALETTE.length;

/**
 * A plot colour: palette colour N is `var(--chart-1..5)`, `muted` is the
 * muted foreground token, and a colour name resolves through `SWATCHES`.
 */
export function genUiPlotPaint(color: GenUiPlotColor): string {
    if (color === "muted") return "var(--muted-foreground)";
    if (typeof color === "string") return genUiInk(color);
    const size = GEN_UI_PALETTE_SIZE;
    return CHART_PALETTE[(((color - 1) % size) + size) % size] ?? "var(--muted-foreground)";
}

/** Grid lines and tick labels of a plot. */
export const genUiChartGrid = "var(--border)";
export const genUiChartAxis = "var(--muted-foreground)";
