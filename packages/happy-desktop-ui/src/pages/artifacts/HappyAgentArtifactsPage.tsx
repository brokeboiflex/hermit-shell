import { useId, type CSSProperties } from "react";
import { CircleAlertIcon } from "lucide-react";
import {
    HAPPY_AGENT_ARTIFACT_TYPES,
    happyAgentArtifactTypeLabel,
    type HappyAgentArtifactCatalogSnapshot,
    type HappyAgentArtifactId,
    type HappyAgentArtifactSourceKind,
    type HappyAgentArtifactType,
} from "happy-desktop-state";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import { Field, FieldLabel } from "../../components/ui/field";
import { ItemGroup } from "../../components/ui/item";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "../../components/ui/select";
import { Spinner } from "../../components/ui/spinner";
import { Switch } from "../../components/ui/switch";
import { EmptyState } from "../../EmptyState";
import { cn } from "../../lib/utils";
import { ScrollArea } from "../../Scrollbar";
import type {
    HappyAgentArtifactLabels,
    HappyAgentArtifactSourceChoice,
} from "./artifactPresentation";
import { ArtifactHeader } from "./ArtifactHeader";
import { HappyAgentArtifactRow } from "./HappyAgentArtifactRow";

type KnownType = Exclude<HappyAgentArtifactType, "unknown">;

export interface HappyAgentArtifactsPageProps {
    /** The catalog as its store holds it: the list, the filter, and how reading it is going. */
    catalog: HappyAgentArtifactCatalogSnapshot;
    labels: HappyAgentArtifactLabels;
    /** The places the catalog can be narrowed to, in the order they are offered. */
    sources: readonly HappyAgentArtifactSourceChoice[];
    onTypeChange: (type: KnownType | undefined) => void;
    onSourceChange: (
        source: { readonly kind: HappyAgentArtifactSourceKind; readonly id?: string } | undefined,
    ) => void;
    onDeletedShownChange: (shown: boolean) => void;
    /** Reads the next page of older artifacts. */
    onLoadMore: () => void;
    onArtifactOpen: (artifactId: HappyAgentArtifactId) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** The choice that narrows nothing; no artifact type and no source index is spelled this way. */
const ANY = "any";

const TYPE_ITEMS: readonly { readonly value: string; readonly label: string }[] = [
    { value: ANY, label: "Any type" },
    ...HAPPY_AGENT_ARTIFACT_TYPES.map((type) => ({
        value: type,
        label: happyAgentArtifactTypeLabel(type),
    })),
];

/**
 * HappyAgentArtifactsPage — every artifact a Happy Agent's agents and people
 * have published, newest first, narrowed by type, by where it was made, and by
 * whether the deleted ones stay listed.
 *
 * It renders the catalog it is handed and reports each choice upward; the list
 * changes when the owner's store does, which it does on its own as artifacts
 * are made, changed, and deleted.
 *
 * The header, the filters, and the rows below them stand on the content
 * column every page of the main lane shares, so the title, the filters, and
 * each row's highlight share one leading edge.
 */
export function HappyAgentArtifactsPage(props: HappyAgentArtifactsPageProps) {
    const deletedId = useId();
    const catalog = props.catalog;
    const sourceIndex =
        catalog.source === undefined
            ? -1
            : props.sources.findIndex(
                  (choice) =>
                      choice.kind === catalog.source?.kind && choice.id === catalog.source.id,
              );
    const sourceItems = [
        { value: ANY, label: "Anywhere" },
        ...props.sources.map((choice, index) => ({ value: String(index), label: choice.label })),
    ];
    const filtered = catalog.type !== undefined || catalog.source !== undefined;
    const count = catalog.artifacts.length;
    return (
        <div
            className={cn(
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            )}
            data-happy-desktop-ui="happy-agent-artifacts"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-agent-artifacts__header px-(--happy-content-inline)"
                subtitle={
                    catalog.loading
                        ? "Loading…"
                        : `${String(count)}${catalog.hasMore ? "+" : ""} ${count === 1 && !catalog.hasMore ? "artifact" : "artifacts"}`
                }
                title="Artifacts"
            />
            <div
                className="box-border flex w-full flex-none flex-wrap items-center gap-x-3 gap-y-2 px-(--happy-content-inline) pb-3"
                data-happy-desktop-ui="happy-agent-artifacts-filters"
            >
                <Select
                    items={TYPE_ITEMS}
                    onValueChange={(value) => {
                        if (typeof value !== "string" || value === (catalog.type ?? ANY)) return;
                        props.onTypeChange(value === ANY ? undefined : (value as KnownType));
                    }}
                    value={catalog.type ?? ANY}
                >
                    <SelectTrigger
                        aria-label="Type"
                        data-testid="happy-agent-artifacts-type"
                        size="sm"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {TYPE_ITEMS.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                                {item.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Select
                    items={sourceItems}
                    onValueChange={(value) => {
                        const current = sourceIndex === -1 ? ANY : String(sourceIndex);
                        if (typeof value !== "string" || value === current) return;
                        const choice = value === ANY ? undefined : props.sources[Number(value)];
                        props.onSourceChange(
                            choice === undefined
                                ? undefined
                                : {
                                      kind: choice.kind,
                                      ...(choice.id === undefined ? {} : { id: choice.id }),
                                  },
                        );
                    }}
                    value={sourceIndex === -1 ? ANY : String(sourceIndex)}
                >
                    <SelectTrigger
                        aria-label="Made in"
                        data-testid="happy-agent-artifacts-source"
                        size="sm"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {sourceItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                                {item.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Field className="w-fit" orientation="horizontal">
                    <Switch
                        checked={catalog.deletedShown}
                        id={deletedId}
                        onCheckedChange={(checked) => props.onDeletedShownChange(checked)}
                        size="sm"
                    />
                    <FieldLabel htmlFor={deletedId}>Show deleted</FieldLabel>
                </Field>
            </div>
            <ScrollArea
                className="min-h-0 w-full flex-auto"
                data-happy-desktop-ui="happy-agent-artifacts-scroll"
                viewportClassName="flex flex-col overflow-y-auto"
            >
                <div className="box-border flex w-full max-w-(--happy-content-measure) flex-[1_0_auto] flex-col gap-3 self-center px-(--happy-content-gutter) pt-1 pb-12">
                    {catalog.error ? (
                        <Alert variant="destructive">
                            <CircleAlertIcon />
                            <AlertTitle>Artifacts may be out of date</AlertTitle>
                            <AlertDescription>{catalog.error.message}</AlertDescription>
                        </Alert>
                    ) : null}
                    {count === 0 ? (
                        <EmptyState
                            // The tickets belong to the settled absence only:
                            // while the catalog is still being read nothing is
                            // known yet, and a filter that matched nothing is a
                            // miss, which keeps its glyph.
                            animation={catalog.loading || filtered ? undefined : "tickets"}
                            description={
                                catalog.loading
                                    ? "Reading what this Hermit Agent has published."
                                    : filtered
                                      ? "Nothing published matches these filters."
                                      : "When an agent publishes finished work, it is kept here with every version."
                            }
                            icon={catalog.loading ? "clock" : "package"}
                            size="panel"
                            title={
                                catalog.loading
                                    ? "Loading artifacts…"
                                    : filtered
                                      ? "No matching artifacts"
                                      : "No artifacts yet"
                            }
                        />
                    ) : (
                        <ItemGroup data-happy-desktop-ui="happy-agent-artifacts-list">
                            {catalog.artifacts.map((artifact) => (
                                <HappyAgentArtifactRow
                                    artifact={artifact}
                                    density="page"
                                    key={artifact.id}
                                    labels={props.labels}
                                    onOpen={props.onArtifactOpen}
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
                            variant="outline"
                        >
                            {catalog.loadingMore ? <Spinner data-icon="inline-start" /> : null}
                            Show older artifacts
                        </Button>
                    ) : null}
                </div>
            </ScrollArea>
        </div>
    );
}
