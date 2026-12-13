import { expect, it } from "vitest";
import { type ReactNode } from "react";
import "./theme.css";
import "./styles.css";
import { Button } from "./Button";
import {
    DefaultAgentForm,
    DEFAULT_AGENT_LUCKY_LABEL,
    type DefaultAgentFormProps,
} from "./DefaultAgentForm";
import { createRenderer } from "./testing";

type Renderer = ReturnType<typeof createRenderer>;

function Frame(props: { children: ReactNode }) {
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                gap: "20px",
                width: "480px",
                boxSizing: "border-box",
                padding: "20px",
            }}
        >
            {props.children}
        </div>
    );
}

function Fixture(
    props: Omit<
        DefaultAgentFormProps,
        "formId" | "onLucky" | "onNameChange" | "onSubmit" | "onUsernameChange"
    >,
) {
    const formId = "stable-default-agent-form";
    return (
        <Frame>
            <DefaultAgentForm
                {...props}
                formId={formId}
                onLucky={() => {}}
                onNameChange={() => {}}
                onSubmit={() => {}}
                onUsernameChange={() => {}}
            />
            <Button
                data-testid="default-agent-submit"
                disabled={props.submitting || props.submitDisabled}
                form={formId}
                fullWidth
                type="submit"
            >
                {props.submitting ? "Creating agent…" : "Create agent"}
            </Button>
        </Frame>
    );
}

const input = (view: Renderer, testid: string) =>
    view.$(`[data-testid="${testid}"] input`).element as HTMLInputElement;

it("renders the controlled form with a stable external-submit link and the lucky action", async () => {
    const view = createRenderer();
    view.render(() => <Fixture data-testid="da" name="Happy" username="happy" />, {
        width: 520,
        height: 480,
        padding: 0,
    });
    await view.ready();

    const form = view.$('[data-testid="da"]');
    expect(form.element.tagName).toBe("FORM");
    expect(form.element.getAttribute("id")).toBe("stable-default-agent-form");
    expect((form.element as HTMLFormElement).noValidate).toBe(true);
    expect(form.element.getAttribute("aria-busy")).toBeNull();
    // The form fills its frame's column, as the button below it does.
    expect(form.bounds().width).toBe(440);

    const name = input(view, "default-agent-name");
    const username = input(view, "default-agent-username");
    expect(name.value).toBe("Happy");
    expect(username.value).toBe("happy");
    expect(name.required).toBe(true);
    expect(username.required).toBe(true);
    expect(name.getAttribute("autocomplete")).toBe("name");
    expect(username.getAttribute("autocomplete")).toBe("username");
    expect(name.name).toBe("default-agent-name");
    expect(username.name).toBe("default-agent-username");

    const submit = view.$('[data-testid="default-agent-submit"]');
    expect(submit.element.getAttribute("form")).toBe("stable-default-agent-form");
    expect((submit.element as HTMLButtonElement).type).toBe("submit");
    expect((submit.element as HTMLButtonElement).disabled).toBe(false);
    expect(submit.element.textContent).toBe("Create agent");
    expect(submit.bounds().width).toBe(form.bounds().width);

    const description = view.$(
        '[data-testid="da"] [data-happy-desktop-ui="default-agent-description"]',
    );
    // The description reads as muted help text.
    const muted = document.createElement("span");
    muted.style.color = "var(--muted-foreground)";
    document.body.append(muted);
    expect(description.computedStyle("color")).toBe(getComputedStyle(muted).color);
    muted.remove();
    expect((await description.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    const lucky = view.$('[data-testid="default-agent-lucky"]');
    expect(lucky.element.textContent).toBe(DEFAULT_AGENT_LUCKY_LABEL);
    expect(DEFAULT_AGENT_LUCKY_LABEL).toBe("Hermit, I’m feeling lucky");
    // It leads with its glyph, which paints.
    const luckyGlyph = view.$('[data-testid="default-agent-lucky"] svg');
    expect(luckyGlyph.element.getAttribute("data-icon")).toBe("inline-start");
    expect((await luckyGlyph.visibleMetrics()).pixelCount, "lucky glyph paints").toBeGreaterThan(0);

    await view.screenshot("DefaultAgentForm");
}, 120_000);

it("locks every control and exposes a busy form while creation is in flight", async () => {
    const view = createRenderer();
    view.render(() => <Fixture data-testid="da" name="Happy" submitting username="happy" />, {
        width: 520,
        height: 480,
        padding: 0,
    });
    await view.ready();

    const form = view.$('[data-testid="da"]');
    expect(form.element.getAttribute("aria-busy")).toBe("true");
    expect(form.element.getAttribute("data-submitting")).toBe("");
    expect(input(view, "default-agent-name").disabled).toBe(true);
    expect(input(view, "default-agent-username").disabled).toBe(true);
    expect(
        (view.$('[data-testid="default-agent-lucky"]').element as HTMLButtonElement).disabled,
    ).toBe(true);
    const submit = view.$('[data-testid="default-agent-submit"]');
    expect((submit.element as HTMLButtonElement).disabled).toBe(true);
    expect(submit.element.textContent).toBe("Creating agent…");
    expect(Number(submit.computedStyle("opacity"))).toBeLessThan(1);

    await view.screenshot("DefaultAgentForm.submitting");
}, 120_000);

it("shows field errors and a server conflict while the linked submit is disabled", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <Fixture
                data-testid="da"
                formError="The default agent username is already taken."
                name=""
                nameError="Enter a display name."
                submitDisabled
                username="No"
                usernameError="Use 3–32 lowercase letters, digits, underscores, or hyphens."
            />
        ),
        { width: 520, height: 560, padding: 0 },
    );
    await view.ready();

    const nameError = view.$(
        '[data-testid="default-agent-name"] [data-happy-desktop-ui="text-field-error"]',
    );
    expect(nameError.element.textContent).toBe("Enter a display name.");
    const usernameError = view.$(
        '[data-testid="default-agent-username"] [data-happy-desktop-ui="text-field-error"]',
    );
    expect(usernameError.element.textContent).toBe(
        "Use 3–32 lowercase letters, digits, underscores, or hyphens.",
    );

    const formError = view.$('[data-testid="da"] [data-happy-desktop-ui="default-agent-error"]');
    expect(formError.element.getAttribute("role")).toBe("alert");
    expect(formError.element.textContent).toBe("The default agent username is already taken.");
    // In the destructive colour.
    const destructive = document.createElement("span");
    destructive.style.color = "var(--destructive)";
    document.body.append(destructive);
    expect(formError.computedStyle("color")).toBe(getComputedStyle(destructive).color);
    destructive.remove();
    expect((await formError.visibleMetrics()).pixelCount).toBeGreaterThan(0);

    const submit = view.$('[data-testid="default-agent-submit"]');
    expect((submit.element as HTMLButtonElement).disabled).toBe(true);

    await view.screenshot("DefaultAgentForm.invalid");
}, 120_000);
