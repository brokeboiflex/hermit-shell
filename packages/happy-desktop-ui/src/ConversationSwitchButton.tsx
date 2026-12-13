import { Fragment, useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import { ButtonGroup, ButtonGroupSeparator } from "./components/ui/button-group";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import {
    ComposerModelAccountGauge,
    ComposerModelAccountUsageDetails,
} from "./ComposerModelControl";
import {
    conversationFailureSwitchLabel,
    conversationFailureTargetGroups,
    conversationFailureTargetKey,
    conversationFailureTargetLabel,
} from "./conversationFailureText";
import type { ConversationSwitchTarget } from "./conversationSwitchTargets";

export interface ConversationSwitchButtonProps {
    /**
     * Every account the turn can continue on, from the same live catalog and
     * usage as the model picker, in its list order. Never empty.
     */
    readonly targets: readonly ConversationSwitchTarget[];
    /** The key of the picked target; the first target when absent or no longer offered. */
    readonly target?: string;
    /** Picking a row only changes the target. */
    readonly onTargetChange?: (key: string) => void;
    /** The main segment: switch to the target and continue the turn. */
    readonly onSwitch?: (target: ConversationSwitchTarget) => void;
    /**
     * The list was opened, which is when the picker asks for every account's
     * usage to be read again; the answers arrive through `targets`.
     */
    readonly onOpen?: () => void;
    /** The moment the usage under the list tells its age from; absent says none. */
    readonly usageNow?: number;
    /** Seeds the list as open, for a blueprint or test. */
    readonly defaultOpen?: boolean;
    /** The row whose usage the list shows first, by target key, for a blueprint or test. */
    readonly previewActive?: string;
}

/**
 * "Switch to {account} · {model} and continue", with its own chevron segment:
 * shadcn's split button, a stock ButtonGroup whose chevron opens a stock
 * DropdownMenu of the accounts as a radio group, as shadcn's ButtonGroup
 * dropdown example does. Base UI places the menu (above the button when it
 * fits, below otherwise, trailing edges aligned), moves focus into it, and
 * runs its keys and dismissal, stopping Escape at the menu so it does not
 * also close what is beneath. Under the accounts, the usage of the row in
 * focus.
 */
export function ConversationSwitchButton(props: ConversationSwitchButtonProps) {
    const [open, setOpen] = useState(props.defaultOpen ?? false);
    /** The row the pointer or focus is on, whose usage the list shows beneath it. */
    const [hovered, setHovered] = useState<string | null>(props.previewActive ?? null);
    const current =
        props.targets.find((target) => conversationFailureTargetKey(target) === props.target) ??
        props.targets[0]!;
    const currentKey = conversationFailureTargetKey(current);
    const groups = conversationFailureTargetGroups(props.targets);
    const labelled = groups.length > 1;
    const shown =
        props.targets.find((target) => conversationFailureTargetKey(target) === hovered) ?? current;
    const openChange = (next: boolean): void => {
        if (next) {
            setHovered(null);
            props.onOpen?.();
        }
        setOpen(next);
    };

    return (
        <span
            // A flex item of the failure card's row that may shrink to the row.
            className="inline-flex max-w-full min-w-0 flex-[0_1_auto]"
            data-happy-desktop-ui="conversation-switch"
            data-open={open ? "" : undefined}
        >
            {/* On a narrow card the main segment gives way: its label
                truncates rather than push the group out of the card. */}
            <ButtonGroup className="min-w-0">
                <Button
                    className="min-w-0 shrink"
                    disabled={!props.onSwitch}
                    onClick={() => props.onSwitch?.(current)}
                    size="sm"
                    title={conversationFailureSwitchLabel(current)}
                >
                    <span className="truncate">{conversationFailureSwitchLabel(current)}</span>
                </Button>
                <ButtonGroupSeparator />
                <DropdownMenu onOpenChange={openChange} open={open}>
                    <DropdownMenuTrigger
                        render={
                            <Button aria-label="Choose another account" size="icon-sm">
                                <ChevronDownIcon />
                            </Button>
                        }
                    />
                    <DropdownMenuContent
                        align="end"
                        aria-label="Switch to"
                        data-happy-desktop-ui="conversation-switch-popup"
                        className="w-75"
                        side="top"
                    >
                        <DropdownMenuRadioGroup
                            onValueChange={(key) => props.onTargetChange?.(key)}
                            value={currentKey}
                        >
                            {groups.map((group, index) => (
                                <Fragment key={group.group}>
                                    {index > 0 ? <DropdownMenuSeparator /> : null}
                                    <DropdownMenuGroup
                                        {...(labelled ? { "aria-label": group.label } : {})}
                                    >
                                        {labelled ? (
                                            <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                                        ) : null}
                                        {group.targets.map((target) => {
                                            const key = conversationFailureTargetKey(target);
                                            return (
                                                <DropdownMenuRadioItem
                                                    // Picking a row puts the list away.
                                                    closeOnClick
                                                    data-happy-desktop-ui="conversation-switch-row"
                                                    key={key}
                                                    // Base UI focuses the row under the
                                                    // pointer, so focus covers both.
                                                    onFocus={() => setHovered(key)}
                                                    value={key}
                                                >
                                                    <span className="min-w-0 flex-1 truncate">
                                                        {conversationFailureTargetLabel(target)}
                                                    </span>
                                                    <ComposerModelAccountGauge
                                                        usage={target.usage}
                                                    />
                                                </DropdownMenuRadioItem>
                                            );
                                        })}
                                    </DropdownMenuGroup>
                                </Fragment>
                            ))}
                        </DropdownMenuRadioGroup>
                        <DropdownMenuSeparator />
                        <ComposerModelAccountUsageDetails
                            now={props.usageNow}
                            reserve={props.targets.map((target) => target.usage)}
                            usage={shown.usage}
                        />
                    </DropdownMenuContent>
                </DropdownMenu>
            </ButtonGroup>
        </span>
    );
}
