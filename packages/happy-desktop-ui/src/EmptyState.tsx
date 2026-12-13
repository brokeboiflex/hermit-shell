import { partitionComponentProps } from "./componentProps";
import { type CSSProperties } from "react";
import { Button } from "./components/ui/button";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "./components/ui/empty";
import { Icon, type IconName } from "./Icon";
import { cn } from "./lib/utils";
import { LottieScene, type LottieSceneName, type LottieScenePlay } from "./LottieScene";
import { EmptyStateVideo } from "./emptyState/EmptyStateVideo";
import chiefOfStaffVideo from "./assets/animations/chief-of-staff.mp4?url";
import chiefOfStaffPoster from "./assets/animations/chief-of-staff.png?url";
import { thumbHashToDataURL } from "thumbhash";

// Generated from the bundled chief-of-staff.png poster at 100 × 100 RGBA.
const chiefOfStaffPreview = thumbHashToDataURL(
    new Uint8Array([
        28, 8, 6, 95, 16, 85, 106, 230, 144, 72, 166, 86, 152, 217, 138, 22, 104, 102, 134, 48, 40,
        9, 131, 2,
    ]),
);
export type EmptyStateSize = "panel" | "inline";
export type EmptyStateAction = {
    label: string;
    icon?: IconName;
    onClick: () => void;
};
export type EmptyStateProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    icon: IconName;
    title: string;
    description?: string;
    action?: EmptyStateAction;
    size?: EmptyStateSize;
    /**
     * Marks an introduction that deserves attention. Empty has one look, so a
     * prominent state renders as a standard one; the value stays readable on
     * `data-emphasis`.
     */
    emphasis?: "standard" | "prominent";
    /**
     * Replaces the icon medallion with a large animated scene: its own
     * transparent region above the words, with no card, medallion, or fill
     * behind it. Reserved for states a reader actually sits in — a screen
     * waiting to be started, something being read, a settled absence — and
     * chosen for what it says, not for decoration. See `LottieScene` for what
     * each name means.
     *
     * The Chief of Staff scene uses a rounded silent MP4 with a still poster.
     * Other scenes use Lottie. The glyph stays required and is drawn until Lottie
     * paints: it is what the reader sees while the runtime loads, and what they
     * keep if it cannot load at all.
     */
    animation?: LottieSceneName | "chief-of-staff";
    /**
     * When the animated scene takes its one play. Defaults to `on-appear`.
     * Fixtures that must photograph identically every time pass `on-demand`,
     * which holds a still frame from the start (the poster for MP4 scenes).
     * The video scene has no hover-only form, so neither does an empty state.
     */
    animationPlay?: Exclude<LottieScenePlay, "on-hover">;
};
/* The scene's own region: 128px under a panel, 96px in the tighter inline
 * block. It is sized before anything paints, so the words below never move
 * when the artwork arrives. */
const sceneSize: Record<EmptyStateSize, 96 | 128> = { panel: 128, inline: 96 };
/**
 * C-024 EmptyState — shadcn's Empty, used as its docs use it: an icon in
 * `EmptyMedia variant="icon"` (or an animated scene in the default media
 * slot), EmptyTitle, an optional EmptyDescription, and an optional outline
 * Button in EmptyContent. `panel` keeps Empty's own fill of its flex host;
 * `inline` is content-sized and takes the small button. Props-only,
 * desktop-only.
 */
export function EmptyState(props: EmptyStateProps) {
    const [local] = partitionComponentProps(props, [
        "action",
        "animation",
        "animationPlay",
        "className",
        "data-testid",
        "description",
        "emphasis",
        "icon",
        "size",
        "style",
        "title",
    ]);
    const size = local.size ?? "panel";
    return (
        <Empty
            className={cn(size === "inline" && "flex-none", local.className)}
            data-animated={local.animation === undefined ? undefined : ""}
            data-emphasis={local.emphasis}
            data-happy-desktop-ui="empty-state"
            data-size={size}
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <EmptyHeader>
                {local.animation === "chief-of-staff" ? (
                    <EmptyMedia data-happy-desktop-ui="empty-state-scene">
                        <EmptyStateVideo
                            play={local.animationPlay ?? "on-appear"}
                            poster={chiefOfStaffPoster}
                            preview={chiefOfStaffPreview}
                            size={sceneSize[size]}
                            src={chiefOfStaffVideo}
                        />
                    </EmptyMedia>
                ) : local.animation === undefined ? (
                    <EmptyMedia data-happy-desktop-ui="empty-state-media" variant="icon">
                        <Icon name={local.icon} />
                    </EmptyMedia>
                ) : (
                    <EmptyMedia data-happy-desktop-ui="empty-state-scene">
                        {/* The glyph holds the region until the artwork really
                            paints, and is what remains if it cannot. Absolute:
                            the canvas and the glyph occupy one box and swap
                            there, which flexbox cannot express. */}
                        <div
                            className="group/scene relative flex items-center justify-center"
                            style={{ height: sceneSize[size], width: sceneSize[size] }}
                        >
                            <Icon
                                className="group-has-[[data-painted=true]]/scene:opacity-0"
                                name={local.icon}
                            />
                            <LottieScene
                                className="absolute top-1/2 left-1/2 -translate-1/2 opacity-0 data-[painted=true]:opacity-100"
                                name={local.animation}
                                {...(local.animationPlay ? { play: local.animationPlay } : {})}
                                replayLabel="Play the illustration again"
                                size={sceneSize[size]}
                            />
                        </div>
                    </EmptyMedia>
                )}
                <EmptyTitle aria-level={2} data-happy-desktop-ui="empty-state-title" role="heading">
                    {local.title}
                </EmptyTitle>
                {local.description ? (
                    <EmptyDescription data-happy-desktop-ui="empty-state-description">
                        {local.description}
                    </EmptyDescription>
                ) : null}
            </EmptyHeader>
            {local.action
                ? ((action) => (
                      <EmptyContent data-happy-desktop-ui="empty-state-actions">
                          <Button
                              onClick={action.onClick}
                              size={size === "panel" ? "default" : "sm"}
                              type="button"
                              variant="outline"
                          >
                              {action.icon ? (
                                  <Icon data-icon="inline-start" name={action.icon} />
                              ) : null}
                              {action.label}
                          </Button>
                      </EmptyContent>
                  ))(local.action)
                : null}
        </Empty>
    );
}
