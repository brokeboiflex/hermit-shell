import { SecretValueField } from "../../src/SecretValueField";
import { TextField } from "../../src/TextField";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-018";

const column = {
    display: "grid",
    gap: "16px",
    padding: "28px",
    justifyItems: "start",
} as const;

export function TextFieldPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Stock shadcn Field + InputGroup — labeled input or textarea, hint or error, leading icon or text, trailing control. shadcn's input has one 32px height, so every size prop renders it."
            title="Text field"
        >
            <div className="specimen-grid specimen-grid--sizes">
                <Specimen
                    detail="size=small · stock 32px input"
                    label="Small"
                    number="T-01"
                    stage="surface"
                >
                    <div style={{ display: "grid", gap: "6px", padding: "24px", width: "240px" }}>
                        <DimensionRule label="height 32" />
                        <TextField label="Workspace" placeholder="acme-studio" size="small" />
                    </div>
                </Specimen>
                <Specimen
                    detail="size=medium · stock 32px input"
                    label="Medium"
                    number="T-02"
                    stage="surface"
                >
                    <div style={{ display: "grid", gap: "6px", padding: "24px", width: "240px" }}>
                        <DimensionRule label="height 32" />
                        <TextField label="Display name" placeholder="Ada Lovelace" size="medium" />
                    </div>
                </Specimen>
                <Specimen
                    detail="size=large · stock 32px input"
                    label="Large"
                    number="T-03"
                    stage="surface"
                >
                    <div style={{ display: "grid", gap: "6px", padding: "24px", width: "240px" }}>
                        <DimensionRule label="height 32" />
                        <TextField label="Full name" placeholder="Ada Lovelace" size="large" />
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="empty placeholder · committed value"
                    label="Content states"
                    number="T-04"
                    stage="surface"
                >
                    <div style={column}>
                        <TextField
                            label="Placeholder"
                            placeholder="ada@example.com"
                            style={{ width: "280px" }}
                        />
                        <TextField
                            label="Filled value"
                            style={{ width: "280px" }}
                            value="ada@example.com"
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="required marker · hint · error"
                    label="Guidance"
                    number="T-05"
                    stage="surface"
                >
                    <div style={column}>
                        <TextField
                            hint="Shown on your public profile"
                            label="Display name"
                            required
                            style={{ width: "280px" }}
                            value="Ada Lovelace"
                        />
                        <TextField
                            error="Enter a valid email address"
                            label="Email"
                            style={{ width: "280px" }}
                            value="ada@example"
                        />
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="leading icon by size prop · leading text"
                    label="Leading icon"
                    number="T-06"
                    stage="surface"
                >
                    <div style={column}>
                        <TextField
                            leadingIcon="search"
                            placeholder="Search runs…"
                            size="small"
                            style={{ width: "280px" }}
                            type="search"
                        />
                        <TextField
                            leadingIcon="at"
                            size="medium"
                            style={{ width: "280px" }}
                            type="email"
                            value="ada@example.com"
                        />
                        <TextField
                            leadingIcon="link"
                            size="large"
                            style={{ width: "280px" }}
                            value="happy.dev/ada"
                        />
                        <TextField
                            leadingText="@"
                            placeholder="handle"
                            style={{ width: "280px" }}
                            value="ada"
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="disabled · password · secret with show/hide toggle"
                    label="Locked and secret"
                    number="T-07"
                    stage="surface"
                >
                    <div style={column}>
                        <TextField
                            disabled
                            label="Workspace ID"
                            style={{ width: "280px" }}
                            value="ws_9f31c2"
                        />
                        <TextField
                            label="Password"
                            style={{ width: "280px" }}
                            type="password"
                            value="hunter2hunter2"
                        />
                        <div style={{ width: "280px" }}>
                            <SecretValueField label="API key" value="sk-live-4f9a21c07b" />
                        </div>
                        <div style={{ width: "280px" }}>
                            <SecretValueField
                                initialShown
                                label="API key (shown)"
                                value="sk-live-4f9a21c07b"
                            />
                        </div>
                        <div style={{ width: "280px" }}>
                            <SecretValueField
                                label="Certificate"
                                multiline
                                rows={3}
                                value={
                                    "-----BEGIN CERTIFICATE-----\nMIIBszCCAVmgAwIBAgIU\n-----END CERTIFICATE-----"
                                }
                            />
                        </div>
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="multiline · stock textarea, grows with its content"
                    label="Textarea"
                    number="T-08"
                    stage="surface"
                >
                    <div style={{ padding: "28px", width: "360px" }}>
                        <TextField
                            fullWidth
                            hint="Markdown supported"
                            label="Channel topic"
                            multiline
                            rows={3}
                            value={"Ship the Relay redesign.\nOwners: @ada, @grace."}
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="fullWidth vs 240px default"
                    label="Width"
                    number="T-09"
                    stage="surface"
                >
                    <div style={{ display: "grid", gap: "16px", padding: "28px", width: "360px" }}>
                        <div style={{ display: "grid", gap: "6px" }}>
                            <DimensionRule label="fullWidth — 304px container" />
                            <TextField fullWidth label="Subject" placeholder="What changed?" />
                        </div>
                        <TextField label="Default (240px)" placeholder="acme-studio" />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
