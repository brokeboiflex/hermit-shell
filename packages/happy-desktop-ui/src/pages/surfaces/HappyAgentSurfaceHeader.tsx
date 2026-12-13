import { ExpandIcon, MessageCircleIcon, ShrinkIcon, SparklesIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "../../components/ui/badge";
import { Spinner } from "../../components/ui/spinner";
import { Toggle } from "../../components/ui/toggle";
import { PanelHeader } from "../../PanelHeader";
import { SurfaceMemberStack, type HappyAgentSurfaceView } from "./surfacePresentation";

export interface HappyAgentSurfaceHeaderProps {
    surface: HappyAgentSurfaceView;
    /** What the Surface's own page offers in its header, before the faces. */
    actions?: ReactNode;
    /** The Surface's shared chat, opened beside it; absent for a type that has none. */
    chat?: HappyAgentSurfaceChatToggle;
    /** Whether the page is centred or across the whole pane; absent for a type that is neither. */
    width?: HappyAgentSurfaceWidthToggle;
    /** A word after the name for what is special about this Surface, such as the team's default vault. */
    marker?: string;
}

/**
 * Whether a Surface's page is centred on its reading column or laid across
 * the whole pane, and how to switch.
 */
export interface HappyAgentSurfaceWidthToggle {
    readonly expanded: boolean;
    readonly onToggle: () => void;
}

/** Whether a Surface's shared chat is open beside it, and how to open or close it. */
export interface HappyAgentSurfaceChatToggle {
    readonly open: boolean;
    readonly onToggle: () => void;
    /**
     * The chat's agent is working, whether or not the chat is open, so the
     * reader sees the work they asked for go on from the Surface itself.
     */
    readonly working?: boolean;
}

/**
 * The header band of one Surface, whatever its type: one line with its name,
 * who made it when that is known, and the faces of who is in it. Joining and
 * leaving belong to its row in the sidebar.
 *
 * The band lines its name and controls up with the page's column: the content
 * column every page of the main lane shares, unless the page states its own in
 * `--happy-agent-surface-column` (and how far into it its text starts,
 * `--happy-agent-surface-column-inset`), or `100%` when it is drawn across the
 * whole pane.
 *
 * It is the window's shared header band (`PanelHeader`), so it is a chat
 * header's height and the row the window is dragged by. Who made it is
 * secondary text, dropped first when the band is narrow. The band's controls
 * are stock Toggles, pressed while the page is wide or the chat is open.
 */
export function HappyAgentSurfaceHeader(props: HappyAgentSurfaceHeaderProps) {
    const creator = props.surface.creator;
    // An artifact, bot, or task was made elsewhere; who kept it here only added it.
    const kind = props.surface.type.kind;
    const credit =
        kind === "artifact" || kind === "bot" || kind === "task" ? "Added by" : "Created by";
    // A chat Surface is itself a chat among people, so the one with its agent
    // is named for the agent rather than as a second chat.
    const agentChat = kind === "chat";
    return (
        <PanelHeader className="happy-agent-surface-header @container [--happy-agent-surface-header-inline:calc(max(0px,(100%-var(--happy-agent-surface-column,var(--happy-content-measure)))/2)+var(--happy-agent-surface-column-inset,var(--happy-content-gutter)))] px-(--happy-agent-surface-header-inline)">
            <div className="flex min-w-0 flex-1 items-center gap-2">
                <h1 className="m-0 min-w-0 truncate text-base font-semibold">
                    {props.surface.name}
                </h1>
                {props.marker ? (
                    <Badge className="shrink-0" variant="outline">
                        {props.marker}
                    </Badge>
                ) : null}
                {creator ? (
                    <span className="min-w-0 shrink-[4] truncate text-xs text-muted-foreground @max-[479px]:hidden">
                        <span aria-hidden="true">· </span>
                        {credit} {creator.name}
                    </span>
                ) : null}
            </div>
            {props.actions === undefined ? null : (
                <div className="flex flex-none items-center gap-2">{props.actions}</div>
            )}
            {props.width ? (
                <Toggle
                    aria-label={props.width.expanded ? "Center the page" : "Use the full width"}
                    data-testid="happy-agent-surface-width-toggle"
                    onPressedChange={props.width.onToggle}
                    pressed={props.width.expanded}
                    size="sm"
                    title={props.width.expanded ? "Center the page" : "Use the full width"}
                >
                    {props.width.expanded ? <ShrinkIcon /> : <ExpandIcon />}
                </Toggle>
            ) : null}
            <SurfaceMemberStack members={props.surface.members} />
            {/* At the edge the chat opens from. */}
            {props.chat ? (
                <Toggle
                    data-testid="happy-agent-surface-chat-toggle"
                    data-working={props.chat.working === true ? "" : undefined}
                    onPressedChange={props.chat.onToggle}
                    pressed={props.chat.open}
                    size="sm"
                    title={
                        props.chat.open
                            ? "Close the chat"
                            : agentChat
                              ? "Open the chat with the agent everyone here shares"
                              : "Open the chat everyone here shares"
                    }
                >
                    {props.chat.working === true ? (
                        <Spinner data-icon="inline-start" />
                    ) : agentChat ? (
                        <SparklesIcon data-icon="inline-start" />
                    ) : (
                        <MessageCircleIcon data-icon="inline-start" />
                    )}
                    {agentChat ? "Agent" : "Chat"}
                </Toggle>
            ) : null}
        </PanelHeader>
    );
}
