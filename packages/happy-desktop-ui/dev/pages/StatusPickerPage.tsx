import { StatusPicker } from "../../src/StatusPicker";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-034";

export function StatusPickerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Stock shadcn Card with a FieldGroup: an availability ToggleGroup (automatic/online/away/dnd, each with a status dot) and a custom status InputGroup with emoji, text, clear button, and expiry."
            title="Status picker"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="380px card · availability + custom status"
                    label="Default"
                    number="SP-01"
                    stage="app"
                >
                    <div style={{ display: "grid", gap: "8px" }}>
                        <div style={{ width: "380px" }}>
                            <DimensionRule label="width 380" />
                        </div>
                        <StatusPicker
                            availability="online"
                            expiresLabel="Clears in 1 hour"
                            onClearStatus={() => {}}
                            statusEmoji="🎧"
                            statusText="Focusing — heads-down"
                        />
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="dot colors — auto muted · online green · away amber · busy red"
                    label="Availability states"
                    number="SP-02"
                    stage="surface"
                >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "20px" }}>
                        <StatusPicker availability="automatic" />
                        <StatusPicker availability="online" statusEmoji="💬" statusText="Around" />
                        <StatusPicker
                            availability="away"
                            expiresLabel="Clears when I'm back"
                            statusEmoji="🌴"
                            statusText="On a walk"
                        />
                        <StatusPicker
                            availability="dnd"
                            expiresLabel="Clears in 30 minutes"
                            onClearStatus={() => {}}
                            statusEmoji="🔕"
                            statusText="In deep work"
                        />
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="no emoji → smile placeholder · empty input · no clear · no expiry"
                    label="Empty status"
                    number="SP-03"
                    stage="surface"
                >
                    <StatusPicker availability="automatic" />
                </Specimen>
            </div>
        </ComponentPage>
    );
}
