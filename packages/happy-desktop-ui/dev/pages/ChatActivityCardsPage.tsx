import { useState, type ReactNode } from "react";
import { AgentDesk, type DeskListItem, type DeskRun } from "../../src/AgentDesk";
import { AgentRunCard, type AgentRun, type AgentRunStep } from "../../src/AgentRunCard";
import { AgentTracePanel, type AgentTracePanelEntry } from "../../src/AgentTracePanel";
import { AgentTraceRow } from "../../src/AgentTraceRow";
import {
    ApprovalCard,
    type ApprovalRequest,
    type ApprovalResolution,
} from "../../src/ApprovalCard";
import { WorkCoordinationSummary } from "../../src/WorkCoordinationSummary";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-014";

const column = (width: number): Record<string, string> => ({
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "24px",
    width: `${String(width)}px`,
});

const noop = () => {};

const request: ApprovalRequest = {
    action: "edit config/releases/onboarding.json",
    agent: "Release bot",
    impact: "Changes what new users see on first launch",
    initials: "RB",
    reason: "The onboarding flag ships to everyone on the next release, so a person signs off first.",
    resources: ["config/releases", "onboarding"],
    title: "Turn on the new onboarding for everyone",
    typeLabel: "Permission",
};

function Approval(props: { resolution: ApprovalResolution; expanded?: boolean }) {
    const [expanded, setExpanded] = useState(props.expanded ?? false);
    const [resolution, setResolution] = useState(props.resolution);
    return (
        <ApprovalCard
            expanded={expanded}
            onExpandedChange={setExpanded}
            onResolutionChange={setResolution}
            request={request}
            resolution={resolution}
        />
    );
}

const steps: AgentRunStep[] = [
    { label: "Reproduced flake (14/200 fails)", status: "done" },
    { label: "Rewrote refresh queue", status: "working" },
    { label: "Run the suite 200 times", status: "pending" },
];

const reviewRun: AgentRun = {
    agent: "Codex",
    branch: "fix/auth-flake",
    initials: "CX",
    stats: { added: 164, files: 6, note: "tests passing", removed: 38, steps: 12 },
    status: "review",
    steps,
    title: "Fix the flaky token refresh test",
};

const workingRun: AgentRun = {
    agent: "Claude",
    initials: "CL",
    progress: 58,
    stats: { note: "step 7 of 12", steps: 12 },
    status: "working",
    steps,
    title: "Draft the release notes",
};

const queuedRun: AgentRun = {
    agent: "Triage bot",
    initials: "TB",
    status: "queued",
    steps: [],
    title: "Weekly triage sweep",
};

const completeRun: AgentRun = {
    agent: "Codex",
    branch: "fix/rate-limit-status",
    initials: "CX",
    stats: { added: 2521, files: 12, removed: 4 },
    status: "complete",
    steps: [
        { label: "Found the 500 path", status: "done" },
        { label: "Returned 429 with Retry-After", status: "done" },
    ],
    title: "Rate limiter returns 500 not 429",
};

function Run(props: {
    run: AgentRun;
    expanded?: boolean;
    actions?: boolean;
    children?: ReactNode;
}) {
    const [expanded, setExpanded] = useState(props.expanded ?? false);
    return (
        <AgentRunCard
            {...(props.actions
                ? {
                      actions: [
                          { id: "review", label: "Review diff", variant: "primary" as const },
                          { id: "discard", label: "Discard" },
                      ],
                  }
                : {})}
            expanded={expanded}
            onAction={noop}
            onExpandedChange={setExpanded}
            run={props.run}
        >
            {props.children}
        </AgentRunCard>
    );
}

const deskRuns: DeskRun[] = [
    {
        agent: "QA bot",
        detail: "iPhone 15 ✓ · Pixel 9 ✓ · iPhone SE running…",
        eta: "4m left",
        id: "r-farm",
        initials: "QA",
        progress: 62,
        title: "Device farm run",
    },
    {
        agent: "Claude",
        eta: "writing",
        id: "r-notes",
        initials: "CL",
        progress: 30,
        title: "Release notes draft",
    },
];
const deskQueued: DeskListItem[] = [
    { id: "q-triage", meta: "Fri 9:00", title: "Weekly triage sweep" },
    { icon: "branch", id: "q-backport", meta: "after review", title: "Backport fix to v2.2" },
];
const deskDone: DeskListItem[] = [
    { id: "d-eng479", meta: "merged", title: "ENG-479 rate limiter fix" },
    { id: "d-sup88", meta: "posted", title: "SUP-88 triage summary" },
];

const traceStart = Date.UTC(2026, 11, 8, 14, 3, 11);
const traceEntries: AgentTracePanelEntry[] = [
    {
        id: "e1",
        kind: "reasoning",
        title: "Thinking",
        detail: "planning the trace panel layout",
        status: "complete",
        occurredAt: traceStart,
    },
    {
        id: "e2",
        kind: "tool",
        title: "Read file",
        detail: "packages/happy-desktop-ui/src/AgentTracePanel.tsx",
        status: "complete",
        occurredAt: traceStart + 4_000,
    },
    {
        id: "e3",
        kind: "terminal",
        title: "Ran typecheck",
        detail: "pnpm --dir packages/happy-desktop-ui typecheck",
        status: "failed",
        occurredAt: traceStart + 31_000,
    },
    {
        id: "e4",
        kind: "subagent",
        title: "Delegated review",
        status: "running",
        occurredAt: traceStart + 62_000,
    },
];

function Panel(props: { children: ReactNode; width: number; height: number }) {
    return (
        <div
            style={{
                background: "var(--background)",
                border: "1px solid var(--border)",
                display: "flex",
                flexDirection: "column",
                height: `${String(props.height)}px`,
                width: `${String(props.width)}px`,
            }}
        >
            {props.children}
        </div>
    );
}

export function ChatActivityCardsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The transcript's and the side panel's activity cards — approval gates, agent runs, the agent desk, the trace panel and control, and the coordination outcome — as stock shadcn compositions."
            title="Chat activity cards"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="stock Card size sm · header with type Badge · action line and Details · Approve / Request changes"
                    label="Approval · pending"
                    number="A-01"
                    stage="app"
                >
                    <div style={column(620)}>
                        <Approval resolution="pending" />
                        <DimensionRule label="620px" />
                    </div>
                </Specimen>
                <Specimen
                    detail="Details open: impact and resources in the Collapsible"
                    label="Approval · details"
                    number="A-02"
                    stage="app"
                >
                    <div style={column(620)}>
                        <Approval expanded resolution="pending" />
                    </div>
                </Specimen>
                <Specimen
                    detail="the decision replaces the buttons"
                    label="Approval · decided"
                    number="A-03"
                    stage="app"
                >
                    <div style={column(620)}>
                        <Approval resolution="approved" />
                        <Approval resolution="denied" />
                    </div>
                </Specimen>
                <Specimen
                    detail="stock Card · status Badge and toggle in CardAction · diff and branch · steps as a Trace · footer Buttons"
                    label="Agent run · review, opened"
                    number="R-01"
                    stage="app"
                >
                    <div style={column(560)}>
                        <Run actions expanded run={reviewRun} />
                    </div>
                </Specimen>
                <Specimen
                    detail="stock Progress while running · queued and completed runs closed"
                    label="Agent run · states"
                    number="R-02"
                    stage="app"
                >
                    <div style={column(560)}>
                        <Run run={workingRun} />
                        <Run run={queuedRun} />
                        <Run run={completeRun} />
                    </div>
                </Specimen>
                <Specimen
                    detail="340px panel · running runs as small Cards with Progress · queued and done as Items"
                    label="Agent desk"
                    number="D-01"
                    stage="app"
                >
                    <div style={column(388)}>
                        <Panel height={560} width={340}>
                            <AgentDesk
                                done={deskDone}
                                onItemSelect={noop}
                                queued={deskQueued}
                                running={deskRuns}
                            />
                        </Panel>
                    </div>
                </Specimen>
                <Specimen
                    detail="56px header with Badge and close · entries as one Trace · running Spinner · failed in destructive"
                    label="Trace panel"
                    number="T-01"
                    stage="app"
                >
                    <div style={column(408)}>
                        <Panel height={360} width={360}>
                            <AgentTracePanel
                                entries={traceEntries}
                                entryCount={traceEntries.length}
                                onClose={noop}
                                status="running"
                                title="Claude"
                            />
                        </Panel>
                    </div>
                </Specimen>
                <Specimen
                    detail="loading, error and empty as stock Empty"
                    label="Trace panel · states"
                    number="T-02"
                    stage="app"
                >
                    {/* Three 360px panels are wider than the stage: they wrap
                        rather than run under the card's edge. */}
                    <div style={{ ...column(1080), flexDirection: "row", flexWrap: "wrap" }}>
                        <Panel height={260} width={360}>
                            <AgentTracePanel
                                entries={[]}
                                entryCount={0}
                                loading
                                status="pending"
                                title="Claude"
                            />
                        </Panel>
                        <Panel height={260} width={360}>
                            <AgentTracePanel
                                entries={[]}
                                entryCount={0}
                                error="Could not load activity for this turn."
                                status="failed"
                                title="Claude"
                            />
                        </Panel>
                        <Panel height={260} width={360}>
                            <AgentTracePanel
                                entries={[]}
                                entryCount={0}
                                onClose={noop}
                                status="complete"
                                title="Claude"
                            />
                        </Panel>
                    </div>
                </Specimen>
                <Specimen
                    detail="meta: ghost xs Button with counts · row: a Trace line, running and settled"
                    label="Trace control"
                    number="T-03"
                    stage="app"
                >
                    <div style={{ ...column(480), alignItems: "flex-start" }}>
                        <AgentTraceRow
                            entryCount={14}
                            onOpen={noop}
                            status="complete"
                            toggles
                            toolCallCount={9}
                            totalTokens={48_200}
                            variant="meta"
                        />
                        <AgentTraceRow
                            detail="pnpm --dir packages/happy-desktop-ui typecheck"
                            entryCount={6}
                            kind="terminal"
                            onOpen={noop}
                            status="running"
                            title="Running typecheck"
                        />
                        <AgentTraceRow entryCount={14} onOpen={noop} status="complete" />
                        <AgentTraceRow entryCount={3} onOpen={noop} status="failed" />
                    </div>
                </Specimen>
                <Specimen
                    detail="stock Card: title, outcome, outline Buttons to the affected work"
                    label="Coordination outcome"
                    number="W-01"
                    stage="app"
                >
                    <div style={column(640)}>
                        <WorkCoordinationSummary
                            links={[
                                { id: "pr", label: "Open PR #482", onOpen: noop },
                                { id: "task", label: "ENG-479", onOpen: noop },
                            ]}
                            text="Codex took the rate limiter fix and Claude moved to the release notes, so neither waits on the other."
                            title="Split the release work"
                        />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
