import { SetupPage } from "../../src/SetupPage";
import { SetupPrompt } from "../../src/SetupPrompt";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-306";

const noop = () => undefined;
const longError =
    "Error: The local daemon stopped responding while it was starting.\n" +
    "    at startDaemon (/$bunfs/root/happy-agent-darwin-arm64:49918:4333)\n".repeat(40);

const prompt =
    "I'm using Hermit (https://github.com/brokeboiflex/hermit-shell), and its local Hermit Agent is broken: " +
    'the desktop app reports "The Hermit agent answered 502." (Hermit Agent 0.4.71). ' +
    "Help me diagnose and recover it. Hermit Agent's source and documentation are at " +
    "https://github.com/brokeboiflex/happy-agent; its CLI is `happy-agent` with the " +
    "subcommands start, stop, kill, reload, and status.";

const diagnosticPrompt = prompt + "\nRestart failed: " + longError + "\nEnd of diagnostic details.";

/** The broken-agent screen fills the window, so it gets a window-shaped frame. */
const frame = {
    border: "1px solid var(--border)",
    borderRadius: "10px",
    height: "640px",
    overflow: "hidden",
    position: "relative" as const,
    width: "100%",
};

export function SetupPromptPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A diagnostic excerpt limited to four lines, selectable and copied in full with one named action. Used when Hermit itself cannot help, such as when its local Hermit Agent is broken."
            title="Setup prompt"
        >
            <Specimen
                detail="Wraps at the setup column's measure · copy action under the text"
                label="Prompt"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "14px", width: 480 }}>
                    <SetupPrompt label="prompt" prompt={prompt} />
                    <DimensionRule label="16 / 12 padding · 13/20 text · 28 copy action" />
                </div>
            </Specimen>

            <Specimen
                detail="SetupPage with the error, one restart action, and the prompt as its body"
                label="Hermit Agent broken"
                number="02"
                stage="surface"
            >
                <div style={frame}>
                    <SetupPage
                        action={{ label: "Restart Hermit Agent", onSelect: noop }}
                        copy="The Hermit agent answered 502."
                        scene="owl"
                        title="Hermit is in a broken state"
                    >
                        <SetupPrompt label="prompt" prompt={prompt} />
                    </SetupPage>
                </div>
            </Specimen>

            <Specimen
                detail="The restart is running: the action is busy and the live line says where it is"
                label="Restarting"
                number="03"
                stage="surface"
            >
                <div style={frame}>
                    <SetupPage
                        action={{ busy: true, label: "Restart Hermit Agent", onSelect: noop }}
                        copy="The Hermit agent answered 502."
                        scene="owl"
                        status={{ busy: true, label: "Starting Hermit Agent…" }}
                        title="Hermit is in a broken state"
                    >
                        <SetupPrompt label="prompt" prompt={prompt} />
                    </SetupPage>
                </div>
            </Specimen>
            <Specimen
                detail="The error appears once, truncates at four lines, and copies the full diagnostic prompt"
                label="Long restart error"
                number="04"
                stage="surface"
            >
                <div style={{ ...frame, width: 480 }}>
                    <SetupPage
                        action={{ label: "Restart Hermit Agent", onSelect: noop }}
                        copy="Hermit will reconnect when the local agent returns."
                        scene="owl"
                        status={{ label: "Restart failed. Copy the details below for help." }}
                        statusReserved
                        title="Hermit is in a broken state"
                    >
                        <SetupPrompt
                            label="diagnostic details"
                            preview={longError}
                            prompt={diagnosticPrompt}
                        />
                    </SetupPage>
                </div>
            </Specimen>
        </ComponentPage>
    );
}
