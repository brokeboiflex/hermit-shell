import { expect, it } from "vitest";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles.css";
import { AgentDesk, type DeskListItem, type DeskRun } from "./AgentDesk";
import { createRenderer } from "./testing";

const RUNNING: DeskRun[] = [
    {
        agent: "Codex",
        detail: "iPhone 15 ✓ · Pixel 9 ✓ · iPhone SE running…",
        eta: "4m left",
        id: "run-device",
        initials: "CX",
        progress: 62,
        title: "Device farm run",
        tone: "mint",
    },
    {
        agent: "Claude",
        eta: "writing",
        id: "run-notes",
        initials: "CL",
        progress: 34,
        title: "Release notes draft",
        tone: "ember",
    },
];

const QUEUED: DeskListItem[] = [
    { id: "q-triage", meta: "Fri 9:00", title: "Weekly triage sweep" },
    { icon: "branch", id: "q-backport", meta: "after review", title: "Backport fix to v2.2" },
];

const DONE: DeskListItem[] = [
    { id: "d-eng479", meta: "merged", title: "ENG-479 rate limiter fix" },
    { id: "d-sup88", meta: "posted", title: "SUP-88 triage summary" },
];

it("fills the 340px shell panel with its header, run cards, and lists that open their work", async () => {
    const selected: string[] = [];
    const view = createRenderer().render(
        () => (
            <div style={{ width: "340px", height: "620px" }}>
                <AgentDesk
                    data-testid="desk"
                    done={DONE}
                    onItemSelect={(id) => selected.push(id)}
                    queued={QUEUED}
                    running={RUNNING}
                />
            </div>
        ),
        { width: 340, height: 620 },
    );
    await view.ready();

    // Root fills the panel as a flex column.
    const desk = view.$('[data-testid="desk"]');
    expect(desk.bounds()).toEqual({ x: 0, y: 0, width: 340, height: 620 });
    expect(desk.computedStyles(["display", "flex-direction"])).toEqual({
        display: "flex",
        "flex-direction": "column",
    });

    // Header: the desk's name and a Badge counting its running work.
    expect(
        view.$('[data-testid="desk"] [data-happy-desktop-ui="toolbar-title"]').element.textContent,
    ).toBe("Agent desk");
    expect(
        view.$('[data-testid="desk"] [data-happy-desktop-ui="toolbar-trailing"]').element
            .textContent,
    ).toBe("2 running");

    // Each run is a labelled group naming its work, its agent and detail, its
    // time left, and a progress bar at its value.
    const runs = desk.element.querySelectorAll<HTMLElement>(
        '[data-happy-desktop-ui="agent-desk-run"]',
    );
    expect(runs.length).toBe(2);
    expect(runs[0]!.getAttribute("role")).toBe("group");
    expect(runs[0]!.getAttribute("aria-label")).toBe("Codex · Device farm run");
    const runPart = (run: HTMLElement, part: string) =>
        run.querySelector(`[data-happy-desktop-ui="agent-desk-run-${part}"]`);
    expect(runPart(runs[0]!, "title")?.textContent).toBe("Device farm run");
    expect(runPart(runs[0]!, "detail")?.textContent).toBe(
        "Codex · iPhone 15 ✓ · Pixel 9 ✓ · iPhone SE running…",
    );
    expect(runPart(runs[0]!, "eta")?.textContent).toBe("4m left");
    expect(runPart(runs[0]!, "track")?.getAttribute("aria-valuenow")).toBe("62");
    expect(runPart(runs[1]!, "detail")?.textContent).toBe("Claude");
    expect(runPart(runs[1]!, "track")?.getAttribute("aria-valuenow")).toBe("34");

    // The lists follow the runs, each under its own label, in order.
    const labels = [
        ...desk.element.querySelectorAll('[data-happy-desktop-ui="agent-desk-section-label"]'),
    ].map((label) => label.textContent);
    expect(labels).toEqual(["Queued", "Done today"]);
    const queued = desk.element.querySelectorAll<HTMLElement>(
        '[data-happy-desktop-ui="agent-desk-queued"]',
    );
    const done = desk.element.querySelectorAll<HTMLElement>(
        '[data-happy-desktop-ui="agent-desk-done"]',
    );
    expect(
        [...queued].map((row) => [
            row.querySelector('[data-happy-desktop-ui="agent-desk-row-title"]')?.textContent,
            row.querySelector('[data-happy-desktop-ui="agent-desk-row-meta"]')?.textContent,
            row.querySelector('[data-happy-desktop-ui="icon"]')?.getAttribute("data-name"),
        ]),
    ).toEqual([
        ["Weekly triage sweep", "Fri 9:00", "clock"],
        ["Backport fix to v2.2", "after review", "branch"],
    ]);
    expect(
        [...done].map((row) =>
            row.querySelector('[data-happy-desktop-ui="icon"]')?.getAttribute("data-name"),
        ),
    ).toEqual(["check", "check"]);

    // Rows are real buttons and report their ids through onItemSelect.
    expect(queued[0]!.tagName).toBe("BUTTON");
    expect(done[0]!.tagName).toBe("BUTTON");
    queued[0]!.click();
    done[1]!.click();
    expect(selected).toEqual(["q-triage", "d-sup88"]);

    await view.screenshot("AgentDesk.test");
});

it("handles custom icons and truncates long labels inside their rows", async () => {
    const view = createRenderer().render(
        () => (
            <AgentDesk
                data-testid="misc"
                done={[
                    {
                        icon: "doc",
                        id: "d-doc",
                        meta: "shipped",
                        title: "Custom-icon done row",
                    },
                ]}
                queued={[
                    {
                        icon: "branch",
                        id: "q-branch",
                        meta: "after review",
                        title: "Backport the flaky retry patch to the v2.2 maintenance branch",
                    },
                ]}
                running={[
                    {
                        agent: "Solo",
                        eta: "2m",
                        id: "run-solo",
                        initials: "C",
                        progress: 5,
                        title: "Long-running dependency upgrade sweep across all workspaces",
                        tone: "violet",
                    },
                ]}
            />
        ),
        { width: 340, height: 320 },
    );
    await view.ready();

    // A custom icon replaces the section's own and paints.
    for (const [section, name] of [
        ["queued", "branch"],
        ["done", "doc"],
    ] as const) {
        const icon = view.$(
            `[data-happy-desktop-ui="agent-desk-${section}"] [data-happy-desktop-ui="icon"]`,
        );
        expect(icon.element.getAttribute("data-name")).toBe(name);
        expect((await icon.visibleMetrics()).pixelCount, `${name} ink`).toBeGreaterThan(0);
    }

    // A long row title truncates with an ellipsis and stays inside its row.
    const row = view.$('[data-happy-desktop-ui="agent-desk-queued"]');
    const title = view.$(
        '[data-happy-desktop-ui="agent-desk-queued"] [data-happy-desktop-ui="agent-desk-row-title"] span',
    );
    expect(title.computedStyle("text-overflow")).toBe("ellipsis");
    expect(title.element.scrollWidth).toBeGreaterThan(title.element.clientWidth);
    expect(title.bounds().x + title.bounds().width).toBeLessThanOrEqual(
        row.bounds().x + row.bounds().width,
    );
    // A long run title wraps inside its card rather than widening it.
    const card = view.$('[data-happy-desktop-ui="agent-desk-run"]');
    const runTitle = view.$('[data-happy-desktop-ui="agent-desk-run-title"]');
    expect(runTitle.bounds().x + runTitle.bounds().width).toBeLessThanOrEqual(
        card.bounds().x + card.bounds().width,
    );
    expect(card.bounds().x + card.bounds().width).toBeLessThanOrEqual(340);
}, 120_000);

it("stays fluid, clamps progress, and scrolls overflowing content", async () => {
    const view = createRenderer()
        .render(
            () => (
                <div style={{ width: "280px", height: "180px" }}>
                    <AgentDesk
                        data-testid="desk-narrow"
                        running={[
                            {
                                agent: "Codex",
                                id: "run-paused",
                                initials: "CX",
                                title: "Nightly sweep",
                                tone: "violet",
                            },
                        ]}
                        runningLabel="PAUSED"
                        title="Codex desk"
                    />
                </div>
            ),
            { width: 280, height: 180 },
        )
        .render(
            () => (
                <div style={{ width: "400px", height: "320px" }}>
                    <AgentDesk
                        data-testid="desk-wide"
                        running={[
                            {
                                agent: "Codex",
                                eta: "finishing",
                                id: "run-over",
                                initials: "CX",
                                progress: 140,
                                title: "Clamped overrun",
                                tone: "mint",
                            },
                            {
                                agent: "Claude",
                                eta: "starting",
                                id: "run-zero",
                                initials: "CL",
                                progress: 0,
                                title: "Just started",
                                tone: "ember",
                            },
                            {
                                agent: "Claude",
                                eta: "1m left",
                                id: "run-quarter",
                                initials: "CL",
                                progress: 25,
                                title: "Quarter done",
                                tone: "violet",
                            },
                            {
                                agent: "Codex",
                                eta: "4m left",
                                id: "run-most",
                                initials: "CX",
                                progress: 62,
                                title: "Mostly there",
                                tone: "ocean",
                            },
                        ]}
                    />
                </div>
            ),
            { width: 400, height: 320 },
        )
        .render(
            () => (
                <div style={{ width: "340px", height: "300px" }}>
                    <AgentDesk
                        data-testid="desk-scroll"
                        done={DONE}
                        queued={QUEUED}
                        running={RUNNING}
                    />
                </div>
            ),
            { width: 340, height: 300 },
        );
    await view.ready();

    // Narrow desk: fluid width, custom title and label, no optional parts.
    const narrow = view.$('[data-testid="desk-narrow"]');
    expect(narrow.bounds()).toEqual({ x: 0, y: 0, width: 280, height: 180 });
    expect(
        view.$('[data-testid="desk-narrow"] [data-happy-desktop-ui="toolbar-title"]').element
            .textContent,
    ).toBe("Codex desk");
    expect(
        view.$('[data-testid="desk-narrow"] [data-happy-desktop-ui="toolbar-trailing"]').element
            .textContent,
    ).toBe("PAUSED");
    const narrowCard = view.$(
        '[data-testid="desk-narrow"] [data-happy-desktop-ui="agent-desk-run"]',
    );
    expect(narrowCard.bounds().x).toBeGreaterThanOrEqual(0);
    expect(narrowCard.bounds().x + narrowCard.bounds().width).toBeLessThanOrEqual(280);
    expect(
        narrow.element.querySelector('[data-happy-desktop-ui="agent-desk-run-track"]'),
    ).toBeNull();
    expect(narrow.element.querySelector('[data-happy-desktop-ui="agent-desk-run-eta"]')).toBeNull();
    expect(
        narrow.element.querySelectorAll('[data-happy-desktop-ui="agent-desk-section-label"]')
            .length,
    ).toBe(0);

    // Wide desk: progress renders 0, 25, 62, and a >100 value clamped to 100,
    // each indicator filling that share of its track.
    const wideTracks = [
        ...view
            .$('[data-testid="desk-wide"]')
            .element.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="agent-desk-run-track"]',
            ),
    ];
    expect(wideTracks.map((track) => track.getAttribute("aria-valuenow"))).toEqual([
        "100",
        "0",
        "25",
        "62",
    ]);
    for (const [index, share] of [1, 0, 0.25, 0.62].entries()) {
        const track = wideTracks[index]!.querySelector<HTMLElement>(
            '[data-slot="progress-track"]',
        )!;
        const fill = wideTracks[index]!.querySelector<HTMLElement>(
            '[data-slot="progress-indicator"]',
        )!;
        const trackWidth = track.getBoundingClientRect().width;
        expect(
            Math.abs(fill.getBoundingClientRect().width - trackWidth * share),
            `fill ${index}`,
        ).toBeLessThanOrEqual(0.5);
    }

    // Constrained desk: the body scrolls while the root keeps its height.
    const scrollDesk = view.$('[data-testid="desk-scroll"]');
    expect(scrollDesk.bounds()).toEqual({ x: 0, y: 0, width: 340, height: 300 });
    const scrollBody = view.$(
        '[data-testid="desk-scroll"] [data-happy-desktop-ui="agent-desk-body"]',
    );
    expect(scrollBody.bounds().y + scrollBody.height()).toBe(300);
    const scrollViewport = view.$(
        '[data-testid="desk-scroll"] [data-happy-desktop-ui="agent-desk-body"] [data-scrollbar-viewport]',
    );
    expect(scrollViewport.computedStyle("overflow-y")).toBe("auto");
    expect(scrollViewport.element.scrollHeight).toBeGreaterThan(
        scrollViewport.element.clientHeight,
    );
    // The header stays put while the body scrolls to its last row.
    const header = view.$('[data-testid="desk-scroll"] [data-happy-desktop-ui="toolbar"]');
    const headerTop = header.bounds().y;
    scrollViewport.element.scrollTop = scrollViewport.element.scrollHeight;
    expect(scrollViewport.element.scrollTop).toBeGreaterThan(0);
    expect(header.bounds().y).toBe(headerTop);

    await view.screenshot("AgentDesk.variants.test");
});
