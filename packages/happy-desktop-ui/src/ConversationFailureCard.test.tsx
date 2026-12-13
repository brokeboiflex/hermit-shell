import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useState } from "react";
import type {
    ComposerSnapshot,
    ConversationFailure,
    ConversationFailureProvider,
    ConversationServiceNoticeEntry,
} from "happy-desktop-state";
import type {
    ComposerModelAccountUsage,
    ComposerModelService,
    ComposerModelUsage,
    ComposerModelUsageWatch,
} from "./ComposerModelControl";
import { ConversationEntryView, type ConversationEntryFailureProps } from "./ConversationEntryView";
import { conversationRowHeight, conversationRowHeightCacheCreate } from "./conversationRowHeight";
import {
    conversationFailureMessage,
    conversationFailureTargetKey,
    conversationRetryingLabel,
} from "./conversationFailureText";
import {
    conversationSwitchFailed,
    conversationSwitchTargetPreferred,
    conversationSwitchTargets,
    type ConversationSwitchSource,
    type ConversationSwitchTarget,
} from "./conversationSwitchTargets";
import { ConversationDock } from "./ConversationDock";
import { ConversationView } from "./ConversationView";
import { localClockTime, localWeekdayShort } from "./localTime";
import { createRenderer } from "./testing";
import "./styles.css";

afterEach(() => vi.restoreAllMocks());

const CLOCK = {
    now: Date.parse("2026-10-19T21:05:00Z"),
    zone: { locale: "en-US", timeZone: "America/Los_Angeles" },
} as const;
const CLAUDE: ConversationFailureProvider = {
    id: "claude",
    type: "claude",
    vendorName: "Claude",
    label: "claude",
};
const NOW = CLOCK.now;
const CLAUDE_WORK: ConversationFailureProvider = {
    ...CLAUDE,
    id: "claude_work",
    label: "claude_work",
};
const model = (id: string, label: string) => ({
    id,
    label,
    efforts: [{ id: "high", label: "High" }],
});
const OPUS = model("opus-5.5", "Opus 5.5");
/* The conversation's model picker: three Claude accounts, the conversation on
   team, one Codex and one Grok account. */
const SERVICES: readonly ComposerModelService[] = [
    {
        id: "claude",
        label: "Claude",
        account: "claude_team",
        accounts: [
            { id: "claude_work", label: "claude_work", models: [OPUS] },
            { id: "claude_extra", label: "claude_extra", models: [OPUS] },
            { id: "claude_team", label: "claude_team", models: [OPUS] },
        ],
    },
    {
        id: "codex",
        label: "Codex",
        account: "codex",
        accounts: [{ id: "codex", label: "codex", models: [model("gpt-6.1-sol", "GPT-6.1 Sol")] }],
    },
    {
        id: "grok",
        label: "Grok",
        account: "grok",
        accounts: [{ id: "grok", label: "grok", models: [model("grok-4.7", "Grok 4.7")] }],
    },
];
const SELECTION = { service: "claude", account: "claude_team", model: "opus-5.5" };
const week = (usedPercent: number, limit = false): ComposerModelAccountUsage => ({
    week: { label: "Week", usedPercent, resets: "resets Thu 8:00 PM" },
    session: { label: "Session", usedPercent: 10, resets: "resets 5:50 PM" },
    updatedAt: NOW,
    ...(limit ? { limit: {} } : {}),
});
const USAGE: ComposerModelUsage = {
    accounts: new Map([
        ["claude_work", week(38)],
        ["claude_extra", week(61)],
        ["claude_team", week(100, true)],
        ["codex", week(18)],
    ]),
    now: NOW,
};
const SOURCE: ConversationSwitchSource = { services: SERVICES, selection: SELECTION };
const TARGETS = conversationSwitchTargets(SOURCE, USAGE);
const signin = (): ConversationFailure => ({
    kind: "signin_missing",
    provider: CLAUDE,
    product: "Claude Code",
    command: "claude auth login",
    message: "daemon text",
});
/* A pool that set aside a signed-out account, a spent one, and one for a reason this client does not know. */
const poolMembers = (): ConversationFailure => {
    const codex = { id: "codex", type: "codex", vendorName: "Codex", label: "Current CLI" };
    return {
        kind: "no_account_available",
        poolName: "Pool",
        resetsAt: Date.parse("2026-10-19T22:40:00Z"),
        message: "daemon text",
        members: [
            { provider: codex, reason: "signin_missing", command: "codex login", resetsAt: null },
            {
                provider: { ...codex, id: "second", label: "Second" },
                reason: "usage_limit",
                command: null,
                resetsAt: Date.parse("2026-10-19T22:40:00Z"),
            },
            {
                provider: { ...codex, id: "third", label: "Third" },
                reason: "other",
                command: null,
                resetsAt: null,
            },
        ],
    };
};
const notice = (failure: ConversationFailure): ConversationServiceNoticeEntry => ({
    kind: "notice",
    variant: "notice",
    id: "failed",
    sequence: "1",
    level: "error",
    text: failure.message,
    failure,
});

it.each(["light", "dark"] as const)(
    "frames a usage limit in a stock Alert with normal text in %s mode",
    async (theme) => {
        const view = createRenderer();
        const failure: ConversationFailure = {
            kind: "usage_limit",
            provider: CLAUDE,
            resetsAt: null,
            message: "Usage limit reached",
        };
        view.render(
            () => (
                <div
                    className={theme === "dark" ? "dark" : undefined}
                    style={{ padding: 24, background: "var(--background)" }}
                >
                    <span data-testid="foreground" style={{ color: "var(--foreground)" }} />
                    <Row
                        failure={failure}
                        onRetry={() => undefined}
                        onSwitch={() => undefined}
                        targets={TARGETS}
                    />
                </div>
            ),
            { width: 880, height: 180 },
        );
        await view.ready();
        const card = view.container.querySelector<HTMLElement>(".happy-conversation-failure-card")!;
        const frame = card.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="conversation-failure-frame"]',
        )!;
        const message = card.querySelector<HTMLElement>(
            '[data-happy-desktop-ui="conversation-error-reason"]',
        )!;
        // The frame is the stock Alert; the message reads in the page's own ink.
        expect(frame.getAttribute("data-slot")).toBe("alert");
        expect(getComputedStyle(message).color).toBe(
            view.$('[data-testid="foreground"]').computedStyle("color"),
        );
        expect(card.getBoundingClientRect().height).toBe(
            modeled(failure, 832, { retry: true, newChat: false, switch: true }),
        );
    },
);

it("says why each account of a spent pool was set aside, at the height the row model gives", async () => {
    const view = createRenderer();
    const failure = poolMembers();
    view.render(
        () => (
            <div className="dark" style={{ padding: 24, background: "var(--background)" }}>
                <Row
                    failure={failure}
                    onRetry={() => undefined}
                    onSwitch={() => undefined}
                    targets={TARGETS}
                />
            </div>
        ),
        { width: 880, height: 240 },
    );
    await view.ready();
    const card = view.container.querySelector<HTMLElement>(".happy-conversation-failure-card")!;
    const codes = Array.from(
        card.querySelectorAll('[data-happy-desktop-ui="conversation-failure-code"] code'),
    );
    expect(codes.map((code) => code.textContent)).toEqual(["codex login"]);
    expect(card.textContent).toContain("Second is out of usage until 3:40 PM.");
    expect(card.getBoundingClientRect().height).toBe(
        modeled(failure, 832, { retry: true, newChat: false, switch: true }),
    );
});

it("writes every kind's text itself, and the daemon's only for an unknown kind", () => {
    const text = (failure: ConversationFailure) =>
        conversationFailureMessage(failure, CLOCK)
            .map((segment) => (segment.kind === "code" ? `\`${segment.text}\`` : segment.text))
            .join("");
    const base = { message: "daemon text" };
    expect(text(signin())).toBe(
        "Claude Code isn't signed in. Run `claude auth login`, then retry.",
    );
    expect(
        text({
            ...base,
            kind: "signin_missing",
            provider: { id: "grok", type: "grok", vendorName: "Grok", label: "grok" },
            product: "Grok",
            command: "grok login",
        }),
    ).toBe("Grok isn't signed in. Run `grok login`, then retry.");
    expect(
        text({
            ...base,
            kind: "signin_missing",
            provider: { ...CLAUDE, type: "bedrock", vendorName: "Bedrock", label: "work_bedrock" },
            product: null,
            command: null,
        }),
    ).toBe("work_bedrock couldn't authenticate. Check its sign-in settings, then retry.");
    expect(
        text({
            ...base,
            kind: "usage_limit",
            provider: CLAUDE,
            resetsAt: Date.parse("2026-10-19T22:40:00Z"),
        }),
    ).toBe("Claude usage limit reached until 3:40 PM.");
    expect(
        text({
            ...base,
            kind: "usage_limit",
            provider: CLAUDE,
            resetsAt: Date.parse("2026-10-20T16:00:00Z"),
        }),
    ).toBe("Claude usage limit reached until tomorrow at 9:00 AM.");
    expect(text({ ...base, kind: "usage_limit", provider: CLAUDE, resetsAt: null })).toBe(
        "Claude usage limit reached.",
    );
    expect(
        text({
            ...base,
            kind: "no_account_available",
            poolName: "Claude pool",
            resetsAt: Date.parse("2026-10-19T22:40:00Z"),
        }),
    ).toBe("Every account in “Claude pool” is out of usage until 3:40 PM.");
    expect(text(poolMembers())).toBe(
        "No account in “Pool” can take this turn. Current CLI isn't signed in: run `codex login`." +
            " Second is out of usage until 3:40 PM. Third couldn't be used.",
    );
    expect(text({ ...base, kind: "rate_limited", provider: CLAUDE })).toBe(
        "Claude is rate-limited. Try again in a minute.",
    );
    expect(text({ ...base, kind: "provider_unavailable", provider: CLAUDE })).toBe(
        "Claude is overloaded right now. Try again in a moment.",
    );
    expect(text({ ...base, kind: "network", provider: CLAUDE })).toBe(
        "Couldn't reach Claude. Check your connection, then retry.",
    );
    expect(
        text({
            ...base,
            kind: "provider_disabled",
            provider: { id: "codex", type: "codex", vendorName: "Codex", label: "Codex" },
        }),
    ).toBe("Codex is turned off. Turn it on in Settings, then retry.");
    expect(
        text({ ...base, kind: "context_too_long", modelId: "opus-5.5", modelName: "Opus 5.5" }),
    ).toBe("This conversation is too long for Opus 5.5, even after a reset.");
    expect(text({ ...base, kind: "internal", detail: "The tool runner stopped." })).toBe(
        "Something went wrong: The tool runner stopped.",
    );
    expect(text({ ...base, kind: "unknown" })).toBe("daemon text");
    expect(
        conversationRetryingLabel({
            kind: "provider_unavailable",
            attempt: 3,
            maxAttempts: 10,
            vendorName: "Claude",
        }),
    ).toBe("Claude is overloaded — retrying (3/10)…");
    expect(
        conversationRetryingLabel({
            kind: "context_too_long",
            attempt: 1,
            maxAttempts: 1,
            vendorName: "Claude",
        }),
    ).toBe("Context full — resetting, then retrying…");
});

/** The card as the transcript draws it, owning its picked target as ConversationView does. */
function Row(props: {
    readonly failure: ConversationFailure;
    readonly current?: boolean;
    readonly targets?: readonly ConversationSwitchTarget[];
    readonly onSwitch?: ConversationEntryFailureProps["onSwitch"];
    readonly onSwitchOpen?: () => void;
    readonly onRetry?: () => void;
    readonly onNewChat?: () => void;
}) {
    const [picked, setPicked] = useState<string | undefined>(undefined);
    return (
        <ConversationEntryView
            entry={notice(props.failure)}
            errorAssistance={{ status: "ready" }}
            failure={{
                current: props.current ?? true,
                clock: CLOCK,
                ...(props.targets ? { switchTargets: props.targets, usageNow: NOW } : {}),
                ...(props.onSwitchOpen ? { onSwitchOpen: props.onSwitchOpen } : {}),
                ...(picked === undefined ? {} : { target: picked }),
                onTargetChange: setPicked,
                ...(props.onRetry ? { onRetry: props.onRetry } : {}),
                ...(props.onNewChat ? { onNewChat: props.onNewChat } : {}),
                ...(props.onSwitch ? { onSwitch: props.onSwitch } : {}),
            }}
            onErrorAssistanceRequest={() => undefined}
        />
    );
}

const modeled = (
    failure: ConversationFailure,
    width: number,
    actions: { retry: boolean; newChat: boolean; switch: boolean },
    current = true,
    picked?: string,
    targets: readonly ConversationSwitchTarget[] | undefined = TARGETS,
) =>
    conversationRowHeight(
        [notice(failure)],
        0,
        {
            surface: "chat",
            width,
            errorAssistance: { status: "ready" },
            failure: {
                current,
                actions,
                clock: CLOCK,
                ...(targets ? { switchTargets: targets } : {}),
                ...(picked ? { target: picked } : {}),
            },
        },
        conversationRowHeightCacheCreate(),
    );

/* Every stock Button in a card but a command's own copy button: its name,
   whether it is the filled primary one or a quiet ghost, and its height. */
const buttons = (root: ParentNode) =>
    [...root.querySelectorAll<HTMLButtonElement>("button")]
        .filter((button) => !button.closest('[data-happy-desktop-ui="conversation-failure-code"]'))
        .map((button) => ({
            text: button.getAttribute("aria-label") ?? button.textContent,
            variant:
                getComputedStyle(button).backgroundColor === "rgba(0, 0, 0, 0)"
                    ? "ghost"
                    : "primary",
            height: button.getBoundingClientRect().height,
        }));
/* The split switch: its main button names the target; the chevron opens the list. */
const switchMain = (root: ParentNode) =>
    root.querySelector<HTMLButtonElement>('[data-happy-desktop-ui="conversation-switch"] button')!;
const switchChevron = (root: ParentNode) =>
    root.querySelector<HTMLButtonElement>(
        '[data-happy-desktop-ui="conversation-switch"] [aria-label="Choose another account"]',
    )!;
const switchPopup = () =>
    document.querySelector<HTMLElement>('[data-happy-desktop-ui="conversation-switch-popup"]');
async function switchOpened() {
    await expect.poll(switchPopup).not.toBeNull();
    for (const animation of document.getAnimations())
        if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
    return switchPopup()!;
}

it.each([360, 720])(
    "puts Retry on the message line, one primary switch below, and models the row exactly at %ipx",
    async (width) => {
        const view = createRenderer();
        const onSwitch = vi.fn();
        view.render(
            () => (
                <Row
                    failure={signin()}
                    onRetry={() => undefined}
                    onSwitch={onSwitch}
                    targets={TARGETS}
                />
            ),
            {
                width,
                height: 600,
            },
        );
        await view.ready();
        await document.fonts.ready;
        const card = view.$('[data-happy-desktop-ui="conversation-error-card"]')
            .element as HTMLElement;
        expect(buttons(card)).toEqual([
            { text: "Retry", variant: "ghost", height: 28 },
            { text: "Ask Chief of Staff", variant: "ghost", height: 28 },
            {
                text: "Switch to claude_work · Opus 5.5 and continue",
                variant: "primary",
                height: 28,
            },
            { text: "Choose another account", variant: "primary", height: 28 },
        ]);
        /* In a column of 24rem or more Retry follows the message, centred on
           its first line; in a narrower one it sits under the message so the
           message keeps the column. Ask Chief of Staff follows Retry either way. */
        const message = view.$('[data-happy-desktop-ui="conversation-error-reason"]').bounds();
        const retry = view.$('[data-happy-desktop-ui="conversation-failure-line-action"]').bounds();
        const ask = view.$('[data-happy-desktop-ui="conversation-failure-ask"]').bounds();
        const column = view.$('[data-happy-desktop-ui="conversation-failure-line"]').bounds();
        if (column.width >= 384) {
            expect(retry.x).toBeGreaterThanOrEqual(message.x + message.width);
            const firstLine = Number.parseFloat(
                view
                    .$('[data-happy-desktop-ui="conversation-error-reason"]')
                    .computedStyle("line-height"),
            );
            expect(retry.y + retry.height / 2).toBeCloseTo(message.y + firstLine / 2, 1);
        } else {
            expect(message.width).toBe(column.width);
            expect(retry.x).toBe(message.x);
            expect(retry.y).toBe(message.y + message.height + 8);
        }
        expect(ask.x).toBeGreaterThanOrEqual(retry.x + retry.width);
        expect(ask.y).toBe(retry.y);
        // The switch row starts on the message's own text column, below it.
        const actions = view.$('[data-happy-desktop-ui="conversation-failure-actions"]').bounds();
        expect(actions.x).toBe(message.x);
        expect(actions.y).toBeGreaterThanOrEqual(message.y + message.height);
        // The command copies itself.
        const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
        card.querySelector<HTMLButtonElement>('[aria-label="Copy claude auth login"]')!.click();
        await expect.poll(() => write.mock.calls).toEqual([["claude auth login"]]);
        expect(card.getBoundingClientRect().height).toBe(
            modeled(signin(), width, { retry: true, newChat: false, switch: true }),
        );
        expect(window.devicePixelRatio).toBe(2);
        await view.screenshot(`ConversationFailureCard-${String(width)}.test`);
    },
);

it("makes the message line's own action primary when nothing can be switched to", async () => {
    const view = createRenderer();
    const onNewChat = vi.fn();
    const tooLong: ConversationFailure = {
        kind: "context_too_long",
        modelId: "opus-5.5",
        modelName: "Opus 5.5",
        message: "",
    };
    view.render(() => <Row failure={tooLong} onNewChat={onNewChat} onRetry={() => undefined} />, {
        width: 720,
        height: 400,
    });
    await view.ready();
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(buttons(card)).toEqual([
        { text: "New chat", variant: "primary", height: 28 },
        { text: "Ask Chief of Staff", variant: "ghost", height: 28 },
    ]);
    card.querySelector<HTMLButtonElement>(
        '[data-happy-desktop-ui="conversation-failure-line-action"]',
    )!.click();
    expect(onNewChat).toHaveBeenCalledOnce();
    expect(card.getBoundingClientRect().height).toBe(
        modeled(tooLong, 720, { retry: true, newChat: true, switch: false }, true, undefined, []),
    );
});

it("opens the picker's accounts from the chevron, asks for fresh usage, picks without switching, then switches", async () => {
    const view = createRenderer();
    const onSwitch = vi.fn();
    const onSwitchOpen = vi.fn();
    // At the foot of the surface, as the latest failure sits above the composer.
    view.render(
        () => (
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    height: "700px",
                }}
            >
                <Row
                    failure={signin()}
                    onRetry={() => undefined}
                    onSwitch={onSwitch}
                    onSwitchOpen={onSwitchOpen}
                    targets={TARGETS}
                />
            </div>
        ),
        { width: 720, height: 700 },
    );
    await view.ready();
    const split = view.$('[data-happy-desktop-ui="conversation-switch"]').element as HTMLElement;
    const chevron = switchChevron(split.parentElement!);
    expect(onSwitchOpen).not.toHaveBeenCalled();
    chevron.click();
    const popup = await switchOpened();
    // Unfolding is when the picker reads every account again.
    expect(onSwitchOpen).toHaveBeenCalledOnce();
    expect(chevron.getAttribute("aria-expanded")).toBe("true");
    expect(split.hasAttribute("data-open")).toBe(true);
    // The accounts grouped by their services, as the model picker groups them.
    expect(
        [...popup.querySelectorAll('[data-slot="dropdown-menu-label"]')].map(
            (node) => node.textContent,
        ),
    ).toEqual(["Claude", "Codex", "Grok"]);
    const rows = [...popup.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    /* Each row ends on the picker's own gauge of the week left; an account with
       no reading has none. */
    const words = (row: Element) =>
        [
            row.querySelector(".truncate")?.textContent,
            row.querySelector('[data-happy-desktop-ui="composer-model-control-usage-gauge"]')
                ?.textContent ?? "",
        ].join("|");
    expect(rows.map(words)).toEqual([
        "claude_work · Opus 5.5|62%",
        "claude_extra · Opus 5.5|39%",
        "codex · GPT-6.1 Sol|82%",
        "grok · Grok 4.7|",
    ]);
    expect(rows.map((row) => row.getAttribute("aria-checked"))).toEqual([
        "true",
        "false",
        "false",
        "false",
    ]);
    // Trailing edges aligned, above the button where there is room.
    const button = split.getBoundingClientRect();
    await expect.poll(() => Math.round(popup.getBoundingClientRect().right - button.right)).toBe(0);
    const box = popup.getBoundingClientRect();
    expect(popup.getAttribute("data-side")).toBe("top");
    expect(box.bottom).toBeLessThanOrEqual(button.top);
    // Beneath the list, the picked account's week, session, and freshness, as the picker shows them.
    const details = () =>
        [
            ...popup.querySelectorAll(
                '[data-happy-desktop-ui="composer-model-control-usage"], [data-happy-desktop-ui="composer-model-control-usage-freshness"], [data-happy-desktop-ui="composer-model-control-usage-unknown"]',
            ),
        ].map((node) => node.textContent);
    const [weekLine, sessionLine, freshness] = details();
    for (const part of ["Week", "resets Thu 8:00 PM", "62% left"]) expect(weekLine).toContain(part);
    for (const part of ["Session", "resets 5:50 PM", "90% left"])
        expect(sessionLine).toContain(part);
    expect(freshness).toBe("Updated just now");
    rows[3]!.focus();
    await expect.poll(details).toEqual(["Usage unknown"]);
    // Picking only changes the target.
    rows[2]!.click();
    await expect.poll(switchPopup).toBeNull();
    expect(onSwitch).not.toHaveBeenCalled();
    const main = switchMain(split.parentElement!);
    await expect.poll(() => main.textContent).toBe("Switch to codex · GPT-6.1 Sol and continue");
    await expect.poll(() => document.activeElement).toBe(chevron);
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(card.getBoundingClientRect().height).toBe(
        modeled(
            signin(),
            720,
            { retry: true, newChat: false, switch: true },
            true,
            conversationFailureTargetKey(TARGETS[2]!),
        ),
    );
    main.click();
    expect(onSwitch).toHaveBeenCalledExactlyOnceWith(TARGETS[2]);
});

it("opens the list downward when there is no room above, and closes on Escape", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-start" }}>
                <Row failure={signin()} onSwitch={() => undefined} targets={TARGETS} />
            </div>
        ),
        { width: 720, height: 600 },
    );
    await view.ready();
    const split = view.$('[data-happy-desktop-ui="conversation-switch"]').element as HTMLElement;
    const chevron = switchChevron(split.parentElement!);
    chevron.click();
    const popup = await switchOpened();
    const button = split.getBoundingClientRect();
    // The card is at the top of the window: the list cannot fit above it.
    await expect.poll(() => popup.getAttribute("data-side")).toBe("bottom");
    expect(popup.getBoundingClientRect().top).toBeGreaterThanOrEqual(button.bottom);
    expect(Math.abs(popup.getBoundingClientRect().right - button.right)).toBeLessThanOrEqual(0.5);
    await userEvent.keyboard("{Escape}");
    await expect.poll(switchPopup).toBeNull();
    await expect.poll(() => document.activeElement).toBe(chevron);
});

it("keeps a resolved card in history with a muted record and no actions", async () => {
    const view = createRenderer();
    const switched: ConversationFailure = {
        ...signin(),
        resolution: {
            action: "switched",
            at: CLOCK.now,
            providerId: "claude_work",
            providerLabel: "claude_work",
            modelId: "opus 5.5",
            modelName: "Opus 5.5",
        },
    };
    view.render(
        () => <Row failure={switched} onRetry={() => undefined} onSwitch={() => undefined} />,
        {
            width: 720,
            height: 300,
        },
    );
    await view.ready();
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(buttons(card)).toHaveLength(0);
    expect(
        view.$('[data-happy-desktop-ui="conversation-failure-resolution-text"]').element
            .textContent,
    ).toBe("Switched to claude_work · Opus 5.5");
    expect(card.getBoundingClientRect().height).toBe(
        modeled(switched, 720, { retry: true, newChat: false, switch: true }),
    );
    const handled: ConversationFailure = {
        ...signin(),
        resolution: { action: "handled", at: CLOCK.now },
    };
    view.render(() => <Row failure={handled} onRetry={() => undefined} />, {
        width: 720,
        height: 300,
    });
    await view.ready();
    // Each render is a case of its own; the handled one is the second card.
    expect(
        [
            ...view.container.querySelectorAll(
                '[data-happy-desktop-ui="conversation-failure-resolution-text"]',
            ),
        ].map((node) => node.textContent),
    ).toEqual(["Switched to claude_work · Opus 5.5", "Handled"]);
});

it("offers only Ask Chief of Staff on a failure the conversation has moved past", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <Row
                current={false}
                failure={signin()}
                onRetry={() => undefined}
                onSwitch={() => undefined}
                targets={TARGETS}
            />
        ),
        { width: 720, height: 300 },
    );
    await view.ready();
    const card = view.$('[data-happy-desktop-ui="conversation-error-card"]').element as HTMLElement;
    expect(buttons(card).map((button) => button.text)).toEqual(["Ask Chief of Staff"]);
    expect(card.textContent).toContain("claude auth login");
    expect(card.getBoundingClientRect().height).toBe(
        modeled(signin(), 720, { retry: false, newChat: false, switch: false }, false),
    );
});

it("lists the picker's accounts besides the selected one, and prefers the unspent one with the most week left", () => {
    expect(TARGETS.map((target) => [target.service, target.providerId, target.modelId])).toEqual([
        ["claude", "claude_work", "opus-5.5"],
        ["claude", "claude_extra", "opus-5.5"],
        ["codex", "codex", "gpt-6.1-sol"],
        ["grok", "grok", "grok-4.7"],
    ]);
    // An account without the selected model continues on its top model; one with none enabled is no target.
    const services: readonly ComposerModelService[] = [
        {
            ...SERVICES[0]!,
            accounts: [
                ...SERVICES[0]!.accounts,
                {
                    id: "claude_sonnet",
                    label: "claude_sonnet",
                    models: [model("sonnet-5", "Sonnet 5")],
                },
                {
                    id: "claude_off",
                    label: "claude_off",
                    models: [{ ...OPUS, disabled: true }],
                },
            ],
        },
    ];
    expect(
        conversationSwitchTargets({ services, selection: SELECTION }, undefined).map(
            (target) => `${target.providerId}:${target.modelName}`,
        ),
    ).toEqual(["claude_work:Opus 5.5", "claude_extra:Opus 5.5", "claude_sonnet:Sonnet 5"]);
    // The selected service comes first, whatever the catalog order.
    expect(
        conversationSwitchTargets(
            { services, selection: { service: "codex", account: "codex", model: "gpt-6.1-sol" } },
            undefined,
        )[0]?.service,
    ).toBe("claude");
    const preferred = (usage: ComposerModelUsage) =>
        conversationSwitchTargetPreferred(conversationSwitchTargets(SOURCE, usage), "claude")
            ?.providerId;
    expect(preferred(USAGE)).toBe("claude_work");
    const accounts = (entries: readonly [string, ComposerModelAccountUsage][]) => ({
        accounts: new Map([...USAGE.accounts, ...entries]),
        now: NOW,
    });
    // A spent account, or one whose session is full, gives way to the next on its service.
    expect(preferred(accounts([["claude_work", week(20, true)]]))).toBe("claude_extra");
    expect(
        preferred(
            accounts([
                ["claude_work", { ...week(20), session: { label: "Session", usedPercent: 100 } }],
            ]),
        ),
    ).toBe("claude_extra");
    // Every account on the service spent: another service, read before unread.
    expect(
        preferred(
            accounts([
                ["claude_work", week(100, true)],
                ["claude_extra", week(100, true)],
            ]),
        ),
    ).toBe("codex");
    // Nothing read at all: list order.
    expect(preferred({ accounts: new Map(), now: NOW })).toBe("claude_work");
    expect(conversationSwitchTargetPreferred([], "claude")).toBeUndefined();
});

it("never offers back the account that failed, and ranks one a usage limit stopped here last until it resets", () => {
    const CODEX: ConversationFailureProvider = {
        id: "codex",
        type: "codex",
        vendorName: "Codex",
        label: "codex",
    };
    const limit = (provider: ConversationFailureProvider, resetsAt: number | null) =>
        notice({ kind: "usage_limit", provider, resetsAt, message: "Usage limit reached" });
    // The composer shows claude_team while the turn failed on Codex: Codex is not offered back.
    const codexFailed = { ...limit(CODEX, NOW + 3_600_000), id: "codex-failed" };
    const failed = conversationSwitchFailed([codexFailed], "codex-failed");
    expect(failed).toEqual({ providerId: "codex", limited: new Map([["codex", NOW + 3_600_000]]) });
    const targets = conversationSwitchTargets(SOURCE, USAGE, failed, NOW);
    expect(targets.map((target) => target.providerId)).toEqual([
        "claude_work",
        "claude_extra",
        "grok",
    ]);

    // An earlier limit in this conversation holds that account back until it resets,
    // even with a reading that says it has room, so a funded account ranks first.
    const unread = { services: SERVICES, selection: { ...SELECTION, account: "grok" } };
    const earlier = conversationSwitchFailed(
        [
            { ...limit(CLAUDE_WORK, NOW + 3_600_000), id: "earlier" },
            { ...limit(CODEX, null), id: "now" },
        ],
        "now",
    );
    const ranked = conversationSwitchTargets(unread, USAGE, earlier, NOW);
    expect(
        ranked.find((target) => target.providerId === "claude_work")?.usage?.limit,
    ).toBeDefined();
    expect(conversationSwitchTargetPreferred(ranked, "claude")?.providerId).toBe("claude_extra");
    // Once it has reset, its reading decides again.
    const after = conversationSwitchTargets(unread, USAGE, earlier, NOW + 3_600_001);
    expect(
        after.find((target) => target.providerId === "claude_work")?.usage?.limit,
    ).toBeUndefined();
    expect(conversationSwitchTargetPreferred(after, "claude")?.providerId).toBe("claude_work");

    // A weekly limit days away says which day, as the usage readings do.
    const weekly = NOW + 3 * 86_400_000;
    const later = conversationSwitchFailed(
        [
            { ...limit(CLAUDE_WORK, weekly), id: "weekly" },
            { ...limit(CODEX, null), id: "now" },
        ],
        "now",
    );
    expect(
        conversationSwitchTargets(unread, USAGE, later, NOW).find(
            (target) => target.providerId === "claude_work",
        )?.usage?.limit,
    ).toEqual({ resets: `${localWeekdayShort(weekly)} ${localClockTime(weekly)}` });
});

/**
 * The picker's usage watch, as the provider-usage store backs it: it answers
 * with its held reading at once, follows changes while held, and records the
 * refreshes it is asked for.
 */
function liveUsage(initial: ComposerModelUsage) {
    let usage = initial;
    const listeners = new Set<(usage: ComposerModelUsage) => void>();
    const refresh = vi.fn<(accounts: readonly string[]) => void>();
    const watch: ComposerModelUsageWatch = {
        subscribe(listener) {
            listeners.add(listener);
            listener(usage);
            return () => listeners.delete(listener);
        },
        refresh,
    };
    return {
        watch,
        refresh,
        held: () => listeners.size,
        set(next: ComposerModelUsage) {
            usage = next;
            for (const listener of listeners) listener(next);
        },
    };
}

const COMPOSER: ComposerSnapshot = {
    agentUserIds: [],
    attachments: [],
    capabilities: { commands: [], mentions: false, shellMode: false },
    focused: false,
    mentionCandidates: [],
    revision: 0,
    scopeId: "failure-switch",
    submission: { status: "idle" },
    text: "",
};

it("switches from the conversation's live picker source, follows its usage, and refreshes it when unfolded", async () => {
    const live = liveUsage(USAGE);
    const onSwitch = vi.fn();
    const source: ConversationSwitchSource = { ...SOURCE, usageWatch: live.watch };
    const view = createRenderer();
    let failureSet: (failure: ConversationFailure) => void = () => undefined;
    function Conversation() {
        const [failure, setFailure] = useState(signin);
        failureSet = setFailure;
        return conversation(failure);
    }
    const conversation = (failure: ConversationFailure) => (
        <div style={{ display: "flex", height: "600px" }}>
            <ConversationView
                dock={
                    <ConversationDock
                        composer={COMPOSER}
                        onComposerSend={() => undefined}
                        onComposerValueChange={() => undefined}
                    />
                }
                conversationId="failure-switch"
                entries={[notice(failure)]}
                failureActions={{ onRetry: () => undefined, onSwitch }}
                failureClock={CLOCK}
                failureSwitch={source}
            />
        </div>
    );
    view.render(() => <Conversation />, { width: 720, height: 600 });
    await view.ready();
    const main = () =>
        document.querySelector<HTMLButtonElement>(
            '[data-happy-desktop-ui="conversation-switch"] button',
        )?.textContent;
    await expect.poll(main).toBe("Switch to claude_work · Opus 5.5 and continue");
    expect(live.held()).toBe(1);
    expect(live.refresh).not.toHaveBeenCalled();

    // The account the button names is spent while the card is on screen.
    live.set({
        accounts: new Map([...USAGE.accounts, ["claude_work", week(100, true)]]),
        now: NOW,
    });
    await expect.poll(main).toBe("Switch to claude_extra · Opus 5.5 and continue");

    switchChevron(document).click();
    await switchOpened();
    // The refresh the picker asks for when it opens: every account it lists.
    expect(live.refresh).toHaveBeenCalledExactlyOnceWith([
        "claude_work",
        "claude_extra",
        "claude_team",
        "codex",
        "grok",
    ]);
    const gauge = (providerId: string) =>
        [
            ...document.querySelectorAll<HTMLElement>(
                '[data-happy-desktop-ui="conversation-switch-row"]',
            ),
        ]
            .find((row) => row.textContent?.startsWith(providerId))
            ?.querySelector('[data-happy-desktop-ui="composer-model-control-usage-gauge"]')
            ?.textContent;
    expect(gauge("codex")).toBe("82%");
    // A refreshed reading lands in the open list.
    live.set({ accounts: new Map([...USAGE.accounts, ["codex", week(70)]]), now: NOW });
    await expect.poll(() => gauge("codex")).toBe("30%");
    document
        .querySelector<HTMLButtonElement>('[data-happy-desktop-ui="conversation-switch-row"]')!
        .click();
    await expect.poll(switchPopup).toBeNull();
    switchMain(document).click();
    expect(onSwitch).toHaveBeenCalledOnce();
    expect(onSwitch.mock.calls[0]![0]).toBe("failed");
    expect(onSwitch.mock.calls[0]![1]).toMatchObject({
        providerId: "claude_work",
        modelId: "opus-5.5",
    });

    // A resolved failure offers nothing, and nothing is followed for it.
    failureSet({ ...signin(), resolution: { action: "retried", at: NOW } });
    await expect.poll(live.held).toBe(0);
    expect(document.querySelector('[data-happy-desktop-ui="conversation-switch"]')).toBeNull();
});

it("offers Retry alone when the live picker has no other account", async () => {
    const live = liveUsage(USAGE);
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ display: "flex", height: "500px" }}>
                <ConversationView
                    dock={
                        <ConversationDock
                            composer={COMPOSER}
                            onComposerSend={() => undefined}
                            onComposerValueChange={() => undefined}
                        />
                    }
                    conversationId="failure-alone"
                    entries={[notice(signin())]}
                    failureActions={{ onRetry: () => undefined, onSwitch: () => undefined }}
                    failureClock={CLOCK}
                    failureSwitch={{
                        services: [{ ...SERVICES[0]!, accounts: [SERVICES[0]!.accounts[2]!] }],
                        selection: SELECTION,
                        usageWatch: live.watch,
                    }}
                />
            </div>
        ),
        { width: 720, height: 500 },
    );
    await view.ready();
    await expect
        .poll(() =>
            buttons(document.querySelector(".happy-conversation-failure-card")!).map(
                (button) => `${button.text}:${button.variant}`,
            ),
        )
        .toEqual(["Retry:primary"]);
});

it("keeps every account reachable in a short window: the list takes the roomier side and scrolls", async () => {
    const many = conversationSwitchTargets(
        {
            services: [
                {
                    ...SERVICES[0]!,
                    accounts: [
                        ...SERVICES[0]!.accounts,
                        ...["a", "b", "c", "d"].map((id) => ({
                            id: `claude_${id}`,
                            label: `claude_${id}`,
                            models: [OPUS],
                        })),
                    ],
                },
                SERVICES[1]!,
            ],
            selection: SELECTION,
        },
        USAGE,
    );
    expect(many).toHaveLength(7);
    // The supported minimum window, the button near its middle.
    await page.viewport(720, 640);
    onTestFinished(() => page.viewport(1600, 1600));
    const view = createRenderer();
    view.render(
        () => (
            <div style={{ paddingTop: "280px" }}>
                <Row failure={signin()} onSwitch={() => undefined} targets={many} />
            </div>
        ),
        { width: 720, height: 640 },
    );
    await view.ready();
    const split = view.$('[data-happy-desktop-ui="conversation-switch"]').element as HTMLElement;
    switchChevron(split.parentElement!).click();
    const popup = await switchOpened();
    const button = split.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    const roomAbove = button.top;
    const roomBelow = window.innerHeight - button.bottom;
    // Neither side holds the whole list, so it opens on the roomier one, inside the window.
    expect(popup.getAttribute("data-side")).toBe(roomAbove >= roomBelow ? "top" : "bottom");
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.bottom).toBeLessThanOrEqual(window.innerHeight + 0.5);
    // The last account scrolls into the list's view and takes a click.
    const rows = [...popup.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const last = rows.at(-1)!;
    last.scrollIntoView({ block: "nearest" });
    const lastBox = last.getBoundingClientRect();
    if (popup.scrollHeight > popup.clientHeight) expect(popup.scrollTop).toBeGreaterThan(0);
    expect(lastBox.bottom).toBeLessThanOrEqual(popup.getBoundingClientRect().bottom + 0.5);
    expect(
        document
            .elementFromPoint(lastBox.left + lastBox.width / 2, lastBox.top + lastBox.height / 2)
            ?.closest('[role="menuitemradio"]'),
    ).toBe(last);
});
