import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { AgentTraceRow } from "./AgentTraceRow";
import { createRenderer } from "./testing";

it("shows the latest activity while running, the step count once settled, and opens on click", async () => {
    let opened = 0;
    let openedComplete = 0;
    const view = createRenderer();
    view.render(
        () => (
            <div
                style={{
                    background: "#f5f5f5",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    padding: "16px",
                }}
            >
                <AgentTraceRow
                    data-testid="tr-running"
                    detail="evaluating layout constraints for the trace panel"
                    entryCount={12}
                    kind="reasoning"
                    onOpen={() => (opened += 1)}
                    status="running"
                    title="Thinking"
                />
                <AgentTraceRow
                    data-testid="tr-tool"
                    detail="pnpm --dir packages/happy-desktop-ui typecheck"
                    entryCount={4}
                    kind="tool"
                    status="running"
                    title="Bash"
                />
                <AgentTraceRow
                    data-testid="tr-subagent"
                    entryCount={7}
                    kind="subagent"
                    status="running"
                    title="Explore server routes"
                />
                <AgentTraceRow
                    data-testid="tr-complete"
                    entryCount={12}
                    onOpen={() => (openedComplete += 1)}
                    status="complete"
                />
                <AgentTraceRow
                    data-testid="tr-failed"
                    entryCount={3}
                    label="Failed turn activity"
                    open
                    status="failed"
                />
            </div>
        ),
        { width: 420, height: 240 },
    );
    view.render(
        () => (
            <div
                style={{
                    background: "#f5f5f5",
                    display: "flex",
                    flexDirection: "column",
                    padding: "16px",
                }}
            >
                <AgentTraceRow
                    data-testid="tr-narrow"
                    detail="vitest run src/AgentTracePanel.test.tsx --browser.name=firefox"
                    entryCount={23}
                    kind="terminal"
                    status="running"
                    title="Terminal"
                />
            </div>
        ),
        { width: 240, height: 60 },
    );
    await view.ready();

    /* ---- Root: a full-width button row ------------------------------------ */

    const row = view.$('[data-testid="tr-running"]');
    expect(row.element.tagName).toBe("BUTTON");
    expect(row.element.getAttribute("type")).toBe("button");
    expect(row.element.getAttribute("data-status")).toBe("running");
    expect(row.element.getAttribute("aria-label")).toBe("Agent activity");
    expect(row.element.getAttribute("aria-expanded")).toBe("false");

    /* ---- Kind icons map onto existing glyphs; settled rows show their outcome */

    const iconName = (testid: string) =>
        view
            .$(`[data-testid="${testid}"] [data-happy-desktop-ui="icon"]`)
            .element.getAttribute("data-name");
    expect(iconName("tr-running")).toBe("spark");
    expect(iconName("tr-tool")).toBe("terminal");
    expect(iconName("tr-subagent")).toBe("branch");
    expect(iconName("tr-narrow")).toBe("terminal");
    expect(iconName("tr-complete")).toBe("check-circle");
    expect(iconName("tr-failed")).toBe("alert");

    /* ---- Running content: title and detail, no counter --------------------- */

    const title = view.$(
        '[data-testid="tr-running"] [data-happy-desktop-ui="agent-trace-row-title"]',
    );
    expect(title.element.textContent).toBe("Thinking");
    const detail = view.$(
        '[data-testid="tr-running"] [data-happy-desktop-ui="agent-trace-row-detail"]',
    );
    expect(detail.element.textContent).toBe("evaluating layout constraints for the trace panel");
    /* Running rows carry no counter: the churning number was pure noise while
     * the turn streams; the step count appears once the row settles. */
    expect(
        view.container.querySelector(
            '[data-testid="tr-running"] [data-happy-desktop-ui="agent-trace-row-count"]',
        ),
    ).toBeNull();
    /* Glyph, title and detail read left to right on one line. */
    const icon = view.$(
        '[data-testid="tr-running"] [data-happy-desktop-ui="agent-trace-row-icon"]',
    );
    expect(title.bounds().x).toBeGreaterThan(icon.bounds().x + icon.bounds().width - 0.5);
    expect(detail.bounds().x).toBeGreaterThan(title.bounds().x + title.bounds().width - 0.5);
    expect(
        Math.abs(
            title.bounds().y +
                title.bounds().height / 2 -
                (icon.bounds().y + icon.bounds().height / 2),
        ),
    ).toBeLessThanOrEqual(1);
    /* A running row without a detail renders only its glyph and title. */
    expect(
        view.container.querySelector(
            '[data-testid="tr-subagent"] [data-happy-desktop-ui="agent-trace-row-detail"]',
        ),
    ).toBeNull();
    expect(
        view.container.querySelector(
            '[data-testid="tr-subagent"] [data-happy-desktop-ui="agent-trace-row-count"]',
        ),
    ).toBeNull();

    /* ---- Settled rows: View traces with the step count --------------------- */

    expect(
        view.$('[data-testid="tr-complete"] [data-happy-desktop-ui="agent-trace-row-title"]')
            .element.textContent,
    ).toBe("View traces");
    expect(
        view.$('[data-testid="tr-complete"] [data-happy-desktop-ui="agent-trace-row-count"]')
            .element.textContent,
    ).toBe("12 steps");
    expect(
        view.$('[data-testid="tr-failed"] [data-happy-desktop-ui="agent-trace-row-count"]').element
            .textContent,
    ).toBe("3 steps");

    /* ---- Accessibility state and custom label ----------------------------- */

    const failed = view.$('[data-testid="tr-failed"]');
    expect(failed.element.getAttribute("aria-expanded")).toBe("true");
    expect(failed.element.getAttribute("aria-label")).toBe("Failed turn activity");
    expect(failed.element.getAttribute("data-status")).toBe("failed");
    expect(view.$('[data-testid="tr-complete"]').element.getAttribute("data-status")).toBe(
        "complete",
    );

    /* ---- Click fires onOpen ------------------------------------------------ */

    (row.element as HTMLButtonElement).click();
    expect(opened).toBe(1);
    (view.$('[data-testid="tr-complete"]').element as HTMLButtonElement).click();
    (view.$('[data-testid="tr-complete"]').element as HTMLButtonElement).click();
    expect(openedComplete).toBe(2);

    /* ---- Narrow: the detail truncates through the flexible middle ---------- */

    const narrowDetail = view.$(
        '[data-testid="tr-narrow"] [data-happy-desktop-ui="agent-trace-row-detail"] span',
    );
    expect(narrowDetail.element.scrollWidth, "narrow detail truncates").toBeGreaterThan(
        narrowDetail.element.clientWidth,
    );
    const narrowRow = view.$('[data-testid="tr-narrow"]');
    expect(narrowRow.bounds().x + narrowRow.bounds().width).toBeLessThanOrEqual(240);
    expect(
        view.container.querySelector(
            '[data-testid="tr-narrow"] [data-happy-desktop-ui="agent-trace-row-count"]',
        ),
    ).toBeNull();

    await view.screenshot("AgentTraceRow.test");
}, 120_000);
