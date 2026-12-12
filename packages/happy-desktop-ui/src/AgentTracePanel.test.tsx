import { expect, it } from "vitest";
import { type ReactNode } from "react";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles.css";
import { AgentTracePanel, type AgentTracePanelEntry } from "./AgentTracePanel";
import { createRenderer } from "./testing";

/* Fixed UTC instants: the panel formats HH:MM:SS with plain UTC epoch math. */
const T0 = Date.UTC(2026, 5, 12, 14, 3, 7);

const entries: readonly AgentTracePanelEntry[] = [
    { id: "e-1", kind: "status", title: "Turn started", status: "complete", occurredAt: T0 },
    {
        id: "e-2",
        kind: "reasoning",
        title: "Thinking",
        detail: "planning the trace panel layout",
        status: "complete",
        occurredAt: Date.UTC(2026, 5, 12, 14, 3, 11),
    },
    {
        id: "e-3",
        kind: "subagent",
        title: "Explore server routes",
        detail: "searching for the turn-trace persistence actions",
        status: "complete",
        occurredAt: Date.UTC(2026, 5, 12, 14, 3, 18),
        completedAt: Date.UTC(2026, 5, 12, 14, 4, 21),
    },
    {
        id: "e-4",
        kind: "tool",
        title: "Read",
        detail: "packages/happy-desktop-state/src/index.ts",
        status: "complete",
        occurredAt: Date.UTC(2026, 5, 12, 14, 3, 28),
    },
    {
        id: "e-5",
        kind: "terminal",
        title: "Terminal",
        detail: "pnpm --dir packages/happy-desktop-state typecheck",
        status: "failed",
        occurredAt: Date.UTC(2026, 5, 12, 14, 3, 55),
    },
    {
        id: "e-6",
        kind: "tool",
        title: "Edit",
        detail: "sources/modules/traces/traceAppendEntry.ts",
        status: "complete",
        occurredAt: Date.UTC(2026, 5, 12, 14, 4, 10),
    },
    {
        id: "e-7",
        kind: "response",
        title: "Drafting response",
        status: "running",
        occurredAt: Date.UTC(2026, 5, 12, 14, 4, 35),
    },
    {
        id: "e-8",
        kind: "status",
        title: "Waiting on background terminal",
        status: "running",
        occurredAt: Date.UTC(2026, 5, 12, 9, 5, 0),
    },
];

function host(children: ReactNode, testid: string, height: number) {
    return (
        <div
            data-testid={testid}
            style={{
                background: "#ffffff",
                display: "flex",
                flexDirection: "column",
                height: `${height}px`,
                overflow: "hidden",
                width: "288px",
            }}
        >
            {children}
        </div>
    );
}

it("lays out the header, the scrollport, and one Trace line per entry with its time", async () => {
    let closed = 0;
    const view = createRenderer();
    view.render(
        () =>
            host(
                <AgentTracePanel
                    data-testid="tp-running"
                    entries={entries}
                    entryCount={8}
                    onClose={() => (closed += 1)}
                    status="running"
                    title="Codey"
                />,
                "tp-running-host",
                520,
            ),
        { width: 288, height: 520 },
    );
    await view.ready();

    /* ---- Root: fills the 288×520 panel region as a flex column ----------- */

    const panel = view.$('[data-testid="tp-running"]');
    expect(panel.element.tagName).toBe("SECTION");
    expect(panel.element.getAttribute("data-status")).toBe("running");
    expect(panel.bounds()).toMatchObject({ width: 288, height: 520 });
    expect(panel.computedStyles(["display", "flex-direction"])).toEqual({
        display: "flex",
        "flex-direction": "column",
    });

    /* ---- Header: title, step count, status Badge, and close -------------- */

    const header = view.$('[data-testid="tp-running"] [data-happy-desktop-ui="toolbar"]');
    expect(header.height()).toBe(56);
    expect(header.width()).toBe(288);
    expect(
        view.$('[data-testid="tp-running"] [data-happy-desktop-ui="toolbar-title"]').element
            .textContent,
    ).toBe("Codey");
    expect(
        view.$('[data-testid="tp-running"] [data-happy-desktop-ui="toolbar-subtitle"]').element
            .textContent,
    ).toBe("8 steps");
    expect(
        view.$('[data-testid="tp-running"] [data-happy-desktop-ui="badge"]').element.textContent,
    ).toBe("Running");
    const close = view.$('[data-testid="tp-running"] button[aria-label="Close trace"]');
    (close.element as HTMLButtonElement).click();
    expect(closed).toBe(1);

    /* ---- Body: the scrollport fills the rest of the panel ----------------- */

    const body = view.$(
        '[data-testid="tp-running"] [data-happy-desktop-ui="agent-trace-panel-body"]',
    );
    expect(body.bounds().width).toBe(288);
    expect(body.bounds().height).toBe(464);
    expect(body.bounds().y - panel.bounds().y).toBe(56);
    /* The host frames the region; the viewport inside it owns the scrolling. */
    expect(
        view
            .$(
                '[data-testid="tp-running"] [data-happy-desktop-ui="agent-trace-panel-body"] [data-scrollbar-viewport]',
            )
            .computedStyle("overflow-y"),
    ).toBe("auto");

    /* ---- Entries: one line each, in order, with its kind and status ------ */

    const rows = Array.from(
        panel.element.querySelectorAll('[data-happy-desktop-ui="agent-trace-panel-entry"]'),
    ) as HTMLElement[];
    expect(rows.length).toBe(8);
    expect(rows.map((row) => row.getAttribute("data-kind"))).toEqual([
        "status",
        "reasoning",
        "subagent",
        "tool",
        "terminal",
        "tool",
        "response",
        "status",
    ]);
    expect(rows.map((row) => row.getAttribute("data-entry-status"))).toEqual([
        "complete",
        "complete",
        "complete",
        "complete",
        "failed",
        "complete",
        "running",
        "running",
    ]);
    /* A failed entry is drawn as an error; a running one spins in place of its glyph. */
    expect(rows[4]!.getAttribute("data-status")).toBe("error");
    expect(rows[6]!.getAttribute("data-status")).toBe("running");
    const iconOf = (row: HTMLElement) =>
        row.querySelector('[data-happy-desktop-ui="icon"]')?.getAttribute("data-name");
    expect(iconOf(rows[0]!)).toBe("check-circle");
    expect(iconOf(rows[1]!)).toBe("spark");
    expect(iconOf(rows[2]!)).toBe("branch");
    expect(iconOf(rows[3]!)).toBe("terminal");
    expect(iconOf(rows[4]!)).toBe("terminal");
    expect(iconOf(rows[6]!)).toBeUndefined();
    expect(rows[6]!.querySelector('[data-slot="spinner"], [role="status"]')).not.toBeNull();

    /* Title, mono detail, and UTC time, on one line. */
    const part = (row: HTMLElement, name: string) =>
        row.querySelector<HTMLElement>(`[data-happy-desktop-ui="agent-trace-panel-entry-${name}"]`);
    expect(part(rows[1]!, "title")?.textContent).toBe("Thinking");
    expect(part(rows[1]!, "detail")?.textContent).toBe("planning the trace panel layout");
    expect(part(rows[1]!, "time")?.textContent).toBe("14:03:11");
    expect(part(rows[0]!, "time")?.textContent).toBe("14:03:07");
    expect(part(rows[7]!, "time")?.textContent).toBe("09:05:00");
    /* An entry without a detail renders no detail node. */
    expect(part(rows[0]!, "detail")).toBeNull();
    /* A long detail truncates rather than pushing the time out of the row. */
    for (const row of rows) {
        const time = part(row, "time")!.getBoundingClientRect();
        expect(time.right, row.dataset.kind).toBeLessThanOrEqual(
            body.element.getBoundingClientRect().right,
        );
    }

    /* First entry is fully visible and painted at the top of the scrollport. */
    expect(rows[0]!.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        body.element.getBoundingClientRect().top,
    );
    expect(
        (
            await view
                .$(
                    '[data-testid="tp-running"] [data-happy-desktop-ui="agent-trace-panel-entries"] > :nth-child(1) [data-happy-desktop-ui="agent-trace-panel-entry-title"]',
                )
                .visibleMetrics()
        ).pixelCount,
    ).toBeGreaterThan(0);

    await view.screenshot("AgentTracePanel.test");
}, 120_000);

it("scrolls overflowing traces and fills the region with its loading, error, and empty states", async () => {
    const many: AgentTracePanelEntry[] = Array.from({ length: 20 }, (_, index) => ({
        id: `m-${index + 1}`,
        kind: index % 2 === 0 ? "tool" : "reasoning",
        title: `Step ${index + 1}`,
        detail: `sources/modules/traces/step-${index + 1}.ts`,
        status: "complete",
        occurredAt: T0 + index * 9_000,
    }));
    const view = createRenderer();
    view.render(
        () =>
            host(
                <AgentTracePanel
                    data-testid="tp-scroll"
                    entries={many}
                    entryCount={20}
                    status="running"
                    title="Codey"
                />,
                "tp-scroll-host",
                320,
            ),
        { width: 288, height: 320 },
    );
    view.render(
        () =>
            host(
                <AgentTracePanel
                    data-testid="tp-loading"
                    entries={[]}
                    entryCount={0}
                    loading
                    status="pending"
                    title="Codey"
                />,
                "tp-loading-host",
                240,
            ),
        { width: 288, height: 240 },
    );
    view.render(
        () =>
            host(
                <AgentTracePanel
                    closeLabel="Dismiss trace"
                    data-testid="tp-error"
                    entries={[]}
                    entryCount={0}
                    error="Could not load activity for this turn."
                    onClose={() => {}}
                    status="failed"
                    title="Codey"
                />,
                "tp-error-host",
                240,
            ),
        { width: 288, height: 240 },
    );
    view.render(
        () =>
            host(
                <AgentTracePanel
                    data-testid="tp-empty"
                    entries={[]}
                    entryCount={0}
                    status="complete"
                    title="Codey"
                />,
                "tp-empty-host",
                240,
            ),
        { width: 288, height: 240 },
    );
    await view.ready();

    /* ---- Overflow: the scrollport owns scrolling for the full region ------ */

    const body = view.$(
        '[data-testid="tp-scroll"] [data-happy-desktop-ui="agent-trace-panel-body"]',
    );
    expect(body.bounds()).toMatchObject({ width: 288, height: 264 });
    const bodyViewport = view.$(
        '[data-testid="tp-scroll"] [data-happy-desktop-ui="agent-trace-panel-body"] [data-scrollbar-viewport]',
    ).element;
    expect(bodyViewport.scrollHeight).toBeGreaterThan(bodyViewport.clientHeight);
    expect(
        view.$('[data-testid="tp-scroll"] [data-happy-desktop-ui="toolbar-subtitle"]').element
            .textContent,
    ).toBe("20 steps");

    /* First entry visible at the top… */
    const entry = (index: number) =>
        view.$(
            `[data-testid="tp-scroll"] [data-happy-desktop-ui="agent-trace-panel-entries"] > :nth-child(${index})`,
        );
    expect(entry(1).bounds().y).toBeGreaterThanOrEqual(body.bounds().y);

    /* …and after scrolling to the end, the last entry sits fully inside the
     * scrollport, while the header stays put. */
    const headerTop = view
        .$('[data-testid="tp-scroll"] [data-happy-desktop-ui="toolbar"]')
        .bounds().y;
    bodyViewport.scrollTop = bodyViewport.scrollHeight;
    expect(bodyViewport.scrollTop).toBeGreaterThan(0);
    const last = entry(20);
    expect(last.bounds().y).toBeGreaterThanOrEqual(body.bounds().y);
    expect(last.bounds().y + last.bounds().height).toBeLessThanOrEqual(
        body.bounds().y + body.bounds().height,
    );
    expect(
        (
            await view
                .$(
                    '[data-testid="tp-scroll"] [data-happy-desktop-ui="agent-trace-panel-entries"] > :nth-child(20) [data-happy-desktop-ui="agent-trace-panel-entry-title"]',
                )
                .visibleMetrics()
        ).pixelCount,
    ).toBeGreaterThan(0);
    expect(view.$('[data-testid="tp-scroll"] [data-happy-desktop-ui="toolbar"]').bounds().y).toBe(
        headerTop,
    );

    /* ---- States: loading, error, and empty fill the region below the header */

    const stateOf = (testid: string) =>
        view.$(`[data-testid="${testid}"] [data-happy-desktop-ui="agent-trace-panel-state"]`);
    for (const [testid, kind, text] of [
        ["tp-loading", "loading", "Loading activity…"],
        ["tp-error", "error", "Could not load activity for this turn."],
        ["tp-empty", "empty", "No activity yet"],
    ] as const) {
        const state = stateOf(testid);
        expect(state.element.getAttribute("data-state"), testid).toBe(kind);
        expect(state.element.textContent, testid).toBe(text);
        const stateBody = view.$(
            `[data-testid="${testid}"] [data-happy-desktop-ui="agent-trace-panel-body"]`,
        );
        expect(state.bounds().height, testid).toBe(stateBody.bounds().height);
        expect(
            Math.abs(
                state.bounds().x +
                    state.bounds().width / 2 -
                    (stateBody.bounds().x +
                        stateBody.element.querySelector("[data-scrollbar-viewport]")!.clientWidth /
                            2),
            ),
            testid,
        ).toBeLessThanOrEqual(0.5);
    }

    /* ---- Header badges track the turn status ------------------------------ */

    const badgeOf = (testid: string) =>
        view.$(`[data-testid="${testid}"] [data-happy-desktop-ui="badge"]`).element.textContent;
    expect(badgeOf("tp-loading")).toBe("Pending");
    expect(badgeOf("tp-error")).toBe("Failed");
    expect(badgeOf("tp-empty")).toBe("Complete");
    expect(badgeOf("tp-scroll")).toBe("Running");
    expect(
        view.container.querySelector('[data-testid="tp-error"] button[aria-label="Dismiss trace"]'),
    ).not.toBeNull();
    /* No close button when the host passes no onClose. */
    expect(view.container.querySelector('[data-testid="tp-empty"] button')).toBeNull();

    /* Zero-count subtitle uses the singular-aware grammar. */
    expect(
        view.$('[data-testid="tp-empty"] [data-happy-desktop-ui="toolbar-subtitle"]').element
            .textContent,
    ).toBe("0 steps");

    await view.screenshot("AgentTracePanel.states.test");
}, 120_000);
