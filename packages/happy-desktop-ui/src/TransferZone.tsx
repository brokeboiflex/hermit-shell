import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";
import { Badge } from "./components/ui/badge";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
import { TRANSFER_ZONE_ATTRIBUTE, type TransferZoneState } from "./tabTransfer";

export type TransferZoneProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** The region's own content, which the zone never interferes with. */
    children: ReactNode;
    /** The id a tab strip names to send a tab here. */
    id: string;
    /** What dropping here does: "Open in the main content". */
    label: string;
    /** The glyph on the invitation. */
    icon?: IconName;
    /**
     * Forces the zone's appearance. A live drag draws these same two
     * appearances through an attribute of its own; the prop exists so a
     * blueprint or a test can show them without a pointer.
     */
    state?: TransferZoneState;
};

/**
 * C-171 TransferZone — a region a tab can be dragged into from another strip.
 *
 * It is a plain flex column around whatever it wraps, and does nothing at all
 * until a drag begins: then it draws an inset dashed outline and a stock Badge
 * saying what dropping here would do, and a solid ring once the tab is over
 * it. The invitation covers the region rather than displacing it, so arming a
 * zone never moves the content underneath, and it never takes the pointer:
 * the drop zone is found by hit-testing what is underneath.
 *
 * Two writers share one appearance: the `state` prop React renders, and the
 * attribute a live drag writes onto the element itself (`tabTransfer`).
 */
export function TransferZone(props: TransferZoneProps) {
    const [local, rest] = partitionComponentProps(props, [
        "children",
        "className",
        "icon",
        "id",
        "label",
        "state",
        "style",
    ]);
    return (
        <div
            {...rest}
            {...{ [TRANSFER_ZONE_ATTRIBUTE]: local.id }}
            className={cn(
                "happy-transfer-zone group/transfer relative flex min-h-0 min-w-0 flex-auto flex-col",
                local.className,
            )}
            data-happy-desktop-ui="transfer-zone"
            data-transfer-state={local.state}
            style={local.style}
        >
            {local.children}
            {/* Along the bottom rather than in the middle: the dragged tab is
                drawn at the pointer, and the middle of the region is where the
                pointer is going. */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-3 hidden items-end justify-center rounded-lg pb-6 outline-2 -outline-offset-8 group-data-[transfer-drag]/transfer:flex group-data-[transfer-state]/transfer:flex group-data-[transfer-drag=armed]/transfer:outline-border group-data-[transfer-drag=armed]/transfer:outline-dashed group-data-[transfer-drag=over]/transfer:bg-accent/60 group-data-[transfer-drag=over]/transfer:outline-ring group-data-[transfer-state=armed]/transfer:outline-border group-data-[transfer-state=armed]/transfer:outline-dashed group-data-[transfer-state=over]/transfer:bg-accent/60 group-data-[transfer-state=over]/transfer:outline-ring"
                data-happy-desktop-ui="transfer-zone-invite"
            >
                <span
                    className="flex opacity-70 transition-opacity group-data-[transfer-drag=over]/transfer:opacity-100 group-data-[transfer-state=over]/transfer:opacity-100"
                    data-happy-desktop-ui="transfer-zone-badge"
                >
                    <Badge variant="secondary">
                        <Icon name={local.icon ?? "panel-expand"} />
                        {local.label}
                    </Badge>
                </span>
            </div>
        </div>
    );
}
