import { CircleAlertIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Field, FieldLabel } from "./components/ui/field";
import { Input } from "./components/ui/input";
import { Item, ItemContent, ItemGroup, ItemMedia } from "./components/ui/item";
import { Spinner } from "./components/ui/spinner";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { SetupCommand } from "./SetupCommand";

const SETUP_TOKEN_COMMAND = "claude setup-token";

export interface ClaudeSetupTokenDialogProps {
    /**
     * The command that installs Claude Code here, when this machine does not
     * have it yet. Absent, the steps start at making the token.
     */
    readonly installCommand?: string;
    /**
     * - `idle`: waiting for the token.
     * - `saving`: the token is on its way to Happy Agent.
     * - `failed`: it was refused; `error` says why.
     */
    readonly phase: "idle" | "saving" | "failed";
    readonly error?: string;
    onClose(): void;
    /** The pasted token. It goes to Happy Agent and is not kept here. */
    onTokenSubmit(token: string): void;
    /** A command in the steps was copied. */
    onCommandCopy?(command: "install" | "setup-token"): void;
}

/**
 * C-341 ClaudeSetupTokenDialog — how Claude reaches Happy: a setup token
 * Claude Code makes for the person's own account, pasted here.
 *
 * Codex and Grok sign in from their cards. Claude's long-lived token is made
 * in Terminal by Claude Code itself, so this says exactly what to run, what
 * comes back, and where it goes. The token is held only while it is typed.
 *
 * Props only: whether Claude Code is installed, and what saving does, belong
 * to setup.
 */
/** One numbered step: a stock Item with its number as a Badge, the words, and what to type under them. */
function Step(props: { number: number; title: ReactNode; children?: ReactNode }) {
    return (
        <Item role="listitem" size="sm">
            <ItemMedia className="self-start">
                <Badge variant="secondary">{props.number}</Badge>
            </ItemMedia>
            {/* The words run to as many lines as they need, so they are plain
                text in the content column rather than a one-line ItemTitle. */}
            <ItemContent className="min-w-0">
                <p className="text-sm leading-snug">{props.title}</p>
                {props.children}
            </ItemContent>
        </Item>
    );
}

export function ClaudeSetupTokenDialog(props: ClaudeSetupTokenDialogProps) {
    const tokenId = useId();
    const [token, tokenSet] = useState("");
    const saving = props.phase === "saving";
    const trimmed = token.trim();
    const submit = () => {
        if (trimmed && !saving) props.onTokenSubmit(trimmed);
    };
    // The steps after installing are numbered on from it when it is there.
    const first = props.installCommand === undefined ? 1 : 2;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                data-testid="claude-setup-token-dialog"
                footer={
                    <>
                        <Button disabled={saving} onClick={props.onClose} variant="outline">
                            Cancel
                        </Button>
                        <Button disabled={!trimmed || saving} onClick={submit}>
                            {saving ? <Spinner data-icon="inline-start" /> : null}
                            Connect Claude
                        </Button>
                    </>
                }
                onClose={props.onClose}
                size="medium"
                title="Connect Claude"
            >
                <div className="flex flex-col gap-4" data-happy-desktop-ui="claude-setup-token">
                    <p className="text-sm text-muted-foreground">
                        Hermit connects to Claude with a setup token: a key Claude Code makes for
                        your own Claude account. It takes about a minute.
                    </p>
                    <ItemGroup>
                        {props.installCommand === undefined ? null : (
                            <Step number={1} title="Install Claude Code. In Terminal, run:">
                                <SetupCommand
                                    command={props.installCommand}
                                    label="Claude Code install command"
                                    {...(props.onCommandCopy
                                        ? { onCopy: () => props.onCommandCopy?.("install") }
                                        : {})}
                                />
                            </Step>
                        )}
                        <Step number={first} title="In Terminal, run:">
                            <SetupCommand
                                command={SETUP_TOKEN_COMMAND}
                                label="Claude setup token command"
                                {...(props.onCommandCopy
                                    ? { onCopy: () => props.onCommandCopy?.("setup-token") }
                                    : {})}
                            />
                        </Step>
                        <Step
                            number={first + 1}
                            title="Your browser opens Claude. Sign in with the account Hermit should use, and allow access."
                        />
                        <Step
                            number={first + 2}
                            title={
                                <span>
                                    Back in Terminal, copy the token it prints. It starts with{" "}
                                    <code className="font-mono">sk-ant-oat01-</code>. Paste it here:
                                </span>
                            }
                        >
                            <Field>
                                <FieldLabel className="sr-only" htmlFor={tokenId}>
                                    Claude setup token
                                </FieldLabel>
                                <Input
                                    autoComplete="off"
                                    disabled={saving}
                                    id={tokenId}
                                    onChange={(event) => tokenSet(event.currentTarget.value)}
                                    onKeyDown={(event) => {
                                        if (event.key !== "Enter" || event.nativeEvent.isComposing)
                                            return;
                                        event.preventDefault();
                                        submit();
                                    }}
                                    placeholder="sk-ant-oat01-…"
                                    type="password"
                                    value={token}
                                />
                            </Field>
                        </Step>
                    </ItemGroup>
                    {props.phase === "failed" && props.error ? (
                        <Alert variant="destructive">
                            <CircleAlertIcon />
                            <AlertDescription>{props.error}</AlertDescription>
                        </Alert>
                    ) : null}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
