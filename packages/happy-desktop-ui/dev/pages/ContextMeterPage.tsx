import { ContextMeter } from "../../src/ContextMeter";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-159";

const NOW = Date.UTC(2026, 11, 18, 14, 0, 0);
const HOUR = 3_600_000;
const MINUTE = 60_000;

export function ContextMeterPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Compact circular context-window ring inside the composer toolbar that opens a popover with context occupancy, session tokens, cache hit rate, cost, and active provider rate-limit windows. When no context window is declared, only provider usage is shown with a gauge icon."
            title="Context meter"
        >
            <Specimen
                detail="18px circular ring inside an icon-xs ghost button · hover or click opens the context and quota popover"
                label="Ample"
                number="01"
                stage="surface"
            >
                <div className="flex items-center gap-4">
                    <ContextMeter
                        now={NOW}
                        sessionUsage={{
                            inputTokens: 20_400,
                            outputTokens: 31_200,
                            cacheReadTokens: 90_000,
                            cacheWriteTokens: 10_000,
                            totalCost: 0.787,
                        }}
                        totalTokens={200_000}
                        usedTokens={52_000}
                    />
                    <ContextMeter
                        compactTokens={400_000}
                        now={NOW}
                        provider={{
                            serviceName: "Claude",
                            accountLabel: "alex@example.com",
                            planName: "Max 20x",
                            updatedAt: NOW - 4 * MINUTE,
                            windows: [
                                {
                                    id: "Session",
                                    label: "Session",
                                    usedPercent: 12,
                                    resetsAt: NOW + 3 * HOUR + 51 * MINUTE,
                                },
                                {
                                    id: "Weekly",
                                    label: "Weekly",
                                    usedPercent: 86,
                                    resetsAt: NOW + 8 * HOUR + MINUTE,
                                },
                            ],
                            credits: {
                                available: true,
                                unlimited: false,
                                label: "Extra usage",
                                value: "$40.00 left",
                                usedPercent: 0,
                            },
                        }}
                        sessionUsage={{
                            inputTokens: 14_000,
                            outputTokens: 19_400,
                            cacheReadTokens: 106_400,
                            cacheWriteTokens: 0,
                            totalCost: 0.42,
                        }}
                        totalTokens={1_000_000}
                        usedTokens={264_000}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="warning colour within a fifth of the compaction point · destructive when the next turn compacts"
                label="Compaction due"
                number="02"
                stage="surface"
            >
                <div className="flex items-center gap-4">
                    <ContextMeter
                        compactTokens={400_000}
                        now={NOW}
                        totalTokens={1_000_000}
                        usedTokens={330_000}
                    />
                    <ContextMeter
                        approximate
                        compactTokens={400_000}
                        now={NOW}
                        totalTokens={1_000_000}
                        usedTokens={405_000}
                    />
                    <ContextMeter now={NOW} totalTokens={200_000} usedTokens={158_000} />
                    <ContextMeter now={NOW} totalTokens={200_000} usedTokens={200_000} />
                </div>
            </Specimen>
            <Specimen
                detail="exhausted account with stale refresh error · signed-out account · provider-only draft with no context window"
                label="Quota edge states"
                number="03"
                stage="surface"
            >
                <div className="flex items-center gap-4">
                    <ContextMeter
                        now={NOW}
                        provider={{
                            serviceName: "Claude",
                            accountLabel: "very-long-workspace-account-name@subdomain.example.com",
                            planName: "Pro",
                            exhausted: true,
                            refreshError: "Rate-limit endpoint timed out after 10s",
                            updatedAt: NOW - 18 * MINUTE,
                            windows: [
                                {
                                    id: "Session",
                                    label: "Session",
                                    usedPercent: 100,
                                    resetsAt: NOW + 2 * HOUR,
                                },
                                {
                                    id: "Weekly",
                                    label: "Weekly",
                                    usedPercent: 94,
                                    resetsAt: NOW + 2 * 24 * HOUR,
                                },
                            ],
                        }}
                        totalTokens={200_000}
                        usedTokens={90_000}
                    />
                    <ContextMeter
                        now={NOW}
                        provider={{
                            serviceName: "Codex",
                            accountLabel: "work-codex",
                            signedOut: true,
                            windows: [],
                        }}
                    />
                    <ContextMeter
                        now={NOW}
                        provider={{
                            serviceName: "Claude",
                            planName: "Max",
                            refreshing: true,
                            windows: [
                                {
                                    id: "Session",
                                    label: "Session",
                                    usedPercent: 24,
                                    resetsAt: NOW + 4 * HOUR,
                                },
                                {
                                    id: "Monthly",
                                    label: "Monthly",
                                    usedPercent: 41,
                                    resetsAt: NOW + 18 * 24 * HOUR,
                                },
                            ],
                        }}
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
