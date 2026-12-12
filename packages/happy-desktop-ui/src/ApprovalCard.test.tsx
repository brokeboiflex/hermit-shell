import "./styles.css";
import { expect, it } from "vitest";
import { ApprovalCard, type ApprovalRequest, type ApprovalResolution } from "./ApprovalCard";
import { createRenderer } from "./testing";

const request: ApprovalRequest = {
    action: "edit config/releases/onboarding.json",
    agent: "Codex",
    impact: "Applies to the next deploy only; nothing ships until the release train cuts.",
    initials: "CX",
    reason: "Wants to raise the rollout gate before Friday's release.",
    resources: ["onboarding.json", "release-train", "deploy-bot"],
    title: "Edit release gating config",
    tone: "mint",
    typeLabel: "PERMISSION",
};

/* Long-content variant: exercises the action ellipsis. */
const longRequest: ApprovalRequest = {
    ...request,
    action: "rewrite infra/terraform/environments/production/eu-west-1/gateway/main.tf --force",
    typeLabel: "ESCALATION",
};

const noop = () => {};

const part = (root: Element, name: string) =>
    root.querySelector<HTMLElement>(`[data-happy-desktop-ui="approval-card-${name}"]`);

it("asks for a decision, opens its details, and reports both upward", async () => {
    const view = createRenderer();

    const resolutions: ApprovalResolution[] = [];
    const expansions: boolean[] = [];
    view.render(
        () => (
            <ApprovalCard
                data-testid="ac-pending"
                expanded={false}
                onExpandedChange={(expanded) => expansions.push(expanded)}
                onResolutionChange={(resolution) => resolutions.push(resolution)}
                request={request}
                resolution="pending"
            />
        ),
        { width: 712, height: 260, padding: 16 },
    );
    view.render(
        () => (
            <ApprovalCard
                data-testid="ac-expanded"
                expanded
                onExpandedChange={noop}
                onResolutionChange={noop}
                request={request}
                resolution="pending"
            />
        ),
        { width: 712, height: 360, padding: 16 },
    );
    view.render(
        () => (
            <ApprovalCard
                data-testid="ac-locked"
                decisionDisabled
                expanded={false}
                onExpandedChange={noop}
                onResolutionChange={noop}
                request={request}
                resolution="pending"
            />
        ),
        { width: 712, height: 260, padding: 16 },
    );
    await view.ready();

    const card = view.$('[data-testid="ac-pending"]').element;
    expect(card.getAttribute("data-resolution")).toBe("pending");
    expect(card.getAttribute("data-expanded")).toBeNull();
    expect(part(card, "title")?.textContent).toBe("Edit release gating config");
    expect(part(card, "reason")?.textContent).toBe(
        "Wants to raise the rollout gate before Friday's release.",
    );
    expect(part(card, "type")?.textContent).toBe("PERMISSION");
    expect(part(card, "action")?.textContent).toBe("edit config/releases/onboarding.json");
    expect(part(card, "agent-name")?.textContent).toBe("Codex");
    // Pending: the two decisions, no state line, details closed.
    expect(part(card, "state")).toBeNull();
    const approve = card.querySelector<HTMLButtonElement>('button[data-action="approve"]')!;
    const deny = card.querySelector<HTMLButtonElement>('button[data-action="deny"]')!;
    expect(approve.textContent).toBe("Approve");
    expect(deny.textContent).toBe("Request changes");
    const toggle = part(card, "toggle")!;
    expect(toggle.tagName).toBe("BUTTON");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(part(card, "impact")).toBeNull();

    approve.click();
    deny.click();
    toggle.click();
    expect(resolutions).toEqual(["approved", "denied"]);
    expect(expansions).toEqual([true]);

    // Expanded: impact and one Badge per resource, under the action line.
    const expanded = view.$('[data-testid="ac-expanded"]').element;
    expect(expanded.getAttribute("data-expanded")).toBe("");
    expect(part(expanded, "toggle")?.getAttribute("aria-expanded")).toBe("true");
    expect(part(expanded, "impact")?.textContent).toBe(request.impact);
    expect(
        [...part(expanded, "resources")!.querySelectorAll('[data-slot="badge"]')].map(
            (badge) => badge.textContent,
        ),
    ).toEqual(request.resources);
    expect(part(expanded, "details")!.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        part(expanded, "action")!.getBoundingClientRect().bottom,
    );

    // A locked decision cannot be pressed.
    const locked = view.$('[data-testid="ac-locked"]').element;
    expect(locked.querySelector<HTMLButtonElement>('button[data-action="approve"]')!.disabled).toBe(
        true,
    );
    expect(locked.querySelector<HTMLButtonElement>('button[data-action="deny"]')!.disabled).toBe(
        true,
    );

    await view.screenshot("ApprovalCard.test");
});

it("replaces the decisions with the resolution's state line", async () => {
    const view = createRenderer();
    for (const resolution of ["approved", "denied"] as const) {
        view.render(
            () => (
                <ApprovalCard
                    data-testid={`ac-${resolution}`}
                    expanded={false}
                    onExpandedChange={noop}
                    onResolutionChange={noop}
                    request={request}
                    resolution={resolution}
                />
            ),
            { width: 712, height: 240, padding: 16 },
        );
    }
    await view.ready();

    for (const [resolution, label] of [
        ["approved", "Approved — Codex can proceed"],
        ["denied", "Denied — Codex will hold this change"],
    ] as const) {
        const card = view.$(`[data-testid="ac-${resolution}"]`).element;
        expect(card.getAttribute("data-resolution")).toBe(resolution);
        expect(card.querySelector("button[data-action]"), resolution).toBeNull();
        expect(part(card, "state-label")?.textContent).toBe(label);
        // The agent still stands at the footer's end, after the state line.
        expect(part(card, "agent")!.getBoundingClientRect().left).toBeGreaterThanOrEqual(
            part(card, "state")!.getBoundingClientRect().right,
        );
    }

    await view.screenshot("ApprovalCard.resolutions.test");
});

it("keeps resolved cards' details, truncates a long action, and caps its width", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <ApprovalCard
                data-testid="ac-approved-x"
                expanded
                onExpandedChange={noop}
                onResolutionChange={noop}
                request={request}
                resolution="approved"
            />
        ),
        { width: 712, height: 360, padding: 16 },
    );
    view.render(
        () => (
            <ApprovalCard
                data-testid="ac-narrow"
                expanded={false}
                onExpandedChange={noop}
                onResolutionChange={noop}
                request={longRequest}
                resolution="pending"
            />
        ),
        { width: 480, height: 260, padding: 16 },
    );
    view.render(
        () => (
            <ApprovalCard
                data-testid="ac-wide"
                expanded={false}
                onExpandedChange={noop}
                onResolutionChange={noop}
                request={request}
                resolution="pending"
            />
        ),
        { width: 760, height: 260, padding: 16 },
    );
    await view.ready();

    // Expanded and resolved: the details and the state line coexist.
    const resolved = view.$('[data-testid="ac-approved-x"]').element;
    expect(resolved.getAttribute("data-expanded")).toBe("");
    expect(part(resolved, "resources")!.querySelectorAll('[data-slot="badge"]').length).toBe(3);
    expect(part(resolved, "state-label")?.textContent).toBe("Approved — Codex can proceed");

    // Fluid below its cap; the long action truncates instead of widening the card.
    const narrow = view.$('[data-testid="ac-narrow"]');
    expect(narrow.bounds().width).toBe(448);
    const action = view.$(
        '[data-testid="ac-narrow"] [data-happy-desktop-ui="approval-card-action"]',
    );
    expect(action.computedStyle("text-overflow")).toBe("ellipsis");
    expect(action.element.scrollWidth).toBeGreaterThan(action.element.clientWidth);
    expect(action.bounds().x + action.bounds().width).toBeLessThanOrEqual(
        narrow.bounds().x + narrow.bounds().width,
    );
    expect(part(narrow.element, "type")?.textContent).toBe("ESCALATION");
    // Capped at 680 in a wider lane.
    expect(view.$('[data-testid="ac-wide"]').bounds().width).toBe(680);

    await view.screenshot("ApprovalCard.expanded.test");
});
