import { useState } from "react";
import { Button } from "../../src/components/ui/button";
import { Fade } from "../../src/Fade";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-057";
const screens = ["loading", "sign-in", "workspace"] as const;
/** A whole screen stand-in: the page surface with its name in the middle. */
function ScreenCard(props: { label: string }) {
    return (
        <div className="flex size-full items-center justify-center bg-muted text-lg font-semibold text-foreground">
            {props.label}
        </div>
    );
}
export function FadePage() {
    const [index, setIndex] = useState(0);
    const active = () => screens[index];
    const advance = () => setIndex((current) => (current + 1) % screens.length);
    return (
        <ComponentPage
            number={componentNumber}
            title="Fade"
            summary="Crossfades between whole-screen content keyed by an id; the incoming layer fades in over the outgoing one, then the old layer is dropped."
        >
            {/* The specimen grid keeps the page's 32px rhythm under the title card. */}
            <section aria-label="Fade crossfade specimen" className="specimen-grid">
                <Specimen
                    number="57.1"
                    label="screen crossfade"
                    detail="advance to blend between screens"
                    stage="chrome"
                >
                    <div className="flex flex-col gap-3">
                        <div className="relative h-60 w-120 overflow-hidden rounded-lg border">
                            <Fade
                                active={active()}
                                render={(key) => <ScreenCard label={String(key)} />}
                            />
                        </div>
                        <Button className="self-start" onClick={advance} variant="outline">
                            Crossfade to next screen
                        </Button>
                    </div>
                </Specimen>
            </section>
        </ComponentPage>
    );
}
