import { expect, it } from "vitest";
import "./theme.css";
import "./styles/scrollbar.css";
import "./styles.css";
import { BuildProgressPanel } from "./BuildProgressPanel";
import { createRenderer, type RenderedElement } from "./testing";

/* Asserts a text/glyph part paints and its ink stays inside its own box (never
 * a blank or vertically clipped capture). */
async function paints(part: RenderedElement<Element>, name: string) {
    const vis = await part.visibleMetrics();
    expect(vis.pixelCount, `${name} paints no pixels`).toBeGreaterThan(0);
    const box = part.bounds();
    expect(vis.bounds.y, `${name} ink clipped at top`).toBeGreaterThanOrEqual(0);
    expect(vis.bounds.y + vis.bounds.height, `${name} ink clipped at bottom`).toBeLessThanOrEqual(
        box.height + 0.5,
    );
    return vis;
}

const failedLog = [
    "resolved base image node:20-bookworm-slim",
    "pulling layer sha256:9f3e… (12.4 MB)",
    "extracting rootfs → /var/lib/daycare/base",
    "running provisioning step 3/6: apt-get install -y build-essential",
    "E: Unable to locate package build-essentail",
    "provisioning step 3/6 exited with code 100",
    "build aborted after 42s",
].join("\n");

const longCurrent =
    "pulling layer sha256:1ab7… (48.9 MB) → extracting rootfs to /var/lib/daycare/base/overlay/diff/really/long/path";

it("holds BuildProgressPanel status, clamped progress, current line, log, and failure states", async () => {
    const view = createRenderer();
    let retries = 0;

    view.render(
        () => (
            <BuildProgressPanel
                currentLogLine={longCurrent}
                data-testid="bp-building"
                progress={45}
                status="building"
                statusLabel="Downloading base layers"
                title="Daycare Minimal"
            />
        ),
        { width: 400, height: 168 },
    );
    view.render(
        () => (
            <BuildProgressPanel
                currentLogLine="tagged daycare-minimal:latest"
                data-testid="bp-ready"
                progress={100}
                status="ready"
                statusLabel="Build complete"
                title="Daycare Minimal"
            />
        ),
        { width: 400, height: 140 },
    );
    view.render(
        () => (
            <BuildProgressPanel
                data-testid="bp-pending"
                progress={0}
                status="pending"
                statusLabel="Queued behind 2 builds"
                title="Research Heavy"
            />
        ),
        { width: 400, height: 120 },
    );
    view.render(
        () => (
            <BuildProgressPanel
                data-testid="bp-failed"
                error="Provisioning step 3/6 failed: package build-essentail could not be located."
                log={failedLog}
                logTruncated
                onRetry={() => (retries += 1)}
                progress={38}
                status="failed"
                statusLabel="Build failed while provisioning"
                title="Research Heavy"
            />
        ),
        { width: 480, height: 380 },
    );
    view.render(
        () => (
            <BuildProgressPanel
                data-testid="bp-retrying"
                error="Provisioning step 3/6 failed: package build-essentail could not be located."
                log={failedLog}
                progress={38}
                retrying
                status="failed"
                statusLabel="Retrying build"
                title="Research Heavy"
            />
        ),
        { width: 480, height: 380 },
    );
    view.render(
        () => (
            <BuildProgressPanel
                data-testid="bp-over"
                progress={140}
                status="building"
                statusLabel="Almost there"
                title="Clamp Over"
            />
        ),
        { width: 400, height: 120 },
    );
    view.render(
        () => (
            <BuildProgressPanel
                data-testid="bp-under"
                progress={-5}
                status="building"
                statusLabel="Just starting"
                title="Clamp Under"
            />
        ),
        { width: 400, height: 120 },
    );
    await view.ready();

    const panel = (id: string) => view.$(`[data-testid="${id}"]`).element;
    const part = (id: string, name: string) =>
        panel(id).querySelector<HTMLElement>(`[data-happy-desktop-ui="build-progress-${name}"]`);

    /* ---- Root and header: the title and a Badge naming the status -------- */

    expect(panel("bp-building").getAttribute("data-status")).toBe("building");
    await paints(
        view.$('[data-testid="bp-building"] [data-happy-desktop-ui="build-progress-title"]'),
        "title",
    );
    expect(part("bp-building", "title")?.textContent).toBe("Daycare Minimal");
    const badgeLabel = (id: string) =>
        panel(id).querySelector('[data-happy-desktop-ui="badge-label"]')?.textContent;
    expect(badgeLabel("bp-building")).toBe("Building");
    expect(badgeLabel("bp-ready")).toBe("Ready");
    expect(badgeLabel("bp-pending")).toBe("Queued");
    expect(badgeLabel("bp-failed")).toBe("Failed");
    /* The Badge stays on the title's row, at its end. */
    const badge = panel("bp-building")
        .querySelector('[data-slot="badge"]')!
        .getBoundingClientRect();
    expect(badge.right).toBeLessThanOrEqual(panel("bp-building").getBoundingClientRect().right);
    expect(badge.left).toBeGreaterThan(part("bp-building", "title")!.getBoundingClientRect().right);

    /* ---- Progress: a stock Progress at the clamped percentage ------------ */

    const progress = (id: string) => part(id, "track")!;
    expect(progress("bp-building").getAttribute("aria-valuenow")).toBe("45");
    expect(progress("bp-ready").getAttribute("aria-valuenow")).toBe("100");
    expect(progress("bp-over").getAttribute("aria-valuenow")).toBe("100");
    expect(progress("bp-under").getAttribute("aria-valuenow")).toBe("0");
    const fillShare = (id: string) => {
        const track = progress(id).querySelector('[data-slot="progress-track"]')!;
        const fill = progress(id).querySelector('[data-slot="progress-indicator"]')!;
        return fill.getBoundingClientRect().width / track.getBoundingClientRect().width;
    };
    expect(Math.abs(fillShare("bp-building") - 0.45)).toBeLessThanOrEqual(0.01);
    expect(fillShare("bp-ready")).toBeCloseTo(1, 2);
    expect(fillShare("bp-over")).toBeCloseTo(1, 2);
    expect(fillShare("bp-under")).toBe(0);
    expect(part("bp-building", "status-label")?.textContent).toBe("Downloading base layers");
    expect(part("bp-building", "percent")?.textContent?.trim()).toBe("45%");
    expect(part("bp-over", "percent")?.textContent?.trim()).toBe("100%");
    expect(part("bp-under", "percent")?.textContent?.trim()).toBe("0%");

    /* ---- Current log line: one truncating line, gone once ready ----------- */

    const current = part("bp-building", "current-text")!;
    expect(current.textContent).toBe(longCurrent);
    expect(current.scrollWidth, "current log line truncates").toBeGreaterThan(current.clientWidth);
    expect(part("bp-building", "current")!.getBoundingClientRect().right).toBeLessThanOrEqual(
        panel("bp-building").getBoundingClientRect().right,
    );
    expect(part("bp-ready", "current")).toBeNull();
    expect(part("bp-pending", "current")).toBeNull();

    /* ---- Log: the text in a <pre> inside its scroll region ---------------- */

    const log = part("bp-failed", "log")!;
    expect(log.querySelector("pre")?.textContent).toBe(failedLog);
    expect(log.querySelector('[data-slot="scroll-area-viewport"]')).not.toBeNull();
    expect(part("bp-failed", "truncated")?.textContent?.trim()).toBe("Earlier log truncated");
    expect(part("bp-retrying", "truncated")).toBeNull();
    expect(part("bp-building", "log-block")).toBeNull();

    /* ---- Failure: the reason and a Retry that reports, or spins ----------- */

    expect(part("bp-failed", "error-text")?.textContent).toBe(
        "Provisioning step 3/6 failed: package build-essentail could not be located.",
    );
    expect(part("bp-building", "error")).toBeNull();
    const retry = part("bp-failed", "error")!.querySelector<HTMLButtonElement>("button")!;
    expect(retry.textContent).toBe("Retry build");
    expect(retry.disabled).toBe(false);
    retry.click();
    expect(retries).toBe(1);
    const retrying = part("bp-retrying", "error")!.querySelector<HTMLButtonElement>("button")!;
    expect(retrying.disabled).toBe(true);
    const spinner = retrying.querySelector('[data-icon="inline-start"]');
    expect(spinner).not.toBeNull();
    expect(spinner!.getBoundingClientRect().width).toBeGreaterThan(0);

    await view.screenshot("BuildProgressPanel.test");
}, 120_000);
