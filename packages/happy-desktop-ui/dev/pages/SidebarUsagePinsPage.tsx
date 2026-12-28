import { Sidebar } from "../../src/Sidebar";
import { SidebarFooter } from "../../src/SidebarFooter";
import { SidebarUsagePins, type SidebarUsageAccount } from "../../src/SidebarUsagePins";
import { UsageMeasureContext } from "../../src/usageMeasure";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-360";

const ACCOUNTS: readonly SidebarUsageAccount[] = [
    {
        providerId: "claude",
        name: "Claude",
        pins: [
            {
                limitId: "weekly",
                label: "Week",
                window: { label: "Week", usedPercent: 82, resets: "resets Thu 8:00 PM" },
            },
            {
                limitId: "fiveHour",
                label: "Session",
                window: { label: "Session", usedPercent: 38, resets: "resets 4:10 PM" },
            },
            {
                limitId: "fableWeekly",
                label: "Fable week",
                window: { label: "Fable week", usedPercent: 100 },
            },
        ],
    },
    {
        providerId: "codex",
        name: "Work Codex",
        pins: [
            { limitId: "weekly", label: "Week", window: { label: "Week", usedPercent: 96 } },
            {
                limitId: "credits",
                label: "Extra usage",
                credits: { label: "Extra usage", value: "$12.50 left" },
            },
        ],
        problem: "Codex did not answer in time.",
    },
    {
        providerId: "antigravity",
        name: "Antigravity",
        pins: [
            {
                limitId: "gemini-weekly",
                label: "Gemini week",
                window: { label: "Gemini week", usedPercent: 24 },
            },
        ],
    },
    { providerId: "grok", name: "Grok", pins: [{ limitId: "monthly", label: "Month" }] },
];

const noop = () => undefined;

export function SidebarUsagePinsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The limits pinned in the Usage settings, a line per account above the sidebar's status bar: its week and session until the reader chooses. A pin stands from the moment it is pinned, with a dash until its account has been read, so a reading that arrives moves nothing."
            title="Sidebar usage pins"
        >
            {(["left", "used"] as const).map((measure, index) => (
                <Specimen
                    detail="20px lines, two limits to a line · a single limit has room for its bar · figures follow the reader's measure · yellow under 25% left, red under 10% · a triangle marks an account whose last read failed"
                    key={measure}
                    label={measure === "left" ? "Share left" : "Share used"}
                    number={`0${String(index + 1)}`}
                    stage="app"
                >
                    <div style={{ display: "flex", height: "240px", width: "280px" }}>
                        <UsageMeasureContext value={measure}>
                            <Sidebar
                                footer={
                                    <>
                                        <SidebarUsagePins accounts={ACCOUNTS} onOpen={noop} />
                                        <SidebarFooter onSettingsOpen={noop} />
                                    </>
                                }
                                activeItemId=""
                                onItemSelect={noop}
                                sections={[]}
                            />
                        </UsageMeasureContext>
                    </div>
                </Specimen>
            ))}
        </ComponentPage>
    );
}
