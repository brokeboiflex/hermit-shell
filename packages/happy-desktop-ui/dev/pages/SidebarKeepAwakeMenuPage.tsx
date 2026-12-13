import { Sidebar } from "../../src/Sidebar";
import { SidebarFooter } from "../../src/SidebarFooter";
import {
    SidebarKeepAwakeMenu,
    sidebarKeepAwakeLabel,
    type SidebarKeepAwakeMode,
} from "../../src/SidebarKeepAwakeMenu";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-285";

const STATES: readonly {
    readonly mode: SidebarKeepAwakeMode;
    readonly active: boolean;
    readonly label: string;
}[] = [
    { mode: "on", active: true, label: "On · Active" },
    { mode: "agent", active: true, label: "Agent · Active" },
    { mode: "agent", active: false, label: "Agent · Idle" },
    { mode: "off", active: false, label: "Off" },
];

export function SidebarKeepAwakeMenuPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The sidebar footer's keep-awake control. A coffee cup between the theme menu and Settings, hidden unless turned on in Settings, opens the house menu above the footer: keep the computer awake always, only while an agent is working, or never. The heading carries the live state, and the card is drawn in the window's overlay lane so a narrow sidebar cannot clip it."
            title="Sidebar keep-awake menu"
        >
            <Specimen
                detail="28px ghost trigger between the theme menu and Settings · full ink while the machine is held awake · click the cup to open the menu, which hangs in the overlay lane and is pushed back inside the window when the sidebar is narrow"
                label="Sidebar footer"
                number="01"
                stage="app"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", gap: "16px", alignItems: "flex-end" }}>
                        {[
                            { active: true, label: "held awake", width: 280 },
                            { active: false, label: "idle", width: 280 },
                            { active: false, label: "narrow sidebar", width: 150 },
                        ].map((state) => (
                            <div
                                key={state.label}
                                style={{
                                    border: "1px solid var(--border)",
                                    display: "flex",
                                    height: "200px",
                                    width: `${String(state.width)}px`,
                                    overflow: "hidden",
                                }}
                            >
                                <Sidebar
                                    activeItemId=""
                                    style={{ width: "100%" }}
                                    footer={
                                        <SidebarFooter
                                            keepAwake={{
                                                active: state.active,
                                                mode: "agent",
                                                onModeSelect: () => {},
                                            }}
                                            onSettingsOpen={() => {}}
                                            theme={{
                                                appearance: "light",
                                                mode: "system",
                                                onModeSelect: () => {},
                                            }}
                                        />
                                    }
                                    onItemSelect={() => {}}
                                    sections={[]}
                                    title="Hermit"
                                />
                            </div>
                        ))}
                    </div>
                    <DimensionRule label="sidebar footer · trigger 28 px · full ink while active, ghost tint while idle · 150 px sidebar clips nothing" />
                </div>
            </Specimen>

            <Specimen
                detail="the trigger in each state: the stock secondary look while the machine is held awake, ghost otherwise · its name carries the state"
                label="Trigger states"
                number="02"
                stage="surface"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "24px" }}>
                    {STATES.map((state) => (
                        <div
                            key={state.label}
                            style={{
                                alignItems: "center",
                                display: "flex",
                                flexDirection: "column",
                                gap: "8px",
                            }}
                        >
                            <SidebarKeepAwakeMenu
                                active={state.active}
                                mode={state.mode}
                                onModeSelect={() => undefined}
                            />
                            <DimensionRule
                                label={`${state.label} · ${sidebarKeepAwakeLabel(state.mode, state.active)}`}
                            />
                        </div>
                    ))}
                </div>
            </Specimen>

            <Specimen
                detail="the stock DropdownMenu, 240 px wide, above the trigger · its label carries the live state · the chosen mode is the checked radio item"
                label="Open menu"
                number="03"
                stage="surface"
            >
                <div style={{ display: "flex", alignItems: "flex-end", height: "220px" }}>
                    <div style={{ marginLeft: "220px" }}>
                        <SidebarKeepAwakeMenu
                            active
                            defaultOpen
                            mode="agent"
                            onModeSelect={() => undefined}
                        />
                    </div>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
