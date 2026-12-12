import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { AgentRunCard, type AgentRun, type AgentRunStep } from "./AgentRunCard";
import { createRenderer } from "./testing";

const steps: AgentRunStep[] = [
    { label: "Reproduced flake (14/200 fails)", status: "done" },
    { label: "Rewrote refresh queue", status: "working" },
    { label: "Run device farm verification", status: "pending" },
];

const completeSteps: AgentRunStep[] = [
    { label: "Bisect 429 regression", status: "done" },
    { label: "Patch limiter middleware", status: "working" },
    {
        label: "Verify limiter behavior across the full mobile regression matrix",
        status: "pending",
    },
];

const reviewRun: AgentRun = {
    agent: "Codex",
    branch: "fix/auth-flake",
    initials: "CX",
    stats: { added: 164, files: 6, note: "tests passing", removed: 38, steps: 12 },
    status: "review",
    steps,
    title: "Fix flaky auth token refresh tests",
    tone: "mint",
};

const workingRun: AgentRun = {
    agent: "Claude",
    initials: "CL",
    progress: 50,
    stats: { note: "step 7 of 12", steps: 12 },
    status: "working",
    steps,
    title: "Draft release notes for mobile v2",
    tone: "ember",
};

/** Long-title variant: must wrap inside the narrow 440 lane. */
const workingLongRun: AgentRun = {
    ...workingRun,
    title: "Migrate the payments retry pipeline to idempotent consumer groups",
};

const queuedRun: AgentRun = {
    agent: "Codex",
    initials: "CX",
    status: "queued",
    steps: [],
    title: "Weekly triage sweep",
    tone: "mint",
};

/* 4-digit and 1-digit diffstat coverage next to review's 3- and 2-digit. */
const completeRun: AgentRun = {
    agent: "Codex",
    branch: "fix/rate-limit-status",
    initials: "CX",
    stats: { added: 2521, files: 12, removed: 4 },
    status: "complete",
    steps: completeSteps,
    title: "Rate limiter returns 500 not 429",
    tone: "mint",
};

const part = (root: Element, name: string) =>
    root.querySelector<HTMLElement>(`[data-happy-desktop-ui="agent-run-card-${name}"]`);

it("names the review run, its diff and branch, and reports its toggle and actions", async () => {
    const expandedCalls: boolean[] = [];
    const actionCalls: string[] = [];
    const view = createRenderer().render(
        () => (
            <AgentRunCard
                actions={[
                    { id: "review-diff", label: "Review diff", variant: "primary" },
                    { id: "open-channel", label: "Open in #eng-core" },
                ]}
                data-testid="run-review"
                expanded={false}
                onAction={(id) => actionCalls.push(id)}
                onExpandedChange={(next) => expandedCalls.push(next)}
                run={reviewRun}
            />
        ),
        { width: 704, height: 260, padding: 12 },
    );
    await view.ready();

    const review = view.$('[data-testid="run-review"]').element;
    expect(review.getAttribute("data-status")).toBe("review");
    expect(part(review, "title")?.textContent).toBe("Fix flaky auth token refresh tests");
    expect(part(review, "name")?.textContent).toBe("Codex · run");
    expect(review.querySelector('[data-happy-desktop-ui="badge"]')?.textContent).toBe(
        "Needs review",
    );

    // The diff counts, the run's facts, and its branch.
    expect(part(review, "added")?.textContent).toBe("+164");
    expect(part(review, "removed")?.textContent).toBe("−38");
    expect(part(review, "detail")?.textContent).toBe("6 files · 12 steps · tests passing");
    expect(part(review, "branch-name")?.textContent).toBe("fix/auth-flake");

    // The footer's buttons, in order.
    const buttons = [
        ...part(review, "actions")!.querySelectorAll<HTMLButtonElement>(
            '[data-happy-desktop-ui="button"]',
        ),
    ];
    expect(buttons.map((button) => button.textContent)).toEqual([
        "Review diff",
        "Open in #eng-core",
    ]);

    // Collapsed cards hide steps and the children slot.
    expect(part(review, "steps")).toBeNull();
    expect(part(review, "body")).toBeNull();

    // Interactions: the expand toggle and action clicks report upward.
    const toggle = part(review, "toggle") as HTMLButtonElement;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.getAttribute("aria-label")).toBe("Expand run details");
    toggle.click();
    expect(expandedCalls).toEqual([true]);
    buttons[0]!.click();
    buttons[1]!.click();
    expect(actionCalls).toEqual(["review-diff", "open-channel"]);

    await view.screenshot("AgentRunCard.test");
});

it("shows progress only while a run works, and names every status", async () => {
    const view = createRenderer()
        .render(
            () => (
                <AgentRunCard
                    data-testid="run-working"
                    expanded={false}
                    onExpandedChange={() => {}}
                    run={workingRun}
                />
            ),
            { width: 704, height: 200, padding: 12 },
        )
        .render(
            () => (
                <AgentRunCard
                    data-testid="run-over"
                    expanded={false}
                    onExpandedChange={() => {}}
                    run={{ ...workingRun, progress: 140 }}
                />
            ),
            { width: 464, height: 200, padding: 12 },
        )
        .render(
            () => (
                <AgentRunCard
                    data-testid="run-queued"
                    expanded={false}
                    onExpandedChange={() => {}}
                    run={queuedRun}
                />
            ),
            { width: 464, height: 140, padding: 12 },
        )
        .render(
            () => (
                <AgentRunCard
                    data-testid="run-complete"
                    expanded={false}
                    onExpandedChange={() => {}}
                    run={completeRun}
                />
            ),
            { width: 464, height: 200, padding: 12 },
        );
    await view.ready();

    const card = (id: string) => view.$(`[data-testid="${id}"]`).element;
    const badge = (id: string) =>
        card(id).querySelector('[data-happy-desktop-ui="badge"]')?.textContent;

    expect(badge("run-working")).toBe("Running");
    expect(part(card("run-working"), "progress")?.getAttribute("aria-valuenow")).toBe("50");
    expect(part(card("run-working"), "detail")?.textContent).toBe("12 steps · step 7 of 12");
    // A value past the end is clamped.
    expect(part(card("run-over"), "progress")?.getAttribute("aria-valuenow")).toBe("100");

    expect(badge("run-queued")).toBe("Queued");
    expect(part(card("run-queued"), "progress")).toBeNull();
    // A queued run with no stats or branch states no facts.
    expect(part(card("run-queued"), "meta")).toBeNull();
    expect(part(card("run-queued"), "branch")).toBeNull();

    expect(badge("run-complete")).toBe("Completed");
    expect(part(card("run-complete"), "progress")).toBeNull();
    expect(part(card("run-complete"), "added")?.textContent).toBe("+2.5k");
    expect(part(card("run-complete"), "removed")?.textContent).toBe("−4");
    expect(part(card("run-complete"), "detail")?.textContent).toBe("12 files");

    await view.screenshot("AgentRunCard.status.test");
});

it("opens its steps and children slot, caps its width, and wraps a long title inside", async () => {
    const view = createRenderer()
        .render(
            () => (
                <AgentRunCard
                    actions={[{ id: "open-channel", label: "Open in #eng-core" }]}
                    data-testid="run-complete"
                    expanded={true}
                    onExpandedChange={() => {}}
                    run={completeRun}
                >
                    <div data-testid="diff-marker" style={{ height: "40px" }} />
                </AgentRunCard>
            ),
            { width: 464, height: 420, padding: 12 },
        )
        .render(
            () => (
                <AgentRunCard
                    data-testid="run-working"
                    expanded={true}
                    onExpandedChange={() => {}}
                    run={workingLongRun}
                />
            ),
            { width: 464, height: 320, padding: 12 },
        )
        .render(
            () => (
                <AgentRunCard
                    data-testid="run-queued"
                    expanded={true}
                    onExpandedChange={() => {}}
                    run={queuedRun}
                />
            ),
            { width: 464, height: 140, padding: 12 },
        )
        .render(
            () => (
                <AgentRunCard
                    data-testid="run-wide"
                    expanded={false}
                    onExpandedChange={() => {}}
                    run={queuedRun}
                />
            ),
            { width: 760, height: 140, padding: 12 },
        );
    await view.ready();

    // Expanded: the toggle says so, every step is listed with its status, and
    // the children slot follows the steps.
    const complete = view.$('[data-testid="run-complete"]').element;
    const toggle = part(complete, "toggle")!;
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.getAttribute("aria-label")).toBe("Collapse run details");
    const stepRows = [
        ...complete.querySelectorAll<HTMLElement>('[data-happy-desktop-ui="agent-run-card-step"]'),
    ];
    expect(
        stepRows.map((row) => [
            row.getAttribute("data-step-status"),
            row.querySelector('[data-happy-desktop-ui="agent-run-card-step-label"]')?.textContent,
        ]),
    ).toEqual(completeSteps.map((step) => [step.status, step.label]));
    const body = part(complete, "body")!;
    expect(body.querySelector('[data-testid="diff-marker"]')).not.toBeNull();
    expect(body.getBoundingClientRect().top).toBeGreaterThan(
        part(complete, "steps")!.getBoundingClientRect().bottom,
    );

    // A long title wraps to more than one line inside the 440 card.
    const working = view.$('[data-testid="run-working"]');
    const title = view.$(
        '[data-testid="run-working"] [data-happy-desktop-ui="agent-run-card-title"]',
    );
    expect(working.bounds().width).toBe(440);
    expect(title.bounds().height).toBeGreaterThan(
        Number.parseFloat(title.computedStyle("line-height")),
    );
    expect(title.bounds().x + title.bounds().width).toBeLessThanOrEqual(
        working.bounds().x + working.bounds().width,
    );

    // An expanded run with no steps draws no step list.
    expect(part(view.$('[data-testid="run-queued"]').element, "steps")).toBeNull();

    // The card caps at 680 in a wider lane.
    expect(view.$('[data-testid="run-wide"]').bounds().width).toBe(680);

    await view.screenshot("AgentRunCard.expanded.test");
});
