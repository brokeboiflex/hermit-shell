import type { ReactElement } from "react";
import { KeyCap } from "./Badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "./components/ui/tooltip";

/**
 * A control's command-key hint: the stock Tooltip, triggered by the control
 * itself (`render`, so no element is added around it), holding the chord as a
 * stock Kbd, as shadcn's kbd-tooltip example does and as Button shows its own
 * `shortcut`. Without `keys` the control renders alone.
 */
export function ShortcutTooltip(props: { children: ReactElement; keys: string | undefined }) {
    if (props.keys === undefined) return props.children;
    return (
        <Tooltip>
            <TooltipTrigger render={props.children} />
            <TooltipContent>
                <KeyCap decorative keys={props.keys} />
            </TooltipContent>
        </Tooltip>
    );
}
