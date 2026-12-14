import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "playwright";

import { gymElectronVideoRecord } from "./launch.js";

/*
 * Mobile Access offers only the pairing methods the running Hermit Agent allows.
 * With `happy_integration = false` (the Gym's run-owned config), Relay is off:
 * Mobile Access still offers "Connect phone", opens Direct pairing by default
 * with a live QR code, copy button and countdown, hides the Direct | Relay
 * switch and Relay fallback, and reopens cleanly on Direct. When Relay is also
 * enabled on the Agent, the Direct | Relay control switches slots in place
 * without moving the page, forgets the pick on reopen, and "Use Relay" switches
 * to Relay (whether Relay yields a code or its own unavailable/failed state).
 */

const ROWS = '[data-happy-desktop-ui="sidebar-item"]';
const SLOTS = '[data-happy-desktop-ui="mobile-pairing-options-slot"]';
const CONTROL = '[data-testid="mobile-pairing-method"]';
const DIRECT_QR = '[data-testid="happy-mobile-direct-qr"]';
const DIRECT_COPY = '[data-testid="happy-mobile-direct-copy"]';
const EXPIRY = '[data-happy-desktop-ui="mobile-pairing-expiry"]';
const RELAY_QR = '[data-testid="happy-mobile-relay-qr"]';
const RELAY_FALLBACK = '[data-testid="mobile-pairing-use-relay"]';
const PAIRING_NOTE = '[data-happy-desktop-ui="mobile-pairing-note"]';
const PAIRING_RESULT = '[data-happy-desktop-ui="mobile-pairing-result"]';

export interface MobilePairingMethodState {
    /** The active pairing method shown on screen. */
    readonly method: string;
    /** Pairing methods the page shows, in order. */
    readonly slots: readonly string[];
    /** Where the Direct | Relay control sits (-1 when only one method is offered). */
    readonly controlTop: number;
    /** Where the pairing slot box sits, to prove a switch moves nothing. */
    readonly slotsTop: number;
}

export interface MobilePairingMethodResult {
    /** Whether the running Hermit Agent offered Relay alongside Direct. */
    readonly relayOffered: boolean;
    /** Mobile Access before anything is chosen. */
    readonly initial: MobilePairingMethodState;
    /** After switching methods when both are offered; null when Relay is off. */
    readonly switched: MobilePairingMethodState | null;
    /** Whether a live Direct QR code, copy action and countdown rendered. */
    readonly directQrReady: boolean;
    /** Countdown text observed under the Direct QR code. */
    readonly directExpiryText: string;
    /** When Relay is off, confirms Relay UI (switch, slot, fallback, server row) stayed absent. */
    readonly relayHidden: boolean;
    /** When Relay is offered, the state observed inside the Relay slot (`waiting`, `note`, `result`). */
    readonly relaySlotState: string | null;
    /** Whether Mobile Access has its Direct connection section before anything is chosen. */
    readonly directSection: boolean;
    /** The page's method when opened again. */
    readonly methodAfterReopen: string;
    /** Whether the reopened Direct dialog produced a live QR code. */
    readonly reopenQrReady: boolean;
    /** The page's method after "Use Relay" when both methods are offered; null when Relay is off. */
    readonly methodAfterUseRelay: string | null;
    readonly video: string;
}

async function categoryOpen(page: Page, id: string): Promise<void> {
    await page.locator(`${ROWS}[data-item-id="${id}"]`).first().click();
    await page.waitForTimeout(400);
}

function directSection(page: Page): Promise<boolean> {
    return page
        .locator('[data-happy-desktop-ui="mobile-direct-section"]')
        .count()
        .then((count) => count > 0);
}

/** Opens Settings -> Mobile access whether the window started in the workspace or Settings. */
async function mobileAccessOpen(page: Page): Promise<void> {
    const mobileRow = page.locator(`${ROWS}[data-item-id="mobile-access"]`).first();
    if (!(await mobileRow.isVisible({ timeout: 2_000 }).catch(() => false))) {
        await page
            .locator('[data-happy-desktop-ui="sidebar-footer"]')
            .getByRole("button", { name: "Settings", exact: true })
            .click();
        await mobileRow.waitFor({ state: "visible", timeout: 30_000 });
    }
    await categoryOpen(page, "mobile-access");
    const connectButton = page.getByRole("button", { name: "Connect phone" });
    await connectButton.waitFor({ state: "visible", timeout: 15_000 });
}

/** Opens Connect phone up to its pairing surface (dialog or guided link step). */
async function pairingOpen(page: Page): Promise<void> {
    await page.getByRole("button", { name: "Connect phone" }).click();
    // When Relay is on, the local desktop first walks through getting the app.
    const downloaded = page.getByRole("button", { name: "Installed and opened" });
    if (await downloaded.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await page.waitForTimeout(400);
        await downloaded.click();
    }
    await page.locator(SLOTS).first().waitFor({ state: "visible", timeout: 30_000 });
    await page.waitForTimeout(400);
}

/** Leaves the pairing page or dialog as the person would. */
async function pairingLeave(page: Page): Promise<void> {
    const back = page.getByRole("button", { name: "Back to Mobile access" });
    if (await back.isVisible().catch(() => false)) {
        await back.click();
    } else {
        await page.getByRole("button", { name: "Close" }).first().click();
    }
    await page.locator(SLOTS).first().waitFor({ state: "hidden", timeout: 10_000 });
    await page.waitForTimeout(400);
}

async function pageRead(page: Page): Promise<MobilePairingMethodState> {
    const controlVisible = await page
        .locator(CONTROL)
        .isVisible()
        .catch(() => false);
    const slots = await page
        .locator(SLOTS)
        .evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.method ?? ""));
    const method = controlVisible
        ? ((await page.locator(`${CONTROL} [aria-pressed="true"]`).getAttribute("data-value")) ??
          "")
        : (slots[0] ?? "");
    const controlTop = controlVisible ? ((await page.locator(CONTROL).boundingBox())?.y ?? -1) : -1;
    // The box the slots sit in: the first slot's parent.
    const slotsTop = (await page.locator(SLOTS).first().locator("xpath=..").boundingBox())?.y ?? -1;
    return { method, slots, controlTop, slotsTop };
}

/** Waits for the live Direct QR code, Copy auth link action and countdown to settle. */
async function directCodeVerify(page: Page): Promise<{ readonly expiryText: string }> {
    const qr = page.locator(DIRECT_QR);
    await qr.waitFor({ state: "visible", timeout: 20_000 });
    const box = await qr.boundingBox();
    if (!box || box.width < 100 || box.height < 100) {
        throw new Error(`Direct QR code rendered with invalid bounds: ${JSON.stringify(box)}`);
    }
    await page.locator(DIRECT_COPY).waitFor({ state: "visible", timeout: 5_000 });
    const expiry = page.locator(EXPIRY).first();
    await expiry.waitFor({ state: "visible", timeout: 5_000 });
    const expiryText = (await expiry.innerText()).trim();
    if (!/^Expires in \d+:\d{2}$/.test(expiryText)) {
        throw new Error(`Unexpected Direct pairing expiry text: ${JSON.stringify(expiryText)}`);
    }
    return { expiryText };
}

/** Waits for the Relay slot to settle into either a QR code or an explicit unavailable/failed state. */
async function relaySlotStateWait(page: Page): Promise<"waiting" | "note" | "result"> {
    const relaySlot = page.locator(`${SLOTS}[data-method="relay"]`);
    await relaySlot.waitFor({ state: "visible", timeout: 10_000 });
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
        if (
            await relaySlot
                .locator(RELAY_QR)
                .isVisible()
                .catch(() => false)
        )
            return "waiting";
        if (
            await relaySlot
                .locator(PAIRING_NOTE)
                .isVisible()
                .catch(() => false)
        )
            return "note";
        if (
            await relaySlot
                .locator(PAIRING_RESULT)
                .isVisible()
                .catch(() => false)
        )
            return "result";
        await page.waitForTimeout(200);
    }
    throw new Error("Relay pairing slot stayed stuck without a QR code or unavailable/error note.");
}

/** Leaves Settings back to the workspace so a repeat run on the same root finds the sidebar. */
async function settingsLeave(page: Page): Promise<void> {
    const back = page.locator(`${ROWS}[data-item-id="happy-agent-settings:back-to-app"]`).first();
    if (await back.isVisible({ timeout: 2_000 }).catch(() => false)) {
        await back.click();
        await page
            .locator('[data-happy-desktop-ui="sidebar-footer"]')
            .first()
            .waitFor({ state: "visible", timeout: 10_000 })
            .catch(() => undefined);
    }
}

export async function mobilePairingMethodRun(
    page: Page,
    artifacts: string,
): Promise<MobilePairingMethodResult> {
    const videoPath = join(artifacts, "mobile-pairing-method.webm");
    const video = await gymElectronVideoRecord(page, { path: videoPath, scale: 2 });
    try {
        await page.waitForTimeout(500);
        await mobileAccessOpen(page);

        const pairingOffCount = await page.getByTestId("happy-mobile-settings-pairing-off").count();
        if (pairingOffCount > 0) {
            throw new Error(
                "Mobile Access reported phone pairing off even though Direct pairing is available.",
            );
        }
        const section = await directSection(page);

        await pairingOpen(page);
        const initial = await pageRead(page);
        const relayOffered = initial.controlTop >= 0;

        if (!relayOffered) {
            // Relay is disabled (happy_integration = false): Direct must open by default
            // with a live QR code, and Relay must stay cleanly absent rather than hanging.
            if (initial.method !== "direct" || initial.slots.join() !== "direct") {
                throw new Error(
                    `With Relay off, expected Direct alone but saw ${JSON.stringify(initial)}.`,
                );
            }
            const { expiryText } = await directCodeVerify(page);
            await page.screenshot({ path: join(artifacts, "mobile-pairing-direct.png") });

            const controlCount = await page.locator(CONTROL).count();
            const relaySlotCount = await page.locator(`${SLOTS}[data-method="relay"]`).count();
            const useRelayCount = await page.locator(RELAY_FALLBACK).count();
            const happyServerCount = await page.getByText("Happy server", { exact: true }).count();
            const relayHidden =
                controlCount === 0 &&
                relaySlotCount === 0 &&
                useRelayCount === 0 &&
                happyServerCount === 0;
            if (!relayHidden) {
                throw new Error(
                    `With Relay off, Relay UI leaked onto screen: control=${controlCount}, relaySlot=${relaySlotCount}, useRelay=${useRelayCount}, happyServer=${happyServerCount}.`,
                );
            }

            await pairingLeave(page);
            await page.getByRole("button", { name: "Connect phone" }).waitFor({
                state: "visible",
                timeout: 10_000,
            });

            await pairingOpen(page);
            const reopened = await pageRead(page);
            if (reopened.method !== "direct" || reopened.slots.join() !== "direct") {
                throw new Error(
                    `Reopened with Relay off, expected Direct alone but saw ${JSON.stringify(reopened)}.`,
                );
            }
            await directCodeVerify(page);
            await page.screenshot({ path: join(artifacts, "mobile-pairing-direct-reopen.png") });
            await pairingLeave(page);
            await settingsLeave(page);

            const result: MobilePairingMethodResult = {
                relayOffered: false,
                initial,
                switched: null,
                directQrReady: true,
                directExpiryText: expiryText,
                relayHidden: true,
                relaySlotState: null,
                directSection: section,
                methodAfterReopen: reopened.method,
                reopenQrReady: true,
                methodAfterUseRelay: null,
                video: videoPath,
            };
            await writeFile(
                join(artifacts, "mobile-pairing-method.json"),
                JSON.stringify(result, null, 2),
            );
            return result;
        }

        // Both Direct and Relay are offered: verify default, switching without moving the page,
        // live Direct code, settled Relay state, reopen reset, and "Use Relay".
        if (initial.slots.join() !== initial.method) {
            throw new Error(`Before choosing, Mobile Access showed ${JSON.stringify(initial)}.`);
        }
        let directExpiryText = "";
        if (initial.method === "direct") {
            directExpiryText = (await directCodeVerify(page)).expiryText;
        }
        await page.screenshot({ path: join(artifacts, `mobile-pairing-${initial.method}.png`) });

        const other = initial.method === "direct" ? "relay" : "direct";
        await page.locator(`${CONTROL} [data-value="${other}"]`).click();
        await page.locator(`${SLOTS}[data-method="${other}"]`).waitFor({ timeout: 10_000 });
        const relaySlotState = other === "relay" ? await relaySlotStateWait(page) : null;
        if (other === "direct") {
            directExpiryText = (await directCodeVerify(page)).expiryText;
        }
        const switched = await pageRead(page);
        await page.screenshot({ path: join(artifacts, `mobile-pairing-${other}.png`) });
        if (switched.method !== other || switched.slots.join() !== other) {
            throw new Error(`After choosing ${other} the page showed ${JSON.stringify(switched)}.`);
        }
        if (switched.controlTop !== initial.controlTop || switched.slotsTop !== initial.slotsTop) {
            throw new Error(
                `Switching moved the page: ${JSON.stringify(initial)} → ${JSON.stringify(switched)}.`,
            );
        }
        await pairingLeave(page);

        await pairingOpen(page);
        const reopened = await pageRead(page);
        if (reopened.method !== initial.method) {
            throw new Error(
                `Reopened after choosing ${other}, the page showed ${reopened.method}.`,
            );
        }
        if (reopened.method !== "direct") {
            await page.locator(`${CONTROL} [data-value="direct"]`).click();
            await page.locator(`${SLOTS}[data-method="direct"]`).waitFor({ timeout: 10_000 });
        }
        await directCodeVerify(page);
        await page.locator(RELAY_FALLBACK).click();
        const afterUseRelaySlotState = await relaySlotStateWait(page);
        const afterUseRelay = await pageRead(page);
        await pairingLeave(page);
        await settingsLeave(page);
        if (afterUseRelay.method !== "relay") {
            throw new Error(`After Use Relay the page showed ${JSON.stringify(afterUseRelay)}.`);
        }

        const result: MobilePairingMethodResult = {
            relayOffered: true,
            initial,
            switched,
            directQrReady: true,
            directExpiryText,
            relayHidden: false,
            relaySlotState: relaySlotState ?? afterUseRelaySlotState,
            directSection: section,
            methodAfterReopen: reopened.method,
            reopenQrReady: true,
            methodAfterUseRelay: afterUseRelay.method,
            video: videoPath,
        };
        await writeFile(
            join(artifacts, "mobile-pairing-method.json"),
            JSON.stringify(result, null, 2),
        );
        return result;
    } finally {
        await video.stop();
    }
}
