import { Button } from "../../src/components/ui/button";
import { Tooltip } from "../../src/Tooltip";
import { TurnSummary } from "../../src/TurnSummary";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-179";

export function TooltipPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Secondary detail held behind a trigger and revealed on hover or keyboard focus — the house replacement for the native title attribute, as a stock shadcn Tooltip with its stock delay, animation, and portal. A shortcut follows the text as a stock Kbd. Specimens force it open."
            title="Tooltip"
        >
            <Specimen
                detail="stock TooltipContent · side top or bottom · arrow toward the trigger, centered on it"
                label="Placement"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "48px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "64px" }}>
                        <Tooltip label="Used 42,781 tokens" open placement="top">
                            <Button size="sm" variant="secondary">
                                Above
                            </Button>
                        </Tooltip>
                        <Tooltip label="Used 42,781 tokens" open placement="bottom">
                            <Button size="sm" variant="secondary">
                                Below
                            </Button>
                        </Tooltip>
                    </div>
                    <DimensionRule label="arrow toward the trigger · centered on it" />
                </div>
            </Specimen>

            <Specimen
                detail="The bubble takes its content width up to the stock max-w-xs, then wraps. It leaves the flow entirely, so neither trigger moves when it opens."
                label="Length"
                number="02"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "56px" }}>
                    {/* Far enough apart that the wrapped bubble, centred on its
                        trigger at up to max-w-xs, clears the short one. */}
                    <div style={{ display: "flex", alignItems: "center", gap: "240px" }}>
                        <Tooltip label="42,781" open placement="bottom">
                            <span className="text-sm">Short</span>
                        </Tooltip>
                        <Tooltip
                            label="Used 42,781 tokens · Final context 184,320 tokens · The bubble caps at max-w-xs and wraps rather than running off the surface."
                            open
                            placement="bottom"
                        >
                            <span className="text-sm">Wrapped</span>
                        </Tooltip>
                    </div>
                    <DimensionRule label="content width · max-w-xs cap before wrapping" />
                </div>
            </Specimen>

            <Specimen
                detail="Its first use: exact token counts behind a settled turn. Hover the words rather than the row — the row runs the full transcript width and is mostly empty."
                label="In a turn summary"
                number="03"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "40px" }}>
                    <div style={{ paddingTop: "32px", width: "640px" }}>
                        <TurnSummary
                            copyText="The migration completed successfully."
                            durationMs={104_000}
                            finalContextTokens={184_320}
                            status="complete"
                            usedTokens={42_781}
                        />
                    </div>
                    <DimensionRule label="640 px transcript measure · bubble anchored to the label" />
                </div>
            </Specimen>

            <Specimen
                detail="A trigger at the window's leading edge, such as the sidebar toggle in full screen, starts its bubble at its own leading edge, so the bubble never runs off the window. A shortcut follows the text as a stock Kbd."
                label="Start alignment"
                number="04"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "48px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "64px" }}>
                        <Tooltip
                            align="start"
                            label="Hide sidebar"
                            open
                            placement="bottom"
                            shortcut={{ aria: "Meta+B", caps: "⌘B" }}
                        >
                            <Button size="sm" variant="secondary">
                                Start
                            </Button>
                        </Tooltip>
                    </div>
                    <DimensionRule label="bubble starts at the trigger's leading edge · Kbd after the text" />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
