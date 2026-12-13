import type { CSSProperties } from "react";
import { CircleAlertIcon } from "lucide-react";
import type {
    HappyAgentArtifactCatalogSnapshot,
    HappyAgentArtifactId,
    HappyAgentArtifactScope,
} from "happy-desktop-state";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import { ItemGroup } from "../../components/ui/item";
import { Spinner } from "../../components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { EmptyState } from "../../EmptyState";
import { cn } from "../../lib/utils";
import { ScrollArea } from "../../Scrollbar";
import type { HappyAgentArtifactLabels } from "./artifactPresentation";
import { HappyAgentArtifactRow } from "./HappyAgentArtifactRow";

export interface HappyAgentArtifactsPanelProps {
    /** The list beside the chat as its store holds it, with the chat it is narrowed to. */
    catalog: HappyAgentArtifactCatalogSnapshot;
    labels: HappyAgentArtifactLabels;
    onScopeChange: (scope: HappyAgentArtifactScope) => void;
    /** Reads the next page of older artifacts. */
    onLoadMore: () => void;
    onArtifactOpen: (artifactId: HappyAgentArtifactId) => void;
    /** The artifact open in the viewer, marked where it appears in this list. */
    selectedId?: HappyAgentArtifactId;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentArtifactsPanel — what has been published beside the open chat, in
 * the side panel's narrow column.
 *
 * The list reaches as far as the reader chooses: the chat itself, the project
 * or workspace it works in, or the whole catalog. The narrower reaches are
 * offered only when the chat has them — a bot is its own place, so it offers
 * no second one — and nothing beside no chat is narrowed at all. The reach is
 * a stock Tabs list across the column; the rows are the catalog's, compact.
 */
export function HappyAgentArtifactsPanel(props: HappyAgentArtifactsPanelProps) {
    const catalog = props.catalog;
    const context = catalog.context;
    const placeName = context?.place?.kind === "workspace" ? "workspace" : "project";
    const segments: { readonly value: HappyAgentArtifactScope; readonly label: string }[] = context
        ? [
              { value: "chat", label: "This chat" },
              ...(context.place
                  ? [
                        {
                            value: "place" as const,
                            label: placeName === "workspace" ? "Workspace" : "Project",
                        },
                    ]
                  : []),
              { value: "all", label: "All" },
          ]
        : [];
    // A place this chat does not have reads as the chat itself, which is what
    // the store narrows to in that case too.
    const scope: HappyAgentArtifactScope =
        catalog.scope === "place" && !context?.place ? "chat" : catalog.scope;
    const reach = context === undefined ? "all" : scope;
    const count = catalog.artifacts.length;
    return (
        <div
            className={cn(
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            )}
            data-happy-desktop-ui="happy-agent-artifacts-panel"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {segments.length > 0 ? (
                <div
                    className="flex flex-none px-3 py-2"
                    data-happy-desktop-ui="happy-agent-artifacts-panel-scope"
                >
                    <Tabs
                        className="w-full"
                        onValueChange={(value) => {
                            if (value !== scope)
                                props.onScopeChange(value as HappyAgentArtifactScope);
                        }}
                        value={scope}
                    >
                        <TabsList aria-label="Show artifacts from" className="w-full">
                            {segments.map((segment) => (
                                <TabsTrigger key={segment.value} value={segment.value}>
                                    {segment.label}
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </Tabs>
                </div>
            ) : null}
            <ScrollArea
                className="min-h-0 w-full flex-auto"
                data-happy-desktop-ui="happy-agent-artifacts-panel-scroll"
                viewportClassName="flex flex-col overflow-y-auto"
            >
                <div className="box-border flex w-full flex-[1_0_auto] flex-col gap-2 px-2 pt-1 pb-6">
                    {catalog.error ? (
                        <Alert variant="destructive">
                            <CircleAlertIcon />
                            <AlertTitle>May be out of date</AlertTitle>
                            <AlertDescription>{catalog.error.message}</AlertDescription>
                        </Alert>
                    ) : null}
                    {count === 0 ? (
                        <EmptyState
                            animation={catalog.loading ? undefined : "tickets"}
                            description={
                                catalog.loading
                                    ? undefined
                                    : reach === "chat"
                                      ? "Finished work this chat publishes appears here."
                                      : reach === "place"
                                        ? `Finished work published in this ${placeName} appears here.`
                                        : "Finished work any agent publishes appears here."
                            }
                            icon={catalog.loading ? "clock" : "package"}
                            size="panel"
                            title={catalog.loading ? "Loading artifacts…" : "No artifacts yet"}
                        />
                    ) : (
                        <ItemGroup data-happy-desktop-ui="happy-agent-artifacts-panel-list">
                            {catalog.artifacts.map((artifact) => (
                                <HappyAgentArtifactRow
                                    artifact={artifact}
                                    density="panel"
                                    key={artifact.id}
                                    labels={props.labels}
                                    onOpen={props.onArtifactOpen}
                                    selected={artifact.id === props.selectedId}
                                />
                            ))}
                        </ItemGroup>
                    )}
                    {catalog.hasMore ? (
                        <Button
                            className="self-center"
                            disabled={catalog.loadingMore}
                            onClick={props.onLoadMore}
                            size="sm"
                            variant="ghost"
                        >
                            {catalog.loadingMore ? <Spinner data-icon="inline-start" /> : null}
                            Show older
                        </Button>
                    ) : null}
                </div>
            </ScrollArea>
        </div>
    );
}
