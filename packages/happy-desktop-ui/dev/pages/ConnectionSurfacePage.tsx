import { useState } from "react";
import { Button } from "../../src/components/ui/button";
import { Input } from "../../src/components/ui/input";
import { ConnectionSurface } from "../../src/ConnectionSurface";
import { ComponentPage, Specimen } from "../kit";
export const componentNumber = "C-281";
export function ConnectionSurfacePage() {
    const [active, select] = useState(true);
    return (
        <ComponentPage
            number={componentNumber}
            title="Connection surface"
            summary="Retains an inactive connection's DOM and local state while suspending its global event listeners."
        >
            <Specimen
                number="01"
                label="Retained draft"
                detail="Hide and show: the input keeps its value."
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        width: 900,
                        height: 400,
                        gap: 16,
                    }}
                >
                    <Button className="w-fit" onClick={() => select(!active)} variant="outline">
                        Toggle connection
                    </Button>
                    <ConnectionSurface active={active}>
                        <Input
                            aria-label="Retained draft"
                            className="max-w-sm"
                            defaultValue="Draft"
                        />
                    </ConnectionSurface>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
