import { type CSSProperties, type ReactNode } from "react";
import { AspectRatio } from "./components/ui/aspect-ratio";
import { cn } from "./lib/utils";
import {
    MEDIA_FLOW_GAP,
    type MediaFlowPlan,
    type MediaFlowRow,
    type MediaFlowTile,
} from "./mediaLayout";

export type MediaFlowProps = {
    className?: string;
    "data-testid"?: string;
    plan: MediaFlowPlan;
    /**
     * The widest the flow is drawn. Absent, it takes its container's full
     * width; either way the row model lays it out at the same width.
     */
    maxWidth?: number;
    /** Which edge rows that stop short of the width keep to. */
    align?: "start" | "end";
    /** One tile, given the box style that sizes it. */
    renderTile: (index: number, style: CSSProperties) => ReactNode;
};

/**
 * C-303 MediaFlow — pictures shown together, as rows of tiles at their own
 * shapes. `mediaFlowGeometry` is the same layout in arithmetic; the row model
 * reserves its height, so nothing here is measured.
 *
 * Every box is flexbox: a column of rows; a `cells` row of fixed-width
 * columns, each holding a tile no wider than its column or its own bound and
 * as tall as its aspect ratio and the row's cap allow; a `justified` row of
 * tiles that grow in proportion to their ratios, so they share one height.
 * The 8px gaps (`gap-2`) are `MEDIA_FLOW_GAP`, which the row model reserves;
 * change both. A cell's width is fixed by its basis, so the columns of every
 * row line up whatever the pictures in them.
 */
export function MediaFlow(props: MediaFlowProps) {
    const end = props.align === "end";
    return (
        <div
            // `happy-media-flow` stays as the hook the row-model tests find it by.
            className={cn(
                "happy-media-flow box-border flex w-full min-w-0 flex-none flex-col gap-2",
                props.className,
            )}
            data-align={props.align ?? "start"}
            data-happy-desktop-ui="media-flow"
            data-testid={props["data-testid"]}
            style={
                props.maxWidth === undefined
                    ? undefined
                    : { width: `min(100%, ${String(props.maxWidth)}px)` }
            }
        >
            {props.plan.rows.map((row, index) => (
                <div
                    className={cn(
                        "flex min-w-0 flex-row items-start gap-2 *:min-w-0",
                        end && "justify-end",
                    )}
                    data-happy-desktop-ui="media-flow-row"
                    data-type={row.type}
                    key={index}
                >
                    {row.type === "cells"
                        ? row.tiles.map((tile) => (
                              <div
                                  className={cn(
                                      "flex min-w-0 shrink-0 grow-0 items-start *:min-w-0 *:flex-none",
                                      end && "justify-end",
                                  )}
                                  data-happy-desktop-ui="media-flow-cell"
                                  key={tile.index}
                                  style={{ flexBasis: cellBasis(row.columns) }}
                              >
                                  <AspectRatio
                                      className="min-w-0 flex-none"
                                      ratio={tile.ratio}
                                      style={cellTileStyle(row, tile)}
                                  >
                                      {props.renderTile(tile.index, FULL_TILE_STYLE)}
                                  </AspectRatio>
                              </div>
                          ))
                        : row.tiles.map((tile) => (
                              <AspectRatio
                                  className="min-w-0"
                                  key={tile.index}
                                  ratio={tile.ratio}
                                  style={justifiedTileStyle(tile)}
                              >
                                  {props.renderTile(tile.index, FULL_TILE_STYLE)}
                              </AspectRatio>
                          ))}
                </div>
            ))}
        </div>
    );
}

const FULL_TILE_STYLE: CSSProperties = { width: "100%", height: "100%" };

function justifiedTileStyle(tile: MediaFlowTile): CSSProperties {
    return {
        /* Grow factors are scaled up so a row whose ratios sum below one
           still distributes all of its width, as flexbox otherwise would not. */
        "--ratio": tile.ratio,
        flex: `${String(tile.ratio * 100)} 0 0px`,
        maxWidth: `${String(tile.maxWidth)}px`,
    } as CSSProperties;
}

/** One column of `columns`, after the gaps between them. */
function cellBasis(columns: number): string {
    return columns === 1
        ? "100%"
        : `calc((100% - ${String((columns - 1) * MEDIA_FLOW_GAP)}px) / ${String(columns)})`;
}

function cellTileStyle(row: MediaFlowRow, tile: MediaFlowTile): CSSProperties {
    return {
        "--ratio": tile.ratio,
        width: Number.isFinite(tile.maxWidth) ? `min(100%, ${String(tile.maxWidth)}px)` : "100%",
        maxHeight: `${String(row.maxHeight)}px`,
    } as CSSProperties;
}
