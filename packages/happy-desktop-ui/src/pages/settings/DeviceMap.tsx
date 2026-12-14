import {
    ArrowLeftRightIcon,
    ArrowRightIcon,
    ClockIcon,
    LaptopIcon,
    LinkIcon,
    MonitorIcon,
    PlusIcon,
    RefreshCwIcon,
    ServerIcon,
    Settings2Icon,
    SmartphoneIcon,
    Trash2Icon,
    TriangleAlertIcon,
    UnlinkIcon,
    XIcon,
    ZapIcon,
} from "lucide-react";
import { Fragment, useCallback, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldLabel,
    FieldTitle,
} from "../../components/ui/field";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import {
    Popover,
    PopoverContent,
    PopoverDescription,
    PopoverHeader,
    PopoverTitle,
    PopoverTrigger,
} from "../../components/ui/popover";
import { RadioGroup, RadioGroupItem } from "../../components/ui/radio-group";
import { Separator } from "../../components/ui/separator";
import { Skeleton } from "../../components/ui/skeleton";
import { Spinner } from "../../components/ui/spinner";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "../../components/ui/tooltip";
import { relativeTime } from "../../relativeTime";

/** Desired control state for one pair of computers `(a, b)`. */
export type DeviceMapLinkWant = "both" | "aControlsB" | "bControlsA" | "none";

export type DeviceMapPlatform = "darwin" | "win32" | "linux" | "ios" | "android" | "other";

export type DeviceMapConnectivity = "online" | "offline" | "unknown";

/** One computer tile on the map (or in the "Not linked" strip). */
export interface DeviceMapComputerTile {
    readonly kind: "computer";
    readonly id: string;
    readonly nodeId: string | null;
    readonly self: boolean;
    readonly name: string;
    readonly platform: DeviceMapPlatform;
    readonly status: DeviceMapConnectivity;
    readonly since: number | null;
    readonly wakeable: boolean;
    readonly removable: boolean;
    readonly fromSettingsFile: boolean;
    readonly directlyLinked: boolean;
    readonly reportedByPhones: readonly string[];
}

/** One phone tile on the map (or in the "Not linked" strip). */
export interface DeviceMapPhoneTile {
    readonly kind: "phone";
    readonly id: string;
    readonly phoneId: string | null;
    readonly selfDeviceId: string | null;
    readonly name: string;
    readonly platform: "ios" | "android" | "other";
    readonly computerNodeIds: readonly string[];
}

export type DeviceMapTile = DeviceMapComputerTile | DeviceMapPhoneTile;

export interface DeviceMapPendingChange {
    readonly want: DeviceMapLinkWant;
    readonly waitingFor: readonly string[];
}

/** One computer↔computer arrow pair (`a < b`). */
export interface DeviceMapComputerLink {
    readonly kind: "computer";
    readonly key: string;
    readonly a: string;
    readonly b: string;
    readonly aControlsB: boolean;
    readonly bControlsA: boolean;
    readonly current: DeviceMapLinkWant;
    readonly pending: DeviceMapPendingChange | null;
}

/** One phone → computer arrow. */
export interface DeviceMapPhoneLink {
    readonly kind: "phone";
    readonly key: string;
    readonly phoneTileId: string;
    readonly computerNodeId: string;
    readonly removableHere: boolean;
    readonly selfDeviceId: string | null;
}

/** In-flight, failed, or out-of-reach change notice for a computer pair. */
export type DeviceMapLinkNotice =
    | {
          readonly kind: "pending";
          readonly key: string;
          readonly a: string;
          readonly b: string;
          readonly want: DeviceMapLinkWant;
      }
    | {
          readonly kind: "failed";
          readonly key: string;
          readonly a: string;
          readonly b: string;
          readonly want: DeviceMapLinkWant;
          readonly message: string;
      }
    | {
          readonly kind: "outOfReach";
          readonly key: string;
          readonly a: string;
          readonly b: string;
          readonly want: DeviceMapLinkWant;
          readonly message: string;
      };

/** Preview of what applying a chosen `want` on `(a, b)` will do from this desktop. */
export type DeviceMapPairPreview =
    | { readonly kind: "unchanged" }
    | { readonly kind: "done" }
    | { readonly kind: "pending"; readonly waitingNames: readonly string[] }
    | { readonly kind: "settingsFile" }
    | { readonly kind: "outOfReach"; readonly actors: readonly string[] };

export type DeviceMapState =
    | { readonly kind: "loading" }
    | { readonly kind: "unsupported" }
    | { readonly kind: "read-failed"; readonly message: string }
    | {
          readonly kind: "ready";
          readonly linkable: boolean;
          readonly self: DeviceMapComputerTile | null;
          readonly phones: readonly DeviceMapPhoneTile[];
          readonly computers: readonly DeviceMapComputerTile[];
          readonly unlinked: readonly DeviceMapTile[];
          readonly computerLinks: readonly DeviceMapComputerLink[];
          readonly phoneLinks: readonly DeviceMapPhoneLink[];
          readonly inReachNodeIds: readonly string[];
      };

export interface DeviceMapProps {
    readonly state: DeviceMapState;
    /** Reference epoch ms for "Seen 3 min ago". */
    readonly now: number;
    /** Why actions cannot currently reach this Hermit Agent. */
    readonly unavailable?: string;
    /** Active in-flight, failed, or out-of-reach change notices. */
    readonly notices?: readonly DeviceMapLinkNotice[];
    /** Computes the preview text for a computer pair `(a, b)` and desired `want`. */
    readonly previewComputerPair?: (
        a: string,
        b: string,
        want: DeviceMapLinkWant,
    ) => DeviceMapPairPreview;
    /** Requests a desired link state for computer pair `(a, b)`. */
    readonly onLinkWantRequest?: (a: string, b: string, want: DeviceMapLinkWant) => void;
    /** Retries a failed link change for computer pair `(a, b)`. */
    readonly onLinkWantRetry?: (a: string, b: string) => void;
    /** Dismisses a failed or out-of-reach notice for computer pair `(a, b)`. */
    readonly onLinkWantDismiss?: (a: string, b: string) => void;
    /** Opens the Add device dialog (default `"phone"`, or `"show"` for code fallback). */
    readonly onAddDeviceOpen?: (side?: "phone" | "show") => void;
    /** Wakes an offline wakeable computer. */
    readonly onDeviceWake?: (nodeId: string) => void;
    /** Removes a directly linked computer (or unlinks a computer from everything). */
    readonly onDeviceUnlinkAll?: (nodeId: string) => void;
    /** Removes a phone paired with this computer. */
    readonly onPhoneRemoveRequest?: (deviceId: string) => void;
    /** Optional initial open pair popover for deterministic Blueprint snapshots. */
    readonly initialOpenPair?:
        | {
              readonly kind: "computer";
              readonly a: string;
              readonly b: string;
              readonly want?: DeviceMapLinkWant;
          }
        | { readonly kind: "phone"; readonly phoneTileId: string; readonly computerNodeId: string };
    /** Optional initial open tile settings popover for deterministic Blueprint snapshots. */
    readonly initialOpenTileId?: string;
}

const FULL_TRUST_SENTENCE =
    "Linked computers trust each other fully: agents on one can start agents on the other, with full access too, read and write files in your home folder, and use its ComfyUI.";

type Side = "top" | "bottom" | "left" | "right";

interface Rect {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}

interface ArrowEndpoint {
    readonly x: number;
    readonly y: number;
    readonly side: Side;
}

interface PlacedArrow {
    readonly key: string;
    readonly kind: "computer" | "phone";
    readonly fromId: string;
    readonly toId: string;
    readonly fromHead: boolean;
    readonly toHead: boolean;
    readonly dashed: boolean;
    readonly pendingLabel?: string;
    readonly pendingTooltip?: string;
    readonly label: string;
    readonly start: ArrowEndpoint;
    readonly end: ArrowEndpoint;
    readonly c1: { readonly x: number; readonly y: number };
    readonly c2: { readonly x: number; readonly y: number };
    readonly mid: { readonly x: number; readonly y: number };
    readonly computerLink?: DeviceMapComputerLink;
    readonly phoneLink?: DeviceMapPhoneLink;
}

type PopoverAnchor =
    | { readonly kind: "arrow"; readonly key: string }
    | { readonly kind: "tile"; readonly tileId: string }
    | { readonly kind: "unlinked"; readonly tileId: string };

type OpenPopover =
    | { readonly kind: "none" }
    | {
          readonly kind: "computer-pair";
          readonly a: string;
          readonly b: string;
          readonly anchor: PopoverAnchor;
      }
    | {
          readonly kind: "phone-pair";
          readonly phoneTileId: string;
          readonly computerNodeId: string;
          readonly anchor: PopoverAnchor;
      }
    | { readonly kind: "tile-settings"; readonly tileId: string };

const PLATFORM_NAMES: Record<DeviceMapPlatform, string> = {
    darwin: "Mac",
    win32: "Windows PC",
    linux: "Linux computer",
    ios: "iPhone",
    android: "Android",
    other: "Device",
};

function selfPlatformTag(platform: DeviceMapPlatform): string {
    switch (platform) {
        case "darwin":
            return "This Mac";
        case "win32":
            return "This PC";
        case "linux":
            return "This Linux computer";
        default:
            return "This computer";
    }
}

function PlatformIcon(props: {
    readonly platform: DeviceMapPlatform;
    readonly className?: string;
}) {
    const cls = props.className ?? "size-4 shrink-0";
    switch (props.platform) {
        case "darwin":
            return <LaptopIcon className={cls} />;
        case "win32":
            return <MonitorIcon className={cls} />;
        case "linux":
            return <ServerIcon className={cls} />;
        case "ios":
        case "android":
            return <SmartphoneIcon className={cls} />;
        default:
            return <MonitorIcon className={cls} />;
    }
}

function tileStatusLine(tile: DeviceMapTile, now: number, unavailable: boolean): string {
    if (tile.kind === "phone") {
        const count = tile.computerNodeIds.length;
        if (count === 0) return PLATFORM_NAMES[tile.platform];
        return count === 1 ? "1 computer" : `${count} computers`;
    }
    if (tile.self) {
        const tag = selfPlatformTag(tile.platform);
        return unavailable ? `${tag} · Unavailable` : `${tag} · Online`;
    }
    if (tile.status === "online") return "Online";
    if (tile.status === "offline") {
        if (tile.since !== null) return `Seen ${relativeTime(tile.since, now)}`;
        return "Offline";
    }
    if (tile.reportedByPhones.length > 0) return `On ${tile.reportedByPhones[0]}`;
    return PLATFORM_NAMES[tile.platform];
}

function listJoin(names: readonly string[]): string {
    if (names.length === 0) return "";
    if (names.length === 1) return names[0] ?? "";
    return `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
}

function waitListJoin(names: readonly string[]): string {
    if (names.length === 0) return "the other computer";
    if (names.length === 1) return names[0] ?? "the other computer";
    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * Computes deterministic, non-overlapping tile rectangles inside a stage of width `stageWidth`.
 * Phones wrap into centered rows above, `self` sits at the centre, and other computers use side
 * slots only when three tiles comfortably fit across; extra tiles wrap cleanly into rows below.
 */
function layoutTiles(
    stageWidth: number,
    self: DeviceMapComputerTile | null,
    phones: readonly DeviceMapPhoneTile[],
    computers: readonly DeviceMapComputerTile[],
): {
    readonly rects: ReadonlyMap<string, Rect>;
    readonly height: number;
    readonly tileW: number;
    readonly tileH: number;
} {
    const narrow = stageWidth < 560;
    const padX = stageWidth < 460 ? 12 : 16;
    const minGap = narrow ? 16 : 20;
    const sideMinGap = 48;
    const wantsSideSlots = computers.length >= 4;
    const wantsThreeAcross = phones.length >= 3 || wantsSideSlots;
    const threeGap = wantsSideSlots ? sideMinGap : minGap;
    const maxTileForThree = Math.floor((stageWidth - 2 * padX - 2 * threeGap) / 3);
    const threeAcrossFit = wantsThreeAcross && maxTileForThree >= 196;
    const maxTileForTwo = Math.floor((stageWidth - 2 * padX - minGap) / 2);
    const tileW = threeAcrossFit
        ? Math.min(236, maxTileForThree)
        : maxTileForTwo >= 168
          ? Math.min(256, maxTileForTwo)
          : Math.min(256, Math.max(160, stageWidth - 2 * padX));
    const tileH = 74;
    const rects = new Map<string, Rect>();
    const cx = stageWidth / 2;

    const maxPerRow = Math.max(1, Math.floor((stageWidth - 2 * padX + minGap) / (tileW + minGap)));
    const sideSlotsFit = wantsSideSlots && stageWidth >= 3 * tileW + 2 * sideMinGap + 2 * padX;

    const placeCenteredRow = (
        items: readonly { readonly id: string }[],
        rowTop: number,
        preferredGap: number,
    ): void => {
        if (items.length === 0) return;
        const maxGap =
            items.length > 1
                ? (stageWidth - 2 * padX - items.length * tileW) / (items.length - 1)
                : 0;
        const gap = items.length > 1 ? Math.max(minGap, Math.min(preferredGap, maxGap)) : 0;
        const rowW = items.length * tileW + Math.max(0, items.length - 1) * gap;
        const startX = Math.max(padX, (stageWidth - rowW) / 2);
        items.forEach((item, index) => {
            rects.set(item.id, {
                x: Math.round(startX + index * (tileW + gap)),
                y: Math.round(rowTop),
                w: tileW,
                h: tileH,
            });
        });
    };

    const placeWrappedRows = (
        items: readonly { readonly id: string }[],
        startTop: number,
        rowGap: number,
        preferredGap: number,
    ): number => {
        let top = startTop;
        for (let i = 0; i < items.length; i += maxPerRow) {
            placeCenteredRow(items.slice(i, i + maxPerRow), top, preferredGap);
            top += tileH + rowGap;
        }
        return items.length === 0 ? startTop : top - rowGap;
    };

    const hasPhones = phones.length > 0;
    const phonesBottom = hasPhones ? placeWrappedRows(phones, 18, 18, 24) : 0;

    const n = computers.length;
    const selfTop = hasPhones ? phonesBottom + (narrow ? 68 : 80) : n === 0 ? 52 : 34;
    const selfCy = selfTop + tileH / 2;

    if (self) {
        rects.set(self.id, {
            x: Math.round(cx - tileW / 2),
            y: Math.round(selfTop),
            w: tileW,
            h: tileH,
        });
    }

    const row1Top = selfTop + tileH + (narrow ? 64 : 74);
    const computerRowGap = narrow ? 56 : 64;

    if (n === 1) {
        placeCenteredRow(computers, row1Top, 24);
    } else if (n === 2 && maxPerRow >= 2) {
        placeCenteredRow(computers, row1Top, narrow ? 64 : 220);
    } else if (n === 3 && maxPerRow >= 2) {
        placeCenteredRow(computers.slice(0, 2), row1Top, narrow ? 64 : 220);
        placeCenteredRow(computers.slice(2, 3), row1Top + tileH + computerRowGap, 24);
    } else if (n >= 4 && sideSlotsFit) {
        const maxDx = (stageWidth - tileW) / 2 - padX;
        const dxSide = Math.min(tileW + 64, maxDx);
        const row2Top = row1Top + tileH + computerRowGap;
        placeCenteredRow(computers.slice(0, 2), row1Top, 220);
        placeCenteredRow(computers.slice(2, 3), row2Top, 24);
        const sideLeft = computers[3]!;
        rects.set(sideLeft.id, {
            x: Math.round(cx - dxSide - tileW / 2),
            y: Math.round(selfTop),
            w: tileW,
            h: tileH,
        });
        if (computers[4]) {
            const sideRight = computers[4];
            rects.set(sideRight.id, {
                x: Math.round(cx + dxSide - tileW / 2),
                y: Math.round(selfTop),
                w: tileW,
                h: tileH,
            });
        }
        if (n > 5) {
            placeWrappedRows(
                computers.slice(5),
                row2Top + tileH + computerRowGap,
                computerRowGap,
                24,
            );
        }
    } else if (n > 0) {
        placeWrappedRows(computers, row1Top, computerRowGap, narrow ? 48 : 120);
    }

    let maxBottom = self ? selfCy + tileH / 2 + 24 : 200;
    for (const r of rects.values()) {
        if (r.y + r.h + 24 > maxBottom) maxBottom = r.y + r.h + 24;
    }
    if (n === 0) maxBottom = Math.max(maxBottom, selfCy + tileH / 2 + 84);

    return { rects, height: Math.round(maxBottom), tileW, tileH };
}

function chooseSide(from: Rect, to: Rect): Side {
    const fcx = from.x + from.w / 2;
    const fcy = from.y + from.h / 2;
    const tcx = to.x + to.w / 2;
    const tcy = to.y + to.h / 2;
    const dx = tcx - fcx;
    const dy = tcy - fcy;
    const normX = Math.abs(dx) / Math.max(1, from.w / 2);
    const normY = Math.abs(dy) / Math.max(1, from.h / 2);
    if (normX >= normY) return dx >= 0 ? "right" : "left";
    return dy >= 0 ? "bottom" : "top";
}

function sideNormal(side: Side): { readonly x: number; readonly y: number } {
    switch (side) {
        case "top":
            return { x: 0, y: -1 };
        case "bottom":
            return { x: 0, y: 1 };
        case "left":
            return { x: -1, y: 0 };
        case "right":
            return { x: 1, y: 0 };
    }
}

/**
 * Assigns each arrow its own distinct anchor point on each tile edge it meets,
 * ordered along the edge to minimize crossings, and returns cubic Bezier paths.
 */
function routeArrows(
    rects: ReadonlyMap<string, Rect>,
    computerLinks: readonly DeviceMapComputerLink[],
    phoneLinks: readonly DeviceMapPhoneLink[],
    nameOf: (id: string) => string,
): readonly PlacedArrow[] {
    interface RawEdge {
        readonly key: string;
        readonly kind: "computer" | "phone";
        readonly fromId: string;
        readonly toId: string;
        readonly fromHead: boolean;
        readonly toHead: boolean;
        readonly dashed: boolean;
        readonly pendingLabel?: string;
        readonly pendingTooltip?: string;
        readonly label: string;
        readonly fromSide: Side;
        readonly toSide: Side;
        readonly computerLink?: DeviceMapComputerLink;
        readonly phoneLink?: DeviceMapPhoneLink;
    }

    const raw: RawEdge[] = [];

    for (const link of computerLinks) {
        const rA = rects.get(link.a);
        const rB = rects.get(link.b);
        if (!rA || !rB) continue;
        const effectiveWant = link.pending ? link.pending.want : link.current;
        const toHead = effectiveWant === "both" || effectiveWant === "aControlsB";
        const fromHead = effectiveWant === "both" || effectiveWant === "bControlsA";
        const dashed = link.pending !== null;
        const waitNames = link.pending?.waitingFor.map(nameOf) ?? [];
        const pendingLabel = link.pending ? waitListJoin(waitNames) : undefined;
        const pendingTooltip = link.pending
            ? `Waits for ${waitListJoin(waitNames)} to come online`
            : undefined;
        const nameA = nameOf(link.a);
        const nameB = nameOf(link.b);
        const dirText =
            effectiveWant === "both"
                ? `${nameA} and ${nameB}, both ways`
                : effectiveWant === "aControlsB"
                  ? `Only ${nameA} uses ${nameB}`
                  : effectiveWant === "bControlsA"
                    ? `Only ${nameB} uses ${nameA}`
                    : `Unlinking ${nameA} and ${nameB}`;
        raw.push({
            key: link.key,
            kind: "computer",
            fromId: link.a,
            toId: link.b,
            fromHead,
            toHead,
            dashed,
            ...(pendingLabel ? { pendingLabel } : {}),
            ...(pendingTooltip ? { pendingTooltip } : {}),
            label: pendingTooltip ? `${dirText} — ${pendingTooltip}` : dirText,
            fromSide: chooseSide(rA, rB),
            toSide: chooseSide(rB, rA),
            computerLink: link,
        });
    }

    for (const link of phoneLinks) {
        const rP = rects.get(link.phoneTileId);
        const rC = rects.get(link.computerNodeId);
        if (!rP || !rC) continue;
        const pName = nameOf(link.phoneTileId);
        const cName = nameOf(link.computerNodeId);
        raw.push({
            key: link.key,
            kind: "phone",
            fromId: link.phoneTileId,
            toId: link.computerNodeId,
            fromHead: false,
            toHead: true,
            dashed: false,
            label: `${pName} controls ${cName}`,
            fromSide: "bottom",
            toSide: "top",
            phoneLink: link,
        });
    }

    // Group attachments per (tileId, side) so every arrow gets its own anchor.
    interface PortEntry {
        readonly edgeKey: string;
        readonly isFrom: boolean;
        readonly sortCoord: number;
    }
    const ports = new Map<string, PortEntry[]>();
    const pushPort = (
        tileId: string,
        side: Side,
        edgeKey: string,
        isFrom: boolean,
        otherRect: Rect,
    ) => {
        const portKey = `${tileId}:${side}`;
        let list = ports.get(portKey);
        if (!list) {
            list = [];
            ports.set(portKey, list);
        }
        const sortCoord =
            side === "top" || side === "bottom"
                ? otherRect.x + otherRect.w / 2
                : otherRect.y + otherRect.h / 2;
        list.push({ edgeKey, isFrom, sortCoord });
    };

    for (const edge of raw) {
        const rFrom = rects.get(edge.fromId)!;
        const rTo = rects.get(edge.toId)!;
        pushPort(edge.fromId, edge.fromSide, edge.key, true, rTo);
        pushPort(edge.toId, edge.toSide, edge.key, false, rFrom);
    }

    const anchorMap = new Map<string, ArrowEndpoint>();
    const EDGE_GAP = 5;

    for (const [portKey, entries] of ports.entries()) {
        entries.sort((left, right) =>
            left.sortCoord !== right.sortCoord
                ? left.sortCoord - right.sortCoord
                : left.edgeKey < right.edgeKey
                  ? -1
                  : 1,
        );
        const sepIdx = portKey.lastIndexOf(":");
        const tileId = portKey.slice(0, sepIdx);
        const side = portKey.slice(sepIdx + 1) as Side;
        const rect = rects.get(tileId)!;
        const count = entries.length;
        const isHoriz = side === "top" || side === "bottom";
        const span = isHoriz ? rect.w : rect.h;
        const usable = isHoriz
            ? Math.min(span * 0.72, Math.max(0, (count - 1) * 32))
            : Math.min(span * 0.68, Math.max(0, (count - 1) * 24));
        const startOffset = (span - usable) / 2;

        entries.forEach((entry, idx) => {
            const offset = count === 1 ? span / 2 : startOffset + (idx * usable) / (count - 1);
            const x =
                side === "left"
                    ? rect.x - EDGE_GAP
                    : side === "right"
                      ? rect.x + rect.w + EDGE_GAP
                      : rect.x + offset;
            const y =
                side === "top"
                    ? rect.y - EDGE_GAP
                    : side === "bottom"
                      ? rect.y + rect.h + EDGE_GAP
                      : rect.y + offset;
            anchorMap.set(`${entry.edgeKey}:${entry.isFrom ? "from" : "to"}`, { x, y, side });
        });
    }

    return raw.map((edge): PlacedArrow => {
        const start = anchorMap.get(`${edge.key}:from`)!;
        const end = anchorMap.get(`${edge.key}:to`)!;
        const dist = Math.hypot(end.x - start.x, end.y - start.y);
        const pull = Math.min(54, Math.max(22, dist * 0.28));
        const n1 = sideNormal(start.side);
        const n2 = sideNormal(end.side);
        const c1 = { x: start.x + n1.x * pull, y: start.y + n1.y * pull };
        const c2 = { x: end.x + n2.x * pull, y: end.y + n2.y * pull };
        // Place midpoint button along the Bezier curve; for long vertical computer arrows
        // (>150px), place slightly below the center (t = 0.72) so it clears any horizontal
        // arrow crossing at the middle row.
        const isLongVertical =
            edge.kind === "computer" &&
            Math.abs(end.x - start.x) < 24 &&
            Math.abs(end.y - start.y) > 150;
        const t = isLongVertical ? 0.72 : 0.5;
        const mt = 1 - t;
        const mid = {
            x:
                mt * mt * mt * start.x +
                3 * mt * mt * t * c1.x +
                3 * mt * t * t * c2.x +
                t * t * t * end.x,
            y:
                mt * mt * mt * start.y +
                3 * mt * mt * t * c1.y +
                3 * mt * t * t * c2.y +
                t * t * t * end.y,
        };
        return {
            key: edge.key,
            kind: edge.kind,
            fromId: edge.fromId,
            toId: edge.toId,
            fromHead: edge.fromHead,
            toHead: edge.toHead,
            dashed: edge.dashed,
            ...(edge.pendingLabel ? { pendingLabel: edge.pendingLabel } : {}),
            ...(edge.pendingTooltip ? { pendingTooltip: edge.pendingTooltip } : {}),
            label: edge.label,
            start,
            end,
            c1,
            c2,
            mid,
            ...(edge.computerLink ? { computerLink: edge.computerLink } : {}),
            ...(edge.phoneLink ? { phoneLink: edge.phoneLink } : {}),
        };
    });
}

function arrowHeadPoints(
    tip: { readonly x: number; readonly y: number },
    toward: { readonly x: number; readonly y: number },
    length = 12,
    halfWidth = 6,
): string {
    const dx = tip.x - toward.x;
    const dy = tip.y - toward.y;
    const mag = Math.hypot(dx, dy) || 1;
    const ux = dx / mag;
    const uy = dy / mag;
    const bx = tip.x - ux * length;
    const by = tip.y - uy * length;
    const px = -uy * halfWidth;
    const py = ux * halfWidth;
    return `${tip.x.toFixed(1)},${tip.y.toFixed(1)} ${(bx + px).toFixed(1)},${(by + py).toFixed(1)} ${(bx - px).toFixed(1)},${(by - py).toFixed(1)}`;
}

function pullBack(
    point: { readonly x: number; readonly y: number },
    toward: { readonly x: number; readonly y: number },
    amount: number,
): { readonly x: number; readonly y: number } {
    const dx = toward.x - point.x;
    const dy = toward.y - point.y;
    const mag = Math.hypot(dx, dy) || 1;
    return { x: point.x + (dx / mag) * amount, y: point.y + (dy / mag) * amount };
}

/**
 * C-356 DeviceMap — visual map of who controls whom across this person's
 * computers and phones. Tiles and popovers are stock shadcn compositions;
 * arrows sit in one SVG layer with distinct anchors where several meet an edge.
 */
export function DeviceMap(props: DeviceMapProps) {
    const { state } = props;
    const [stageWidth, setStageWidth] = useState(720);
    const [pickedTileId, setPickedTileId] = useState<string | null>(null);
    const [popover, setPopover] = useState<OpenPopover>(() => {
        if (props.initialOpenPair?.kind === "computer") {
            const [c1, c2] =
                props.initialOpenPair.a < props.initialOpenPair.b
                    ? [props.initialOpenPair.a, props.initialOpenPair.b]
                    : [props.initialOpenPair.b, props.initialOpenPair.a];
            const key = `${c1}\0${c2}`;
            const hasLink =
                state.kind === "ready" && state.computerLinks.some((l) => l.a === c1 && l.b === c2);
            const inUnlinked =
                state.kind === "ready"
                    ? state.unlinked.find(
                          (t) => t.kind === "computer" && (t.nodeId === c1 || t.nodeId === c2),
                      )
                    : undefined;
            const anchor: PopoverAnchor = hasLink
                ? { kind: "arrow", key }
                : inUnlinked
                  ? { kind: "unlinked", tileId: inUnlinked.id }
                  : { kind: "tile", tileId: c2 };
            return { kind: "computer-pair", a: c1, b: c2, anchor };
        }
        if (props.initialOpenPair?.kind === "phone") {
            const phoneTileId = props.initialOpenPair.phoneTileId;
            const computerNodeId = props.initialOpenPair.computerNodeId;
            const key = `${phoneTileId}\0${computerNodeId}`;
            const hasLink =
                state.kind === "ready" &&
                state.phoneLinks.some(
                    (l) => l.phoneTileId === phoneTileId && l.computerNodeId === computerNodeId,
                );
            return {
                kind: "phone-pair",
                phoneTileId,
                computerNodeId,
                anchor: hasLink ? { kind: "arrow", key } : { kind: "tile", tileId: phoneTileId },
            };
        }
        if (props.initialOpenTileId) {
            return { kind: "tile-settings", tileId: props.initialOpenTileId };
        }
        return { kind: "none" };
    });
    const [draftWant, setDraftWant] = useState<DeviceMapLinkWant | null>(
        props.initialOpenPair?.kind === "computer" ? (props.initialOpenPair.want ?? null) : null,
    );

    // Keep callback ref identity stable so React only attaches/detaches ResizeObserver
    // when the stage div mounts or unmounts (e.g. transitioning from loading to ready).
    const stageRef = useCallback((el: HTMLDivElement | null) => {
        if (!el || typeof ResizeObserver === "undefined") return;
        const measure = () => {
            const next = Math.round(el.getBoundingClientRect().width);
            if (next >= 180) setStageWidth(next);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    if (state.kind === "loading") {
        return (
            <Card className="w-full" data-happy-desktop-ui="device-map" data-state="loading">
                <CardContent>
                    <div
                        aria-busy="true"
                        aria-label="Reading device map"
                        className="flex h-64 flex-col items-center justify-center gap-8"
                    >
                        <div className="flex w-44 flex-col gap-2 rounded-xl border border-border bg-card p-3">
                            <Skeleton className="h-4 w-28" />
                            <Skeleton className="h-4 w-20" />
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-12">
                            <div className="flex w-40 flex-col gap-2 rounded-xl border border-border bg-card p-3">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-4 w-16" />
                            </div>
                            <div className="flex w-40 flex-col gap-2 rounded-xl border border-border bg-card p-3">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-4 w-16" />
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    if (state.kind === "unsupported") {
        return (
            <Card className="w-full" data-happy-desktop-ui="device-map" data-state="unsupported">
                <CardContent>
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <LinkIcon />
                            </EmptyMedia>
                            <EmptyTitle>Devices need a newer Hermit Agent</EmptyTitle>
                            <EmptyDescription>
                                The Hermit Agent on this computer can’t link devices yet. Update it
                                to see your computers here and control how they connect.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                </CardContent>
            </Card>
        );
    }

    if (state.kind === "read-failed") {
        return (
            <Alert
                data-happy-desktop-ui="device-map"
                data-state="read-failed"
                variant="destructive"
            >
                <TriangleAlertIcon />
                <AlertTitle>Devices unavailable</AlertTitle>
                <AlertDescription>{state.message}</AlertDescription>
            </Alert>
        );
    }

    const blocked = props.unavailable !== undefined;
    const allTiles: readonly DeviceMapTile[] = [
        ...(state.self ? [state.self] : []),
        ...state.phones,
        ...state.computers,
        ...state.unlinked,
    ];
    const tileById = new Map<string, DeviceMapTile>(allTiles.map((t) => [t.id, t]));
    const nameOf = (id: string): string => tileById.get(id)?.name ?? id;

    const { rects, height } = layoutTiles(stageWidth, state.self, state.phones, state.computers);
    const arrows = routeArrows(rects, state.computerLinks, state.phoneLinks, nameOf);

    const onlyThisDevice =
        state.phones.length === 0 && state.computers.length === 0 && state.unlinked.length === 0;

    const openComputerPair = (a: string, b: string, anchor: PopoverAnchor) => {
        const [c1, c2] = a < b ? [a, b] : [b, a];
        const existing = state.computerLinks.find((l) => l.a === c1 && l.b === c2);
        setPickedTileId(null);
        setDraftWant(existing?.pending?.want ?? existing?.current ?? "none");
        setPopover({ kind: "computer-pair", a: c1, b: c2, anchor });
    };

    const openPhonePair = (phoneTileId: string, computerNodeId: string, anchor: PopoverAnchor) => {
        setPickedTileId(null);
        setDraftWant(null);
        setPopover({ kind: "phone-pair", phoneTileId, computerNodeId, anchor });
    };

    const openTileSettings = (tileId: string) => {
        setPickedTileId(null);
        setPopover({ kind: "tile-settings", tileId });
    };

    const closePopover = () => {
        setPopover({ kind: "none" });
        setDraftWant(null);
    };

    const handleTilePick = (tile: DeviceMapTile) => {
        if (!state.linkable) {
            openTileSettings(tile.id);
            return;
        }
        if (pickedTileId === null) {
            setPickedTileId(tile.id);
            return;
        }
        if (pickedTileId === tile.id) {
            openTileSettings(tile.id);
            return;
        }
        const first = tileById.get(pickedTileId);
        if (!first) {
            setPickedTileId(tile.id);
            return;
        }
        if (first.kind === "computer" && tile.kind === "computer") {
            if (first.nodeId !== null && tile.nodeId !== null) {
                const [c1, c2] =
                    first.nodeId < tile.nodeId
                        ? [first.nodeId, tile.nodeId]
                        : [tile.nodeId, first.nodeId];
                const existingArrow = arrows.find(
                    (ar) => ar.computerLink?.a === c1 && ar.computerLink?.b === c2,
                );
                openComputerPair(
                    c1,
                    c2,
                    existingArrow
                        ? { kind: "arrow", key: existingArrow.key }
                        : { kind: "tile", tileId: tile.id },
                );
            } else {
                setPickedTileId(null);
            }
            return;
        }
        if (first.kind === "phone" && tile.kind === "computer" && tile.nodeId !== null) {
            const existingArrow = arrows.find(
                (ar) =>
                    ar.phoneLink?.phoneTileId === first.id &&
                    ar.phoneLink?.computerNodeId === tile.nodeId,
            );
            openPhonePair(
                first.id,
                tile.nodeId,
                existingArrow
                    ? { kind: "arrow", key: existingArrow.key }
                    : { kind: "tile", tileId: tile.id },
            );
            return;
        }
        if (first.kind === "computer" && first.nodeId !== null && tile.kind === "phone") {
            const existingArrow = arrows.find(
                (ar) =>
                    ar.phoneLink?.phoneTileId === tile.id &&
                    ar.phoneLink?.computerNodeId === first.nodeId,
            );
            openPhonePair(
                tile.id,
                first.nodeId,
                existingArrow
                    ? { kind: "arrow", key: existingArrow.key }
                    : { kind: "tile", tileId: tile.id },
            );
            return;
        }
        // Two phones cannot link with each other; switch selection to the new phone.
        setPickedTileId(tile.id);
    };

    const notices = props.notices ?? [];

    return (
        <div
            className="flex w-full flex-col gap-3"
            data-happy-desktop-ui="device-map"
            data-state="ready"
        >
            {notices.map((notice) => {
                const pairTitle = `${nameOf(notice.a)} ↔ ${nameOf(notice.b)}`;
                if (notice.kind === "pending") {
                    return (
                        <Alert key={notice.key}>
                            <Spinner />
                            <AlertTitle>Updating {pairTitle}…</AlertTitle>
                            <AlertDescription>
                                Asking this computer’s Hermit Agent to apply the change.
                            </AlertDescription>
                        </Alert>
                    );
                }
                if (notice.kind === "failed") {
                    return (
                        <Alert key={notice.key} variant="destructive">
                            <TriangleAlertIcon />
                            <AlertTitle>Couldn’t update {pairTitle}</AlertTitle>
                            <AlertDescription>
                                <div className="flex flex-col gap-2">
                                    <span>{notice.message}</span>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            disabled={blocked}
                                            onClick={() =>
                                                props.onLinkWantRetry?.(notice.a, notice.b)
                                            }
                                            size="sm"
                                            variant="secondary"
                                        >
                                            <RefreshCwIcon data-icon="inline-start" />
                                            Try again
                                        </Button>
                                        <Button
                                            onClick={() =>
                                                props.onLinkWantDismiss?.(notice.a, notice.b)
                                            }
                                            size="sm"
                                            variant="ghost"
                                        >
                                            Cancel
                                        </Button>
                                    </div>
                                </div>
                            </AlertDescription>
                        </Alert>
                    );
                }
                return (
                    <Alert key={notice.key}>
                        <TriangleAlertIcon />
                        <AlertTitle>Couldn’t change {pairTitle} from here</AlertTitle>
                        <AlertDescription>
                            <div className="flex flex-col gap-2">
                                <span>{notice.message}</span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        onClick={() =>
                                            props.onLinkWantDismiss?.(notice.a, notice.b)
                                        }
                                        size="sm"
                                        variant="ghost"
                                    >
                                        Dismiss
                                    </Button>
                                </div>
                            </div>
                        </AlertDescription>
                    </Alert>
                );
            })}

            {!state.linkable ? (
                <Alert>
                    <TriangleAlertIcon />
                    <AlertTitle>Read-only map</AlertTitle>
                    <AlertDescription>
                        The Hermit Agent on this computer can’t link devices or change permissions
                        yet. Update it to edit connections from this map.
                    </AlertDescription>
                </Alert>
            ) : null}

            <Card className="w-full">
                <CardContent>
                    <div className="flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-col gap-0.5">
                                <span className="text-sm font-medium text-foreground">
                                    Who controls whom
                                </span>
                                <span className="text-xs text-muted-foreground">
                                    {pickedTileId !== null
                                        ? `Selected ${nameOf(pickedTileId)} — click another device to change their link, or click again for settings.`
                                        : state.linkable
                                          ? "Click an arrow, or two devices in turn, to change who can control whom."
                                          : "Arrows show which devices may control another."}
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                {pickedTileId !== null ? (
                                    <Button
                                        onClick={() => setPickedTileId(null)}
                                        size="sm"
                                        variant="ghost"
                                    >
                                        <XIcon data-icon="inline-start" />
                                        Clear
                                    </Button>
                                ) : null}
                                {state.linkable ? (
                                    <Button
                                        data-testid="device-map-add-button"
                                        disabled={blocked}
                                        onClick={() => props.onAddDeviceOpen?.("phone")}
                                        size="sm"
                                        variant="default"
                                    >
                                        <PlusIcon data-icon="inline-start" />
                                        Add device
                                    </Button>
                                ) : null}
                            </div>
                        </div>

                        {/* Interactive 2D graph canvas: one SVG layer for arrows, positioned stock cards for tiles. */}
                        <div
                            className="relative w-full overflow-hidden rounded-lg border border-border bg-muted/25"
                            data-happy-desktop-ui="device-map-stage"
                            ref={stageRef}
                            style={{ height: `${height}px` }}
                        >
                            {/* Single SVG layer for all arrows */}
                            <svg
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0"
                                height={height}
                                width={stageWidth}
                            >
                                {arrows.map((arrow) => {
                                    const startDraw = arrow.fromHead
                                        ? pullBack(arrow.start, arrow.c1, 9)
                                        : arrow.start;
                                    const endDraw = arrow.toHead
                                        ? pullBack(arrow.end, arrow.c2, 9)
                                        : arrow.end;
                                    const d = `M ${startDraw.x.toFixed(1)} ${startDraw.y.toFixed(1)} C ${arrow.c1.x.toFixed(1)} ${arrow.c1.y.toFixed(1)}, ${arrow.c2.x.toFixed(1)} ${arrow.c2.y.toFixed(1)}, ${endDraw.x.toFixed(1)} ${endDraw.y.toFixed(1)}`;
                                    const active =
                                        (popover.kind === "computer-pair" &&
                                            arrow.computerLink &&
                                            popover.a === arrow.computerLink.a &&
                                            popover.b === arrow.computerLink.b) ||
                                        (popover.kind === "phone-pair" &&
                                            arrow.phoneLink &&
                                            popover.phoneTileId === arrow.phoneLink.phoneTileId &&
                                            popover.computerNodeId ===
                                                arrow.phoneLink.computerNodeId);
                                    const strokeTone = active
                                        ? "text-primary"
                                        : arrow.dashed
                                          ? "text-muted-foreground"
                                          : arrow.kind === "phone"
                                            ? "text-primary/85"
                                            : "text-foreground/85";
                                    return (
                                        <g className={strokeTone} key={arrow.key}>
                                            <path
                                                d={d}
                                                fill="none"
                                                stroke="currentColor"
                                                strokeDasharray={arrow.dashed ? "7 5" : undefined}
                                                strokeLinecap="round"
                                                strokeWidth={active ? 3 : 2.5}
                                            />
                                            {arrow.toHead ? (
                                                <polygon
                                                    fill="currentColor"
                                                    points={arrowHeadPoints(arrow.end, arrow.c2)}
                                                />
                                            ) : null}
                                            {arrow.fromHead ? (
                                                <polygon
                                                    fill="currentColor"
                                                    points={arrowHeadPoints(arrow.start, arrow.c1)}
                                                />
                                            ) : null}
                                        </g>
                                    );
                                })}
                            </svg>

                            {/* Midpoint interactive controls & popovers for each arrow */}
                            {arrows.map((arrow) => {
                                const isOpen =
                                    (popover.kind === "computer-pair" ||
                                        popover.kind === "phone-pair") &&
                                    popover.anchor.kind === "arrow" &&
                                    popover.anchor.key === arrow.key;
                                return (
                                    <div
                                        className="absolute -translate-x-1/2 -translate-y-1/2"
                                        key={`ctrl:${arrow.key}`}
                                        style={{
                                            left: `${arrow.mid.x.toFixed(1)}px`,
                                            top: `${arrow.mid.y.toFixed(1)}px`,
                                        }}
                                    >
                                        <Popover
                                            onOpenChange={(nextOpen) => {
                                                if (!nextOpen) {
                                                    closePopover();
                                                } else if (arrow.computerLink) {
                                                    openComputerPair(
                                                        arrow.computerLink.a,
                                                        arrow.computerLink.b,
                                                        { kind: "arrow", key: arrow.key },
                                                    );
                                                } else if (arrow.phoneLink) {
                                                    openPhonePair(
                                                        arrow.phoneLink.phoneTileId,
                                                        arrow.phoneLink.computerNodeId,
                                                        { kind: "arrow", key: arrow.key },
                                                    );
                                                }
                                            }}
                                            open={isOpen}
                                        >
                                            <PopoverTrigger
                                                render={
                                                    <Button
                                                        aria-label={arrow.label}
                                                        data-happy-desktop-ui="device-map-arrow-button"
                                                        data-pending={
                                                            arrow.dashed ? "true" : undefined
                                                        }
                                                        size={arrow.dashed ? "xs" : "icon-xs"}
                                                        title={arrow.pendingTooltip ?? arrow.label}
                                                        variant={
                                                            isOpen
                                                                ? "default"
                                                                : arrow.dashed
                                                                  ? "secondary"
                                                                  : "outline"
                                                        }
                                                    >
                                                        {arrow.dashed ? (
                                                            <>
                                                                <ClockIcon data-icon="inline-start" />
                                                                <span className="max-w-48 truncate">
                                                                    {arrow.pendingLabel ??
                                                                        "Pending"}
                                                                </span>
                                                            </>
                                                        ) : arrow.fromHead && arrow.toHead ? (
                                                            <ArrowLeftRightIcon />
                                                        ) : (
                                                            <ArrowRightIcon />
                                                        )}
                                                    </Button>
                                                }
                                            />
                                            {isOpen && popover.kind === "computer-pair" ? (
                                                <ComputerPairPopoverContent
                                                    a={popover.a}
                                                    b={popover.b}
                                                    blocked={blocked}
                                                    draftWant={draftWant}
                                                    linkable={state.linkable}
                                                    nameOf={nameOf}
                                                    onApply={(want) => {
                                                        props.onLinkWantRequest?.(
                                                            popover.a,
                                                            popover.b,
                                                            want,
                                                        );
                                                        closePopover();
                                                    }}
                                                    onCancel={closePopover}
                                                    onDraftWantChange={setDraftWant}
                                                    previewComputerPair={props.previewComputerPair}
                                                    state={state}
                                                />
                                            ) : null}
                                            {isOpen && popover.kind === "phone-pair" ? (
                                                <PhonePairPopoverContent
                                                    blocked={blocked}
                                                    computerNodeId={popover.computerNodeId}
                                                    nameOf={nameOf}
                                                    onClose={closePopover}
                                                    onOpenAddPhone={() => {
                                                        closePopover();
                                                        props.onAddDeviceOpen?.("phone");
                                                    }}
                                                    onPhoneRemoveRequest={(deviceId) => {
                                                        props.onPhoneRemoveRequest?.(deviceId);
                                                        closePopover();
                                                    }}
                                                    phoneTileId={popover.phoneTileId}
                                                    state={state}
                                                />
                                            ) : null}
                                        </Popover>
                                    </div>
                                );
                            })}

                            {/* Device tiles (phones + self + connected computers) */}
                            <TooltipProvider delay={300}>
                                {[
                                    ...(state.self ? [state.self] : []),
                                    ...state.phones,
                                    ...state.computers,
                                ].map((tile) => {
                                    const rect = rects.get(tile.id);
                                    if (!rect) return null;
                                    const selected = pickedTileId === tile.id;
                                    const settingsOpen =
                                        popover.kind === "tile-settings" &&
                                        popover.tileId === tile.id;
                                    const pairOpenOnTile =
                                        (popover.kind === "computer-pair" ||
                                            popover.kind === "phone-pair") &&
                                        popover.anchor.kind === "tile" &&
                                        popover.anchor.tileId === tile.id;
                                    const statusLine = tileStatusLine(tile, props.now, blocked);
                                    const tileAccessibleName = `${tile.name}, ${statusLine}`;
                                    return (
                                        <div
                                            className="absolute transition-[left,top] duration-300 ease-out"
                                            data-device-id={tile.id}
                                            data-happy-desktop-ui="device-map-tile"
                                            data-self={
                                                tile.kind === "computer" && tile.self
                                                    ? "true"
                                                    : undefined
                                            }
                                            key={tile.id}
                                            style={{
                                                left: `${rect.x}px`,
                                                top: `${rect.y}px`,
                                                width: `${rect.w}px`,
                                                height: `${rect.h}px`,
                                            }}
                                        >
                                            <Tooltip
                                                open={
                                                    settingsOpen || pairOpenOnTile
                                                        ? false
                                                        : undefined
                                                }
                                            >
                                                <TooltipTrigger
                                                    render={
                                                        <div
                                                            className={
                                                                selected
                                                                    ? "flex h-full items-center rounded-xl bg-card ring-2 ring-primary"
                                                                    : tile.kind === "computer" &&
                                                                        tile.self
                                                                      ? "flex h-full items-center rounded-xl bg-card ring-1 ring-primary/40"
                                                                      : "flex h-full items-center rounded-xl bg-card ring-1 ring-border"
                                                            }
                                                        />
                                                    }
                                                >
                                                    <Item className="w-full" size="xs">
                                                        <ItemMedia
                                                            className="self-center"
                                                            variant="icon"
                                                        >
                                                            <PlatformIcon
                                                                platform={tile.platform}
                                                            />
                                                        </ItemMedia>
                                                        <ItemContent className="min-w-0">
                                                            <Button
                                                                aria-label={tileAccessibleName}
                                                                aria-pressed={selected}
                                                                className="-mx-1.5 w-[calc(100%+0.75rem)]"
                                                                onClick={() => handleTilePick(tile)}
                                                                size="sm"
                                                                variant="ghost"
                                                            >
                                                                <span className="line-clamp-2 w-full text-left text-xs leading-[14px] font-medium whitespace-normal break-words">
                                                                    {tile.name}
                                                                </span>
                                                            </Button>
                                                            <ItemDescription>
                                                                <span className="line-clamp-2 block w-full px-1 text-left leading-[15px]">
                                                                    {statusLine}
                                                                </span>
                                                            </ItemDescription>
                                                        </ItemContent>
                                                        <ItemActions>
                                                            <Popover
                                                                onOpenChange={(nextOpen) => {
                                                                    if (!nextOpen) closePopover();
                                                                    else openTileSettings(tile.id);
                                                                }}
                                                                open={
                                                                    settingsOpen || pairOpenOnTile
                                                                }
                                                            >
                                                                <PopoverTrigger
                                                                    render={
                                                                        <Button
                                                                            aria-label={`Settings for ${tile.name}`}
                                                                            size="icon-xs"
                                                                            variant="ghost"
                                                                        >
                                                                            <Settings2Icon />
                                                                        </Button>
                                                                    }
                                                                />
                                                                {settingsOpen ? (
                                                                    <TileSettingsPopoverContent
                                                                        blocked={blocked}
                                                                        now={props.now}
                                                                        onAddDeviceOpen={() => {
                                                                            closePopover();
                                                                            props.onAddDeviceOpen?.(
                                                                                "phone",
                                                                            );
                                                                        }}
                                                                        onDeviceUnlinkAll={(
                                                                            nodeId,
                                                                        ) => {
                                                                            props.onDeviceUnlinkAll?.(
                                                                                nodeId,
                                                                            );
                                                                            closePopover();
                                                                        }}
                                                                        onDeviceWake={(nodeId) => {
                                                                            props.onDeviceWake?.(
                                                                                nodeId,
                                                                            );
                                                                            closePopover();
                                                                        }}
                                                                        onPhoneRemoveRequest={(
                                                                            deviceId,
                                                                        ) => {
                                                                            props.onPhoneRemoveRequest?.(
                                                                                deviceId,
                                                                            );
                                                                            closePopover();
                                                                        }}
                                                                        tile={tile}
                                                                    />
                                                                ) : pairOpenOnTile &&
                                                                  popover.kind ===
                                                                      "computer-pair" ? (
                                                                    <ComputerPairPopoverContent
                                                                        a={popover.a}
                                                                        b={popover.b}
                                                                        blocked={blocked}
                                                                        draftWant={draftWant}
                                                                        linkable={state.linkable}
                                                                        nameOf={nameOf}
                                                                        onApply={(want) => {
                                                                            props.onLinkWantRequest?.(
                                                                                popover.a,
                                                                                popover.b,
                                                                                want,
                                                                            );
                                                                            closePopover();
                                                                        }}
                                                                        onCancel={closePopover}
                                                                        onDraftWantChange={
                                                                            setDraftWant
                                                                        }
                                                                        previewComputerPair={
                                                                            props.previewComputerPair
                                                                        }
                                                                        state={state}
                                                                    />
                                                                ) : pairOpenOnTile &&
                                                                  popover.kind === "phone-pair" ? (
                                                                    <PhonePairPopoverContent
                                                                        blocked={blocked}
                                                                        computerNodeId={
                                                                            popover.computerNodeId
                                                                        }
                                                                        nameOf={nameOf}
                                                                        onClose={closePopover}
                                                                        onOpenAddPhone={() => {
                                                                            closePopover();
                                                                            props.onAddDeviceOpen?.(
                                                                                "phone",
                                                                            );
                                                                        }}
                                                                        onPhoneRemoveRequest={(
                                                                            deviceId,
                                                                        ) => {
                                                                            props.onPhoneRemoveRequest?.(
                                                                                deviceId,
                                                                            );
                                                                            closePopover();
                                                                        }}
                                                                        phoneTileId={
                                                                            popover.phoneTileId
                                                                        }
                                                                        state={state}
                                                                    />
                                                                ) : null}
                                                            </Popover>
                                                        </ItemActions>
                                                    </Item>
                                                </TooltipTrigger>
                                                <TooltipContent>
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="font-medium">
                                                            {tile.name}
                                                        </span>
                                                        <span className="opacity-80">
                                                            {statusLine}
                                                        </span>
                                                    </div>
                                                </TooltipContent>
                                            </Tooltip>
                                        </div>
                                    );
                                })}
                            </TooltipProvider>

                            {/* Centre CTA when only this computer exists */}
                            {onlyThisDevice && state.linkable ? (
                                <div
                                    className="absolute inset-x-0 flex flex-col items-center gap-2 px-4 text-center"
                                    style={{ top: `${height - 76}px` }}
                                >
                                    <span className="text-xs text-muted-foreground">
                                        Scan with your phone or enter a code to link your other
                                        computers.
                                    </span>
                                    <Button
                                        disabled={blocked}
                                        onClick={() => props.onAddDeviceOpen?.("phone")}
                                        size="sm"
                                        variant="secondary"
                                    >
                                        <PlusIcon data-icon="inline-start" />
                                        Add a device
                                    </Button>
                                </div>
                            ) : null}
                        </div>

                        {/* Outside-the-flow strip ("Not linked") */}
                        {state.unlinked.length > 0 ? (
                            <div
                                className="flex flex-col gap-2"
                                data-happy-desktop-ui="device-map-unlinked"
                            >
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium text-muted-foreground">
                                        Not linked
                                    </span>
                                    <Badge variant="outline">{state.unlinked.length}</Badge>
                                </div>
                                <ItemGroup aria-label="Not linked devices">
                                    {state.unlinked.map((tile, index) => {
                                        const isTileSettings =
                                            popover.kind === "tile-settings" &&
                                            popover.tileId === tile.id;
                                        const isComputerPair =
                                            popover.kind === "computer-pair" &&
                                            popover.anchor.kind === "unlinked" &&
                                            popover.anchor.tileId === tile.id;
                                        return (
                                            <Fragment key={tile.id}>
                                                {index > 0 ? <ItemSeparator /> : null}
                                                <Item role="listitem" size="sm" variant="outline">
                                                    <ItemMedia variant="icon">
                                                        <PlatformIcon platform={tile.platform} />
                                                    </ItemMedia>
                                                    <ItemContent className="min-w-0">
                                                        <ItemTitle>{tile.name}</ItemTitle>
                                                        <ItemDescription>
                                                            {tileStatusLine(
                                                                tile,
                                                                props.now,
                                                                blocked,
                                                            )}
                                                        </ItemDescription>
                                                    </ItemContent>
                                                    <ItemActions>
                                                        {state.linkable ? (
                                                            tile.kind === "phone" ? (
                                                                <Button
                                                                    disabled={blocked}
                                                                    onClick={() =>
                                                                        props.onAddDeviceOpen?.(
                                                                            "phone",
                                                                        )
                                                                    }
                                                                    size="sm"
                                                                    variant="secondary"
                                                                >
                                                                    Link…
                                                                </Button>
                                                            ) : (
                                                                <Popover
                                                                    onOpenChange={(nextOpen) => {
                                                                        if (!nextOpen) {
                                                                            closePopover();
                                                                        } else if (
                                                                            state.self?.nodeId &&
                                                                            tile.nodeId
                                                                        ) {
                                                                            openComputerPair(
                                                                                state.self.nodeId,
                                                                                tile.nodeId,
                                                                                {
                                                                                    kind: "unlinked",
                                                                                    tileId: tile.id,
                                                                                },
                                                                            );
                                                                        } else {
                                                                            props.onAddDeviceOpen?.(
                                                                                "phone",
                                                                            );
                                                                        }
                                                                    }}
                                                                    open={isComputerPair}
                                                                >
                                                                    <PopoverTrigger
                                                                        render={
                                                                            <Button
                                                                                disabled={blocked}
                                                                                size="sm"
                                                                                variant="secondary"
                                                                            >
                                                                                Link…
                                                                            </Button>
                                                                        }
                                                                    />
                                                                    {isComputerPair &&
                                                                    popover.kind ===
                                                                        "computer-pair" ? (
                                                                        <ComputerPairPopoverContent
                                                                            a={popover.a}
                                                                            b={popover.b}
                                                                            blocked={blocked}
                                                                            draftWant={draftWant}
                                                                            linkable={
                                                                                state.linkable
                                                                            }
                                                                            nameOf={nameOf}
                                                                            onApply={(want) => {
                                                                                props.onLinkWantRequest?.(
                                                                                    popover.a,
                                                                                    popover.b,
                                                                                    want,
                                                                                );
                                                                                closePopover();
                                                                            }}
                                                                            onCancel={closePopover}
                                                                            onDraftWantChange={
                                                                                setDraftWant
                                                                            }
                                                                            previewComputerPair={
                                                                                props.previewComputerPair
                                                                            }
                                                                            state={state}
                                                                        />
                                                                    ) : null}
                                                                </Popover>
                                                            )
                                                        ) : null}
                                                        <Popover
                                                            onOpenChange={(nextOpen) => {
                                                                if (!nextOpen) closePopover();
                                                                else openTileSettings(tile.id);
                                                            }}
                                                            open={isTileSettings}
                                                        >
                                                            <PopoverTrigger
                                                                render={
                                                                    <Button
                                                                        aria-label={`Settings for ${tile.name}`}
                                                                        size="icon-sm"
                                                                        variant="ghost"
                                                                    >
                                                                        <Settings2Icon />
                                                                    </Button>
                                                                }
                                                            />
                                                            {isTileSettings ? (
                                                                <TileSettingsPopoverContent
                                                                    blocked={blocked}
                                                                    now={props.now}
                                                                    onAddDeviceOpen={() => {
                                                                        closePopover();
                                                                        props.onAddDeviceOpen?.(
                                                                            "phone",
                                                                        );
                                                                    }}
                                                                    onDeviceUnlinkAll={(nodeId) => {
                                                                        props.onDeviceUnlinkAll?.(
                                                                            nodeId,
                                                                        );
                                                                        closePopover();
                                                                    }}
                                                                    onDeviceWake={(nodeId) => {
                                                                        props.onDeviceWake?.(
                                                                            nodeId,
                                                                        );
                                                                        closePopover();
                                                                    }}
                                                                    onPhoneRemoveRequest={(
                                                                        deviceId,
                                                                    ) => {
                                                                        props.onPhoneRemoveRequest?.(
                                                                            deviceId,
                                                                        );
                                                                        closePopover();
                                                                    }}
                                                                    tile={tile}
                                                                />
                                                            ) : null}
                                                        </Popover>
                                                    </ItemActions>
                                                </Item>
                                            </Fragment>
                                        );
                                    })}
                                </ItemGroup>
                            </div>
                        ) : null}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

function ComputerPairPopoverContent(props: {
    readonly a: string;
    readonly b: string;
    readonly blocked: boolean;
    readonly draftWant: DeviceMapLinkWant | null;
    readonly linkable: boolean;
    readonly state: Extract<DeviceMapState, { kind: "ready" }>;
    readonly nameOf: (id: string) => string;
    readonly previewComputerPair?: (
        a: string,
        b: string,
        want: DeviceMapLinkWant,
    ) => DeviceMapPairPreview;
    readonly onDraftWantChange: (want: DeviceMapLinkWant) => void;
    readonly onApply: (want: DeviceMapLinkWant) => void;
    readonly onCancel: () => void;
}) {
    const existing = props.state.computerLinks.find((l) => l.a === props.a && l.b === props.b);
    const current: DeviceMapLinkWant = existing?.current ?? "none";
    const pending = existing?.pending ?? null;
    const chosen: DeviceMapLinkWant = props.draftWant ?? pending?.want ?? current;
    const nameA = props.nameOf(props.a);
    const nameB = props.nameOf(props.b);

    const preview: DeviceMapPairPreview = props.previewComputerPair
        ? props.previewComputerPair(props.a, props.b, chosen)
        : chosen === current && pending === null
          ? { kind: "unchanged" }
          : { kind: "done" };

    const curAB = existing?.aControlsB ?? false;
    const curBA = existing?.bControlsA ?? false;
    const nextAB = chosen === "both" || chosen === "aControlsB";
    const nextBA = chosen === "both" || chosen === "bControlsA";
    const addsArrow = (nextAB && !curAB) || (nextBA && !curBA);

    const options: readonly { readonly value: DeviceMapLinkWant; readonly label: string }[] = [
        { value: "both", label: "Both ways" },
        { value: "aControlsB", label: `Only ${nameA} uses ${nameB}` },
        { value: "bControlsA", label: `Only ${nameB} uses ${nameA}` },
        { value: "none", label: "Not linked" },
    ];

    const canApply =
        props.linkable &&
        !props.blocked &&
        preview.kind !== "unchanged" &&
        preview.kind !== "outOfReach" &&
        preview.kind !== "settingsFile";

    return (
        <PopoverContent className="w-80" data-happy-desktop-ui="device-map-pair-popover">
            <PopoverHeader>
                <PopoverTitle>
                    {nameA} ↔ {nameB}
                </PopoverTitle>
                <PopoverDescription>
                    {existing?.pending
                        ? `Pending change — waits for ${waitListJoin(existing.pending.waitingFor.map(props.nameOf))} to come online.`
                        : "Choose which computer may control the other."}
                </PopoverDescription>
            </PopoverHeader>

            <RadioGroup
                aria-label={`Control between ${nameA} and ${nameB}`}
                disabled={!props.linkable || props.blocked}
                onValueChange={(value) => {
                    if (
                        value === "both" ||
                        value === "aControlsB" ||
                        value === "bControlsA" ||
                        value === "none"
                    ) {
                        props.onDraftWantChange(value);
                    }
                }}
                value={chosen}
            >
                {options.map((opt) => (
                    <FieldLabel key={opt.value}>
                        <Field orientation="horizontal">
                            <RadioGroupItem value={opt.value} />
                            <FieldContent>
                                <FieldTitle>{opt.label}</FieldTitle>
                            </FieldContent>
                        </Field>
                    </FieldLabel>
                ))}
            </RadioGroup>

            {addsArrow ? <FieldDescription>{FULL_TRUST_SENTENCE}</FieldDescription> : null}

            <div className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
                {preview.kind === "done" ? (
                    <Badge variant="secondary">Done now</Badge>
                ) : preview.kind === "pending" ? (
                    <Badge variant="outline">
                        <ClockIcon data-icon="inline-start" />
                        Waits for {waitListJoin(preview.waitingNames)} to come online
                    </Badge>
                ) : preview.kind === "settingsFile" ? (
                    <Alert>
                        <TriangleAlertIcon />
                        <AlertDescription>
                            Change this in this computer’s settings file (happy.toml).
                        </AlertDescription>
                    </Alert>
                ) : preview.kind === "outOfReach" ? (
                    <Alert>
                        <TriangleAlertIcon />
                        <AlertDescription>
                            {preview.actors.length > 0
                                ? `Change this on ${listJoin(preview.actors)}.`
                                : "Change this on each computer, or on a phone linked to both."}
                        </AlertDescription>
                    </Alert>
                ) : (
                    <span>Current state</span>
                )}
            </div>

            <div className="flex items-center justify-end gap-2">
                <Button onClick={props.onCancel} size="sm" variant="ghost">
                    Cancel
                </Button>
                <Button
                    data-testid="device-map-pair-apply"
                    disabled={!canApply}
                    onClick={() => props.onApply(chosen)}
                    size="sm"
                    variant="default"
                >
                    Apply
                </Button>
            </div>
        </PopoverContent>
    );
}

function PhonePairPopoverContent(props: {
    readonly phoneTileId: string;
    readonly computerNodeId: string;
    readonly blocked: boolean;
    readonly state: Extract<DeviceMapState, { kind: "ready" }>;
    readonly nameOf: (id: string) => string;
    readonly onPhoneRemoveRequest: (deviceId: string) => void;
    readonly onOpenAddPhone: () => void;
    readonly onClose: () => void;
}) {
    const phone =
        props.state.phones.find((p) => p.id === props.phoneTileId) ??
        props.state.unlinked.find(
            (t): t is DeviceMapPhoneTile => t.kind === "phone" && t.id === props.phoneTileId,
        );
    const phoneName = phone?.name ?? "Phone";
    const computerName = props.nameOf(props.computerNodeId);
    const isSelfTarget =
        props.state.self !== null &&
        (props.state.self.nodeId === props.computerNodeId ||
            props.state.self.id === props.computerNodeId);
    const currentlyLinked =
        phone !== undefined &&
        (phone.computerNodeIds.includes(props.computerNodeId) ||
            (isSelfTarget && phone.selfDeviceId !== null));
    const [choice, setChoice] = useState<"linked" | "none">(currentlyLinked ? "linked" : "none");

    const canRevokeHere = currentlyLinked && isSelfTarget && phone?.selfDeviceId !== null;
    const canPairHere = !currentlyLinked && isSelfTarget;
    const outOfReach =
        (choice === "none" && currentlyLinked && !canRevokeHere) ||
        (choice === "linked" && !currentlyLinked && !canPairHere);
    const unchanged =
        (choice === "linked" && currentlyLinked) || (choice === "none" && !currentlyLinked);

    return (
        <PopoverContent className="w-80" data-happy-desktop-ui="device-map-phone-pair-popover">
            <PopoverHeader>
                <PopoverTitle>
                    {phoneName} → {computerName}
                </PopoverTitle>
                <PopoverDescription>
                    Phones can control computers they are paired with. Computers never control
                    phones.
                </PopoverDescription>
            </PopoverHeader>

            <RadioGroup
                aria-label={`Link between ${phoneName} and ${computerName}`}
                disabled={props.blocked}
                onValueChange={(value) => {
                    if (value === "linked" || value === "none") setChoice(value);
                }}
                value={choice}
            >
                <FieldLabel>
                    <Field orientation="horizontal">
                        <RadioGroupItem value="linked" />
                        <FieldContent>
                            <FieldTitle>Linked</FieldTitle>
                        </FieldContent>
                    </Field>
                </FieldLabel>
                <FieldLabel>
                    <Field orientation="horizontal">
                        <RadioGroupItem value="none" />
                        <FieldContent>
                            <FieldTitle>Not linked</FieldTitle>
                        </FieldContent>
                    </Field>
                </FieldLabel>
            </RadioGroup>

            <div className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
                {outOfReach ? (
                    <Alert>
                        <TriangleAlertIcon />
                        <AlertDescription>
                            Change this on {phoneName} or on {computerName}.
                        </AlertDescription>
                    </Alert>
                ) : choice === "linked" && canPairHere ? (
                    <Badge variant="secondary">Pair by scanning QR</Badge>
                ) : choice === "none" && canRevokeHere ? (
                    <Badge variant="secondary">Done now</Badge>
                ) : (
                    <span>Current state</span>
                )}
            </div>

            <div className="flex items-center justify-end gap-2">
                <Button onClick={props.onClose} size="sm" variant="ghost">
                    Cancel
                </Button>
                <Button
                    disabled={props.blocked || unchanged || outOfReach}
                    onClick={() => {
                        if (choice === "none" && phone?.selfDeviceId) {
                            props.onPhoneRemoveRequest(phone.selfDeviceId);
                        } else if (choice === "linked" && canPairHere) {
                            props.onOpenAddPhone();
                        }
                    }}
                    size="sm"
                    variant={choice === "none" ? "destructive" : "default"}
                >
                    {choice === "linked" && canPairHere ? "Show QR" : "Apply"}
                </Button>
            </div>
        </PopoverContent>
    );
}

function TileSettingsPopoverContent(props: {
    readonly tile: DeviceMapTile;
    readonly now: number;
    readonly blocked: boolean;
    readonly onDeviceWake: (nodeId: string) => void;
    readonly onDeviceUnlinkAll: (nodeId: string) => void;
    readonly onPhoneRemoveRequest: (deviceId: string) => void;
    readonly onAddDeviceOpen: () => void;
}) {
    const { tile } = props;
    return (
        <PopoverContent className="w-72" data-happy-desktop-ui="device-map-tile-settings">
            <PopoverHeader>
                <PopoverTitle>{tile.name}</PopoverTitle>
                <PopoverDescription>
                    {PLATFORM_NAMES[tile.platform]} ·{" "}
                    {tileStatusLine(tile, props.now, props.blocked)}
                </PopoverDescription>
            </PopoverHeader>

            <Separator />

            {tile.kind === "phone" ? (
                <div className="flex flex-col gap-2">
                    <span className="text-xs text-muted-foreground">
                        {tile.selfDeviceId !== null
                            ? "Paired directly with this computer."
                            : "Paired with another computer."}
                    </span>
                    {tile.selfDeviceId !== null ? (
                        <Button
                            disabled={props.blocked}
                            onClick={() => props.onPhoneRemoveRequest(tile.selfDeviceId!)}
                            size="sm"
                            variant="destructive"
                        >
                            <Trash2Icon data-icon="inline-start" />
                            Remove phone
                        </Button>
                    ) : (
                        <Button
                            disabled={props.blocked}
                            onClick={props.onAddDeviceOpen}
                            size="sm"
                            variant="secondary"
                        >
                            <LinkIcon data-icon="inline-start" />
                            Link…
                        </Button>
                    )}
                </div>
            ) : (
                <div className="flex flex-col gap-2">
                    {tile.since !== null ? (
                        <span className="text-xs text-muted-foreground">
                            {tile.self
                                ? `Started ${relativeTime(tile.since, props.now)}`
                                : tile.status === "online"
                                  ? `Online since ${relativeTime(tile.since, props.now)}`
                                  : `Last seen ${relativeTime(tile.since, props.now)}`}
                        </span>
                    ) : null}
                    {tile.fromSettingsFile ? (
                        <span className="text-xs text-muted-foreground">
                            Configured in happy.toml — remove it there to unlink.
                        </span>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2">
                        {!tile.self &&
                        tile.status === "offline" &&
                        tile.wakeable &&
                        tile.nodeId !== null ? (
                            <Button
                                disabled={props.blocked}
                                onClick={() => props.onDeviceWake(tile.nodeId!)}
                                size="sm"
                                variant="secondary"
                            >
                                <ZapIcon data-icon="inline-start" />
                                Wake
                            </Button>
                        ) : null}
                        {!tile.self && tile.removable && tile.nodeId !== null ? (
                            <Button
                                disabled={props.blocked}
                                onClick={() => props.onDeviceUnlinkAll(tile.nodeId!)}
                                size="sm"
                                variant="destructive"
                            >
                                <UnlinkIcon data-icon="inline-start" />
                                Unlink from everything
                            </Button>
                        ) : null}
                    </div>
                </div>
            )}
        </PopoverContent>
    );
}
