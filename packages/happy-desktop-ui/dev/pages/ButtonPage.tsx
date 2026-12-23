import { Button } from "../../src/Button";
import { commandShortcut } from "../../src/keyboardShortcut";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-003";
const panelShortcut = commandShortcut("b", { alt: true });

export function ButtonPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Relay action control on shadcn/ui's stock Button — Happy's five variants and three sizes mapped onto stock ones, leading-icon and icon-only forms."
            title="Button"
        >
            <div className="specimen-grid specimen-grid--sizes">
                <Specimen detail="28px high · shadcn sm" label="Small" number="B-01" stage="app">
                    <div className="dimensioned-button">
                        <DimensionRule label="height 28" />
                        <Button size="small">Request changes</Button>
                    </div>
                </Specimen>
                <Specimen
                    detail="32px high · shadcn default"
                    label="Medium"
                    number="B-02"
                    stage="app"
                >
                    <div className="dimensioned-button">
                        <DimensionRule label="height 32" />
                        <Button size="medium">Request changes</Button>
                    </div>
                </Specimen>
                <Specimen
                    detail="36px high · shadcn lg (no stock size is larger)"
                    label="Large"
                    number="B-03"
                    stage="app"
                >
                    <div className="dimensioned-button">
                        <DimensionRule label="height 36" />
                        <Button size="large">Request changes</Button>
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="primary (default) · secondary (outline) · ghost · danger (destructive) · success (default: no stock success)"
                    label="Variants"
                    number="B-04"
                    stage="surface"
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            padding: "28px",
                        }}
                    >
                        <Button variant="primary">Approve &amp; merge</Button>
                        <Button variant="secondary">Request changes</Button>
                        <Button variant="ghost">Dismiss</Button>
                        <Button variant="danger">Delete run</Button>
                        <Button variant="success">Review diff</Button>
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="stock icon sizing: 14 at sm, 16 at default and lg · data-icon inline-start padding"
                    label="Leading icon"
                    number="B-05"
                    stage="app"
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            padding: "28px",
                        }}
                    >
                        <Button icon="plus" size="small" variant="secondary">
                            New session
                        </Button>
                        <Button icon="send" size="medium" variant="primary">
                            Send to agent
                        </Button>
                        <Button icon="check" size="large" variant="success">
                            Approve run
                        </Button>
                    </div>
                </Specimen>
                <Specimen
                    detail="square 28/32/36 · shadcn icon-sm, icon and icon-lg"
                    label="Icon only"
                    number="B-06"
                    stage="app"
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "flex-end",
                            gap: "12px",
                            padding: "28px",
                        }}
                    >
                        <Button
                            aria-label="Add"
                            icon="plus"
                            iconOnly
                            size="small"
                            variant="secondary"
                        />
                        <Button
                            aria-label="Send"
                            icon="send"
                            iconOnly
                            size="medium"
                            variant="primary"
                        />
                        <Button
                            aria-label="Settings"
                            icon="settings"
                            iconOnly
                            size="large"
                            variant="ghost"
                        />
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="fullWidth · width prop · disabled"
                    label="Widths and states"
                    number="B-07"
                    stage="surface"
                >
                    <div
                        style={{
                            display: "grid",
                            width: "360px",
                            gap: "12px",
                            padding: "28px",
                            justifyItems: "stretch",
                        }}
                    >
                        <div style={{ display: "grid", gap: "6px" }}>
                            <DimensionRule label="fullWidth — 360px container" />
                            <Button fullWidth variant="primary">
                                Approve &amp; merge
                            </Button>
                        </div>
                        <div style={{ display: "grid", gap: "6px", justifyItems: "start" }}>
                            <div style={{ width: "200px" }}>
                                <DimensionRule label="width = 200" />
                            </div>
                            <Button variant="secondary" width={200}>
                                Open in #eng-core
                            </Button>
                        </div>
                        <div style={{ justifySelf: "start" }}>
                            <Button disabled variant="primary">
                                Disabled
                            </Button>
                        </div>
                    </div>
                </Specimen>
                <Specimen
                    detail="hover or focus · stock Tooltip holding a stock Kbd"
                    label="Shortcut hint"
                    number="B-08"
                    stage="app"
                >
                    <div
                        style={{
                            alignItems: "flex-start",
                            display: "flex",
                            gap: "36px",
                            minHeight: "64px",
                            padding: "20px",
                        }}
                    >
                        <Button
                            aria-label="Show panel"
                            icon="panel-expand"
                            iconOnly
                            shortcut={panelShortcut}
                            size="small"
                            variant="ghost"
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="loading: its own work, disabled · working: work it leads to, still presses"
                    label="Loading and working"
                    number="B-09"
                    stage="app"
                >
                    <div
                        style={{
                            alignItems: "center",
                            display: "flex",
                            gap: "16px",
                            padding: "20px",
                        }}
                    >
                        <Button icon="chat" size="small" variant="ghost">
                            Chat
                        </Button>
                        <Button icon="chat" loading size="small" variant="ghost">
                            Chat
                        </Button>
                        <Button icon="chat" size="small" variant="ghost" working>
                            Chat
                        </Button>
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
