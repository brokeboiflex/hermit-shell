import { RefreshCwIcon } from "lucide-react";
import { AgentUpdateCard, type AgentUpdateCardProps } from "./AgentUpdateCard";
import { Button } from "./components/ui/button";

export type SidebarAgentUpdateProps = AgentUpdateCardProps & {
    /** Whether the card is open above the footer. */
    readonly expanded: boolean;
    /**
     * Mounted but not shown yet: the scene loads while the update has nothing
     * real to say, so the card appears whole when it does.
     */
    readonly hidden?: boolean;
    /** Opens or folds the card. */
    onToggle(): void;
};

/**
 * SidebarAgentUpdate — a Happy Agent update in the footer's update slot.
 *
 * It exists only while an update is under way, in the slot the
 * `SidebarUpdateAction` occupies before one starts: a stock ghost icon Button
 * whose sync glyph turns slowly while the update runs, drawn in the stock
 * `secondary` look while its card is open (the collapsible-example's trigger
 * Button with `aria-expanded`).
 *
 * The card belongs to the sidebar: it sits directly above the footer row, as
 * wide as the row and inside the sidebar column, so it follows the sidebar as
 * it is resized and never reaches over the conversation beside it. The footer
 * row (`SidebarFooter`) is its containing block.
 *
 * The card stays mounted while folded or hidden, so the snail playing through
 * the update is one scene from start to end rather than one per opening.
 */
export function SidebarAgentUpdate(props: SidebarAgentUpdateProps) {
    const { expanded, hidden, onToggle, ...card } = props;
    const running = card.view.kind !== "done" && card.view.kind !== "failed";
    const label = expanded ? "Hide update progress" : "Show update progress";
    return (
        <div
            className="flex shrink-0"
            data-happy-desktop-ui="sidebar-agent-update"
            data-open={expanded ? "" : undefined}
            data-running={running ? "" : undefined}
            hidden={hidden}
        >
            <Button
                aria-expanded={expanded}
                aria-label={label}
                onClick={onToggle}
                size="icon-sm"
                title={running ? "Updating Hermit Agent" : label}
                variant={expanded ? "secondary" : "ghost"}
            >
                <RefreshCwIcon
                    className={
                        running
                            ? "animate-spin [animation-duration:2.4s] motion-reduce:animate-none"
                            : undefined
                    }
                />
            </Button>
            <div
                className="absolute inset-x-0 bottom-full z-30 mb-2 flex"
                data-happy-desktop-ui="sidebar-agent-update-panel"
                hidden={!expanded}
            >
                <AgentUpdateCard {...card} />
            </div>
        </div>
    );
}
