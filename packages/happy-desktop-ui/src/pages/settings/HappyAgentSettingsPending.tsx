import { Item, ItemContent, ItemMedia, ItemTitle } from "../../components/ui/item";
import { Spinner } from "../../components/ui/spinner";

export interface HappyAgentSettingsPendingProps {
    /** What is being read, as a sentence ending in an ellipsis. */
    readonly label: string;
}

/**
 * Something on a settings page still being read: the spinner docs' muted Item,
 * its Spinner in the media slot and the sentence as the title.
 */
export function HappyAgentSettingsPending(props: HappyAgentSettingsPendingProps) {
    return (
        <Item data-happy-desktop-ui="happy-agent-settings-pending" variant="muted">
            <ItemMedia>
                <Spinner />
            </ItemMedia>
            <ItemContent>
                <ItemTitle>{props.label}</ItemTitle>
            </ItemContent>
        </Item>
    );
}

/** The same, inline beside a row's other controls: the spinner and the sentence. */
export function HappyAgentSettingsPendingInline(props: HappyAgentSettingsPendingProps) {
    return (
        <span
            className="flex items-center gap-2 text-sm text-muted-foreground"
            data-happy-desktop-ui="happy-agent-settings-pending"
        >
            <Spinner />
            {props.label}
        </span>
    );
}
