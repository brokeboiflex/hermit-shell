import type { HappyAgentBot } from "happy-desktop-state";
import type { AvatarProps } from "happy-desktop-ui";

/**
 * A bot's face: its picture, or the live placeholder its id picks, as the phone
 * draws it. The Chief of Staff keeps its own picture and never wears one.
 */
export function botFace(bot: HappyAgentBot): Pick<AvatarProps, "imageUrl" | "placeholderSeed"> {
    if (bot.avatar) return { imageUrl: bot.avatar.url };
    return bot.systemKey === "chief_of_staff" ? {} : { placeholderSeed: bot.id };
}

/** Up to two initials from a name, for a face with no photo. */
export function ownerInitials(name: string): string {
    return name
        .trim()
        .split(/\s+/u)
        .filter((word) => word.length > 0)
        .slice(0, 2)
        .map((word) => word.slice(0, 1).toUpperCase())
        .join("");
}
