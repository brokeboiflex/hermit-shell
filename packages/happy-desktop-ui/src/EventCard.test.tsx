import "./styles.css";
import { expect, it } from "vitest";
import { EventCard } from "./EventCard";
import { createRenderer } from "./testing";

it("lays out the stock Item: icon, title and meta, the transition or badge, and the time", async () => {
    const view = createRenderer();

    let selections = 0;
    view.render(
        () => (
            <EventCard
                data-testid="ev-transition"
                from="In progress"
                icon="tasks"
                meta="MOB-217"
                onSelect={() => {
                    selections += 1;
                }}
                time="1h"
                title="Push notifications drop on cold start"
                to="In review"
            />
        ),
        { width: 712, height: 76, padding: 16 },
    );
    view.render(
        () => (
            <EventCard
                badge={{ label: "MERGED", variant: "success" }}
                data-testid="ev-badge"
                icon="merge"
                time="3h"
                title="fix/auth-flake into main"
            />
        ),
        { width: 712, height: 76, padding: 16 },
    );
    view.render(() => <EventCard data-testid="ev-min" title="Workspace exported" />, {
        width: 712,
        height: 76,
        padding: 16,
    });
    /* No icon chip, side carries a lone mono time: the leanest side layout. */
    view.render(() => <EventCard data-testid="ev-plain" time="12:04" title="Digest sent" />, {
        width: 712,
        height: 76,
        padding: 16,
    });
    view.render(
        () => (
            <EventCard
                data-testid="ev-narrow"
                from="Queued"
                icon="clock"
                time="2m"
                title="Nightly triage sweep across every stale workspace"
                to="Running"
            />
        ),
        { width: 480, height: 76, padding: 16 },
    );
    view.render(
        () => (
            <EventCard data-testid="ev-wide" icon="zap" time="4h" title="Deploy pipeline resumed" />
        ),
        { width: 760, height: 76, padding: 16 },
    );
    await view.ready();

    const part = (id: string, name: string) =>
        view.container.querySelector<HTMLElement>(
            `[data-testid="${id}"] [data-happy-desktop-ui="event-card-${name}"]`,
        );
    const centre = (element: Element) => {
        const box = element.getBoundingClientRect();
        return box.top + box.height / 2;
    };

    /* ---- A clickable row is a button, and reports its press ---------------- */
    const row = view.$('[data-testid="ev-transition"]');
    expect(row.element.tagName).toBe("BUTTON");
    expect(row.element.getAttribute("data-slot")).toBe("item");
    expect(row.element.getAttribute("data-clickable")).toBe("");
    (row.element as HTMLButtonElement).click();
    expect(selections).toBe(1);

    /* ---- Its parts, left to right, on one centre line ---------------------- */
    expect(
        part("ev-transition", "chip")
            ?.querySelector('[data-happy-desktop-ui="icon"]')
            ?.getAttribute("data-name"),
    ).toBe("tasks");
    expect(part("ev-transition", "title")?.textContent).toBe(
        "Push notifications drop on cold startMOB-217",
    );
    expect(part("ev-transition", "meta")?.textContent).toBe("MOB-217");
    expect(part("ev-transition", "from")?.textContent).toBe("In progress");
    expect(part("ev-transition", "to")?.textContent).toBe("In review");
    expect(part("ev-transition", "time")?.textContent).toBe("1h");
    const lane = ["chip", "title", "transition", "time"].map(
        (name) => part("ev-transition", name)!,
    );
    for (const [index, element] of lane.entries()) {
        expect(
            Math.abs(centre(element) - centre(row.element)),
            `${index} on the centre line`,
        ).toBeLessThanOrEqual(1);
        if (index > 0)
            expect(element.getBoundingClientRect().left).toBeGreaterThanOrEqual(
                lane[index - 1]!.getBoundingClientRect().right - 0.5,
            );
    }

    /* ---- Badge variant: not clickable, the Badge in the side --------------- */
    const badgeRow = view.$('[data-testid="ev-badge"]');
    expect(badgeRow.element.tagName).toBe("DIV");
    expect(badgeRow.element.hasAttribute("data-clickable")).toBe(false);
    const badge = view.$('[data-testid="ev-badge"] [data-happy-desktop-ui="badge"]');
    expect(badge.element.textContent).toBe("MERGED");
    expect(Math.abs(centre(badge.element) - centre(badgeRow.element))).toBeLessThanOrEqual(1);
    expect(part("ev-badge", "transition")).toBeNull();

    /* ---- Minimal and plain: absent parts are absent ------------------------- */
    expect(part("ev-min", "chip")).toBeNull();
    expect(part("ev-min", "side")).toBeNull();
    expect(
        (
            await view
                .$('[data-testid="ev-min"] [data-happy-desktop-ui="event-card-title"]')
                .visibleMetrics()
        ).pixelCount,
    ).toBeGreaterThan(0);
    expect(part("ev-plain", "chip")).toBeNull();
    expect(part("ev-plain", "transition")).toBeNull();
    expect(part("ev-plain", "time")?.textContent).toBe("12:04");
    // The time ends the row.
    const plain = view.$('[data-testid="ev-plain"]').element.getBoundingClientRect();
    expect(part("ev-plain", "time")!.getBoundingClientRect().right).toBeLessThanOrEqual(
        plain.right,
    );

    /* ---- Narrow: a long title truncates instead of pushing the lane out ----- */
    const narrow = view.$('[data-testid="ev-narrow"]');
    expect(narrow.bounds().width).toBe(448);
    const narrowTitle = part("ev-narrow", "title")!.querySelector<HTMLElement>(".truncate")!;
    expect(narrowTitle.scrollWidth).toBeGreaterThan(narrowTitle.clientWidth);
    const narrowLane = part("ev-narrow", "transition")!;
    expect(narrowLane.getBoundingClientRect().right).toBeLessThanOrEqual(
        narrow.element.getBoundingClientRect().right,
    );
    expect(narrowLane.textContent).toBe("QueuedRunning");
    expect(
        (
            await view
                .$('[data-testid="ev-narrow"] [data-happy-desktop-ui="event-card-transition"]')
                .visibleMetrics()
        ).pixelCount,
    ).toBeGreaterThan(0);

    await view.screenshot("EventCard.test");
});
