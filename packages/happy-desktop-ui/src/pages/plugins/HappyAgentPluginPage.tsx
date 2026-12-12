import { ArrowLeftIcon, CircleAlertIcon, Trash2Icon } from "lucide-react";
import { useState, type CSSProperties } from "react";
import type {
    HappyAgentPlugin,
    HappyAgentPluginAuthMethod,
    HappyAgentPluginInstallation,
    HappyAgentPluginsSnapshot,
} from "happy-desktop-state";
import { Alert, AlertDescription, AlertTitle } from "../../components/ui/alert";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogMedia,
    AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "../../components/ui/card";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemTitle,
} from "../../components/ui/item";
import { Spinner } from "../../components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { EmptyState } from "../../EmptyState";
import { cn } from "../../lib/utils";
import { SecretValueField } from "../../SecretValueField";
import { TextField } from "../../TextField";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { PluginsColumn, PluginsNote, PluginsSection } from "./HappyAgentPluginsPage";
import {
    PluginInstallationStatus,
    PluginMark,
    pluginInstallationTitle,
    usePluginAct,
} from "./pluginPresentation";

/** Why a setup was refused: the overall reason and, by field key, what is wrong with each. */
export interface HappyAgentPluginSetupRefusal {
    readonly message: string;
    readonly fields: ReadonlyMap<string, string>;
}

export interface HappyAgentPluginPageProps {
    pluginId: string;
    plugins: HappyAgentPluginsSnapshot;
    onBack?: () => void;
    /** Installs the plugin; rejects with the reason to show. */
    onInstall: (pluginId: string) => Promise<unknown>;
    onRemove: (installationId: string) => Promise<unknown>;
    /**
     * Signs an installation in with a fields method. Resolves to the refusal
     * when the server refused some fields, so each is shown under its field.
     */
    onConfigure: (
        installationId: string,
        methodId: string,
        values: ReadonlyMap<string, string>,
    ) => Promise<HappyAgentPluginSetupRefusal | undefined>;
    /** Starts an OAuth sign-in in the person's browser. */
    onConnect: (installationId: string, methodId: string) => Promise<unknown>;
    onDisconnect: (installationId: string) => Promise<unknown>;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentPluginPage — one plugin: what it is and the tools it gives agents,
 * then each of the team's installations of it, with the way to set each up.
 *
 * The plugin is an Item (its picture, what it does, Install); each
 * installation a stock Card (card-example "Meeting Notes": title, status in
 * the description, Sign out and Remove as its action); the tools an Item list.
 */
export function HappyAgentPluginPage(props: HappyAgentPluginPageProps) {
    const snapshot = props.plugins;
    const plugin = snapshot.plugins.find((entry) => entry.id === props.pluginId);
    const installations = snapshot.installations.filter(
        (installation) => installation.pluginId === props.pluginId,
    );
    const install = usePluginAct();
    const back = props.onBack ? (
        <Button
            aria-label="Back"
            onClick={props.onBack}
            size="icon-sm"
            title="Back"
            variant="ghost"
        >
            <ArrowLeftIcon />
        </Button>
    ) : undefined;
    const name = plugin?.name ?? installations[0]?.name ?? props.pluginId;
    return (
        <div
            className={cn(
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            )}
            data-happy-desktop-ui="happy-agent-plugin"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-agent-plugins__header"
                {...(back ? { leading: back } : {})}
                {...(plugin ? { subtitle: `Version ${plugin.version}` } : {})}
                title={name}
            />
            <PluginsColumn>
                {snapshot.error ? (
                    <Alert variant="destructive">
                        <CircleAlertIcon />
                        <AlertTitle>Plugins may be out of date</AlertTitle>
                        <AlertDescription>{snapshot.error.message}</AlertDescription>
                    </Alert>
                ) : null}
                {plugin === undefined && installations.length === 0 ? (
                    <EmptyState
                        description={
                            snapshot.loading
                                ? "Reading the plugins this server offers."
                                : "This server does not offer this plugin."
                        }
                        icon={snapshot.loading ? "clock" : "plugin"}
                        size="panel"
                        title={snapshot.loading ? "Loading plugin…" : "Plugin not found"}
                    />
                ) : (
                    <>
                        <Item data-happy-desktop-ui="happy-agent-plugin-summary">
                            <PluginMark
                                image={plugin?.image ?? installations[0]?.image ?? null}
                                size="hero"
                            />
                            <ItemContent className="min-w-0">
                                {/* The whole of what it does, not clamped as an
                                    ItemDescription would be. */}
                                <p className="m-0 text-sm">
                                    {plugin?.description ||
                                        "This server no longer offers this plugin."}
                                </p>
                                {install.error ? (
                                    <p className="m-0 text-sm text-destructive">{install.error}</p>
                                ) : plugin?.installRefusal ? (
                                    <ItemDescription>{plugin.installRefusal}</ItemDescription>
                                ) : null}
                            </ItemContent>
                            {plugin &&
                            snapshot.manage &&
                            (plugin.multiInstance || installations.length === 0) ? (
                                <ItemActions>
                                    <Button
                                        disabled={plugin.installRefusal !== null || install.pending}
                                        onClick={() =>
                                            void install.run(() => props.onInstall(plugin.id))
                                        }
                                        size="sm"
                                        variant={installations.length > 0 ? "outline" : "default"}
                                    >
                                        {install.pending ? (
                                            <Spinner data-icon="inline-start" />
                                        ) : null}
                                        {installations.length > 0 ? "Install again" : "Install"}
                                    </Button>
                                </ItemActions>
                            ) : null}
                        </Item>
                        {installations.length > 0 ? (
                            <PluginsSection title="Installed">
                                <div className="flex flex-col gap-3">
                                    {installations.map((installation) => (
                                        <InstallationCard
                                            installation={installation}
                                            key={installation.id}
                                            manage={snapshot.manage}
                                            onConfigure={props.onConfigure}
                                            onConnect={props.onConnect}
                                            onDisconnect={props.onDisconnect}
                                            onRemove={props.onRemove}
                                            plugin={plugin}
                                        />
                                    ))}
                                </div>
                            </PluginsSection>
                        ) : null}
                        {snapshot.manage ? null : (
                            <PluginsNote>
                                Only people who manage plugins can install and set them up.
                            </PluginsNote>
                        )}
                        {plugin && plugin.tools.length > 0 ? (
                            <PluginsSection title="Tools">
                                <ItemGroup>
                                    {plugin.tools.map((tool) => (
                                        <Item key={tool.name} role="listitem" size="xs">
                                            <ItemContent className="min-w-0">
                                                <ItemTitle>
                                                    <code className="font-mono text-xs">
                                                        {tool.name}
                                                    </code>
                                                </ItemTitle>
                                                <ItemDescription>{tool.summary}</ItemDescription>
                                            </ItemContent>
                                        </Item>
                                    ))}
                                </ItemGroup>
                            </PluginsSection>
                        ) : null}
                    </>
                )}
            </PluginsColumn>
        </div>
    );
}

function InstallationCard(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly plugin: HappyAgentPlugin | undefined;
    /** Whether the reader may sign it in and out and remove it; without, the card only reads. */
    readonly manage: boolean;
    readonly onRemove: HappyAgentPluginPageProps["onRemove"];
    readonly onConfigure: HappyAgentPluginPageProps["onConfigure"];
    readonly onConnect: HappyAgentPluginPageProps["onConnect"];
    readonly onDisconnect: HappyAgentPluginPageProps["onDisconnect"];
}) {
    const installation = props.installation;
    const methods = props.plugin?.authMethods ?? [];
    const [confirming, setConfirming] = useState(false);
    const remove = usePluginAct();
    const disconnect = usePluginAct();
    const signedIn = installation.status === "active" && installation.authMethod !== null;
    const title = pluginInstallationTitle(installation);
    const failed = installation.status === "failed" && installation.error;
    const problem = remove.error ?? disconnect.error;
    const setup = props.manage && installation.available && !signedIn && methods.length > 0;
    return (
        <Card data-happy-desktop-ui="happy-agent-plugin-card" size="sm">
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>
                    <PluginInstallationStatus installation={installation} />
                </CardDescription>
                {props.manage ? (
                    <CardAction className="flex items-center gap-2">
                        {signedIn ? (
                            <Button
                                disabled={!installation.available || disconnect.pending}
                                onClick={() =>
                                    void disconnect.run(() => props.onDisconnect(installation.id))
                                }
                                size="sm"
                                variant="outline"
                            >
                                {disconnect.pending ? <Spinner data-icon="inline-start" /> : null}
                                Sign out
                            </Button>
                        ) : null}
                        <Button
                            disabled={!installation.available || remove.pending}
                            onClick={() => setConfirming(true)}
                            size="sm"
                            variant="outline"
                        >
                            {remove.pending ? <Spinner data-icon="inline-start" /> : null}
                            Remove
                        </Button>
                    </CardAction>
                ) : null}
            </CardHeader>
            {failed || installation.toolPrefix !== null || problem || setup ? (
                <CardContent>
                    <div className="flex flex-col gap-3">
                        {failed ? (
                            <p className="m-0 text-sm text-destructive">{installation.error}</p>
                        ) : null}
                        {installation.toolPrefix === null ? null : (
                            <p className="m-0 text-sm text-muted-foreground">
                                Agents call its tools as{" "}
                                <code className="font-mono text-xs">
                                    {installation.toolPrefix}…
                                </code>
                            </p>
                        )}
                        {problem ? <p className="m-0 text-sm text-destructive">{problem}</p> : null}
                        {setup ? (
                            <HappyAgentPluginSetup
                                installation={installation}
                                methods={methods}
                                onConfigure={props.onConfigure}
                                onConnect={props.onConnect}
                            />
                        ) : null}
                    </div>
                </CardContent>
            ) : null}
            <AlertDialog onOpenChange={setConfirming} open={confirming}>
                <AlertDialogContent size="sm">
                    <AlertDialogHeader>
                        <AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
                            <Trash2Icon />
                        </AlertDialogMedia>
                        <AlertDialogTitle>{`Remove ${title}?`}</AlertDialogTitle>
                        <AlertDialogDescription>
                            Its sign-in and everything it stored are deleted, and agents lose the
                            tools and skills it gave them.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel variant="ghost">Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                setConfirming(false);
                                void remove.run(() => props.onRemove(installation.id));
                            }}
                            variant="destructive"
                        >
                            Remove plugin
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Card>
    );
}

/**
 * One installation's sign-in: a choice of methods when there are several (a
 * stock Tabs list), then the method's fields with each field's refusal under
 * it, or the way to its OAuth sign-in. Onboarding's plugins step shows it too.
 */
export function HappyAgentPluginSetup(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly methods: readonly HappyAgentPluginAuthMethod[];
    readonly onConfigure: HappyAgentPluginPageProps["onConfigure"];
    readonly onConnect: HappyAgentPluginPageProps["onConnect"];
}) {
    const [methodId, setMethodId] = useState(props.methods[0]!.id);
    const method = props.methods.find((entry) => entry.id === methodId) ?? props.methods[0]!;
    const [values, setValues] = useState<ReadonlyMap<string, string>>(new Map());
    const [refusal, setRefusal] = useState<HappyAgentPluginSetupRefusal>();
    const act = usePluginAct();
    const missing =
        method.type === "fields" &&
        method.fields.some((field) => field.required && !(values.get(field.key) ?? "").trim());
    return (
        <div
            className="flex max-w-120 flex-col items-stretch gap-3"
            data-happy-desktop-ui="happy-agent-plugin-setup"
        >
            {props.methods.length > 1 ? (
                <Tabs
                    onValueChange={(value) => {
                        if (typeof value !== "string" || value === method.id) return;
                        setMethodId(value);
                        setRefusal(undefined);
                        act.errorClear();
                    }}
                    value={method.id}
                >
                    <TabsList aria-label="How to sign in">
                        {props.methods.map((entry) => (
                            <TabsTrigger key={entry.id} value={entry.id}>
                                {entry.label}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                </Tabs>
            ) : null}
            {method.type === "fields" ? (
                method.fields.map((field) => {
                    const common = {
                        error: refusal?.fields.get(field.key),
                        fullWidth: true,
                        label: field.label,
                        onValueChange: (value: string) =>
                            setValues((current) => new Map(current).set(field.key, value)),
                        required: field.required,
                        size: "small" as const,
                        value: values.get(field.key) ?? "",
                        ...(field.help ? { hint: field.help } : {}),
                        ...(field.multiline ? { multiline: true, rows: 4 } : {}),
                    };
                    return field.secret ? (
                        <SecretValueField key={field.key} {...common} />
                    ) : (
                        <TextField key={field.key} {...common} />
                    );
                })
            ) : (
                <p className="m-0 text-sm text-muted-foreground">
                    Opens {method.label} in your browser. You come back here once it is done.
                </p>
            )}
            {act.error || (refusal && refusal.fields.size === 0) ? (
                <p className="m-0 text-sm text-destructive">{act.error ?? refusal?.message}</p>
            ) : null}
            <div className="flex justify-start gap-2">
                <Button
                    disabled={missing || act.pending}
                    onClick={() =>
                        void act.run(async () => {
                            if (method.type === "oauth") {
                                await props.onConnect(props.installation.id, method.id);
                                return;
                            }
                            const refused = await props.onConfigure(
                                props.installation.id,
                                method.id,
                                values,
                            );
                            setRefusal(refused);
                            if (!refused) setValues(new Map());
                        })
                    }
                    size="sm"
                >
                    {act.pending ? <Spinner data-icon="inline-start" /> : null}
                    {method.type === "oauth" ? `Continue with ${method.label}` : "Save"}
                </Button>
            </div>
        </div>
    );
}
