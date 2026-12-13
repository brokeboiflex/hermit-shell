import { RepeatIcon } from "lucide-react";
import { Badge } from "../../components/ui/badge";

/**
 * CalendarSeriesNote — the note beside the pointer while an occurrence of a
 * series is dragged, saying the whole series moves with it: a stock Badge,
 * standing just below and right of the pointer, in the coordinates of the
 * view it is in. Absolute: it follows the pointer, which no flow can place.
 */
export function CalendarSeriesNote(props: {
    /** The view the note is placed in; nothing is drawn until it is known. */
    root: HTMLElement | null;
    /** The pointer, in window coordinates. */
    x: number;
    y: number;
}) {
    if (props.root === null) return null;
    const rect = props.root.getBoundingClientRect();
    return (
        <span
            className="pointer-events-none absolute z-4 flex"
            data-happy-desktop-ui="calendar-series-note"
            role="status"
            style={{
                left: `${String(Math.round(props.x - rect.left + 12))}px`,
                top: `${String(Math.round(props.y - rect.top + 16))}px`,
            }}
        >
            <Badge>
                <RepeatIcon data-icon="inline-start" />
                Changes all events in this series
            </Badge>
        </span>
    );
}
