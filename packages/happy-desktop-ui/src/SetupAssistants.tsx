import { BotIcon, CheckIcon, KeyRoundIcon } from "lucide-react";
import { Badge } from "./components/ui/badge";
import { Button, buttonVariants } from "./components/ui/button";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemFooter,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from "./components/ui/item";
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "./components/ui/popover";
import { Spinner } from "./components/ui/spinner";
import { CopyButton } from "./CopyButton";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
import { SetupCommand } from "./SetupCommand";

/** One instruction somebody hands to the coding agent they already use. */
export interface SetupAgentPrompt {
    readonly id: string;
    /** What the person is saying about their setup, for example "Sign me in". */
    readonly label: string;
    /** Exact text copied: the goal and where the installed documentation is. */
    readonly text: string;
}

/**
 * What to do about an assistant that is not usable yet: run something, go and
 * get it, or hand the job to the coding agent already on this machine. Absent
 * on one that is already signed in, because there is nothing to do about it.
 */
export type SetupAssistantAction =
    | {
          readonly kind: "command";
          readonly command: string;
          /** Names this command for assistive technology, e.g. "Codex install command". */
          readonly label: string;
          readonly note?: string;
          /** Told when the command has been copied. */
          readonly onCopy?: () => void;
      }
    | { readonly kind: "link"; readonly label: string; readonly href: string }
    /**
     * One press does it: sign in, install, or open what explains how. The
     * button also says where the assistant stands, so it stays when there is
     * nothing to press: without `onSelect` it is drawn disabled.
     */
    | {
          readonly kind: "button";
          readonly label: string;
          readonly icon?: IconName;
          /** The press started something that is still going. */
          readonly busy?: boolean;
          readonly onSelect?: () => void;
      }
    /** Nothing left to do, said as a badge with a check rather than a disabled button. */
    | { readonly kind: "done"; readonly label: string }
    /** Not known yet: a quiet spinner and "Checking" where the answer will be. */
    | { readonly kind: "pending" }
    /**
     * A sign-in waiting on the vendor's page: the code to confirm there when
     * the page asks for one, a way back to the page, and a way out.
     */
    | {
          readonly kind: "waiting";
          /** What the disabled button says while the page is open, e.g. "In your browser". */
          readonly label: string;
          readonly userCode?: string;
          readonly onOpen: () => void;
          readonly onCancel: () => void;
      }
    | {
          readonly kind: "prompts";
          readonly label: string;
          /** One line over the prompts saying what to do with them. */
          readonly title: string;
          readonly prompts: readonly SetupAgentPrompt[];
          /** Opens with the page, for the Blueprint. */
          readonly defaultOpen?: boolean;
          /** Told when any one of the prompts has been copied. */
          readonly onCopy?: () => void;
      };

/** The vendors setup knows by name, and a custom setup. */
export type SetupAssistantMark = "claude" | "openai" | "grok" | "gemini" | "custom";
/** What setup found out about one assistant on this machine. */
export interface SetupAssistantEntry {
    /** Stable row key, and the command the person would type. */
    readonly id: string;
    readonly name: string;
    /**
     * Whose assistant the row is. Codex is OpenAI's, so it is named that.
     * `custom` is the row for a setup that is none of those vendors' CLIs.
     * Every vendor row shows the same lucide glyph (lucide has no vendor
     * logos); the name beside it says whose it is.
     */
    readonly mark: SetupAssistantMark;
    /**
     * `checking` is still being verified, `found` is usable, `signed-out` is
     * installed but unusable, and `missing` is not here at all. The caller owns
     * that product truth; the row only carries it.
     */
    readonly status: "checking" | "found" | "signed-out" | "missing";
    /** Where it is, or what to do about it, in one line under the name. */
    readonly detail?: string;
    /**
     * What that line is. A path is set in the monospace face and allowed to
     * break at its separators, because it is read as a location rather than as a
     * sentence and a row is narrower than most of them.
     */
    readonly detailKind?: "sentence" | "path";
    /** The one thing that would make this assistant usable, when there is one. */
    readonly action?: SetupAssistantAction;
}

/** One quiet line under the list: a way in that is none of the rows. */
export interface SetupAssistantsAside {
    /** What is true of it, when anything is, such as "Bedrock ready ✓". */
    readonly detail?: string;
    readonly action?: Extract<SetupAssistantAction, { readonly kind: "prompts" }>;
}

export interface SetupAssistantsProps {
    readonly assistants: readonly SetupAssistantEntry[];
    readonly aside?: SetupAssistantsAside;
    readonly "data-testid"?: string;
    /** Opens an official install page in the host's external browser. */
    readonly onExternalOpen?: (url: string) => void;
}

/**
 * Lets a path wrap where a reader would break it: after a separator. A zero-width
 * space after each separator offers the layout the breaks the path already has,
 * and adds nothing to what is copied out.
 */
function pathBreakable(path: string): string {
    return path.replaceAll("/", "/​");
}

/**
 * C-270 SetupAssistants — the coding assistants this machine has, as the item
 * example's outline ItemGroup: each row the product's own mark, its name, a
 * line about where it is when there is one, and the one thing to do about it
 * (or a Connected badge) at the end. A sign-in waiting on the vendor's page
 * adds a footer with its code and the ways back and out.
 *
 * The custom setup is one quiet line under the list; its prompts open in a
 * stock Popover over it.
 *
 * Props only: which assistants exist and what is true of them belongs to setup.
 */
export function SetupAssistants(props: SetupAssistantsProps) {
    return (
        <div
            className="flex w-full flex-col gap-4"
            data-happy-desktop-ui="setup-assistants"
            data-testid={props["data-testid"]}
        >
            <ItemGroup>
                {props.assistants.map((assistant) => (
                    <Item
                        data-happy-desktop-ui="setup-assistants-item"
                        data-status={assistant.status}
                        key={assistant.id}
                        variant="outline"
                    >
                        <ItemMedia data-happy-desktop-ui="setup-assistants-mark" variant="icon">
                            {assistant.mark === "custom" ? <KeyRoundIcon /> : <BotIcon />}
                        </ItemMedia>
                        <ItemContent>
                            <ItemTitle data-happy-desktop-ui="setup-assistants-name">
                                {assistant.name}
                            </ItemTitle>
                            {assistant.detail === undefined ? null : (
                                <ItemDescription
                                    data-happy-desktop-ui="setup-assistants-detail"
                                    data-kind={assistant.detailKind ?? "sentence"}
                                >
                                    {assistant.detailKind === "path"
                                        ? pathBreakable(assistant.detail)
                                        : assistant.detail}
                                </ItemDescription>
                            )}
                        </ItemContent>
                        {assistant.action ? (
                            <AssistantAction
                                action={assistant.action}
                                {...(props.onExternalOpen
                                    ? { onExternalOpen: props.onExternalOpen }
                                    : {})}
                            />
                        ) : null}
                    </Item>
                ))}
            </ItemGroup>
            {props.aside ? (
                <div
                    className="flex min-h-8 flex-wrap items-center justify-center gap-x-1 text-sm text-muted-foreground"
                    data-happy-desktop-ui="setup-assistants-aside"
                >
                    {props.aside.detail === undefined ? null : <span>{props.aside.detail}</span>}
                    {props.aside.action ? (
                        <SetupAssistantPrompts action={props.aside.action} />
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}

/** The row's trailing action, and the footer a command or a waiting sign-in needs. */
function AssistantAction(props: {
    readonly action: SetupAssistantAction;
    readonly onExternalOpen?: (url: string) => void;
}) {
    const { action } = props;
    switch (action.kind) {
        case "pending":
            return (
                <ItemActions data-happy-desktop-ui="setup-assistants-action">
                    <span
                        className="flex items-center gap-2 text-sm text-muted-foreground"
                        data-happy-desktop-ui="setup-assistants-checking"
                        role="status"
                    >
                        <Spinner aria-hidden="true" />
                        Checking
                    </span>
                </ItemActions>
            );
        case "done":
            return (
                <ItemActions data-happy-desktop-ui="setup-assistants-action">
                    <Badge
                        data-happy-desktop-ui="setup-assistants-done"
                        role="status"
                        variant="secondary"
                    >
                        <CheckIcon data-icon="inline-start" />
                        {action.label}
                    </Badge>
                </ItemActions>
            );
        case "button":
            return (
                <ItemActions data-happy-desktop-ui="setup-assistants-action">
                    <Button
                        disabled={!action.onSelect || action.busy === true}
                        onClick={action.onSelect}
                        size="sm"
                        variant="outline"
                    >
                        {action.busy ? (
                            <Spinner data-icon="inline-start" />
                        ) : action.icon ? (
                            <Icon data-icon="inline-start" name={action.icon} />
                        ) : null}
                        {action.label}
                    </Button>
                </ItemActions>
            );
        case "waiting":
            return (
                <>
                    <ItemActions data-happy-desktop-ui="setup-assistants-action">
                        <Button disabled size="sm" variant="outline">
                            <Spinner data-icon="inline-start" />
                            {action.label}
                        </Button>
                    </ItemActions>
                    <ItemFooter>
                        {action.userCode === undefined ? (
                            <span />
                        ) : (
                            <span
                                className="font-mono text-sm font-medium tracking-widest select-all"
                                data-happy-desktop-ui="setup-assistants-code"
                            >
                                {action.userCode}
                            </span>
                        )}
                        <span className="flex items-center">
                            <Button
                                data-happy-desktop-ui="setup-assistants-link"
                                onClick={action.onOpen}
                                size="sm"
                                variant="link"
                            >
                                Open again
                            </Button>
                            <Button
                                data-happy-desktop-ui="setup-assistants-link"
                                onClick={action.onCancel}
                                size="sm"
                                variant="link"
                            >
                                Cancel
                            </Button>
                        </span>
                    </ItemFooter>
                </>
            );
        case "command":
            return (
                <ItemFooter>
                    <div className="flex w-full min-w-0 flex-col gap-1">
                        <SetupCommand
                            command={action.command}
                            label={action.label}
                            {...(action.onCopy ? { onCopy: action.onCopy } : {})}
                        />
                        {action.note === undefined ? null : (
                            <span className="text-sm text-muted-foreground">{action.note}</span>
                        )}
                    </div>
                </ItemFooter>
            );
        case "prompts":
            return (
                <ItemActions data-happy-desktop-ui="setup-assistants-action">
                    <SetupAssistantPrompts action={action} />
                </ItemActions>
            );
        case "link":
            return (
                <ItemActions data-happy-desktop-ui="setup-assistants-action">
                    <a
                        className={cn(buttonVariants({ variant: "link", size: "sm" }))}
                        data-happy-desktop-ui="setup-assistants-link"
                        href={action.href}
                        onClick={(event) => {
                            if (!props.onExternalOpen) return;
                            event.preventDefault();
                            props.onExternalOpen(action.href);
                        }}
                        rel="noopener noreferrer"
                        target="_blank"
                    >
                        {action.label}
                    </a>
                </ItemActions>
            );
    }
}

/**
 * The way through for somebody who would rather not do it by hand: a link that
 * opens, in a stock Popover, the prompts to paste into the coding agent already
 * on this machine, each with its copy button.
 */
function SetupAssistantPrompts(props: {
    readonly action: Extract<SetupAssistantAction, { readonly kind: "prompts" }>;
}) {
    const { action } = props;
    return (
        <Popover {...(action.defaultOpen ? { defaultOpen: true } : {})}>
            <PopoverTrigger
                data-happy-desktop-ui="setup-assistants-link"
                render={<Button size="sm" variant="link" />}
            >
                {action.label}
            </PopoverTrigger>
            <PopoverContent
                aria-label={action.label}
                className="w-96"
                data-happy-desktop-ui="setup-assistants-prompts"
                side="top"
            >
                <PopoverHeader>
                    <PopoverTitle>{action.label}</PopoverTitle>
                    <PopoverDescription>{action.title}</PopoverDescription>
                </PopoverHeader>
                <ItemGroup>
                    {action.prompts.map((prompt) => (
                        <Item key={prompt.id} size="sm" variant="outline">
                            <ItemContent>
                                <ItemTitle>{prompt.label}</ItemTitle>
                                <ItemDescription>{prompt.text}</ItemDescription>
                            </ItemContent>
                            <ItemActions>
                                <CopyButton
                                    label={`Copy "${prompt.label}"`}
                                    {...(action.onCopy ? { onCopy: action.onCopy } : {})}
                                    text={prompt.text}
                                />
                            </ItemActions>
                        </Item>
                    ))}
                </ItemGroup>
            </PopoverContent>
        </Popover>
    );
}
