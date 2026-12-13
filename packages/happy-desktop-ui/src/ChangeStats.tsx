import { changeCountLabel, compactCount } from "./countText";
import { cn } from "./lib/utils";

export interface ChangeStatsProps {
    readonly added: number;
    readonly deleted: number;
    readonly className?: string;
    readonly "data-happy-desktop-ui"?: string;
}

/**
 * Git line totals as the compact pair a row ends with: `+12 −3`, a side that
 * changed nothing left out. Abbreviated for the column, exact for the reader
 * who is listening rather than looking. Muted at rest; each mark carries a
 * `data-tone` for an owning row that colours the pair when it is selected or
 * focused, the way a sidebar row does.
 */
export function ChangeStats(props: ChangeStatsProps) {
    return (
        <span
            className={cn(
                "flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium tabular-nums text-muted-foreground",
                props.className,
            )}
            data-happy-desktop-ui={props["data-happy-desktop-ui"] ?? "change-stats"}
        >
            {props.added > 0 ? (
                <span aria-hidden="true" data-tone="added">
                    +{compactCount(props.added)}
                </span>
            ) : null}
            {props.deleted > 0 ? (
                <span aria-hidden="true" data-tone="deleted">
                    −{compactCount(props.deleted)}
                </span>
            ) : null}
            {/* Out of flow, so the row's flex gap still falls between the two
                visible marks alone, and so the count stays readable to
                assistive technology while the marks are covered. */}
            <span className="sr-only">{changeCountLabel(props.added, props.deleted)}</span>
        </span>
    );
}
