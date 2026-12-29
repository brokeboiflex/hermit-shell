import { useState, type ReactNode } from "react";
import { Composer } from "../../src/Composer";
import {
    ComposerModelControl,
    type ComposerModelAccountNotice,
    type ComposerModelAccountUsage,
    type ComposerModelChoice,
    type ComposerModelControlPreview,
    type ComposerModelEffort,
    type ComposerModelProfile,
    type ComposerModelSelection,
    type ComposerModelService,
    type ComposerModelUsageWatch,
} from "../../src/ComposerModelControl";
import { HappyAgentSessionControls } from "../../src/HappyAgentSessionControls";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-145";

const EFFORT_LABELS = {
    off: "Off",
    minimal: "Minimal",
    low: "Low",
    medium: "Medium",
    high: "High",
    xhigh: "Extra High",
    max: "Maximum",
} as const;

function efforts(...ids: (keyof typeof EFFORT_LABELS)[]): readonly ComposerModelEffort[] {
    return ids.map((id) => ({ id, label: EFFORT_LABELS[id] }));
}

const OPUS_5_5: ComposerModelChoice = {
    id: "anthropic/opus-5-5",
    label: "Opus 5.5 1M",
    rawSlug: "opus-5-5",
    efforts: efforts("low", "medium", "high", "xhigh", "max"),
    effort: "high",
};

const SONNET_5_5: ComposerModelChoice = {
    id: "anthropic/sonnet-5-5",
    label: "Sonnet 5.5",
    rawSlug: "sonnet-5-5",
    efforts: efforts("low", "medium", "high", "xhigh", "max"),
    effort: "medium",
};

const GROK_4_7: ComposerModelChoice = {
    id: "xai/grok-4.7",
    label: "Grok 4.7",
    rawSlug: "grok-4.7",
    efforts: efforts("low", "medium", "high", "xhigh"),
    effort: "medium",
};

const PASEO_RUNTIMES: readonly ComposerModelService[] = [
    {
        id: "happy",
        label: "Hermit",
        account: "codex",
        accounts: [
            {
                id: "codex",
                family: "codex",
                familyLabel: "Codex",
                label: "Current CLI",
                models: [
                    {
                        id: "openai/gpt-6.2-sol",
                        label: "GPT-6.2 Sol",
                        rawSlug: "gpt-6.2-sol",
                        efforts: efforts("low", "medium", "high", "xhigh", "max"),
                        effort: "high",
                        serviceTierOptions: [
                            { id: "", label: "Regular" },
                            { id: "priority", label: "Fast" },
                        ],
                    },
                    {
                        id: "openai/gpt-6.2-astra",
                        label: "GPT-6.2 Astra",
                        rawSlug: "gpt-6.2-astra",
                        efforts: efforts("low", "medium", "high", "xhigh", "max"),
                        effort: "high",
                        serviceTierOptions: [
                            { id: "", label: "Regular" },
                            { id: "priority", label: "Fast" },
                        ],
                    },
                ],
            },
            {
                id: "claude",
                family: "claude",
                familyLabel: "Claude",
                label: "Current CLI",
                models: [OPUS_5_5, SONNET_5_5],
            },
            {
                id: "claude_extra",
                family: "claude",
                familyLabel: "Claude",
                label: "work@example.com",
                models: [OPUS_5_5, SONNET_5_5],
            },
        ],
    },
    {
        id: "claude_code",
        label: "Claude Code",
        account: "claude",
        accounts: [
            {
                id: "claude",
                label: "Current CLI",
                models: [
                    {
                        id: "claude-code/opus-5-5",
                        label: "Opus 5.5",
                        rawSlug: "claude-opus-5-5",
                        efforts: efforts("low", "medium", "high", "max"),
                        effort: "high",
                    },
                    {
                        id: "claude-code/sonnet-5-5",
                        label: "Sonnet 5.5",
                        rawSlug: "claude-sonnet-5-5",
                        efforts: efforts("low", "medium", "high"),
                        effort: "medium",
                    },
                ],
            },
        ],
    },
    {
        id: "codex_cli",
        label: "Codex",
        account: "codex",
        accounts: [
            {
                id: "codex",
                label: "Current CLI",
                models: [
                    {
                        id: "codex-cli/gpt-6.2-sol",
                        label: "GPT-6.2 Sol",
                        rawSlug: "gpt-6.2-sol",
                        efforts: efforts("low", "medium", "high", "xhigh"),
                        effort: "high",
                    },
                ],
            },
        ],
    },
    {
        id: "opencode",
        label: "OpenCode",
        account: "opencode",
        accounts: [
            {
                id: "opencode",
                label: "OpenCode",
                models: [
                    {
                        id: "opencode/claude-sonnet-5-5",
                        label: "Claude Sonnet 5.5",
                        rawSlug: "claude-sonnet-5-5",
                        efforts: efforts("low", "medium", "high"),
                        effort: "medium",
                    },
                ],
            },
        ],
    },
    {
        id: "antigravity",
        label: "Antigravity",
        account: "antigravity",
        shownModels: ["antigravity/gemini-4-hydrogen"],
        accounts: [
            {
                id: "antigravity",
                label: "Antigravity",
                models: [
                    {
                        id: "antigravity/gemini-4-hydrogen",
                        label: "Gemini Hydrogen",
                        rawSlug: "gemini-4-hydrogen",
                        efforts: efforts("low", "medium", "high", "xhigh"),
                        effort: "high",
                    },
                    {
                        id: "antigravity/gemini-4-neon",
                        label: "Gemini Neon",
                        rawSlug: "gemini-4-neon",
                        efforts: efforts("low", "medium", "high", "xhigh"),
                        effort: "high",
                    },
                    {
                        id: "antigravity/gemini-4-carbon",
                        label: "Gemini Carbon",
                        rawSlug: "gemini-4-carbon",
                        efforts: efforts("low", "medium", "high"),
                        effort: "high",
                    },
                    {
                        id: "antigravity/gemini-helium",
                        label: "Gemini Helium",
                        rawSlug: "gemini-helium",
                        efforts: efforts("low", "medium", "high", "xhigh"),
                        effort: "high",
                    },
                    {
                        id: "antigravity/gemini-pro-orchestrator-neon",
                        label: "Orchestrator (Neon)",
                        rawSlug: "gemini-pro-orchestrator-neon",
                        efforts: efforts("high"),
                        effort: "high",
                    },
                    {
                        id: "antigravity/gemini-pro-orchestrator-carbon",
                        label: "Orchestrator (Carbon)",
                        rawSlug: "gemini-pro-orchestrator-carbon",
                        efforts: efforts("high"),
                        effort: "high",
                    },
                    {
                        id: "antigravity/claude-opus-5-5",
                        label: "Claude Opus 5.5",
                        rawSlug: "claude-opus-5-5",
                        efforts: efforts("low", "medium", "high"),
                        effort: "high",
                    },
                    {
                        id: "antigravity/claude-sonnet-5-5",
                        label: "Claude Sonnet 5.5",
                        rawSlug: "claude-sonnet-5-5",
                        efforts: efforts("low", "medium", "high"),
                        effort: "medium",
                    },
                ],
            },
        ],
    },
];

const PASEO_PROFILES: readonly ComposerModelProfile[] = [
    {
        id: "deep-arch",
        name: "Deep architecture",
        service: "happy",
        account: "claude",
        model: "anthropic/opus-5-5",
        effort: "max",
        permissionMode: "workspace_write",
    },
    {
        id: "fast-ship",
        name: "Fast ship",
        service: "antigravity",
        account: "antigravity",
        model: "antigravity/gemini-4-carbon",
        effort: "high",
        permissionMode: "full_access",
    },
];

const GEMINI_CARBON_SELECTION: ComposerModelSelection = {
    service: "antigravity",
    account: "antigravity",
    model: "antigravity/gemini-4-carbon",
    effort: "high",
};

const HERMIT_CLAUDE_SELECTION: ComposerModelSelection = {
    service: "happy",
    account: "claude",
    model: "anthropic/opus-5-5",
    effort: "high",
};

const NOW = new Date(new Date().setHours(15, 0, 0, 0)).getTime();
const MINUTE = 60_000;

const USAGE: ReadonlyMap<string, ComposerModelAccountUsage> = new Map([
    [
        "codex",
        {
            week: { label: "Week", usedPercent: 18, resets: "resets Mon 9:00 AM" },
            session: { label: "Session", usedPercent: 42, resets: "resets 4:10 PM" },
            updatedAt: NOW - 3 * MINUTE,
        },
    ],
    [
        "claude",
        {
            week: { label: "Week", usedPercent: 64, resets: "resets Thu 8:00 PM" },
            session: { label: "Session", usedPercent: 12, resets: "resets 5:50 PM" },
            updatedAt: NOW - 3 * MINUTE,
        },
    ],
    [
        "claude_extra",
        {
            week: { label: "Week", usedPercent: 37, resets: "resets Fri 6:00 AM" },
            session: { label: "Session", usedPercent: 93, resets: "resets 3:35 PM" },
            updatedAt: NOW - 40 * 1_000,
        },
    ],
]);

function heldUsage(usage: ReadonlyMap<string, ComposerModelAccountUsage>): ComposerModelUsageWatch {
    return {
        subscribe(listener) {
            listener({ accounts: usage, now: NOW });
            return () => undefined;
        },
        refresh: () => undefined,
    };
}

const usageWatch = heldUsage(USAGE);

function usageWith(account: string, reading: ComposerModelAccountUsage): ComposerModelUsageWatch {
    return heldUsage(new Map([...USAGE, [account, reading]]));
}

const CLAUDE_READING = USAGE.get("claude")!;
const claudeWeekLow = usageWith("claude", {
    ...CLAUDE_READING,
    week: { label: "Week", usedPercent: 88, resets: "resets Thu 6:00 PM" },
});
const claudeWeekSpent = usageWith("claude", {
    ...CLAUDE_READING,
    week: { label: "Week", usedPercent: 100, resets: "resets Thu 6:00 PM", blocking: true },
    limit: { resets: "Thu 6:00 PM" },
});

const chiefOfStaffAsk = () => Promise.resolve();

const UNAVAILABLE_NOTICE: ComposerModelAccountNotice = {
    kind: "unavailable",
    explanation: "The grok_api account is switched off, so nothing is sent to it.",
    request: [
        "Troubleshooting: account unavailable (grok_api)",
        "A conversation is set to the grok_api account, which is switched off on this Hermit Agent, so nothing is routed to it.",
        "Account: grok_api, model xai/grok-4.7\nAgent: agent-7f3k2",
        'Please help me manage my connected accounts: bring this account back, or tell me which account to move the conversation to. Use the "Accounts and models" recipe, and ask before changing anything.',
    ].join("\n\n"),
    onAsk: chiefOfStaffAsk,
};

function Anchor(props: {
    children: ReactNode;
    height?: number;
    width?: number | string;
    below?: number;
}) {
    return (
        <div
            style={{
                display: "flex",
                width: props.width ?? 760,
                height: (props.height ?? 480) + (props.below ?? 0),
                padding: 16,
                paddingBottom: 16 + (props.below ?? 0),
                alignItems: "flex-end",
                justifyContent: "flex-start",
            }}
        >
            {props.children}
        </div>
    );
}

function Pill(props: {
    preview?: ComposerModelControlPreview;
    usageWatch?: ComposerModelUsageWatch;
}) {
    return (
        <Anchor height={84} width={400}>
            <ComposerModelControl
                preview={props.preview}
                selection={HERMIT_CLAUDE_SELECTION}
                services={PASEO_RUNTIMES}
                usageWatch={props.usageWatch ?? usageWatch}
            />
        </Anchor>
    );
}

function documentScrollPinned(node: HTMLElement | null) {
    if (!node) return;
    const pin = () => {
        if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
    };
    window.addEventListener("scroll", pin);
    pin();
    return () => window.removeEventListener("scroll", pin);
}

export function ComposerModelControlPage() {
    const [paseoSelection, paseoSelectionSet] = useState(GEMINI_CARBON_SELECTION);
    const [profiles, profilesSet] = useState<readonly ComposerModelProfile[]>(PASEO_PROFILES);

    return (
        <ComponentPage
            number={componentNumber}
            title="Composer model control"
            summary="Paseo two-pane searchable model and runtime picker in stock shadcn/ui. Fixed 560×392 Popover with a Profiles tab above Hermit, Claude Code, Codex, OpenCode, and Antigravity, curated All models (N) folding, multi-tier cross-runtime search, and ghost composer-toolbar pills."
        >
            <span hidden ref={documentScrollPinned} />

            <Specimen
                number="00"
                label="Paseo two-pane model browser in composer"
                detail="Profiles sits above the runtime divider; Hermit groups Happy's own loop while Claude Code, Codex, OpenCode, and Antigravity have dedicated runtime tabs. Antigravity's All models (7) fold auto-expands because Gemini Carbon is selected inside it, with a flush-right checkmark."
                stage="surface"
            >
                <div style={{ paddingBottom: 440 }}>
                    <div
                        data-screen="00-paseo-antigravity"
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "flex-end",
                            width: 820,
                            height: 520,
                            padding: 16,
                        }}
                    >
                        <Composer
                            leadingControl={
                                <div className="flex min-w-0 items-center gap-1">
                                    <ComposerModelControl
                                        onOpenSettings={() => undefined}
                                        onProfileRemove={(id) =>
                                            profilesSet((prev) => prev.filter((p) => p.id !== id))
                                        }
                                        onProfileSave={(profile) =>
                                            profilesSet((prev) => [
                                                ...prev.filter((p) => p.id !== profile.id),
                                                profile,
                                            ])
                                        }
                                        onSelect={paseoSelectionSet}
                                        preview={{ railKey: "antigravity" }}
                                        profiles={profiles}
                                        selection={paseoSelection}
                                        services={PASEO_RUNTIMES}
                                        variant="ghost"
                                    />
                                    <HappyAgentSessionControls
                                        fields={["effort", "permission"]}
                                        menuPlacement="above"
                                        menus={{
                                            modelOptions: [],
                                            effortOptions: [
                                                {
                                                    level: "low",
                                                    label: "Low",
                                                    current: false,
                                                    isDefault: false,
                                                },
                                                {
                                                    level: "medium",
                                                    label: "Medium",
                                                    current: false,
                                                    isDefault: false,
                                                },
                                                {
                                                    level: "high",
                                                    label: "High",
                                                    current: true,
                                                    isDefault: true,
                                                },
                                            ],
                                            permissionModeOptions: [
                                                { mode: "auto", label: "Auto", current: false },
                                                {
                                                    mode: "full_access",
                                                    label: "Full access",
                                                    current: true,
                                                },
                                            ],
                                            serviceTierOptions: [],
                                            currentProviderId: "antigravity",
                                            currentModelId: "antigravity/gemini-4-carbon",
                                            currentAccount: "available",
                                            currentEffort: "high",
                                            currentPermissionMode: "full_access",
                                        }}
                                        onEffortChange={() => undefined}
                                        onPermissionModeChange={() => undefined}
                                        onServiceTierChange={() => undefined}
                                        variant="ghost"
                                    />
                                </div>
                            }
                            mentions={[]}
                            onAttachmentsSelect={() => undefined}
                            onSend={() => undefined}
                            onValueChange={() => undefined}
                            placeholder="Message Hermit…"
                            value=""
                        />
                    </div>
                </div>
            </Specimen>

            <Specimen
                number="00b"
                label="Profiles rail & one-click presets"
                detail="Profiles lists saved model + effort + permissions presets above Create profile, with an inline pencil action to open the profile editor."
                stage="surface"
            >
                <div style={{ paddingBottom: 440 }}>
                    <div
                        data-screen="00b-paseo-profiles"
                        style={{
                            display: "flex",
                            alignItems: "flex-end",
                            width: 680,
                            height: 470,
                            padding: 16,
                        }}
                    >
                        <ComposerModelControl
                            onProfileSave={() => undefined}
                            preview={{ railKey: "profiles" }}
                            profiles={profiles}
                            selection={paseoSelection}
                            services={PASEO_RUNTIMES}
                            side="top"
                            variant="outline"
                        />
                    </div>
                </div>
            </Specimen>

            <Specimen
                number="01"
                label="Cross-runtime search"
                detail="Typing a query hides the left rail while preserving the 560×392 frame and ranks matching profiles and models across every runtime (folded models included, tagged with their fold)."
                stage="surface"
            >
                <Anchor below={440} height={470} width={680}>
                    <ComposerModelControl
                        onProfileSave={() => undefined}
                        preview={{ query: "opus" }}
                        profiles={profiles}
                        selection={paseoSelection}
                        services={PASEO_RUNTIMES}
                        side="top"
                        variant="outline"
                    />
                </Anchor>
            </Specimen>

            <Specimen
                number="02"
                label="Inline profile editor"
                detail="Creating or editing a profile stays inside the fixed 560×392 popover frame using stock FieldGroup, Input, and Select controls."
                stage="surface"
            >
                <div style={{ paddingBottom: 440 }}>
                    <div
                        data-screen="02-paseo-profile-editor"
                        style={{
                            display: "flex",
                            alignItems: "flex-end",
                            width: 680,
                            height: 470,
                            padding: 16,
                        }}
                    >
                        <ComposerModelControl
                            currentServiceTier="priority"
                            onProfileRemove={() => undefined}
                            onProfileSave={() => undefined}
                            preview={{ editingProfiles: true }}
                            profiles={profiles}
                            selection={paseoSelection}
                            services={PASEO_RUNTIMES}
                            side="top"
                            variant="outline"
                        />
                    </div>
                </div>
            </Specimen>

            <Specimen
                number="03"
                label="Closed ghost toolbar pills"
                detail="Resting composer footer with quiet ghost pills for Model, Effort, and Permission."
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", width: 800 }}>
                    <Composer
                        leadingControl={
                            <div className="flex min-w-0 items-center gap-1">
                                <ComposerModelControl
                                    profiles={profiles}
                                    selection={paseoSelection}
                                    services={PASEO_RUNTIMES}
                                    variant="ghost"
                                />
                            </div>
                        }
                        mentions={[]}
                        onAttachmentsSelect={() => undefined}
                        onSend={() => undefined}
                        onValueChange={() => undefined}
                        placeholder="Message Hermit…"
                        value=""
                    />
                </div>
            </Specimen>

            <Specimen
                number="04"
                label="Pill usage warnings"
                detail="Low weekly remaining quota displays a solid badge; exhausted quota displays a destructive 0% badge."
                stage="surface"
            >
                <div className="flex flex-wrap items-center gap-6">
                    <Pill usageWatch={claudeWeekLow} />
                    <Pill usageWatch={claudeWeekSpent} />
                </div>
            </Specimen>

            <Specimen
                number="05"
                label="Hidden and unavailable account notices"
                detail="A hidden account shows a quiet tooltip icon; a switched-off account opens a troubleshooting popover to ask Chief of Staff."
                stage="surface"
            >
                <Anchor height={380} width={760}>
                    <div className="flex items-center gap-8">
                        <ComposerModelControl
                            accountNotice={{ kind: "hidden" }}
                            selection={{
                                service: "happy",
                                account: "claude_hidden",
                                model: "anthropic/opus-5-5",
                                effort: "high",
                            }}
                            selectionModel={OPUS_5_5}
                            services={PASEO_RUNTIMES}
                            usageWatch={usageWatch}
                        />
                        <ComposerModelControl
                            accountNotice={UNAVAILABLE_NOTICE}
                            preview={{ accountNoticeOpen: true }}
                            selection={{
                                service: "happy",
                                account: "grok_api",
                                model: "xai/grok-4.7",
                                effort: "medium",
                            }}
                            selectionModel={{ ...GROK_4_7, disabled: true }}
                            services={PASEO_RUNTIMES}
                            usageWatch={usageWatch}
                        />
                    </div>
                </Anchor>
            </Specimen>

            <Specimen
                number="06"
                label="Models not configured"
                detail="When no models are configured on the daemon, the pill disables cleanly."
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", width: 800 }}>
                    <Composer
                        disabled
                        mentions={[]}
                        modelControl={
                            <ComposerModelControl
                                selection={{
                                    service: "happy",
                                    account: "bedrock",
                                    model: "openai/gpt-5.6-sol",
                                }}
                                services={[]}
                            />
                        }
                        onAttachmentsSelect={() => undefined}
                        onSend={() => undefined}
                        onValueChange={() => undefined}
                        placeholder="Configure models to start messaging…"
                        value=""
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
