import { PhoneIcon, PhoneOffIcon } from "lucide-react";
import type { GptLiveSnapshot } from "happy-desktop-state";
import { Button } from "./components/ui/button";
import { Spinner } from "./components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "./components/ui/tooltip";

export interface GptLivePhoneProps {
    state: GptLiveSnapshot;
    onStart(): void;
    onEnd(): void;
}

/**
 * The footer call control, a stock ghost icon Button in a stock Tooltip that
 * says what a press does, or what went wrong. Voice drafts are reviewed in the
 * existing composer.
 */
export function GptLivePhone(props: GptLivePhoneProps) {
    const { state } = props;
    const connecting = state.status === "connecting" || state.status === "checking";
    const active = state.status === "active";
    const label = active ? "End voice call" : connecting ? "Cancel voice call" : "Start voice call";
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        aria-label={label}
                        aria-pressed={active}
                        data-happy-desktop-ui="gpt-live-phone"
                        data-status={state.status}
                        onClick={(event) => {
                            if (event.isTrusted)
                                (active || connecting ? props.onEnd : props.onStart)();
                        }}
                        size="icon-sm"
                        variant="ghost"
                    />
                }
            >
                {connecting ? (
                    <Spinner aria-hidden="true" />
                ) : active ? (
                    <PhoneOffIcon aria-hidden="true" />
                ) : (
                    <PhoneIcon aria-hidden="true" />
                )}
            </TooltipTrigger>
            <TooltipContent>{state.error ?? label}</TooltipContent>
        </Tooltip>
    );
}
