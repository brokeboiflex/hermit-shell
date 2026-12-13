import { useState } from "react";
import { Button } from "../../src/Button";
import { Icon } from "../../src/Icon";
import { LoadingSwap } from "../../src/LoadingSwap";
import { Switch } from "../../src/Switch";
import { Spinner } from "../../src/Spinner";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-160";

const column: Record<string, string> = {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
};

const row: Record<string, string> = {
    display: "flex",
    alignItems: "center",
    gap: "24px",
    flexWrap: "wrap",
};

const cell: Record<string, string> = {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "8px",
};

const caption: Record<string, string> = {
    color: "var(--muted-foreground)",
    fontFamily: "var(--font-mono)",
    fontSize: "10px",
};

const card: Record<string, string> = {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    padding: "20px 24px",
    border: "1px solid var(--border)",
    borderRadius: "10px",
    background: "var(--background)",
};

/* Square edge paired with the largest Icon size that fits it. */
const swapSizes = [
    { box: 16, glyph: 12 },
    { box: 20, glyph: 16 },
    { box: 24, glyph: 18 },
    { box: 32, glyph: 20 },
] as const;

/*
 * The one interactive fixture on this page: LoadingSwap only proves its
 * contract when `loading` actually changes, so the specimen owns the flag and
 * hands it to every sample.
 */
function LoadingSwapSpecimen() {
    const [loading, setLoading] = useState(true);
    return (
        <div style={card}>
            <Switch
                checked={loading}
                label="loading"
                description="Toggle to cross-fade every square below; a square that mounts loading shows its spinner instantly."
                onChange={setLoading}
            />
            <div style={row}>
                {swapSizes.map(({ box, glyph }) => (
                    <div key={box} style={cell}>
                        <LoadingSwap loading={loading} size={box} tone="accent">
                            <Icon name="check-circle" size={glyph} />
                        </LoadingSwap>
                        <span style={caption}>{box} px square</span>
                    </div>
                ))}
                <div style={cell}>
                    <LoadingSwap loading={loading} tone="muted" />
                    <span style={caption}>no content</span>
                </div>
            </div>
            <DimensionRule label="Square box · both states centred · 160 ms cross-fade" />
        </div>
    );
}

export function SpinnerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="shadcn/ui's stock Spinner: Lucide's Loader2Icon at size-4, turning with animate-spin, as a status region. It inherits the ink around it; inside a shadcn control it takes that control's icon slot."
            title="Spinner"
        >
            <Specimen
                detail="stock Spinner · size-4 · animate-spin · role status, labelled Loading"
                label="Stock"
                number="01"
                stage="surface"
            >
                <div style={card}>
                    <div style={row}>
                        <div style={cell}>
                            <Spinner />
                            <span style={caption}>default label</span>
                        </div>
                        <div style={cell}>
                            <Spinner label="Saving changes" />
                            <span style={caption}>label: Saving changes</span>
                        </div>
                    </div>
                    <DimensionRule label="16 px square" />
                </div>
            </Specimen>

            <Specimen
                detail="currentColor: the foreground, muted text, and the primary surface's ink"
                label="Inherited ink"
                number="02"
                stage="surface"
            >
                <div style={card}>
                    <div style={row}>
                        <Spinner />
                        <span style={{ color: "var(--muted-foreground)", display: "flex" }}>
                            <Spinner />
                        </span>
                        <span
                            style={{
                                background: "var(--primary)",
                                borderRadius: "var(--radius)",
                                color: "var(--primary-foreground)",
                                display: "flex",
                                padding: "16px 20px",
                            }}
                        >
                            <Spinner />
                        </span>
                    </div>
                </div>
            </Specimen>

            <Specimen
                detail="A button's own work (loading) and work it leads to (working) put the spinner where its icon was"
                label="In a button"
                number="03"
                stage="app"
            >
                <div style={row}>
                    <Button loading size="small" variant="secondary">
                        Saving
                    </Button>
                    <Button loading variant="primary">
                        Publishing
                    </Button>
                    <Button loading size="large" variant="ghost">
                        Syncing
                    </Button>
                    <Button icon="chat" size="small" variant="ghost" working>
                        Chat
                    </Button>
                </div>
            </Specimen>

            <Specimen
                detail="One square, two states · CSS transition, so a square that mounts loading is instant"
                label="LoadingSwap — toggle"
                number="04"
                stage="surface"
            >
                <LoadingSwapSpecimen />
            </Specimen>

            <Specimen
                detail="16px spinner beside 14px UI text, both in the muted ink around them"
                label="Inline with text"
                number="05"
                stage="surface"
            >
                <div style={column}>
                    <div
                        style={{
                            ...row,
                            color: "var(--muted-foreground)",
                            fontFamily: "var(--font-sans)",
                            fontSize: "14px",
                            gap: "8px",
                        }}
                    >
                        <Spinner />
                        <span>Building workspace…</span>
                    </div>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
