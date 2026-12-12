import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { PanelHeader } from "../../PanelHeader";

export interface ArtifactHeaderProps {
    /** Names the band for the shell's header lane rules. */
    className: string;
    /** An edge-docked control before the title, such as Back. */
    leading?: ReactNode;
    title: string;
    /** A short line beside the title: what the surface holds. */
    subtitle?: string;
    /** Controls at the trailing edge. */
    trailing?: ReactNode;
    /**
     * A slim toolbar for a surface drawn as a tab's content, under a strip
     * that is already the window's header row there.
     */
    compact?: boolean;
}

/**
 * The header band of an artifacts surface, and of the other pages of the
 * main lane that read down its column: the feed, plugins, the inbox, and the
 * Bible.
 *
 * It is the window's shared header band (`PanelHeader`) rather than a surface
 * toolbar of its own, so it is exactly as tall as a chat's header — 56px, and
 * the 40px window-chrome row where the window draws its own title bar — it is
 * the row the window is dragged by, and its controls are carved out of that
 * row the same way every other header's are. The title and the muted line
 * beside it share a baseline; the line gives way first when the band is
 * narrow.
 *
 * Compact, it is a 36px toolbar instead: under a tab strip the strip is that
 * row, and a second band as tall as it would only push the artifact down.
 *
 * The band's inline inset stays in the page's legacy sheet, beside the shell's
 * rule that moves it clear of the window controls.
 */
export function ArtifactHeader(props: ArtifactHeaderProps) {
    const content = (
        <>
            {props.leading}
            <div className="flex min-w-0 flex-1 items-baseline gap-2">
                <h1
                    className={cn(
                        "m-0 min-w-0 truncate font-semibold",
                        props.compact ? "text-sm" : "text-base",
                    )}
                >
                    {props.title}
                </h1>
                {props.subtitle ? (
                    <span
                        className={cn(
                            "min-w-0 shrink-[4] truncate text-muted-foreground",
                            props.compact ? "text-xs" : "text-sm",
                        )}
                    >
                        {props.subtitle}
                    </span>
                ) : null}
            </div>
            {props.trailing ? (
                <div className="flex flex-none items-center gap-1">{props.trailing}</div>
            ) : null}
        </>
    );
    if (props.compact)
        return (
            <div
                className={cn(
                    "box-border flex h-9 w-full flex-none items-center gap-2 pr-2 pl-3",
                    props.className,
                )}
                data-happy-desktop-ui="artifact-header-compact"
            >
                {content}
            </div>
        );
    return (
        <PanelHeader className={props.className} edgeControl={props.leading !== undefined}>
            {content}
        </PanelHeader>
    );
}
