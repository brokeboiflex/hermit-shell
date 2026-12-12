import { FormRow } from "../../src/FormRow";
import { HappyAgentSettingsGroup } from "../../src/pages/settings/HappyAgentSettingsShell";
import { IconTile, type IconTileTone } from "../../src/IconTile";
import { Switch } from "../../src/Switch";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-340";

const tones: readonly IconTileTone[] = [
    "gray",
    "blue",
    "indigo",
    "purple",
    "red",
    "orange",
    "green",
    "teal",
];

const row: Record<string, string> = { alignItems: "center", display: "flex", gap: "12px" };
const column: Record<string, string> = { display: "flex", flexDirection: "column", gap: "14px" };
const noop = () => undefined;

export function IconTilePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The mark that leads a settings row or a sidebar entry: shadcn/ui's stock ItemMedia, icon variant, around one glyph. Size and tone are ignored."
            title="Icon tile"
        >
            <Specimen
                detail="size small · every tone draws the same stock ItemMedia"
                label="Small — every tone"
                number="01"
                stage="app"
            >
                <div style={column}>
                    <div style={row}>
                        {tones.map((tone) => (
                            <IconTile icon="settings" key={tone} size="small" tone={tone} />
                        ))}
                    </div>
                    <DimensionRule label="16 px glyph" />
                </div>
            </Specimen>
            <Specimen
                detail="size medium · Lucide icons at 16px, and a vendor mark"
                label="Medium — every tone"
                number="02"
                stage="app"
            >
                <div style={column}>
                    <div style={row}>
                        {tones.map((tone) => (
                            <IconTile icon="lock" key={tone} tone={tone} />
                        ))}
                        <IconTile icon="monitor" tone="gray" />
                        <IconTile icon="qr-code" tone="green" />
                    </div>
                    <DimensionRule label="16 px glyph" />
                </div>
            </Specimen>
            <Specimen
                detail="An inset group: rows split by hairlines, the last closed by the card's edge"
                label="In a settings group"
                number="03"
                stage="app"
            >
                <div style={{ width: "560px" }}>
                    <HappyAgentSettingsGroup>
                        <FormRow
                            control={<Switch aria-label="Voice calls" checked onChange={noop} />}
                            description="Adds a phone beside Settings."
                            icon={<IconTile icon="call" tone="orange" />}
                            label="Voice calls"
                        />
                        <FormRow
                            control={
                                <Switch aria-label="Fast mode" checked={false} onChange={noop} />
                            }
                            description="Asks for the priority tier."
                            icon={<IconTile icon="zap" tone="purple" />}
                            label="Fast mode"
                        />
                    </HappyAgentSettingsGroup>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
