import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { SparklesIcon, StarIcon, UsersIcon } from "lucide-react";
import { type AvatarType, type ToneName } from "./Avatar";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Separator } from "./components/ui/separator";
import { Icon } from "./Icon";
import { cn } from "./lib/utils";
import { type MenuItem } from "./Menu";
import { MenuButton } from "./MenuButton";
export type ChannelMember = {
    initials: string;
    tone?: ToneName;
    type?: AvatarType;
};
export type ChannelHeaderProps = Omit<HTMLAttributes<HTMLElement>, "style"> & {
    actions?: ReactNode;
    agentCount?: number;
    icon?: "hash" | "spark" | "inbox" | "home";
    memberCount?: number;
    /** Overflow "⋮" menu shown at the right edge. No button renders when empty. */
    menuItems?: MenuItem[];
    menuLabel?: string;
    onMembersClick?: () => void;
    membersLabel?: string;
    onMenuSelect?: (id: string) => void;
    /** Makes the icon+title a button that opens channel/user details. */
    onTitleClick?: () => void;
    /** Star toggle shown before the title. No star renders when omitted. */
    onStarToggle?: () => void;
    starLabel?: string;
    starred?: boolean;
    style?: CSSProperties;
    title: string;
    /** Compact agent-authored content attached to the named project/workspace. */
    titleAccessory?: ReactNode;
    titleLabel?: string;
    topic?: string;
};
/**
 * The strip across the top of a conversation, composed the way shadcn's
 * dashboard-01 site header is: a row of an optional star toggle (a stock ghost
 * icon Button), the title (a ghost Button that opens details, or a heading),
 * a vertical Separator before the muted topic, and at the far end the member
 * count, an agents Badge, the caller's actions and an overflow menu.
 *
 * The root keeps its hook class: the desktop shell sets this header's height
 * and window-control insets in its own sheet, and channel-header.css holds the
 * default band (56px, 16px gutters) those rules restate.
 */
export function ChannelHeader(props: ChannelHeaderProps) {
    const [local, rest] = partitionComponentProps(props, [
        "actions",
        "agentCount",
        "className",
        "icon",
        "memberCount",
        "menuItems",
        "menuLabel",
        "onMembersClick",
        "membersLabel",
        "onMenuSelect",
        "onTitleClick",
        "onStarToggle",
        "starLabel",
        "starred",
        "style",
        "title",
        "titleAccessory",
        "titleLabel",
        "topic",
    ]);
    const hasMenu =
        Boolean(local.onMenuSelect) && (local.menuItems ?? []).some((item) => item.kind === "item");
    const titleInner = (
        <>
            <Icon name={local.icon ?? "hash"} size={16} />
            <span className="truncate" data-happy-desktop-ui="channel-header-title">
                {local.title}
            </span>
        </>
    );
    const membersLabel =
        local.memberCount === undefined
            ? ""
            : (local.membersLabel ??
              `${local.memberCount} ${local.memberCount === 1 ? "member" : "members"}`);
    const onTitleClick = local.onTitleClick;
    const onMembersClick = local.onMembersClick;
    const onStarToggle = local.onStarToggle;
    return (
        <header
            {...rest}
            className={cn("happy-channel-header flex w-full items-center gap-2", local.className)}
            data-happy-desktop-ui="channel-header"
            style={local.style}
        >
            <div
                className={cn(
                    "flex min-w-0 items-center gap-1",
                    local.titleAccessory ? "flex-[0_1_auto]" : "flex-auto",
                )}
                data-happy-desktop-ui="channel-header-info"
            >
                {onStarToggle ? (
                    <Button
                        aria-label={local.starLabel ?? (local.starred ? "Unstar" : "Star")}
                        aria-pressed={local.starred ? "true" : "false"}
                        className="-ml-2"
                        data-happy-desktop-ui="channel-header-star"
                        data-starred={local.starred ? "" : undefined}
                        onClick={() => onStarToggle()}
                        size="icon-sm"
                        variant="ghost"
                    >
                        <StarIcon className={local.starred ? "fill-current" : undefined} />
                    </Button>
                ) : null}
                {onTitleClick ? (
                    <Button
                        aria-label={local.titleLabel ?? `Open ${local.title} details`}
                        className={cn("max-w-full min-w-0 shrink", !onStarToggle && "-ml-2.5")}
                        data-happy-desktop-ui="channel-header-lead"
                        onClick={() => onTitleClick()}
                        variant="ghost"
                    >
                        {titleInner}
                    </Button>
                ) : (
                    <h1
                        className="flex min-w-0 items-center gap-2 text-base font-medium"
                        data-happy-desktop-ui="channel-header-lead"
                    >
                        {titleInner}
                    </h1>
                )}
                {local.topic ? (
                    <>
                        {/* As the separator docs place a vertical one: the
                            row around it gives it its height. */}
                        <div className="flex h-4 shrink-0 items-center px-2">
                            <Separator
                                data-happy-desktop-ui="channel-header-dot"
                                orientation="vertical"
                            />
                        </div>
                        {/* The topic gives way first, so a long topic never
                            squeezes the name it belongs to. */}
                        <span
                            className="min-w-0 shrink-[100000] truncate text-sm text-muted-foreground"
                            data-happy-desktop-ui="channel-header-topic"
                        >
                            {local.topic}
                        </span>
                    </>
                ) : null}
            </div>
            {local.titleAccessory ? (
                <div
                    className="flex min-w-0 flex-[0_1_360px] items-center"
                    data-happy-desktop-ui="channel-header-title-accessory"
                >
                    {local.titleAccessory}
                </div>
            ) : null}
            <div
                className="ml-auto flex shrink-0 items-center gap-2"
                data-happy-desktop-ui="channel-header-meta"
            >
                {local.memberCount !== undefined ? (
                    onMembersClick ? (
                        <Button
                            aria-label={membersLabel}
                            data-happy-desktop-ui="channel-header-members"
                            onClick={() => onMembersClick()}
                            size="sm"
                            variant="ghost"
                        >
                            <UsersIcon />
                            <span data-happy-desktop-ui="channel-header-member-count">
                                {local.memberCount}
                            </span>
                        </Button>
                    ) : (
                        <span
                            aria-label={membersLabel}
                            className="flex items-center gap-1 text-sm text-muted-foreground"
                            data-happy-desktop-ui="channel-header-members"
                        >
                            <UsersIcon className="size-4" />
                            <span data-happy-desktop-ui="channel-header-member-count">
                                {local.memberCount}
                            </span>
                        </span>
                    )
                ) : null}
                {local.agentCount !== undefined ? (
                    <Badge data-happy-desktop-ui="channel-header-agents" variant="secondary">
                        <SparklesIcon />
                        {local.agentCount === 1 ? "1 agent" : `${local.agentCount} agents`}
                    </Badge>
                ) : null}
                {local.actions ? (
                    <div
                        className="flex items-center gap-1"
                        data-happy-desktop-ui="channel-header-actions"
                    >
                        {local.actions}
                    </div>
                ) : null}
                {hasMenu ? (
                    <MenuButton
                        align="end"
                        icon="more"
                        items={local.menuItems ?? []}
                        label={local.menuLabel ?? "Channel menu"}
                        menuWidth={216}
                        onSelect={(id) => local.onMenuSelect?.(id)}
                    />
                ) : null}
            </div>
        </header>
    );
}
