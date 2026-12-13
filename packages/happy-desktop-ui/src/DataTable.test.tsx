import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import "./theme.css";
import "./styles.css";
import { Button } from "./Button";
import { DataTable, type DataTableColumn, type DataTableRow } from "./DataTable";
import { createRenderer } from "./testing";

const columns: DataTableColumn[] = [
    { id: "name", header: "Name", width: 240 },
    { id: "email", header: "Email", width: 220 },
    { id: "role", header: "Role", width: 120 },
    { id: "seats", header: "Seats", align: "end", width: 96 },
    { id: "active", header: "Last active", align: "end", width: 140 },
];
const ROOT_WIDTH = 958;

const people = [
    {
        id: "ada",
        name: "Ada Lovelace",
        email: "ada@relay.dev",
        role: "Owner",
        seats: "12",
        active: "2m ago",
        selected: true,
    },
    {
        id: "grace",
        name: "Grace Hopper",
        email: "grace@relay.dev",
        role: "Admin",
        seats: "8",
        active: "1h ago",
        selected: false,
    },
    {
        id: "alan",
        name: "Alan Turing",
        email: "alan@relay.dev",
        role: "Member",
        seats: "3",
        active: "yesterday",
        selected: false,
    },
] as const;

const rows: DataTableRow[] = people.map((person) => ({
    id: person.id,
    selected: person.selected,
    cells: {
        name: person.name,
        email: person.email,
        role: person.role,
        seats: person.seats,
        active: person.active,
    },
}));

const rowActions = () => (
    <>
        <Button aria-label="Edit" icon="edit" iconOnly size="small" variant="ghost" />
        <Button aria-label="More" icon="more" iconOnly size="small" variant="ghost" />
    </>
);

it("lays out the stock Table with its columns, alignment, selection, and row actions", async () => {
    const toggled: Array<[string, boolean]> = [];
    const all: boolean[] = [];
    const clicked: string[] = [];
    const view = createRenderer();
    view.render(
        () => (
            <DataTable
                columns={columns}
                onToggleAll={(checked) => all.push(checked)}
                onToggleRow={(id, checked) => toggled.push([id, checked])}
                rowActions={rowActions}
                rows={rows.map((row) => ({ ...row, onClick: () => clicked.push(row.id) }))}
                selectable
                style={{ width: `${ROOT_WIDTH}px` }}
            />
        ),
        { width: ROOT_WIDTH + 48, height: 260, padding: 24 },
    );
    await view.ready();

    const root = view.$('[data-happy-desktop-ui="data-table"]');
    expect(root.bounds().width, "root border-box width").toBe(ROOT_WIDTH);
    expect(root.element.querySelector('[data-slot="table"]')).not.toBeNull();

    // Headers: the columns in order, each a column header, with their widths.
    const headers = [
        ...root.element.querySelectorAll<HTMLElement>(
            '[data-happy-desktop-ui="data-table-header"]',
        ),
    ];
    expect(headers.map((header) => header.textContent)).toEqual(
        columns.map((column) => column.header),
    );
    expect(headers.every((header) => header.getAttribute("scope") === "col")).toBe(true);
    expect(headers[0]!.getBoundingClientRect().width).toBe(240);
    // End-aligned columns end their words at the cell's end.
    const seatsCell = view.$(
        '[data-happy-desktop-ui="data-table-body"] [data-row-id="ada"] [data-column-id="seats"]',
    ).element;
    const seatsWords = document.createRange();
    seatsWords.selectNodeContents(seatsCell);
    const nameCell = view.$(
        '[data-happy-desktop-ui="data-table-body"] [data-row-id="ada"] [data-column-id="name"]',
    ).element;
    const nameWords = document.createRange();
    nameWords.selectNodeContents(nameCell);
    expect(
        seatsCell.getBoundingClientRect().right - seatsWords.getBoundingClientRect().right,
    ).toBeLessThan(
        nameCell.getBoundingClientRect().right - nameWords.getBoundingClientRect().right,
    );
    expect(seatsCell.getAttribute("data-align")).toBe("end");

    // Selection: the selected row says so, its box is checked, and select-all
    // is mixed while only some rows are.
    const rowOf = (id: string) => view.$(`[data-row-id="${id}"]`).element;
    expect(rowOf("ada").getAttribute("data-state")).toBe("selected");
    expect(rowOf("grace").getAttribute("data-state")).toBeNull();
    const rowBox = (id: string) =>
        rowOf(id).querySelector<HTMLElement>('[data-happy-desktop-ui="data-table-select-row"]')!;
    expect(rowBox("ada").getAttribute("aria-checked")).toBe("true");
    expect(rowBox("grace").getAttribute("aria-checked")).toBe("false");
    const selectAll = view.$('[data-happy-desktop-ui="data-table-select-all"]').element;
    expect(selectAll.getAttribute("aria-checked")).toBe("mixed");
    expect(selectAll.getAttribute("aria-label")).toBe("Select all rows");

    // Toggling a row's box reports it without opening the row; a press on the
    // row opens it; select-all reports for every row.
    await userEvent.click(rowBox("grace"));
    expect(toggled).toEqual([["grace", true]]);
    expect(clicked).toEqual([]);
    await userEvent.click(rowOf("alan").querySelector('[data-column-id="email"]')!);
    expect(clicked).toEqual(["alan"]);
    await userEvent.click(selectAll);
    expect(all).toEqual([true]);

    // Row actions sit in the row's last cell, at its end.
    const actions = rowOf("ada").querySelector<HTMLElement>(
        '[data-happy-desktop-ui="data-table-actions"]',
    )!;
    expect(rowOf("ada").lastElementChild).toBe(actions);
    expect(actions.querySelectorAll("button")).toHaveLength(2);
    expect(view.$('[data-happy-desktop-ui="data-table-actions-header"]').element.textContent).toBe(
        "Actions",
    );

    await view.screenshot("DataTable.test");
}, 120_000);

it("keeps a wide cell reachable by scrolling the table, and fills the empty slot", async () => {
    const view = createRenderer();
    view.render(
        () => (
            <DataTable
                columns={[
                    { id: "path", header: "Repository", width: 200 },
                    { id: "branch", header: "Branch", width: 120 },
                ]}
                data-testid="wide"
                rows={[
                    {
                        id: "repo",
                        cells: {
                            path: "relay-workspace/services/collaboration-server",
                            branch: "feature/expanded-server-api",
                        },
                    },
                ]}
                style={{ width: "322px" }}
            />
        ),
        { width: 370, height: 130, padding: 24 },
    );
    view.render(
        () => (
            <DataTable
                columns={[
                    { id: "name", header: "Name", width: 260 },
                    { id: "role", header: "Role", width: 120 },
                ]}
                empty={<span>No members match this filter.</span>}
                rows={[]}
                style={{ width: "382px" }}
            />
        ),
        { width: 430, height: 140, padding: 24 },
    );
    await view.ready();

    // The frame keeps its width; the stock Table's container scrolls the rest.
    const wide = view.$('[data-testid="wide"]');
    expect(wide.bounds().width).toBe(322);
    const container = wide.element.querySelector<HTMLElement>('[data-slot="table-container"]')!;
    expect(container.scrollWidth).toBeGreaterThan(container.clientWidth);
    expect(getComputedStyle(container).overflowX).toBe("auto");

    // Empty slot: a single full-span cell carrying the provided content.
    const empty = view.$('[data-happy-desktop-ui="data-table-empty"]');
    expect((empty.element as HTMLTableCellElement).colSpan, "empty spans every column").toBe(2);
    expect(empty.element.textContent, "empty content").toBe("No members match this filter.");

    await view.screenshot("DataTable.variants.test");
}, 120_000);
