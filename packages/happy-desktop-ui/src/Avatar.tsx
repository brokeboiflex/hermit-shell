import { partitionComponentProps } from "./componentProps";
import { use, type CSSProperties, type HTMLAttributes } from "react";
import { happyLogoBlackUrl, happyLogoWhiteUrl } from "./assets";
import { AvatarPlaceholder } from "./AvatarPlaceholder";
import {
    Avatar as ShadcnAvatar,
    AvatarBadge,
    AvatarFallback,
    AvatarImage,
} from "./components/ui/avatar";
import { Icon, type IconName } from "./Icon";
import { ThemeSchemeContext } from "./ThemeScope";
export type AvatarSize = "xs" | "sm" | "md" | "lg";
export type AvatarType = "human" | "agent";
export type ToneName = "violet" | "ember" | "mint" | "ocean" | "rose" | "amber" | "slate" | "brand";
/** @deprecated Ignored: a glyph mark draws on the stock AvatarFallback. */
export type AvatarTint = "blue" | "green" | "orange" | "indigo" | "purple" | "red" | "teal";
export type AvatarProps = Omit<HTMLAttributes<HTMLSpanElement>, "style"> & {
    /**
     * Marks an entity that is named by a symbol rather than by a person or a
     * picture — the home project, say. It replaces the initials, and an
     * `imageUrl` still wins over it.
     */
    icon?: IconName;
    /** Uses the Happy brand image selected by the surrounding theme. */
    imageTheme?: "brand";
    imageUrl?: string;
    initials: string;
    online?: boolean;
    /**
     * The ID of whatever this avatar stands for, when it has no picture of its
     * own: it then wears the placeholder that ID picks, the same one the phone
     * shows for it, instead of initials: its still, or its live shader under
     * Animated avatars (`AvatarsAnimatedContext`). An `imageUrl` or an `icon`
     * still wins over it.
     */
    placeholderSeed?: string;
    size?: AvatarSize;
    /** Layout placement only (margin, position). */
    style?: CSSProperties;
    /** @deprecated Ignored: a glyph mark draws on the stock AvatarFallback. */
    tint?: AvatarTint;
    /** @deprecated Ignored: initials draw on the stock AvatarFallback. */
    tone?: ToneName;
    /** Who the avatar stands for. Both draw as shadcn's stock circle. */
    type?: AvatarType;
};
/** Happy's four sizes on shadcn's three stock Avatar sizes (24 / 32 / 40). */
const stockSize = {
    xs: "sm",
    sm: "sm",
    md: "default",
    lg: "lg",
} as const;
/** The square a placeholder fills, in CSS pixels, per stock size. */
const placeholderSide = { xs: 24, sm: 24, md: 32, lg: 40 } as const satisfies Record<
    AvatarSize,
    number
>;
/**
 * C-004 Avatar — shadcn/ui's stock Avatar: AvatarImage over AvatarFallback,
 * with AvatarBadge for presence. Without a picture the mark wears the
 * placeholder its seed picks, a glyph, or the initials on the stock fallback.
 */
export function Avatar(props: AvatarProps) {
    const [local, rest] = partitionComponentProps(props, [
        "children",
        "className",
        "icon",
        "imageTheme",
        "imageUrl",
        "initials",
        "online",
        "placeholderSeed",
        "size",
        "style",
        "tint",
        "tone",
        "type",
    ]);
    const size = local.size ?? "md";
    const scheme = use(ThemeSchemeContext);
    // The brand mark is drawn in a black and a white file; the scheme picks one.
    const imageUrl =
        local.imageTheme === "brand" && local.imageUrl
            ? scheme === "dark"
                ? happyLogoWhiteUrl
                : happyLogoBlackUrl
            : local.imageUrl;
    const placeholder =
        !local.imageUrl && !local.icon && local.placeholderSeed !== undefined
            ? local.placeholderSeed
            : undefined;
    return (
        <ShadcnAvatar
            {...rest}
            aria-hidden={props["aria-label"] ? undefined : "true"}
            className={local.className}
            data-happy-desktop-ui="avatar"
            data-type={local.type ?? "human"}
            role={props["aria-label"] ? "img" : undefined}
            size={stockSize[size]}
            style={local.style}
        >
            {imageUrl ? (
                <>
                    <AvatarImage
                        alt=""
                        data-happy-desktop-ui="avatar-image"
                        draggable={false}
                        src={imageUrl}
                    />
                    <AvatarFallback data-happy-desktop-ui="avatar-initials">
                        {local.initials}
                    </AvatarFallback>
                </>
            ) : local.icon ? (
                <AvatarFallback data-happy-desktop-ui="avatar-glyph">
                    <Icon name={local.icon} />
                </AvatarFallback>
            ) : placeholder !== undefined ? (
                // A picture of its own, not a shadcn part: it takes the classes
                // the stock AvatarImage gives a picture in this box.
                <AvatarPlaceholder
                    className="aspect-square size-full rounded-full object-cover"
                    seed={placeholder}
                    side={placeholderSide[size]}
                />
            ) : (
                <AvatarFallback data-happy-desktop-ui="avatar-initials">
                    {local.initials}
                </AvatarFallback>
            )}
            {local.online ? (
                <AvatarBadge aria-hidden="true" data-happy-desktop-ui="avatar-presence" />
            ) : null}
        </ShadcnAvatar>
    );
}
