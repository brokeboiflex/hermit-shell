import { partitionComponentProps } from "./componentProps";
import { type CSSProperties, type ReactNode } from "react";
import { Checkbox } from "./components/ui/checkbox";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "./components/ui/table";
import { cn } from "./lib/utils";
export type DataTableAlign = "start" | "end" | "center";
export type DataTableColumn = {
    id: string;
    header: string;
    align?: DataTableAlign;
    width?: number | string;
};
export type DataTableRow = {
    id: string;
    cells: Record<string, ReactNode | string>;
    selected?: boolean;
    onClick?: () => void;
};
export type DataTableProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    columns: DataTableColumn[];
    rows: DataTableRow[];
    selectable?: boolean;
    onToggleRow?: (id: string, checked: boolean) => void;
    onToggleAll?: (checked: boolean) => void;
    rowActions?: (row: DataTableRow) => ReactNode;
    empty?: ReactNode;
    /** Kept for callers; shadcn's Table has one density, so it changes nothing. */
    dense?: boolean;
    /** Fixed pixel width of the trailing row-actions column. Defaults to 96. */
    actionsWidth?: number;
    /** Accessible label for the selection checkboxes. */
    selectLabel?: string;
};
function colWidth(width?: number | string) {
    if (width === undefined) return undefined;
    return typeof width === "number" ? `${width}px` : width;
}
/* Alignment rides an inner block, the way shadcn's data table example aligns
   its amount column, so the cell itself stays stock. */
const alignClass: Record<DataTableAlign, string | undefined> = {
    start: undefined,
    center: "text-center",
    end: "text-right",
};
function aligned(align: DataTableAlign | undefined, content: ReactNode) {
    const className = alignClass[align ?? "start"];
    return className === undefined ? content : <div className={className}>{content}</div>;
}
/**
 * C-030 DataTable — Happy admin table, as shadcn's data table example draws
 * it: stock Table inside a bordered, rounded frame, header cells with
 * alignment, rows with optional stock Checkbox selection (select-all goes
 * `indeterminate` when some rows are chosen), a selected row marked with
 * `data-state="selected"`, a trailing row-actions slot, and an empty slot.
 * Table has one density, so `dense` draws the same rows.
 */
export function DataTable(props: DataTableProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "columns",
        "rows",
        "selectable",
        "onToggleRow",
        "onToggleAll",
        "rowActions",
        "empty",
        "dense",
        "actionsWidth",
        "selectLabel",
    ]);
    const columnCount = () =>
        local.columns.length + (local.selectable ? 1 : 0) + (local.rowActions ? 1 : 0);
    const allSelected = () => local.rows.length > 0 && local.rows.every((row) => row.selected);
    const someSelected = () => local.rows.some((row) => row.selected);
    return (
        <div
            className={cn("overflow-hidden rounded-md border", local.className)}
            data-dense={local.dense ? "" : undefined}
            data-happy-desktop-ui="data-table"
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <Table data-happy-desktop-ui="data-table-table">
                {/* Column widths ride plain <col>s, so every TableHead stays stock. */}
                <colgroup>
                    {local.selectable ? <col /> : null}
                    {local.columns.map((column) => {
                        const width = colWidth(column.width);
                        return (
                            <col
                                key={column.id}
                                style={width === undefined ? undefined : { width }}
                            />
                        );
                    })}
                    {local.rowActions ? (
                        <col style={{ width: `${local.actionsWidth ?? 96}px` }} />
                    ) : null}
                </colgroup>
                <TableHeader data-happy-desktop-ui="data-table-head">
                    <TableRow data-happy-desktop-ui="data-table-head-row">
                        {local.selectable ? (
                            <TableHead scope="col">
                                <Checkbox
                                    aria-label={local.selectLabel ?? "Select all rows"}
                                    checked={allSelected()}
                                    data-happy-desktop-ui="data-table-select-all"
                                    indeterminate={!allSelected() && someSelected()}
                                    onCheckedChange={(checked) => local.onToggleAll?.(checked)}
                                />
                            </TableHead>
                        ) : null}
                        {local.columns.map((column) => (
                            <TableHead
                                data-align={column.align ?? "start"}
                                data-column-id={column.id}
                                data-happy-desktop-ui="data-table-header"
                                key={column.id}
                                scope="col"
                            >
                                {aligned(column.align, column.header)}
                            </TableHead>
                        ))}
                        {local.rowActions ? (
                            <TableHead
                                data-happy-desktop-ui="data-table-actions-header"
                                scope="col"
                            >
                                <span className="sr-only">Actions</span>
                            </TableHead>
                        ) : null}
                    </TableRow>
                </TableHeader>
                <TableBody data-happy-desktop-ui="data-table-body">
                    {local.rows.length > 0 ? (
                        local.rows.map((row) => (
                            <TableRow
                                data-clickable={row.onClick ? "" : undefined}
                                data-happy-desktop-ui="data-table-row"
                                data-row-id={row.id}
                                data-state={row.selected ? "selected" : undefined}
                                key={row.id}
                                onClick={() => row.onClick?.()}
                            >
                                {local.selectable ? (
                                    <TableCell>
                                        <Checkbox
                                            aria-label={local.selectLabel ?? "Select row"}
                                            checked={row.selected ?? false}
                                            data-happy-desktop-ui="data-table-select-row"
                                            onCheckedChange={(checked) =>
                                                local.onToggleRow?.(row.id, checked)
                                            }
                                            // A press on the box never reaches the row's own click.
                                            onClick={(event) => event.stopPropagation()}
                                        />
                                    </TableCell>
                                ) : null}
                                {local.columns.map((column) => (
                                    <TableCell
                                        data-align={column.align ?? "start"}
                                        data-column-id={column.id}
                                        data-happy-desktop-ui="data-table-cell"
                                        key={column.id}
                                    >
                                        {aligned(column.align, row.cells[column.id])}
                                    </TableCell>
                                ))}
                                {local.rowActions ? (
                                    <TableCell data-happy-desktop-ui="data-table-actions">
                                        <div className="flex items-center justify-end gap-1">
                                            {local.rowActions(row)}
                                        </div>
                                    </TableCell>
                                ) : null}
                            </TableRow>
                        ))
                    ) : (
                        <TableRow>
                            <TableCell
                                colSpan={columnCount()}
                                data-happy-desktop-ui="data-table-empty"
                            >
                                {aligned("center", local.empty)}
                            </TableCell>
                        </TableRow>
                    )}
                </TableBody>
            </Table>
        </div>
    );
}
