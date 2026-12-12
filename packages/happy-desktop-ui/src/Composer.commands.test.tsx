import { useState } from "react";
import { composerStoreCreate } from "happy-desktop-state";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import "./styles/conversation.css";
import { Composer } from "./Composer";
import type { CommandPickerItem } from "./CommandPicker";
import { ComposerPanel } from "./ComposerPanel";
import { ConversationDock } from "./ConversationDock";
import { createRenderer } from "./testing";

const agentsCommand: CommandPickerItem = {
    id: "agents",
    slash: "/agents",
    description: "Monitor delegated subagents",
    icon: "users",
};

function CommandHarness() {
    const [value, setValue] = useState("");
    const [selected, setSelected] = useState("");
    return (
        <div style={{ paddingTop: "160px" }}>
            <Composer
                commands={value.startsWith("/") ? [agentsCommand] : []}
                onCommandSelect={(id) => {
                    setSelected(id);
                    setValue("");
                }}
                onSend={() => undefined}
                onValueChange={setValue}
                value={value}
            />
            <output data-testid="selected-command">{selected}</output>
        </div>
    );
}

it("dismisses slash autocomplete as soon as its suggestion is accepted", async () => {
    const view = createRenderer();
    view.render(() => <CommandHarness />, { width: 600, height: 420, padding: 20 });
    await view.ready();

    const textarea = view.$('[data-happy-desktop-ui="composer-textarea"]')
        .element as HTMLTextAreaElement;
    await userEvent.click(textarea);
    await userEvent.type(textarea, "/ag");
    // The suggestion hangs from the draft in the stock Combobox's portal.
    const row = () =>
        textarea.getAttribute("aria-expanded") === "true"
            ? document
                  .getElementById(textarea.getAttribute("aria-controls") ?? "")
                  ?.querySelector<HTMLElement>('[data-happy-desktop-ui="command-picker-row"]')
            : null;
    await expect.poll(row).not.toBeNull();
    expect(row()!.getAttribute("data-command-id")).toBe("agents");

    await userEvent.click(row()!);

    expect(view.$('[data-testid="selected-command"]').element.textContent).toBe("agents");
    expect(textarea.value).toBe("");
    await expect.poll(row).toBeNull();
    expect(textarea.getAttribute("aria-expanded")).not.toBe("true");
    expect(document.activeElement).toBe(textarea);
}, 120_000);

it.each([960, 720])(
    "aligns an above-composer panel exactly with the input at a %ipx desktop width",
    async (width) => {
        const view = createRenderer();
        const composer = composerStoreCreate(`geometry-${String(width)}`).getState();
        view.render(
            () => (
                <ConversationDock
                    composer={composer}
                    composerAboveControl={
                        <ComposerPanel onClose={() => undefined} title="Session activity">
                            <div>One uninterrupted activity surface</div>
                        </ComposerPanel>
                    }
                    onComposerSend={() => undefined}
                    onComposerValueChange={() => undefined}
                />
            ),
            { width, height: 360 },
        );
        await view.ready();

        const panel = view.$('[data-happy-desktop-ui="composer-panel"]');
        const composerBox = view.$('[data-happy-desktop-ui="composer"]');
        expect(panel.bounds()).toMatchObject({
            x: composerBox.bounds().x,
            width: composerBox.bounds().width,
        });
        expect(
            view
                .$('[data-happy-desktop-ui="composer-panel-header"]')
                .computedStyle("border-bottom-width"),
        ).toBe("0px");
    },
    120_000,
);
