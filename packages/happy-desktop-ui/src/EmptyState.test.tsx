import { expect, it } from "vitest";
import "./theme.css";
import "./styles.css";
import { EmptyState } from "./EmptyState";
import { createRenderer, RenderedElement } from "./testing";

/*
 * EmptyState is shadcn's stock Empty: a centred column of its icon media, its
 * title, description, and one action. Word labels are asserted for symmetry
 * inside the root and for painting ink, never for a forced centroid.
 */

const noop = () => {};

/* Absolute difference between a part's left and right gap inside `root`: the
 * deterministic centering proof for content-width word labels. */
function symmetry(part: RenderedElement<Element>, root: RenderedElement<Element>) {
    const p = part.bounds();
    const r = root.bounds();
    const left = p.x - r.x;
    const right = r.x + r.width - p.x - p.width;
    return Math.abs(left - right);
}

it("centres the panel's icon, title, description, and action, and drops what is absent", async () => {
    const clicks: string[] = [];
    const view = createRenderer();

    view.render(
        () => (
            <EmptyState
                action={{
                    icon: "compose",
                    label: "Start a conversation",
                    onClick: () => clicks.push("start"),
                }}
                data-testid="es-panel-full"
                description="Messages you send here will show up in this space."
                icon="inbox"
                size="panel"
                title="No messages yet"
            />
        ),
        // padding 0 so the panel root fills the surface exactly (integer box).
        { width: 420, height: 360, padding: 0 },
    );
    view.render(
        () => (
            <EmptyState
                data-testid="es-panel-min"
                icon="search"
                size="panel"
                title="No results found"
            />
        ),
        { width: 420, height: 360, padding: 0 },
    );
    await view.ready();

    const root = view.$('[data-testid="es-panel-full"]');
    expect(root.element.getAttribute("data-slot")).toBe("empty");
    expect(root.element.getAttribute("data-size")).toBe("panel");
    expect(root.bounds().width).toBe(420);
    const part = (name: string) =>
        view.$(`[data-testid="es-panel-full"] [data-happy-desktop-ui="empty-state-${name}"]`);
    const media = part("media");
    const title = part("title");
    const description = part("description");
    const actions = part("actions");
    expect(title.element.getAttribute("role")).toBe("heading");
    expect(title.element.getAttribute("aria-level")).toBe("2");
    expect(title.element.textContent).toBe("No messages yet");
    expect(description.element.textContent).toBe(
        "Messages you send here will show up in this space.",
    );
    expect(
        media.element.querySelector('[data-happy-desktop-ui="icon"]')?.getAttribute("data-name"),
    ).toBe("inbox");
    // Top to bottom, each part centred in the panel and painting.
    const order = [media, title, description, actions];
    for (const [index, element] of order.entries()) {
        expect(symmetry(element, root), `part ${index} centring`).toBeLessThanOrEqual(0.5);
        expect((await element.visibleMetrics()).pixelCount, `part ${index} ink`).toBeGreaterThan(0);
        if (index > 0)
            expect(element.bounds().y, `part ${index} order`).toBeGreaterThanOrEqual(
                order[index - 1]!.bounds().y + order[index - 1]!.bounds().height,
            );
    }
    // The column sits centred in the Empty's own box.
    const top = media.bounds().y - root.bounds().y;
    const bottom =
        root.bounds().y + root.bounds().height - (actions.bounds().y + actions.bounds().height);
    expect(Math.abs(top - bottom)).toBeLessThanOrEqual(1);
    // The action is a button that reports its press.
    const button = actions.element.querySelector("button")!;
    expect(button.textContent).toBe("Start a conversation");
    button.click();
    expect(clicks).toEqual(["start"]);

    // Minimal panel: icon and title only.
    const minimal = view.$('[data-testid="es-panel-min"]').element;
    expect(minimal.querySelector('[data-happy-desktop-ui="empty-state-description"]')).toBeNull();
    expect(minimal.querySelector('[data-happy-desktop-ui="empty-state-actions"]')).toBeNull();
    expect(minimal.querySelector('[data-happy-desktop-ui="empty-state-title"]')?.textContent).toBe(
        "No results found",
    );

    await view.screenshot("EmptyState.test");
}, 120_000);

it("sizes the inline form to its content, with a smaller action than the panel's", async () => {
    const view = createRenderer();

    view.render(
        () => (
            <EmptyState
                action={{ icon: "plus", label: "New subchannel", onClick: noop }}
                data-testid="es-inline-full"
                description="Create a subchannel to keep it here."
                icon="branch"
                size="inline"
                style={{ width: "360px" }}
                title="No subchannels"
            />
        ),
        { width: 400, height: 300, padding: 20 },
    );
    view.render(
        () => (
            <EmptyState
                data-testid="es-inline-plain"
                description="Files shared here will appear in this list."
                icon="files"
                size="inline"
                title="No files shared"
            />
        ),
        { width: 400, height: 260, padding: 20 },
    );
    view.render(
        () => (
            <EmptyState
                action={{ icon: "plus", label: "New subchannel", onClick: noop }}
                data-testid="es-panel-ref"
                icon="branch"
                size="panel"
                title="No subchannels"
            />
        ),
        { width: 400, height: 300, padding: 0 },
    );
    await view.ready();

    const root = view.$('[data-testid="es-inline-full"]');
    expect(root.element.getAttribute("data-size")).toBe("inline");
    expect(root.bounds().width).toBe(360);
    // Content-sized: it ends with its action, not at the surface's foot.
    const actions = view.$(
        '[data-testid="es-inline-full"] [data-happy-desktop-ui="empty-state-actions"]',
    );
    expect(root.bounds().y + root.bounds().height).toBeLessThan(280);
    expect(symmetry(actions, root)).toBeLessThanOrEqual(0.5);
    // Its action is the small button; the panel's is the default one.
    const inlineButton = actions.element.querySelector("button")!.getBoundingClientRect();
    const panelButton = view
        .$('[data-testid="es-panel-ref"] [data-happy-desktop-ui="empty-state-actions"] button')
        .element.getBoundingClientRect();
    expect(inlineButton.height).toBeLessThan(panelButton.height);

    // Inline with no action: description present, no button.
    const plain = view.$('[data-testid="es-inline-plain"]').element;
    expect(plain.querySelector('[data-happy-desktop-ui="empty-state-actions"]')).toBeNull();
    expect(
        plain.querySelector('[data-happy-desktop-ui="empty-state-description"]')?.textContent,
    ).toBe("Files shared here will appear in this list.");

    await view.screenshot("EmptyState.inline.test");
}, 120_000);
