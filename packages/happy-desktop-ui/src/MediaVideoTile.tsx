import { ExpandIcon, PauseIcon, PlayIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import {
    useId,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { AspectRatio } from "./components/ui/aspect-ratio";
import { Button } from "./components/ui/button";
import { Item } from "./components/ui/item";
import { Slider } from "./components/ui/slider";
import { cn } from "./lib/utils";
import { mediaVideoFrameRecord } from "./mediaVideoFrames";

export type MediaVideoTileProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** Where the recording is streamed from; the server answers ranges. */
    url: string;
    /** A still shown before the first frame arrives, such as a decoded placeholder. */
    posterUrl?: string;
    /** What the recording is, for assistive technology. */
    name: string;
    /** The box the player reserves. Absent, `style` sizes it, as a flow or tree tile does. */
    width?: number;
    height?: number;
    /** Opens the recording in Happy's full viewer. Absent leaves no expand control. */
    onOpen?: () => void;
};

/**
 * Where the recording is, as its own events reported it, keyed by the address
 * so a different recording starts clean. `idle` is the still before the first
 * play and again once the recording has ended: the frame alone, no chrome.
 */
type MediaVideoTilePlayback = {
    readonly url: string;
    readonly phase: "idle" | "playing" | "paused";
    /** Whole seconds played; the readout changes only when this does. */
    readonly second: number;
    /** Seconds, or non-finite while the metadata is still on its way. */
    readonly duration: number;
    readonly muted: boolean;
};

function playbackInitial(url: string): MediaVideoTilePlayback {
    return { url, phase: "idle", second: 0, duration: Number.NaN, muted: false };
}

/** How long the chrome stays over a playing recording after the pointer stops. */
const CHROME_REST_MS = 2500;
/** How far the timeline's arrow keys move through a recording. */
const SEEK_STEP = 5;

/** A position written the way a person reads one: `0:07`, `12:30`, `1:02:03`. */
function timeFormat(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const whole = Math.floor(seconds);
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor((whole % 3600) / 60);
    const rest = whole % 60;
    const pad = (value: number) => String(value).padStart(2, "0");
    return hours > 0
        ? `${String(hours)}:${pad(minutes)}:${pad(rest)}`
        : `${String(minutes)}:${pad(rest)}`;
}

/**
 * C-293 MediaVideoTile — a recording played where it was presented, drawn the
 * way the system's own inline player draws one.
 *
 * The recording at its own shape, with the same corners and hairline as a
 * picture. Until it plays, and whenever it is paused, it says what it is: a
 * centred play button of translucent material and a timeline along the
 * bottom with the elapsed and remaining time, so its length and position are
 * always in view. A click anywhere on the frame plays or pauses. A pointer
 * over it also brings the expand and mute controls to the top corners. While
 * it plays the controls stay only while the pointer moves over it; otherwise
 * a thin progress line along the bottom edge is all that is drawn over the
 * picture. Every control is an overlay, so the box is exactly the one the
 * layout reserved and nothing in it ever moves.
 *
 * The layout gives the box the recording's own shape — the size the producer
 * stated, or, when it stated none, the one this tile's metadata reports
 * (`mediaVideoFrames`) — so the frame fills it edge to edge with no band
 * around it. It is still drawn contained, never cropped: what is left of
 * rounding is under a pixel, beneath the hairline.
 *
 * While it plays, the played fraction glides on the compositor: each fill is
 * handed one linear transform from where the recording is to its end, timed
 * by what remains of it at its rate, so the line glides instead of stepping
 * at the element's coarse `timeupdate` cadence, and a busy page never stalls
 * it. A pause, a seek, a rate change, or the end paints the exact fraction
 * into one custom property and lets the glide go; `timeupdate` only moves the
 * clock's seconds.
 */
export function MediaVideoTile(props: MediaVideoTileProps) {
    const root = useRef<HTMLDivElement>(null);
    const video = useRef<HTMLVideoElement>(null);
    const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
    const moved = useRef(0);
    const [held, setPlayback] = useState<MediaVideoTilePlayback>();
    const playback = held?.url === props.url ? held : playbackInitial(props.url);
    /* Functional, and a no-op when nothing changed: `timeupdate` reports
       the second several times a second, and only a new second is a new render. */
    const update = (change: Partial<MediaVideoTilePlayback>) =>
        setPlayback((previous) => {
            const base = previous?.url === props.url ? previous : playbackInitial(props.url);
            const same = (Object.keys(change) as (keyof MediaVideoTilePlayback)[]).every((key) =>
                Object.is(base[key], change[key]),
            );
            return same && previous === base ? previous : { ...base, ...change };
        });
    const known = Number.isFinite(playback.duration) && playback.duration > 0;

    const progressFills = () =>
        root.current?.querySelectorAll<HTMLElement>(
            '[data-happy-desktop-ui="media-video-tile-played"]',
        ) ?? [];
    /* The exact fraction, painted once, with any glide let go. */
    const progressPaint = (element: HTMLVideoElement) => {
        const duration = element.duration;
        const fraction =
            Number.isFinite(duration) && duration > 0
                ? Math.min(1, Math.max(0, element.currentTime / duration))
                : 0;
        for (const fill of progressFills())
            for (const animation of fill.getAnimations()) animation.cancel();
        root.current?.style.setProperty("--happy-media-video-tile-progress", String(fraction));
        update({ second: Math.floor(element.currentTime) });
    };
    /* From where the recording is to its end, at its rate: one compositor
       animation per fill instead of a paint on every frame. */
    const progressFollow = (element: HTMLVideoElement) => {
        progressPaint(element);
        const duration = element.duration;
        const rate = element.playbackRate;
        if (element.paused || !Number.isFinite(duration) || duration <= 0 || rate <= 0) return;
        const from = Math.min(1, Math.max(0, element.currentTime / duration));
        const remainingMs = ((duration - element.currentTime) * 1000) / rate;
        if (remainingMs <= 0) return;
        for (const fill of progressFills())
            fill.animate([{ transform: `scaleX(${String(from)})` }, { transform: "scaleX(1)" }], {
                duration: remainingMs,
                easing: "linear",
                fill: "forwards",
            });
    };
    /* The pointer reports dozens of times a second; one timer runs and re-arms
       itself for the time actually remaining rather than being reset on each. */
    const chromeWake = () => {
        const element = root.current;
        if (!element) return;
        moved.current = performance.now();
        delete element.dataset.resting;
        if (rest.current !== undefined) return;
        const check = () => {
            const remaining = moved.current + CHROME_REST_MS - performance.now();
            if (remaining > 0) {
                rest.current = setTimeout(check, remaining);
                return;
            }
            rest.current = undefined;
            if (video.current && !video.current.paused) element.dataset.resting = "";
        };
        rest.current = setTimeout(check, CHROME_REST_MS);
    };
    const toggle = () => {
        const element = video.current;
        if (!element) return;
        if (element.paused || element.ended) {
            chromeWake();
            /* A refusal leaves it paused, which the pause state already says. */
            element.play().catch(() => undefined);
        } else element.pause();
    };
    const seekTo = (seconds: number) => {
        const element = video.current;
        if (!element || !known) return;
        element.currentTime = Math.min(playback.duration, Math.max(0, seconds));
        progressPaint(element);
        if (playback.phase === "idle") update({ phase: "paused" });
    };
    /* The slider's own step is a second; the arrows move the recording's
       usual five. */
    const seekKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (!known || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
        const back = event.key === "ArrowLeft" || event.key === "ArrowDown";
        const ahead = event.key === "ArrowRight" || event.key === "ArrowUp";
        if (!back && !ahead) return;
        event.preventDefault();
        event.stopPropagation();
        seekTo((video.current?.currentTime ?? 0) + (back ? -SEEK_STEP : SEEK_STEP));
    };

    const playing = playback.phase === "playing";
    const timelineLabel = useId();
    /* What shows when. Not playing (before the first play, paused, ended): the
       play mark and the timeline always, so the tile reads as a recording and
       its length and position are in view; the pointer adds the corners.
       Playing: everything while the pointer moves over it, resting after a
       moment of stillness; otherwise only the thin line. Keyboard focus inside
       brings everything, so a control is never operated unseen. Hidden
       controls take no clicks. */
    const wake =
        "group-[:hover:not([data-resting])]/tile:opacity-100 group-has-[:focus-visible]/tile:opacity-100";
    const wakePointer =
        "group-[:hover:not([data-resting])]/tile:pointer-events-auto group-has-[:focus-visible]/tile:pointer-events-auto";
    const fade = "transition-opacity duration-150 motion-reduce:transition-none";
    const tileRatio =
        props.width !== undefined && props.height !== undefined && props.height > 0
            ? props.width / props.height
            : undefined;
    const tileBody = (
        <div
            className={cn(
                // Every part inside is an overlay of this one box, so the box is
                // exactly the one the layout reserved and nothing in it moves as
                // the chrome comes and goes. Both axes are a container: a short,
                // wide recording keeps fewer controls.
                "group/tile relative box-border flex flex-none overflow-hidden rounded-md bg-muted @container-size data-resting:cursor-none",
                // The hairline is drawn over the picture, not around it, exactly
                // as a picture's.
                "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-border after:content-['']",
                tileRatio === undefined ? props.className : cn("size-full", props.className),
            )}
            data-happy-desktop-ui="media-video-tile"
            data-playback={playback.phase}
            data-testid={props["data-testid"]}
            onPointerMove={() => {
                if (playing) chromeWake();
            }}
            ref={root}
            style={tileRatio === undefined ? props.style : undefined}
        >
            {/* eslint-disable-next-line jsx-a11y/media-has-caption -- a presented file has no caption track to offer */}
            <video
                aria-label={props.name}
                className="absolute inset-0 block size-full bg-transparent object-contain"
                data-happy-desktop-ui="media-video-tile-video"
                // A different recording is a different element: a new address
                // on the same one would leave the old transfer running.
                key={props.url}
                onDurationChange={(event) => {
                    update({ duration: event.currentTarget.duration });
                    if (!event.currentTarget.paused) progressFollow(event.currentTarget);
                }}
                onEnded={(event) => {
                    progressPaint(event.currentTarget);
                    delete root.current?.dataset.resting;
                    update({ phase: "idle" });
                }}
                onLoadedMetadata={(event) => {
                    const element = event.currentTarget;
                    mediaVideoFrameRecord(props.url, {
                        width: element.videoWidth,
                        height: element.videoHeight,
                    });
                    update({ duration: element.duration });
                }}
                onPause={(event) => {
                    progressPaint(event.currentTarget);
                    delete root.current?.dataset.resting;
                    if (!event.currentTarget.ended) update({ phase: "paused" });
                }}
                onPlay={(event) => {
                    update({ phase: "playing" });
                    progressFollow(event.currentTarget);
                }}
                onRateChange={(event) => {
                    if (!event.currentTarget.paused) progressFollow(event.currentTarget);
                }}
                onSeeked={(event) =>
                    event.currentTarget.paused
                        ? progressPaint(event.currentTarget)
                        : progressFollow(event.currentTarget)
                }
                onTimeUpdate={(event) =>
                    update({ second: Math.floor(event.currentTarget.currentTime) })
                }
                /* Buffering holds the line where the recording stopped;
                   it glides again once frames flow. */
                onWaiting={(event) => progressPaint(event.currentTarget)}
                onPlaying={(event) => progressFollow(event.currentTarget)}
                onVolumeChange={(event) => update({ muted: event.currentTarget.muted })}
                playsInline
                poster={props.posterUrl}
                // The first frame is the still the tile shows at rest; the rest
                // of the file is read once someone plays it.
                preload="metadata"
                ref={video}
                src={props.url}
            />
            {/* The frame is the play button: a click anywhere on the recording
                is the oldest control in the medium. It is an empty stock Item
                pressed as a button (the Item docs' render pattern) laid over
                the recording, which is the whole of its look; the Item gives
                it the stock focus ring. */}
            <Item
                aria-label={playing ? `Pause ${props.name}` : `Play ${props.name}`}
                className="absolute inset-0"
                data-happy-desktop-ui="media-video-tile-surface"
                onClick={toggle}
                render={<button type="button" />}
            />
            {/* The thin line a playing recording keeps along its bottom edge
                while the chrome is away. The tile's corners clip it into their
                curve. The fill is scaled from the left by the painted fraction:
                a transform, so a frame of progress is a compositor change. */}
            {playing ? (
                <span
                    aria-hidden="true"
                    className={cn(
                        "pointer-events-none absolute inset-x-0 bottom-0 flex h-[3px] bg-muted/50",
                        fade,
                        "group-[:hover:not([data-resting])]/tile:opacity-0 group-has-[:focus-visible]/tile:opacity-0",
                    )}
                    data-happy-desktop-ui="media-video-tile-line"
                >
                    <span
                        className="absolute inset-0 origin-left bg-primary [transform:scaleX(var(--happy-media-video-tile-progress,0))]"
                        data-happy-desktop-ui="media-video-tile-played"
                    />
                </span>
            ) : null}
            {/* The controls' layer: a column of the corner row, the centre and
                the timeline, inset 8px. The corner row and the timeline are both
                28px, so the centre mark sits on the frame's true middle. The
                layer lets every click through to the surface; only a control
                takes one. */}
            <span
                className="pointer-events-none absolute inset-0 box-border flex flex-col gap-2 p-2"
                data-happy-desktop-ui="media-video-tile-chrome"
            >
                {/* Too short for the corners above the timeline: expand and mute
                    go, and remain in the full viewer. */}
                <span
                    className={cn(
                        "flex h-7 flex-none items-center justify-between opacity-0 [@container(max-height:79px)]:hidden",
                        fade,
                        wake,
                        wakePointer,
                    )}
                >
                    <span className="flex gap-2">
                        {props.onOpen ? (
                            <Button
                                aria-label={`Open ${props.name}`}
                                data-happy-desktop-ui="media-video-tile-open"
                                onClick={() => {
                                    video.current?.pause();
                                    props.onOpen?.();
                                }}
                                size="icon-sm"
                                variant="secondary"
                            >
                                <ExpandIcon />
                            </Button>
                        ) : null}
                    </span>
                    <span className="flex gap-2">
                        <Button
                            aria-label={playback.muted ? "Unmute" : "Mute"}
                            aria-pressed={playback.muted}
                            data-happy-desktop-ui="media-video-tile-mute"
                            onClick={() => {
                                const element = video.current;
                                if (element) element.muted = !element.muted;
                            }}
                            size="icon-sm"
                            variant="secondary"
                        >
                            {playback.muted ? <VolumeXIcon /> : <Volume2Icon />}
                        </Button>
                    </span>
                </span>
                {/* Too short for the play mark between the corners and the
                    timeline: the timeline stays, and a click on the frame still
                    plays. The mark itself only says what a click will do. */}
                <span className="flex min-h-0 flex-1 basis-0 items-center justify-center [@container(max-height:135px)]:hidden">
                    <span
                        aria-hidden="true"
                        className={cn("flex", fade, playing ? cn("opacity-0", wake) : undefined)}
                        data-happy-desktop-ui="media-video-tile-center"
                    >
                        <Button size="icon-lg" tabIndex={-1} variant="secondary">
                            {playing ? <PauseIcon /> : <PlayIcon />}
                        </Button>
                    </span>
                </span>
                <span
                    className={cn(
                        "flex h-7 flex-none items-center gap-2 rounded-full bg-background/80 px-3 text-foreground backdrop-blur-md",
                        fade,
                        playing ? cn("opacity-0", wake, wakePointer) : "pointer-events-auto",
                    )}
                    data-happy-desktop-ui="media-video-tile-bar"
                >
                    {/* Tabular digits, so the readout never shuffles its own
                        width; a tile this narrow keeps the timeline and lets the
                        readouts go. */}
                    <span
                        aria-hidden="true"
                        className="flex-none font-mono text-[11px] font-medium tabular-nums @max-[160px]:hidden"
                    >
                        {timeFormat(playback.second)}
                    </span>
                    <div
                        className="flex min-w-0 flex-1 basis-0 items-center"
                        data-happy-desktop-ui="media-video-tile-timeline"
                    >
                        <span className="sr-only" id={timelineLabel}>
                            Position in {props.name}
                        </span>
                        <Slider
                            aria-labelledby={timelineLabel}
                            disabled={!known}
                            format={{
                                style: "unit",
                                unit: "second",
                                unitDisplay: "long",
                                maximumFractionDigits: 0,
                            }}
                            largeStep={SEEK_STEP}
                            max={known ? playback.duration : 1}
                            min={0}
                            onKeyDownCapture={seekKey}
                            onValueChange={(value) =>
                                seekTo(Array.isArray(value) ? (value[0] ?? 0) : value)
                            }
                            step={1}
                            value={[known ? Math.min(playback.second, playback.duration) : 0]}
                        />
                    </div>
                    <span
                        aria-hidden="true"
                        className="flex-none font-mono text-[11px] font-medium tabular-nums @max-[160px]:hidden"
                    >
                        {known ? `-${timeFormat(playback.duration - playback.second)}` : "--:--"}
                    </span>
                </span>
            </span>
        </div>
    );
    if (tileRatio !== undefined)
        return (
            <AspectRatio
                className="flex-none"
                ratio={tileRatio}
                style={
                    {
                        ...props.style,
                        "--ratio": tileRatio,
                        width: `${props.width}px`,
                        height: `${props.height}px`,
                    } as CSSProperties
                }
            >
                {tileBody}
            </AspectRatio>
        );
    return tileBody;
}
