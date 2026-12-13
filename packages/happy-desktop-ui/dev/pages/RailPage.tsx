import { useState } from "react";
import { Avatar } from "../../src/Avatar";
import { Rail, type RailItem } from "../../src/Rail";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-008";
const items: RailItem[] = [
    { badge: 12, icon: "inbox", id: "inbox", label: "Inbox" },
    { icon: "chat", id: "chat", label: "Chat", unread: true },
    { icon: "spark", id: "agents", label: "Agents", unread: true },
    { icon: "tasks", id: "tasks", label: "Tasks" },
    { icon: "files", id: "files", label: "Files" },
];
const row: Record<string, string> = {
    display: "flex",
    gap: "32px",
    alignItems: "flex-start",
};
export function RailPage() {
    const [activeId, setActiveId] = useState("inbox");
    const [appearance, setAppearance] = useState<"dark" | "light">("light");
    return (
        <ComponentPage
            number={componentNumber}
            summary="The 64px feature rail, composed as sidebar-09's icon sidebar: a stock Sidebar (collapsible none) with the brand in its SidebarHeader, one SidebarMenu of icon SidebarMenuButtons named by their tooltips, counts as SidebarMenuBadge, and the create action and profile in its SidebarFooter."
            title="Rail"
        >
            <Specimen
                detail="64px stock Sidebar · SidebarHeader, SidebarContent, SidebarFooter"
                label="Rail — full geometry"
                number="01"
                stage="chrome"
            >
                <div style={row}>
                    <div style={{ height: "560px" }}>
                        <Rail
                            activeItemId={activeId}
                            footer={<Avatar initials="SK" online size="sm" tone="mint" />}
                            footerLabel="Open profile"
                            items={items}
                            onFooterSelect={() => setActiveId("profile")}
                            onItemSelect={setActiveId}
                            primaryAction={{ icon: "plus", label: "Create", onSelect: () => {} }}
                        />
                    </div>
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "12px",
                            paddingTop: "8px",
                        }}
                    >
                        <DimensionRule label="64 px wide" />
                        <DimensionRule label="brand 32 × 32 in the SidebarHeader" />
                        <DimensionRule label="SidebarMenuButton · label in its tooltip" />
                        <DimensionRule label="count as SidebarMenuBadge beside the icon" />
                        <DimensionRule label="create action and profile in the SidebarFooter" />
                    </div>
                </div>
            </Specimen>

            <Specimen
                detail="isActive marks the open destination · counts and unread marks are SidebarMenuBadges"
                label="Item states"
                number="02"
                stage="chrome"
            >
                <div style={row}>
                    <div style={{ height: "252px" }}>
                        <Rail
                            activeItemId="chat"
                            items={items.slice(0, 4)}
                            onItemSelect={() => {}}
                        />
                    </div>
                    <div style={{ height: "252px" }}>
                        <Rail
                            activeItemId="inbox"
                            items={items.slice(0, 4)}
                            onItemSelect={() => {}}
                        />
                    </div>
                    <div
                        style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "12px",
                            paddingTop: "8px",
                        }}
                    >
                        <DimensionRule label="active = selected fill · aria-current" />
                        <DimensionRule label="badge = SidebarMenuBadge beside the icon" />
                    </div>
                </div>
            </Specimen>

            <Specimen
                detail="custom brand content replaces the default mark · footer slot holds the profile avatar"
                label="Slots"
                number="03"
                stage="chrome"
            >
                <div style={row}>
                    <div style={{ height: "320px" }}>
                        <Rail
                            activeItemId="agents"
                            brand={<Avatar initials="AC" size="md" tone="ocean" type="agent" />}
                            footer={<Avatar initials="MJ" online size="sm" tone="rose" />}
                            items={items.slice(0, 3)}
                            onItemSelect={() => {}}
                        />
                    </div>
                    <div style={{ height: "320px" }}>
                        <Rail
                            activeItemId="tasks"
                            items={items.slice(2, 5)}
                            onItemSelect={() => {}}
                        />
                    </div>
                </div>
            </Specimen>

            <Specimen
                detail="moon/sun SidebarMenuButton in the footer · switches the shared token scope"
                label="Appearance override"
                number="04"
                stage="chrome"
            >
                <ThemeScope mode={appearance}>
                    <div style={{ height: "300px" }}>
                        <Rail
                            activeItemId="chat"
                            appearance={appearance}
                            items={items.slice(0, 3)}
                            onAppearanceToggle={() =>
                                setAppearance((current) => (current === "dark" ? "light" : "dark"))
                            }
                            onItemSelect={setActiveId}
                        />
                    </div>
                </ThemeScope>
            </Specimen>
        </ComponentPage>
    );
}
