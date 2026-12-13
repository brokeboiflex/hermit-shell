import { Badge, CountBadge, KeyCap, ReactionChip, type BadgeVariant } from "../../src/Badge";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { Button } from "../../src/components/ui/button";
import { MenuButton } from "../../src/MenuButton";
import { Sidebar } from "../../src/Sidebar";
import { SearchField } from "../../src/TitleBar";
import { Tooltip } from "../../src/Tooltip";
import { commandShortcut } from "../../src/keyboardShortcut";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-005";
const row: Record<string, string> = {
    alignItems: "center",
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
};
const column: Record<string, string> = {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
};
const variants: Array<{
    label: string;
    variant: BadgeVariant;
}> = [
    { label: "QUEUED", variant: "neutral" },
    { label: "AGENT", variant: "accent" },
    { label: "NEEDS REVIEW", variant: "success" },
    { label: "IN PROGRESS", variant: "warning" },
    { label: "FAILED", variant: "danger" },
    { label: "SYNCED", variant: "info" },
    { label: "CONFIG", variant: "outline" },
];
export function BadgePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Status pills, unread counts, reaction chips, and shortcut key caps on shadcn/ui's stock Badge, Toggle, and Kbd — the small signals that annotate everything else."
            title="Badge family"
        >
            <Specimen
                detail="stock Badge · neutral, success, warning and info are secondary · accent is default · danger is destructive"
                label="Badge — seven variants"
                number="01"
                stage="surface"
            >
                <div style={column}>
                    <div style={row}>
                        {variants.map((entry) => (
                            <Badge
                                key={entry.variant}
                                label={entry.label}
                                variant={entry.variant}
                            />
                        ))}
                    </div>
                    <DimensionRule label="20 px high · 8 px x-pad" />
                </div>
            </Specimen>

            <Specimen
                detail="Optional leading Lucide icon, data-icon inline-start"
                label="Badge — with icon"
                number="02"
                stage="surface"
            >
                <div style={row}>
                    <Badge icon="spark" label="AGENT" variant="accent" />
                    <Badge icon="check-circle" label="COMPLETED" variant="success" />
                    <Badge icon="clock" label="QUEUED" variant="neutral" />
                    <Badge icon="shield" label="APPROVAL" variant="warning" />
                    <Badge icon="branch" label="fix/auth-flake" variant="outline" />
                </div>
            </Specimen>

            <Specimen
                detail="stock Badge · default (accent) and secondary (neutral) tones"
                label="CountBadge"
                number="03"
                stage="chrome"
            >
                <div style={column}>
                    <div style={row}>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((count) => (
                            <CountBadge key={count} count={count} />
                        ))}
                        <CountBadge count={12} />
                        <CountBadge count={128} />
                        <CountBadge count={1234} />
                        <CountBadge count={4} tone="neutral" />
                        <CountBadge count={12} tone="neutral" />
                    </div>
                </div>
            </Specimen>

            <Specimen
                detail="stock outline Toggle at sm · emoji and count · active = pressed"
                label="ReactionChip"
                number="04"
                stage="app"
            >
                <div style={column}>
                    <div style={row}>
                        <ReactionChip count={2} emoji="👍" />
                        <ReactionChip count={3} emoji="🎉" />
                        <ReactionChip count={2} emoji="🚀" />
                        <ReactionChip active count={5} emoji="✅" />
                        <ReactionChip count={12} emoji="👩‍💻" />
                        <ReactionChip count={128} emoji="🇺🇸" />
                    </div>
                </div>
            </Specimen>

            <Specimen
                detail="stock Kbd holding the whole chord · Ctrl+ spelled out off macOS"
                label="KeyCap"
                number="05"
                stage="chrome"
            >
                <div style={row}>
                    <KeyCap keys="⌘K" />
                    <KeyCap keys="⌘1" />
                    <KeyCap keys="⇧⌘P" />
                    <KeyCap keys="⌥⌘K" />
                    <KeyCap keys="⌃K" />
                    <KeyCap keys="ESC" />
                    <KeyCap keys="ENTER" />
                </div>
            </Specimen>

            <Specimen
                detail="The one KeyCap wherever a shortcut is shown: a sidebar row, a menu item, the search field, a tooltip"
                label="KeyCap in every context"
                number="05b"
                stage="surface"
            >
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                        width: "300px",
                    }}
                >
                    <Sidebar
                        activeItemId=""
                        onItemSelect={() => {}}
                        searchRow={{
                            label: "Search",
                            onOpen: () => {},
                            shortcut: commandShortcut("k"),
                        }}
                        onCompose={() => {}}
                        composeLabel="Create"
                        composeShortcut={commandShortcut("n")}
                        sections={[]}
                        style={{ width: 280, height: 140 }}
                    />
                    <MenuButton
                        icon="more"
                        items={[
                            {
                                kind: "item",
                                id: "copy",
                                label: "Copy link",
                                icon: "link",
                                shortcut: commandShortcut("c").caps,
                            },
                            {
                                kind: "item",
                                id: "dup",
                                label: "Duplicate",
                                shortcut: commandShortcut("d", { shift: true }).caps,
                            },
                        ]}
                        label="Open menu"
                        menuWidth={220}
                        onSelect={() => undefined}
                        text="Open menu"
                        variant="secondary"
                    />
                    <SearchField onChange={() => {}} placeholder="Search" value="" />
                    <div style={{ paddingTop: "34px" }}>
                        <Tooltip label="Bold" open shortcut={commandShortcut("b")}>
                            <Button size="icon-sm" variant="outline">
                                B
                            </Button>
                        </Tooltip>
                    </div>
                    <div style={row}>
                        <KeyCap keys={commandShortcut("k", {}, "Control").caps} />
                        <KeyCap keys={commandShortcut("p", { shift: true }, "Control").caps} />
                    </div>
                </div>
            </Specimen>

            <Specimen
                detail="Badges annotating a card header, as composed in the app"
                label="In context"
                number="06"
                stage="surface"
            >
                <div style={{ ...row, gap: "8px" }}>
                    <span
                        style={{
                            color: "var(--foreground)",
                            font: "700 13px var(--font-sans)",
                        }}
                    >
                        Codex finished a run
                    </span>
                    <Badge label="NEEDS REVIEW" variant="success" />
                    <Badge label="fix/auth-flake" variant="outline" />
                    <CountBadge count={3} />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
