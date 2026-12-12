import { AppleIcon, MonitorSmartphoneIcon, PlayIcon } from "lucide-react";
import { create } from "qrcode";
import { cn } from "./lib/utils";

/**
 * What sits in the cleared centre of a symbol: the store a download code leads
 * to, or the two devices a pairing code links.
 */
export type QRCodeMark = "app-store" | "google-play" | "link";

export interface QRCodeProps {
    readonly className?: string;
    /** Opaque payload encoded into the symbol. */
    readonly data: string;
    readonly label?: string;
    /** Clears the centre of the symbol and names where the code leads. */
    readonly mark?: QRCodeMark;
    readonly size?: number;
    readonly "data-testid"?: string;
}

/** The quiet zone, in modules, on every side. */
const QUIET_ZONE = 4;
/** Modules kept clear between the mark and the nearest module. */
const MARK_MARGIN = 1.5;
/**
 * Each mark's box as a share of the whole symbol, quiet zone included, so the
 * cleared area is the same number of modules at every display size and the
 * mark scales with the code. Measured from the approved artwork: the store
 * marks at a 176px code, the pairing mark at a 136px one.
 */
const MARK_BOX: Record<QRCodeMark, { readonly width: number; readonly height: number }> = {
    "app-store": { width: 55 / 176, height: 42 / 176 },
    "google-play": { width: 60 / 176, height: 46 / 176 },
    link: { width: 36 / 136, height: 36 / 136 },
};

/** The odd module count nearest to `value`, so a cleared run centres on the middle module. */
function oddModules(value: number): number {
    return Math.max(1, Math.round((value - 1) / 2) * 2 + 1);
}

/** A rounded square path in module units, for the finder patterns. */
function roundedSquare(x: number, y: number, size: number, radius: number): string {
    const side = size - 2 * radius;
    return (
        `M${String(x + radius)} ${String(y)}h${String(side)}` +
        `a${String(radius)} ${String(radius)} 0 0 1 ${String(radius)} ${String(radius)}v${String(side)}` +
        `a${String(radius)} ${String(radius)} 0 0 1 ${String(-radius)} ${String(radius)}h${String(-side)}` +
        `a${String(radius)} ${String(radius)} 0 0 1 ${String(-radius)} ${String(-radius)}v${String(-side)}` +
        `a${String(radius)} ${String(radius)} 0 0 1 ${String(radius)} ${String(-radius)}z`
    );
}

interface QRCodeGeometry {
    /** Modules plus quiet zone on one side, the viewBox edge. */
    readonly cells: number;
    /** Every dark data module, as square horizontal runs. */
    readonly modules: string;
    /** The three finder patterns: rounded ring and rounded centre, even-odd. */
    readonly finders: string;
}

/**
 * The symbol at error correction H, with the mark's area truly cleared rather
 * than painted over: no module is drawn under the mark or its margin, and H's
 * redundancy carries what was removed.
 */
function qrCodeGeometry(data: string, mark: QRCodeMark | undefined): QRCodeGeometry {
    const qr = create(data, { errorCorrectionLevel: "H" });
    const count = qr.modules.size;
    const cells = count + QUIET_ZONE * 2;
    const middle = (count - 1) / 2;
    const box = mark ? MARK_BOX[mark] : undefined;
    const clearColumns = box ? oddModules(box.width * cells + MARK_MARGIN * 2) : 0;
    const clearRows = box ? oddModules(box.height * cells + MARK_MARGIN * 2) : 0;
    const finder = (row: number, column: number) =>
        (row < 7 && column < 7) ||
        (row < 7 && column >= count - 7) ||
        (row >= count - 7 && column < 7);
    const cleared = (row: number, column: number) =>
        Math.abs(column - middle) <= (clearColumns - 1) / 2 &&
        Math.abs(row - middle) <= (clearRows - 1) / 2;
    const dark = (row: number, column: number) =>
        Boolean(qr.modules.get(row, column)) && !finder(row, column) && !cleared(row, column);

    let modules = "";
    for (let row = 0; row < count; row += 1) {
        let column = 0;
        while (column < count) {
            if (!dark(row, column)) {
                column += 1;
                continue;
            }
            const start = column;
            while (column < count && dark(row, column)) column += 1;
            const run = column - start;
            modules += `M${String(start + QUIET_ZONE)} ${String(row + QUIET_ZONE)}h${String(run)}v1h${String(-run)}z`;
        }
    }

    const finders = [
        [QUIET_ZONE, QUIET_ZONE],
        [QUIET_ZONE + count - 7, QUIET_ZONE],
        [QUIET_ZONE, QUIET_ZONE + count - 7],
    ]
        .map(
            ([x = 0, y = 0]) =>
                roundedSquare(x, y, 7, 2.5) +
                roundedSquare(x + 1, y + 1, 5, 1.5) +
                roundedSquare(x + 2, y + 2, 3, 0.75),
        )
        .join("");
    return { cells, finders, modules };
}

/**
 * A crisp QR symbol: square data modules, rounded finder eyes, a four-module
 * quiet zone, and error correction H.
 *
 * Data modules render with crisp edges so a dense payload stays sharp and
 * scannable at every display scale; only the finder curves are smoothed. A
 * mark sits straight on the paper in the cleared centre, in grey so a camera
 * and a reader never mistake it for modules. It is sized against the code's
 * own box, so a layout that shrinks the code to fit a short window shrinks the
 * mark with it.
 */
export function QRCode(props: QRCodeProps) {
    const size = props.size ?? 160;
    const geometry = qrCodeGeometry(props.data, props.mark);
    const viewBox = `0 0 ${String(geometry.cells)} ${String(geometry.cells)}`;
    return (
        <div
            aria-label={props.label ?? "QR code"}
            // A QR symbol is dark modules on white paper in every appearance, so
            // the tile paints the paper and ink tokens rather than a card. The
            // paper's own padding sits on top of the symbol's four-module quiet
            // zone, so a dense code's finder eyes clear the rounded corners.
            // `happy-qr-code` stays as the hook the pairing layouts size it by.
            className={cn(
                "happy-qr-code relative box-border block max-w-full flex-none overflow-hidden rounded-xl bg-(--page-canvas) p-2.5 text-(--qr-code-ink) shadow-lg @container-size",
                props.className,
            )}
            data-happy-desktop-ui="qr-code"
            data-testid={props["data-testid"]}
            role="img"
            // `size` is the default box. A layout that has to fit a short window
            // may shrink the box through the property.
            style={{
                height: `var(--happy-qr-code-size, ${String(size)}px)`,
                width: `var(--happy-qr-code-size, ${String(size)}px)`,
            }}
        >
            <svg aria-hidden className="block size-full fill-current" viewBox={viewBox}>
                <path d={geometry.modules} shapeRendering="crispEdges" />
                <path d={geometry.finders} fillRule="evenodd" />
            </svg>
            {props.mark ? <QRCodeMarkView mark={props.mark} /> : null}
        </div>
    );
}

/*
 * The mark, centred in the cleared modules. Every length is a share of the
 * code's width, drawn to the 176px reference (`--unit`), so the mark keeps the
 * approved proportions at any size the layout gives the code. Text is trimmed
 * to its cap height and baseline, so the gaps are the visible gaps between
 * glyph, name and action, and the stack centres on its ink. The grey is the
 * same in both appearances, far enough from the modules that a camera never
 * takes it for one.
 */
const markClassName =
    "pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-(--qr-code-mark) whitespace-nowrap select-none [--unit:calc(100cqw/176)]";
const markTextClassName = "block leading-none [text-box:trim-both_cap_alphabetic]";

function QRCodeMarkView(props: { readonly mark: QRCodeMark }) {
    if (props.mark === "link")
        return (
            <span aria-hidden className={markClassName} data-mark="link">
                {/* 22px on a 136px pairing code. */}
                <MonitorSmartphoneIcon
                    className="block size-[calc(22/136*100cqw)]"
                    strokeWidth={(1.4 * 24) / 22}
                />
            </span>
        );
    // lucide draws no store logos, so each store is a plain glyph over its name.
    const Glyph = props.mark === "app-store" ? AppleIcon : PlayIcon;
    return (
        <span aria-hidden className={markClassName} data-mark={props.mark}>
            <Glyph className="block size-[calc(16*var(--unit))]" />
            <span
                className={cn(
                    markTextClassName,
                    "mt-[calc(4*var(--unit))] text-[length:calc(9.5*var(--unit))] font-semibold tracking-[-0.005em]",
                )}
            >
                {props.mark === "app-store" ? "App Store" : "Google Play"}
            </span>
            <span
                className={cn(
                    markTextClassName,
                    "mt-[calc(3.5*var(--unit))] text-[length:calc(8*var(--unit))] font-medium",
                )}
            >
                Download
            </span>
        </span>
    );
}
