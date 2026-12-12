import { ChevronLeftIcon } from "lucide-react";
import type { ReactNode } from "react";
import { APP_SHELL_SIDEBAR_DEFAULT_WIDTH, AppShell } from "../../AppShell";
import { Box } from "../../Box";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { FieldDescription, FieldGroup, FieldLegend, FieldSet } from "../../components/ui/field";
import type { IconName } from "../../Icon";
import { PanelHeader } from "../../PanelHeader";
import { ScrollArea } from "../../Scrollbar";
import { Sidebar, type SidebarSection } from "../../Sidebar";

export interface HappyAgentSettingsCategory {
    readonly id: string;
    readonly label: string;
    readonly icon: IconName;
    /**
     * The heading of the block this category is listed in. Consecutive
     * categories with the same group share one block; absent lists the category
     * in an unheaded block, as the window's first, everyday categories are.
     */
    readonly group?: string;
}

export type HappyAgentSettingsShellProps = {
    activeCategoryId: string;
    categories: readonly HappyAgentSettingsCategory[];
    children: ReactNode;
    /** The open category's own subtitle, shown under its title. */
    description?: string;
    onCategorySelect: (id: string) => void;
    /** Leaves settings and returns to the workspace. */
    onClose: () => void;
    /**
     * Present on a page opened from inside the category: the band above the
     * page carries a control back to the category.
     */
    onBack?: () => void;
    title: string;
    /** Native macOS window chrome, matching the workspace shell it replaces. */
    windowControls?: boolean;
    windowFullScreen?: boolean;
    windowTrafficLights?: boolean;
    /** A connection rail holds the window's left edge; see `AppShell`. */
    connectionRail?: boolean;
    /** The workspace sidebar's width, so opening Settings does not move the column. */
    sidebarWidth?: number;
};

/** The column's first row, which leaves settings; no category may take this id. */
const BACK_TO_APP_ID = "happy-agent-settings:back-to-app";

/**
 * The local workspace's settings window: a permanent category column beside one
 * category's page.
 *
 * The column is not the workspace sidebar and does not collapse — settings is a
 * two-pane place with nothing to gain from hiding half of it. Its first row is
 * the way back out, a row like the categories under it, so the column reads as
 * one list of places. The page leads with the category's title and subtitle on
 * the content column, above its sections, and the band above it is left to the
 * window's drag lane and, on a page inside a category, the way back to it.
 */
export function HappyAgentSettingsShell(props: HappyAgentSettingsShellProps) {
    return (
        <AppShell
            windowControls={props.windowControls}
            windowFullScreen={props.windowFullScreen}
            windowTrafficLights={props.windowTrafficLights}
            connectionRail={props.connectionRail}
            sidebarDefaultWidth={props.sidebarWidth ?? APP_SHELL_SIDEBAR_DEFAULT_WIDTH}
            sidebar={
                <Sidebar
                    activeItemId={props.activeCategoryId}
                    className="happy-agent-settings__nav"
                    onItemSelect={(id) =>
                        id === BACK_TO_APP_ID ? props.onClose() : props.onCategorySelect(id)
                    }
                    sections={[
                        {
                            id: "back-to-app",
                            items: [
                                {
                                    icon: "chevron-left",
                                    id: BACK_TO_APP_ID,
                                    kind: "view",
                                    label: "Back to app",
                                },
                            ],
                        },
                        ...categorySections(props.categories),
                    ]}
                />
            }
        >
            <PanelHeader className="happy-agent-settings__header bg-background px-(--happy-content-inline)">
                {props.onBack ? (
                    <Button
                        data-happy-desktop-ui="happy-agent-settings-back"
                        onClick={props.onBack}
                        size="sm"
                        variant="ghost"
                    >
                        <ChevronLeftIcon data-icon="inline-start" />
                        {categoryLabel(props)}
                    </Button>
                ) : null}
            </PanelHeader>
            <ScrollArea
                className="happy-agent-settings__body w-full flex-1 bg-background"
                data-happy-desktop-ui="happy-agent-settings-body"
                viewportClassName="happy-agent-settings__body-viewport flex flex-col overflow-y-auto"
            >
                <Box className="happy-agent-settings__content mx-auto flex w-full max-w-(--happy-content-measure) flex-[1_0_auto] flex-col gap-8 px-(--happy-content-gutter) pt-2 pb-16">
                    <Box className="happy-agent-settings__heading flex flex-col gap-1">
                        <h1
                            className="happy-agent-settings__heading-title m-0 font-sans text-2xl font-medium text-foreground"
                            data-happy-desktop-ui="happy-agent-settings-heading-title"
                        >
                            {props.title}
                        </h1>
                        {props.description ? (
                            <p
                                className="happy-agent-settings__heading-description m-0 font-sans text-sm text-muted-foreground"
                                data-happy-desktop-ui="happy-agent-settings-heading-description"
                            >
                                {props.description}
                            </p>
                        ) : null}
                    </Box>
                    {props.children}
                </Box>
            </ScrollArea>
        </AppShell>
    );
}

/**
 * The column's blocks: each run of consecutive categories that share a group
 * becomes one section under that group's heading, in the order given.
 */
function categorySections(categories: readonly HappyAgentSettingsCategory[]): SidebarSection[] {
    const sections: SidebarSection[] = [];
    for (const category of categories) {
        const item = {
            icon: category.icon,
            id: category.id,
            kind: "view" as const,
            label: category.label,
        };
        const last = sections.at(-1);
        if (last !== undefined && last.label === category.group) last.items.push(item);
        else
            sections.push({
                // Named by its group, so filtering categories never renames a
                // block; a group listed apart twice numbers its second block.
                id: `categories:${category.group ?? ""}:${String(
                    sections.filter((section) => section.label === category.group).length,
                )}`,
                items: [item],
                ...(category.group === undefined ? {} : { label: category.group }),
            });
    }
    return sections;
}

function categoryLabel(props: HappyAgentSettingsShellProps): string {
    return (
        props.categories.find((category) => category.id === props.activeCategoryId)?.label ??
        "Settings"
    );
}

export interface HappyAgentSettingsSectionProps {
    children: ReactNode;
    description?: string;
    /**
     * `form` puts the children, settings rows, in one stock Card. `cards`
     * stacks free-standing blocks under the heading instead: notices, editors,
     * and `HappyAgentSettingsGroup`s the section composes itself.
     */
    rows?: "form" | "cards";
    /**
     * Omitted when the category's own header already names the block — the
     * first section of a one-subject category would otherwise repeat the title
     * printed directly above it.
     */
    title?: string;
}

/**
 * One block of settings on a category page: a stock FieldSet whose FieldLegend
 * and FieldDescription stand above it (Field docs, "Fieldset"), then either a
 * Card of rows (`form`) or the section's own free-standing blocks (`cards`).
 * Every section draws its heading the same way, outside any card.
 */
export function HappyAgentSettingsSection(props: HappyAgentSettingsSectionProps) {
    return (
        // min-w-0: a <fieldset> is at least its content's min-content wide, so
        // without it a wide toolbar inside (the instructions file header) pushes
        // the section past the page column instead of letting its text truncate.
        <FieldSet className="min-w-0" data-happy-desktop-ui="happy-agent-settings-section">
            {props.title === undefined ? null : (
                <FieldLegend data-happy-desktop-ui="happy-agent-settings-section-title">
                    {props.title}
                </FieldLegend>
            )}
            {props.description ? (
                <FieldDescription data-happy-desktop-ui="happy-agent-settings-section-description">
                    {props.description}
                </FieldDescription>
            ) : null}
            {props.rows === "cards" ? (
                props.children
            ) : (
                <HappyAgentSettingsGroup>{props.children}</HappyAgentSettingsGroup>
            )}
        </FieldSet>
    );
}

export interface HappyAgentSettingsGroupProps {
    children: ReactNode;
}

/** Settings rows a section composes itself: a stock Card holding a FieldGroup. */
export function HappyAgentSettingsGroup(props: HappyAgentSettingsGroupProps) {
    return (
        <Card data-happy-desktop-ui="happy-agent-settings-group">
            <CardContent>
                <FieldGroup>{props.children}</FieldGroup>
            </CardContent>
        </Card>
    );
}
