import { useState, type ReactNode } from "react";
import { Button } from "../../src/components/ui/button";
import { Lightbox } from "../../src/Lightbox";
import { ComponentPage, Specimen } from "../kit";
import { videoClipWide } from "./videoClips";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-046";

/** A trigger that opens one state of the lightbox, as shadcn's own examples do. */
function LightboxTrigger(props: { label: string; children: (close: () => void) => ReactNode }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)} variant="outline">
                {props.label}
            </Button>
            {open ? props.children(() => setOpen(false)) : null}
        </>
    );
}

/* Screenshot-safe inline artwork: a deterministic SVG data-URI photo so the
 * blueprint never loads a network asset. */
function demoImage(width: number, height: number, from: string, to: string): string {
    const svg =
        `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'>` +
        `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>` +
        `<stop offset='0' stop-color='${from}'/><stop offset='1' stop-color='${to}'/>` +
        `</linearGradient></defs><rect width='100%' height='100%' fill='url(#g)'/>` +
        `<circle cx='${width * 0.7}' cy='${height * 0.35}' r='${height * 0.18}' fill='rgba(255,255,255,0.22)'/>` +
        `</svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/* The specimen's actions stand in for the app's clipboard and save: one lands
 * after a short wait so the pending spinner is visible, the other refuses. */
function settleAfter(ms: number, outcome: "resolve" | "reject"): Promise<void> {
    return new Promise((resolve, reject) =>
        setTimeout(() => (outcome === "resolve" ? resolve() : reject(new Error("Refused"))), ms),
    );
}

export function LightboxPage() {
    const [imageIndex, setImageIndex] = useState(0);
    const images = [
        { url: demoImage(480, 360, "#f59e0b", "#ef4444"), detail: "480 × 360" },
        { url: demoImage(320, 1200, "#60a5fa", "#34d399"), detail: "320 × 1200" },
        { url: demoImage(640, 400, "#8b7cf7", "#f472b6"), detail: "640 × 400" },
        { url: demoImage(512, 512, "#34d399", "#60a5fa"), detail: "512 × 512" },
        { url: demoImage(800, 440, "#ef4444", "#8b7cf7"), detail: "800 × 440" },
    ];
    const image = images[imageIndex]!;
    return (
        <ComponentPage
            number={componentNumber}
            summary="Full image or video preview in a stock shadcn Dialog: the caption as the dialog title over the detail as its description, the shared ImageViewer or VideoViewer used by Files, and the media's controls on the dialog footer. It follows the document's light or dark appearance like every stock dialog. Each specimen opens the dialog."
            title="Lightbox"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="caption + detail · copy (⌘C) and download on the footer, also on a right-click on the picture · stock close button"
                    label="Full"
                    number="01"
                    stage="app"
                >
                    <LightboxTrigger label="Open picture">
                        {(close) => (
                            <Lightbox
                                alt="Device farm results"
                                caption="device-farm-green.png"
                                detail="640 × 400 · 412 KB"
                                imageUrl={demoImage(640, 400, "#8b7cf7", "#f472b6")}
                                onClose={close}
                                onCopy={() => settleAfter(400, "resolve")}
                                onDownload={() => settleAfter(400, "resolve")}
                            />
                        )}
                    </LightboxTrigger>
                </Specimen>
                <Specimen
                    detail="A copy or download that fails marks its button with an alert for a moment, then offers the action again"
                    label="Action failed"
                    number="02"
                    stage="app"
                >
                    <LightboxTrigger label="Open picture">
                        {(close) => (
                            <Lightbox
                                alt="Device farm results"
                                caption="device-farm-red.png"
                                detail="640 × 400 · 398 KB"
                                imageUrl={demoImage(640, 400, "#ef4444", "#f59e0b")}
                                onClose={close}
                                onCopy={() => settleAfter(400, "reject")}
                                onDownload={() => settleAfter(400, "reject")}
                            />
                        )}
                    </LightboxTrigger>
                </Specimen>
                <Specimen
                    detail="No caption, detail, or actions: the alt text is the title and there is no footer"
                    label="Image only"
                    number="03"
                    stage="app"
                >
                    <LightboxTrigger label="Open picture">
                        {(close) => (
                            <Lightbox
                                alt="Onboarding hero"
                                imageUrl={demoImage(360, 480, "#60a5fa", "#34d399")}
                                onClose={close}
                            />
                        )}
                    </LightboxTrigger>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="The selected thumbnail shows until full decode · previous / count / next on the footer · arrow keys step through the set"
                    label="In a set"
                    number="04"
                    stage="app"
                >
                    <LightboxTrigger label="Open set">
                        {(close) => (
                            <Lightbox
                                adjacentImages={{
                                    previous:
                                        images[(imageIndex - 1 + images.length) % images.length]
                                            ?.url,
                                    next: images[(imageIndex + 1) % images.length]?.url,
                                }}
                                alt={`Run ${String(imageIndex + 1)} of the device farm`}
                                caption={`device-farm-0${String(imageIndex + 1)}.png`}
                                detail={image.detail}
                                imageUrl={image.url}
                                imageThumbnail={{ url: image.url }}
                                onClose={close}
                                onNext={() => setImageIndex((index) => (index + 1) % images.length)}
                                onPrevious={() =>
                                    setImageIndex(
                                        (index) => (index - 1 + images.length) % images.length,
                                    )
                                }
                                position={{ index: imageIndex, total: images.length }}
                            />
                        )}
                    </LightboxTrigger>
                </Specimen>
                <Specimen
                    detail="The shared VideoViewer in the same dialog, retaining its transport and keyboard controls"
                    label="Video"
                    number="05"
                    stage="app"
                >
                    <LightboxTrigger label="Open video">
                        {(close) => (
                            <Lightbox
                                alt="Composer walkthrough"
                                caption="walkthrough.webm"
                                detail="7.9 MB"
                                onClose={close}
                                videoUrl={videoClipWide}
                            />
                        )}
                    </LightboxTrigger>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
