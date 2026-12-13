import {
    CheckIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    CircleAlertIcon,
    CopyIcon,
    DownloadIcon,
} from "lucide-react";
import {
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
    useRef,
    useState,
} from "react";
import { partitionComponentProps } from "./componentProps";
import { Button } from "./components/ui/button";
import { ButtonGroup, ButtonGroupText } from "./components/ui/button-group";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "./components/ui/dialog";
import { Spinner } from "./components/ui/spinner";
import { ContextMenu } from "./ContextMenu";
import { ImageViewer, type ImageViewerProps } from "./ImageViewer";
import { CLOSE_SHORTCUT, commandShortcut, commandShortcutMatches } from "./keyboardShortcut";
import type { MenuItem } from "./Menu";
import { modalOpenChange, popupFinalFocus, useModalOverlayHost } from "./ModalOverlay";
import { VideoViewer } from "./VideoViewer";
import { thumbhashDataUrl } from "./thumbhashDataUrl";
import { Tooltip } from "./Tooltip";

type LightboxSharedProps = {
    /** Placement only (margins, self-alignment); the dialog keeps shadcn's look. */
    className?: string;
    "data-testid"?: string;
    /** Placement only, like `className`. */
    style?: CSSProperties;
    alt?: string;
    /** The dialog title — usually the file name. Defaults to `alt`. */
    caption?: string;
    /** The dialog description — usually size / dimensions. */
    detail?: string;
    /** Trailing controls on the footer, after the copy and download actions. */
    actions?: ReactNode;
    /**
     * Puts the picture on the clipboard. Given for an image, the footer offers
     * it and Command-C does the same; the promise settles the button's
     * copied or failed state.
     */
    onCopy?: () => Promise<void>;
    /** Saves the media to the reader's machine; a rejection marks the button failed. */
    onDownload?: () => Promise<void>;
    /**
     * Where this media sits in the set it was opened from, counted from zero.
     * Given together with `onPrevious`/`onNext`, it is stated in the footer so
     * the reader knows how much of the set is behind and ahead of them.
     */
    position?: { readonly index: number; readonly total: number };
    adjacentImages?: ImageViewerProps["adjacentImages"];
    loadedImage?: ImageViewerProps["loadedImage"];
    /** The selected image's existing thumbnail and intrinsic dimensions. */
    imageThumbnail?: {
        readonly url?: string;
        readonly thumbhash?: string;
        readonly width?: number;
        readonly height?: number;
        /** Pixels per point, for a high-density picture; absent is 1×. */
        readonly scale?: number;
    };
    /** Wire both to step through a set; the footer then carries its controls. */
    onPrevious?: () => void;
    onNext?: () => void;
    /** Singular noun used by the previous/next controls. Defaults to "image". */
    navigationLabel?: string;
    onClose?: () => void;
    /** Not shown: the stock close button reads "Close". */
    closeLabel?: string;
};

/** How long a finished copy or a failed action keeps its mark on the button. */
const OUTCOME_MS = 1_600;

const COPY_SHORTCUT = commandShortcut("c");

type LightboxAction = "copy" | "download";

type LightboxActionStatus = "pending" | "done" | "failed";

/** The parts of the shared viewer that are the picture itself, for its menu. */
const PICTURE_PARTS = new Set(["image-viewer-image", "image-viewer-thumbnail"]);

/**
 * How each action last went, for the media it was pressed on: stepping to
 * another picture leaves a mark that belongs to the previous one.
 */
type LightboxActionStates = {
    readonly [action in LightboxAction]?: {
        readonly mediaUrl: string;
        readonly status: LightboxActionStatus;
    };
};

export type LightboxProps = LightboxSharedProps &
    ({ imageUrl: string; videoUrl?: never } | { imageUrl?: never; videoUrl: string });
/**
 * C-046 Lightbox — full image or video preview shown in a stock shadcn Dialog
 * (never a new browser tab): the caption as the dialog title over the detail
 * as its description, the shared viewer at most of the window's height, and
 * the controls for the media on the dialog footer.
 *
 * The media inside uses the same image and video viewers as file preview and
 * the separate preview window. Images keep the `immersive` tone so the viewer
 * paints no surface of its own on the dialog's; videos keep their own floating
 * transport.
 *
 * A picture opened from a set is one of several: wire `onPrevious`/`onNext` and
 * the footer carries controls for the set, its place in it, and the left and
 * right arrow keys. Those keys reach the viewer inside first, which keeps them
 * only while it has somewhere to pan — so an arrow moves within a magnified
 * picture and between pictures once the whole of one is on screen.
 *
 * Inside a ModalOverlay, the overlay says what a press outside and Escape do;
 * on its own, both close it as `onClose` does.
 */
export function Lightbox(props: LightboxProps) {
    const [local, rest] = partitionComponentProps(props, [
        "className",
        "style",
        "imageUrl",
        "videoUrl",
        "alt",
        "caption",
        "detail",
        "actions",
        "onCopy",
        "onDownload",
        "position",
        "adjacentImages",
        "loadedImage",
        "imageThumbnail",
        "onPrevious",
        "onNext",
        "navigationLabel",
        "onClose",
        "closeLabel",
    ]);
    const overlay = useModalOverlayHost();
    // The control that had focus when the media opened, to hand focus back to.
    const [invoker] = useState(() =>
        document.activeElement instanceof HTMLElement ? document.activeElement : null,
    );
    const escape = overlay ? overlay.escape : local.onClose;
    const stepping = Boolean(local.onPrevious && local.onNext);
    const navigationLabel = local.navigationLabel ?? "image";
    const thumbnailUrl =
        (local.imageThumbnail?.thumbhash
            ? thumbhashDataUrl(local.imageThumbnail.thumbhash)
            : undefined) ?? local.imageThumbnail?.url;
    const mediaName = local.alt ?? local.caption ?? (local.videoUrl ? "Video" : "Image");
    const mediaNoun = local.videoUrl ? "video" : "image";
    const mediaUrl = local.imageUrl ?? local.videoUrl;
    const [actionStates, setActionStates] = useState<LightboxActionStates>({});
    const outcomeTimers = useRef<{ [action in LightboxAction]?: ReturnType<typeof setTimeout> }>(
        {},
    );
    const statusOf = (action: LightboxAction): LightboxActionStatus | undefined => {
        const state = actionStates[action];
        return state !== undefined && state.mediaUrl === mediaUrl ? state.status : undefined;
    };
    const copyStatus = statusOf("copy");
    const downloadStatus = statusOf("download");
    const canCopy = Boolean(local.onCopy && local.imageUrl !== undefined);
    const [menuAt, setMenuAt] = useState<{ readonly x: number; readonly y: number }>();
    // The picture's frame had focus before the menu took it; it gets it back so
    // Escape, the arrows, and Command-C keep working on the picture afterwards.
    const menuReturn = useRef<HTMLElement | null>(null);
    const menuItems: MenuItem[] = [
        ...(canCopy
            ? [
                  {
                      kind: "item" as const,
                      id: "copy",
                      label: "Copy image",
                      shortcut: COPY_SHORTCUT.caps,
                  },
              ]
            : []),
        ...(local.onDownload && local.imageUrl !== undefined
            ? [{ kind: "item" as const, id: "download", label: "Download image" }]
            : []),
    ];
    const menuClose = (): void => {
        menuReturn.current?.focus();
        menuReturn.current = null;
        setMenuAt(undefined);
    };
    /**
     * A right-click on the picture offers what the footer offers for it, in
     * place of the browser's own menu. The room around the picture keeps the
     * browser's behaviour; only the picture is the thing being acted on.
     */
    const contextMenu = (event: ReactMouseEvent<HTMLDivElement>): void => {
        if (menuItems.length === 0 || !(event.target instanceof HTMLElement)) return;
        if (!PICTURE_PARTS.has(event.target.dataset.happyDesktopUi ?? "")) return;
        event.preventDefault();
        menuReturn.current = event.target.closest<HTMLElement>(
            '[data-happy-desktop-ui="image-viewer-frame"]',
        );
        setMenuAt({ x: event.clientX, y: event.clientY });
    };
    const run = (action: LightboxAction, work: (() => Promise<void>) | undefined): void => {
        if (!work || mediaUrl === undefined || statusOf(action) === "pending") return;
        clearTimeout(outcomeTimers.current[action]);
        // A later press on another picture replaces this one's state, so a
        // settling press only writes over the state it set itself.
        const update = (status: LightboxActionStatus | undefined): void =>
            setActionStates((current) =>
                current[action]?.mediaUrl === mediaUrl
                    ? { ...current, [action]: status && { mediaUrl, status } }
                    : current,
            );
        setActionStates((current) => ({ ...current, [action]: { mediaUrl, status: "pending" } }));
        const settle = (status: "done" | "failed"): void => {
            update(status);
            outcomeTimers.current[action] = setTimeout(() => update(undefined), OUTCOME_MS);
        };
        work().then(
            () => settle("done"),
            () => settle("failed"),
        );
    };
    const keyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
        // The close chord closes the media as Escape does, so the window
        // behind never sees that press.
        if (escape && commandShortcutMatches(event.nativeEvent, CLOSE_SHORTCUT)) {
            event.preventDefault();
            escape();
            return;
        }
        // Command-C (Ctrl-C off the Mac) copies the picture unless the reader
        // selected text to copy.
        if (canCopy && commandShortcutMatches(event.nativeEvent, COPY_SHORTCUT)) {
            if (!(window.getSelection()?.isCollapsed ?? true)) return;
            event.preventDefault();
            run("copy", local.onCopy);
            return;
        }
        // Not the viewer's key, and not a shortcut of the window's: only a bare
        // arrow the picture underneath had no use for steps through the set.
        if (!stepping || event.defaultPrevented) return;
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        if (event.key === "ArrowLeft") local.onPrevious?.();
        else if (event.key === "ArrowRight") local.onNext?.();
        else return;
        event.preventDefault();
    };
    const copyLabel =
        copyStatus === "done"
            ? "Copied"
            : copyStatus === "failed"
              ? "Couldn't copy image"
              : "Copy image";
    const downloadLabel =
        downloadStatus === "failed" ? `Couldn't download ${mediaNoun}` : `Download ${mediaNoun}`;
    const hasFooter = stepping || canCopy || Boolean(local.onDownload) || Boolean(local.actions);
    return (
        <Dialog
            onOpenChange={modalOpenChange({
                close: local.onClose,
                // A press outside dismisses only where the host says so.
                dismiss: overlay ? overlay.dismiss : local.onClose,
                escape,
            })}
            open={overlay?.open ?? true}
        >
            <DialogContent
                {...rest}
                className={
                    local.className
                        ? `sm:max-w-[calc(100%-2rem)] ${local.className}`
                        : "sm:max-w-[calc(100%-2rem)]"
                }
                data-happy-desktop-ui="lightbox"
                // Focus the host has already put somewhere stays there; focus
                // left with nowhere to be goes back to what opened the media.
                finalFocus={() => popupFinalFocus(invoker)}
                onKeyDown={keyDown}
                showCloseButton={local.onClose !== undefined}
                style={local.style}
            >
                <DialogHeader>
                    <DialogTitle>{local.caption ?? mediaName}</DialogTitle>
                    {local.detail ? <DialogDescription>{local.detail}</DialogDescription> : null}
                </DialogHeader>
                {/* The full picture owns focus for pan/zoom and set navigation;
                    in the immersive tone its frame draws no focus ring of its
                    own, so an arrow key outlines nothing. */}
                <div
                    className="flex h-[70vh] min-h-0 min-w-0"
                    data-happy-desktop-ui="lightbox-frame"
                    onContextMenu={contextMenu}
                >
                    {local.videoUrl ? (
                        <VideoViewer
                            autoFocus
                            content={{ type: "url", url: local.videoUrl }}
                            name={mediaName}
                        />
                    ) : local.imageUrl !== undefined ? (
                        <ImageViewer
                            adjacentImages={local.adjacentImages}
                            autoFocus
                            content={{ type: "url", url: local.imageUrl }}
                            {...(local.imageThumbnail?.scale
                                ? { density: local.imageThumbnail.scale }
                                : {})}
                            loadedImage={local.loadedImage}
                            deferLoading
                            name={mediaName}
                            thumbnail={
                                thumbnailUrl
                                    ? {
                                          url: thumbnailUrl,
                                          width: local.imageThumbnail?.width,
                                          height: local.imageThumbnail?.height,
                                      }
                                    : undefined
                            }
                            tone="immersive"
                        />
                    ) : null}
                </div>
                {hasFooter ? (
                    <DialogFooter>
                        {stepping ? (
                            <ButtonGroup
                                aria-label={`Step through the ${navigationLabel}s`}
                                className="mr-auto"
                            >
                                <Button
                                    aria-label={`Previous ${navigationLabel}`}
                                    onClick={() => local.onPrevious?.()}
                                    size="icon-sm"
                                    variant="outline"
                                >
                                    <ChevronLeftIcon />
                                </Button>
                                {local.position ? (
                                    <ButtonGroupText data-happy-desktop-ui="lightbox-position">
                                        <span className="tabular-nums">
                                            {`${String(local.position.index + 1)} of ${String(local.position.total)}`}
                                        </span>
                                    </ButtonGroupText>
                                ) : null}
                                <Button
                                    aria-label={`Next ${navigationLabel}`}
                                    onClick={() => local.onNext?.()}
                                    size="icon-sm"
                                    variant="outline"
                                >
                                    <ChevronRightIcon />
                                </Button>
                            </ButtonGroup>
                        ) : null}
                        {canCopy ? (
                            <Tooltip label={copyLabel} shortcut={COPY_SHORTCUT}>
                                <Button
                                    aria-keyshortcuts={COPY_SHORTCUT.aria}
                                    aria-label={copyLabel}
                                    data-testid="lightbox-copy"
                                    disabled={copyStatus === "pending"}
                                    onClick={() => run("copy", local.onCopy)}
                                    size="icon-sm"
                                    variant="ghost"
                                >
                                    {copyStatus === "pending" ? (
                                        <Spinner aria-label="Copying" />
                                    ) : copyStatus === "done" ? (
                                        <CheckIcon />
                                    ) : copyStatus === "failed" ? (
                                        <CircleAlertIcon />
                                    ) : (
                                        <CopyIcon />
                                    )}
                                </Button>
                            </Tooltip>
                        ) : null}
                        {local.onDownload ? (
                            <Tooltip label={downloadLabel}>
                                <Button
                                    aria-label={downloadLabel}
                                    data-testid="lightbox-download"
                                    disabled={downloadStatus === "pending"}
                                    onClick={() => run("download", local.onDownload)}
                                    size="icon-sm"
                                    variant="ghost"
                                >
                                    {downloadStatus === "pending" ? (
                                        <Spinner aria-label="Downloading" />
                                    ) : downloadStatus === "failed" ? (
                                        <CircleAlertIcon />
                                    ) : (
                                        <DownloadIcon />
                                    )}
                                </Button>
                            </Tooltip>
                        ) : null}
                        {local.actions}
                    </DialogFooter>
                ) : null}
                {menuAt !== undefined && menuItems.length > 0 ? (
                    <ContextMenu
                        data-testid="lightbox-image-menu"
                        items={menuItems}
                        onClose={menuClose}
                        onSelect={(id) => {
                            menuClose();
                            if (id === "copy") run("copy", local.onCopy);
                            else if (id === "download") run("download", local.onDownload);
                        }}
                        x={menuAt.x}
                        y={menuAt.y}
                    />
                ) : null}
                {overlay?.exit}
            </DialogContent>
        </Dialog>
    );
}
