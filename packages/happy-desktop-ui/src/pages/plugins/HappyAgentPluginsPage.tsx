import type { CSSProperties, ReactNode } from "react";
import { CircleAlertIcon } from "lucide-react";
import type {
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginsSnapshot,
} from "happy-desktop-state";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import { Button } from "../../components/ui/button";
import { FieldDescription, FieldError } from "../../components/ui/field";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "../../components/ui/item";
import { Spinner } from "../../components/ui/spinner";
import { EmptyState } from "../../EmptyState";
import { cn } from "../../lib/utils";
import { ScrollArea } from "../../Scrollbar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import {
    PluginInstallationStatus,
    PluginMark,
    pluginInstallationTitle,
    usePluginAct,
} from "./pluginPresentation";

export interface HappyAgentPluginsPageProps {
    /** The plugins as their store holds them. */
    plugins: HappyAgentPluginsSnapshot;
    onPluginOpen: (pluginId: string) => void;
    /** Installs one plugin; rejects with the reason to show. */
    onPluginInstall: (pluginId: string) => Promise<unknown>;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentPluginsPage — what the team has installed, then every plugin the
 * server offers. A row opens the plugin; a manager installs one from its row.
 *
 * Read down the content column under the shared header band, as the
 * artifacts catalog is: each section a heading over an ItemGroup of stock
 * Items.
 */
export function HappyAgentPluginsPage(props: HappyAgentPluginsPageProps) {
    const snapshot = props.plugins;
    const installedCount = snapshot.installations.length;
    return (
        <div
            className={cn(
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            )}
            data-happy-desktop-ui="happy-agent-plugins"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-agent-plugins__header px-(--happy-content-inline)"
                subtitle={
                    snapshot.loading
                        ? "Loading…"
                        : `${String(snapshot.plugins.length)} available · ${String(installedCount)} installed`
                }
                title="Plugins"
            />
            <PluginsColumn>
                {snapshot.error ? (
                    <Alert variant="destructive">
                        <CircleAlertIcon />
                        <AlertTitle>Plugins may be out of date</AlertTitle>
                        <AlertDescription>{snapshot.error.message}</AlertDescription>
                    </Alert>
                ) : null}
                {snapshot.loading || snapshot.plugins.length + installedCount === 0 ? (
                    <EmptyState
                        description={
                            snapshot.loading
                                ? "Reading the plugins this server offers."
                                : "This server offers no plugins yet."
                        }
                        icon={snapshot.loading ? "clock" : "plugin"}
                        size="panel"
                        title={snapshot.loading ? "Loading plugins…" : "No plugins"}
                    />
                ) : (
                    <>
                        <PluginsSection title="Installed">
                            {installedCount === 0 ? (
                                <PluginsNote>
                                    {snapshot.manage
                                        ? "Nothing installed yet. Install a plugin below to give agents its tools."
                                        : "Nothing installed yet."}
                                </PluginsNote>
                            ) : (
                                <ItemGroup>
                                    {snapshot.installations.map((installation) => (
                                        <InstallationRow
                                            installation={installation}
                                            key={installation.id}
                                            onOpen={props.onPluginOpen}
                                        />
                                    ))}
                                </ItemGroup>
                            )}
                        </PluginsSection>
                        <PluginsSection title="Available">
                            {snapshot.manage ? null : (
                                <PluginsNote>
                                    Only people who manage plugins can install them.
                                </PluginsNote>
                            )}
                            <ItemGroup>
                                {snapshot.plugins.map((plugin) => (
                                    <PluginRow
                                        installed={snapshot.installations.some(
                                            (installation) => installation.pluginId === plugin.id,
                                        )}
                                        key={plugin.id}
                                        manage={snapshot.manage}
                                        onInstall={props.onPluginInstall}
                                        onOpen={props.onPluginOpen}
                                        plugin={plugin}
                                    />
                                ))}
                            </ItemGroup>
                        </PluginsSection>
                    </>
                )}
            </PluginsColumn>
        </div>
    );
}

/** The scrolled content column the plugin pages are read down. */
export function PluginsColumn(props: { children: ReactNode }) {
    return (
        <ScrollArea
            className="min-h-0 w-full flex-auto"
            viewportClassName="flex flex-col overflow-y-auto"
        >
            <div className="box-border flex w-full max-w-(--happy-content-measure) flex-[1_0_auto] flex-col gap-6 self-center px-(--happy-content-gutter) pt-1 pb-12">
                {props.children}
            </div>
        </ScrollArea>
    );
}

/** A titled run of a plugin page, its heading on the rows' text edge. */
export function PluginsSection(props: { title: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-2">
            <h2 className="px-3 text-xs leading-normal font-medium text-muted-foreground">
                {props.title}
            </h2>
            {props.children}
        </section>
    );
}

/** A quiet line on a plugin page, on the rows' text edge. */
export function PluginsNote(props: { children: ReactNode; tone?: "error" }) {
    if (props.tone === "error") {
        return (
            <div className="px-3">
                <FieldError>{props.children}</FieldError>
            </div>
        );
    }
    return (
        <div className="px-3">
            <FieldDescription>{props.children}</FieldDescription>
        </div>
    );
}

/**
 * The list item a plugin row stands in: it carries the row's hover fill, since
 * a stock Item drawn as a button has none of its own (shadcn gives an Item a
 * hover only when it is a link), and holds the row's action beside it.
 */
function PluginListItem(props: { children: ReactNode }) {
    return (
        <div
            className="flex min-w-0 items-center gap-2 rounded-lg pr-3 hover:bg-muted/50"
            role="listitem"
        >
            {props.children}
        </div>
    );
}

function InstallationRow(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly onOpen: (pluginId: string) => void;
}) {
    const installation = props.installation;
    return (
        <PluginListItem>
            <Item
                className="flex-1"
                data-happy-desktop-ui="happy-agent-plugin-row"
                onClick={(event) => {
                    event.preventDefault();
                    props.onOpen(installation.pluginId);
                }}
                render={(anchorProps) => (
                    <a {...anchorProps} href={`#plugin-${installation.pluginId}`}>
                        {anchorProps.children}
                    </a>
                )}
                size="sm"
            >
                <PluginMark image={installation.image} size="row" />
                <ItemContent className="min-w-0">
                    <ItemTitle className="max-w-full">
                        <span className="min-w-0 truncate">
                            {pluginInstallationTitle(installation)}
                        </span>
                    </ItemTitle>
                </ItemContent>
                <ItemContent className="flex-none">
                    <PluginInstallationStatus installation={installation} />
                </ItemContent>
            </Item>
        </PluginListItem>
    );
}

function PluginRow(props: {
    readonly plugin: HappyAgentPlugin;
    readonly installed: boolean;
    readonly manage: boolean;
    readonly onOpen: (pluginId: string) => void;
    readonly onInstall: (pluginId: string) => Promise<unknown>;
}) {
    const plugin = props.plugin;
    const install = usePluginAct();
    return (
        <PluginListItem>
            <Item
                className="flex-1"
                data-happy-desktop-ui="happy-agent-plugin-row"
                onClick={(event) => {
                    event.preventDefault();
                    props.onOpen(plugin.id);
                }}
                render={(anchorProps) => (
                    <a {...anchorProps} href={`#plugin-${plugin.id}`}>
                        {anchorProps.children}
                    </a>
                )}
                size="sm"
            >
                <PluginMark image={plugin.image} size="row" />
                <ItemContent className="min-w-0">
                    <ItemTitle className="max-w-full">
                        <span className="min-w-0 truncate">{plugin.name}</span>
                    </ItemTitle>
                    <ItemDescription>
                        <span className={cn("block truncate", install.error && "text-destructive")}>
                            {plugin.catalog === "cluster" ? "Your cluster · " : null}
                            {install.error ??
                                plugin.installRefusal ??
                                (plugin.description || `Version ${plugin.version}`)}
                        </span>
                    </ItemDescription>
                </ItemContent>
            </Item>
            {props.manage && (plugin.multiInstance || !props.installed) ? (
                <Button
                    disabled={plugin.installRefusal !== null || install.pending}
                    onClick={() => void install.run(() => props.onInstall(plugin.id))}
                    size="sm"
                    {...(plugin.installRefusal === null ? {} : { title: plugin.installRefusal })}
                    variant={props.installed ? "ghost" : "outline"}
                >
                    {install.pending ? <Spinner data-icon="inline-start" /> : null}
                    {props.installed ? "Install again" : "Install"}
                </Button>
            ) : null}
        </PluginListItem>
    );
}
