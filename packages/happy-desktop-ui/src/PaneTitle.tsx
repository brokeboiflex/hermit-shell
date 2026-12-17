import { useRef, useState } from "react";
import { Button } from "./Button";
import { Input } from "./components/ui/input";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";

export type PaneTitleProps = {
    /** What the document on screen is called: a session's name, say. */
    title: string;
    /** The glyph before the title, saying where the document lives. */
    icon?: IconName;
    /**
     * Reports a new name the reader typed. Absent, the title is read-only: it
     * belongs to something that names it itself, or cannot be renamed here.
     */
    onRename?: (name: string) => void;
    /** The rename control's accessible name. Defaults to `Rename <title>`. */
    renameLabel?: string;
    /**
     * Puts the document away, back to what it covered — a review over the
     * conversation, for example. Absent, nothing is offered.
     */
    onClose?: () => void;
    closeLabel?: string;
    className?: string;
    "data-testid"?: string;
};

/**
 * C-357 PaneTitle — the name of the one document a pane shows, at the leading
 * edge of the pane's band, in place of a strip of tabs.
 *
 * A renamable title is a quiet stock ghost `Button`; pressing it turns the
 * title into a stock `Input` holding the name, all of it selected, sized to
 * what is typed. Enter or leaving the field keeps the name, Escape puts it
 * back, and an empty or unchanged name changes nothing. The field and the
 * button share one height, so nothing in the band moves between the two.
 */
export function PaneTitle(props: PaneTitleProps) {
    const [editing, setEditing] = useState(false);
    // One edit ends once: Enter unmounts the field, and a blur that follows
    // must not report the same name a second time.
    const finished = useRef(false);
    // A rename finished from the keyboard hands focus back to the title.
    const focusReturn = useRef(false);
    const renameLabel = props.renameLabel ?? `Rename ${props.title}`;
    const finish = (value: string | undefined) => {
        if (finished.current) return;
        finished.current = true;
        setEditing(false);
        if (value === undefined) return;
        const name = value.trim();
        if (name === "" || name === props.title) return;
        props.onRename?.(name);
    };
    const glyph =
        props.icon === undefined ? null : (
            <Icon className="text-muted-foreground" name={props.icon} />
        );
    return (
        <div
            className={cn(
                "flex min-w-0 items-center gap-1 [-webkit-app-region:no-drag] [app-region:no-drag]",
                props.className,
            )}
            data-editing={editing ? "" : undefined}
            data-happy-desktop-ui="pane-title"
            data-testid={props["data-testid"]}
        >
            {editing ? (
                <div className="flex min-w-0 items-center gap-1.5 pl-2">
                    {glyph}
                    <Input
                        aria-label={renameLabel}
                        autoFocus
                        className="h-7 max-w-[480px] min-w-24 [field-sizing:content]"
                        data-happy-desktop-ui="pane-title-input"
                        defaultValue={props.title}
                        onBlur={(event) => finish(event.currentTarget.value)}
                        onFocus={(event) => event.currentTarget.select()}
                        onKeyDown={(event) => {
                            if (event.nativeEvent.isComposing) return;
                            if (event.key !== "Enter" && event.key !== "Escape") return;
                            event.preventDefault();
                            if (event.repeat) return;
                            focusReturn.current = true;
                            finish(event.key === "Enter" ? event.currentTarget.value : undefined);
                        }}
                    />
                </div>
            ) : props.onRename ? (
                <Button
                    aria-label={renameLabel}
                    className="min-w-0 justify-start font-medium"
                    onClick={() => {
                        finished.current = false;
                        setEditing(true);
                    }}
                    ref={(node) => {
                        if (node && focusReturn.current) {
                            focusReturn.current = false;
                            node.focus();
                        }
                    }}
                    {...(props.icon === undefined ? {} : { icon: props.icon })}
                    size="small"
                    variant="ghost"
                >
                    <span className="min-w-0 truncate" data-happy-desktop-ui="pane-title-text">
                        {props.title}
                    </span>
                </Button>
            ) : (
                <div className="flex h-7 min-w-0 items-center gap-1.5 px-2 text-sm font-medium">
                    {glyph}
                    <span className="min-w-0 truncate" data-happy-desktop-ui="pane-title-text">
                        {props.title}
                    </span>
                </div>
            )}
            {props.onClose ? (
                <Button
                    aria-label={props.closeLabel ?? `Close ${props.title}`}
                    icon="close"
                    iconOnly
                    onClick={props.onClose}
                    size="small"
                    variant="ghost"
                />
            ) : null}
        </div>
    );
}
