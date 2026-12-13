import { EllipsisIcon } from "lucide-react";
import { SidebarMenuButton, SidebarMenuItem } from "./components/ui/sidebar";

export type SidebarSectionContextProps = { text: string; reserveTwoLines?: boolean };

/**
 * Plain, non-interactive section context under a group's label, in the label's
 * own muted sidebar foreground, capped at two wrapped lines.
 */
export function SidebarSectionContext({ text, reserveTwoLines }: SidebarSectionContextProps) {
    return (
        <span
            className={[
                "line-clamp-2 px-2 pb-1 text-xs break-words text-sidebar-foreground/70",
                reserveTwoLines ? "h-[calc(2lh+0.25rem)]" : undefined,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="sidebar-section-context"
            data-reserve-lines={reserveTwoLines ? 2 : undefined}
        >
            {text}
        </span>
    );
}

export type SidebarSectionTailProps = {
    expanded: boolean;
    hiddenCount: number;
    sectionLabel: string;
    onToggle: () => void;
};

/**
 * The controlled disclosure for the ordered tail of a flat section: the quiet
 * "More" row sidebar-07's nav-projects ends its list with, as a stock
 * SidebarMenuItem and SidebarMenuButton.
 */
export function SidebarSectionTail(props: SidebarSectionTailProps) {
    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                aria-expanded={props.expanded}
                aria-label={`${props.expanded ? "Show less in" : `Show ${props.hiddenCount} more in`} ${props.sectionLabel}`}
                data-happy-desktop-ui="sidebar-section-tail"
                onClick={props.onToggle}
                size="sm"
                type="button"
            >
                <EllipsisIcon />
                <span>{props.expanded ? "Show less" : `${props.hiddenCount} more`}</span>
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}
