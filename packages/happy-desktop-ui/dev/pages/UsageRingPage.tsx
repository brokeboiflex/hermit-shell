import { UsageRing, usageRingTone } from "../../src/UsageRing";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-305";

const column = {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "flex-start",
    gap: "12px",
};

const row = {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    fontFamily: "var(--font-sans)",
    fontSize: "12px",
    lineHeight: "16px",
    fontVariantNumeric: "tabular-nums",
    color: "var(--muted-foreground)",
};

export function UsageRingPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="How much of a usage window is left, read like a battery: a stock Progress whose value is the share left, so it drains as the window is spent. It carries no colour of its own; how close the window is to running out (under 25% left, under 10%, or blocked) is said by the badge of the row it sits in."
            title="Usage ring"
        >
            <Specimen
                detail="stock Progress · 32px wide · the number sits before its bar"
                label="Across a window"
                number="01"
                stage="surface"
            >
                <div style={column}>
                    {[100, 64, 24, 9, 0].map((left) => (
                        <span key={left} style={row}>
                            {`${String(left)}%`}
                            <UsageRing left={left} tone={usageRingTone(left)} />
                        </span>
                    ))}
                </div>
            </Specimen>
            <Specimen
                detail="A blocked account drains like any other, its row's badge says it is blocked; an unread window is the indeterminate bar"
                label="Blocked and unknown"
                number="02"
                stage="surface"
            >
                <div style={column}>
                    <span style={row}>
                        59%
                        <UsageRing left={59} tone={usageRingTone(59, true)} />
                    </span>
                    <span style={row}>
                        <UsageRing />
                    </span>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
