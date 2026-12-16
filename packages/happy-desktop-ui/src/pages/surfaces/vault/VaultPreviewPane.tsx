import {
    BotIcon,
    HistoryIcon,
    PinIcon,
    PinOffIcon,
    Trash2Icon,
    TriangleAlertIcon,
    UserIcon,
} from "lucide-react";
import { useId, type ReactNode } from "react";
import {
    happyAgentArtifactReferenceResolve,
    happyAgentVaultNameShown,
    happyAgentVaultPathShown,
    type HappyAgentVaultActivity,
    type HappyAgentVaultContent,
    type HappyAgentVaultItem,
    type HappyAgentVaultItemId,
    type HappyAgentVaultPreview,
    type HappyAgentVaultVersion,
} from "happy-desktop-state";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "../../../components/ui/alert";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card, CardContent, CardHeader } from "../../../components/ui/card";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "../../../components/ui/empty";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldLabel,
    FieldLegend,
    FieldSet,
    FieldTitle,
} from "../../../components/ui/field";
import {
    Item,
    ItemContent,
    ItemDescription,
    ItemGroup,
    ItemMedia,
} from "../../../components/ui/item";
import { RadioGroup, RadioGroupItem } from "../../../components/ui/radio-group";
import { Spinner } from "../../../components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "../../../components/ui/tabs";
import { FilePreview, type FilePreviewContent } from "../../../FilePreview";
import { GenUiArtifact } from "../../../genUi/GenUiArtifact";
import { HtmlPreviewFrame } from "../../../HtmlPreviewFrame";
import type { HtmlPreviewRenderer } from "../../../htmlPreview";
import type { LocalTimeZone } from "../../../localTime";
import { MarkdownDocument, type MarkdownDocumentReferences } from "../../../MarkdownDocument";
import { ScrollArea } from "../../../Scrollbar";
import type { GenUiInlineHost } from "../../artifacts/ArtifactInlineContent";
import { HappyAgentArtifactHtmlFrame } from "../../artifacts/HappyAgentArtifactHtmlFrame";
import {
    VAULT_APP_GLYPH,
    vaultActorName,
    vaultItemFamily,
    vaultSizeText,
    vaultTimeText,
    type VaultNames,
} from "./vaultPresentation";

export interface VaultPreviewPaneProps {
    preview: HappyAgentVaultPreview;
    items: ReadonlyMap<HappyAgentVaultItemId, HappyAgentVaultItem>;
    /** What the vault's root is called: the Surface's own name. */
    rootName: string;
    names: VaultNames;
    now: number;
    zone: LocalTimeZone;
    renderPage?: HtmlPreviewRenderer;
    /** Runs a Gen UI app's controls; without it they are drawn unavailable. */
    genUi?: GenUiInlineHost;
    onPanelChange: (panel: "preview" | "history") => void;
    onVersionSelect: (number: number | undefined) => void;
    onHistoryMoreLoad: () => void;
    onVersionRestore: (number: number) => void;
    onVersionPinnedChange: (number: number, pinned: boolean) => void;
    onTrashRestore: (itemId: HappyAgentVaultItemId) => void;
    onDownload: (itemId: HappyAgentVaultItemId, version?: number) => Promise<void>;
}

/** What FilePreview draws for a plain file's content; an artifact's never reaches it. */
function fileContent(content: HappyAgentVaultContent): FilePreviewContent {
    switch (content.type) {
        case "loading":
            return { type: "loading" };
        case "error":
            return { type: "error", message: content.error.message };
        case "url":
            return { type: "url", url: content.url };
        case "text":
            return { type: "text", text: content.text };
        case "unavailable":
        case "markdownArtifact":
        case "genUiArtifact":
        case "htmlArtifact":
            return { type: "unavailable" };
    }
}

/**
 * The file or app open beside the listing: its preview, or its history of
 * versions and what happened to it. The preview is the shared FilePreview,
 * with an artifact's rendered page handed to it as the file's rendered face,
 * so an app reads like any other file and its source stays a click away.
 */
export function VaultPreviewPane(props: VaultPreviewPaneProps) {
    const preview = props.preview;
    const entry = preview.file;
    const shown = preview.versionShown;
    const older = entry !== undefined && shown !== undefined && shown !== entry.latestVersion;
    return (
        <Card
            aria-label={`Preview of ${happyAgentVaultPathShown(preview.path)}`}
            className="flex-1"
            data-happy-desktop-ui="vault-preview"
            role="complementary"
        >
            <CardHeader>
                <Tabs
                    data-testid="happy-vault-preview-panel"
                    onValueChange={(value) => props.onPanelChange(value as "preview" | "history")}
                    value={preview.panel}
                >
                    <TabsList aria-label="What the pane shows">
                        <TabsTrigger value="preview">Preview</TabsTrigger>
                        <TabsTrigger value="history">History</TabsTrigger>
                    </TabsList>
                </Tabs>
            </CardHeader>
            {preview.inTrash || entry === undefined || older ? (
                <div className="flex flex-none flex-col gap-2 px-4">
                    {entry === undefined ? (
                        <Alert>
                            <TriangleAlertIcon />
                            <AlertDescription>This is no longer in the vault.</AlertDescription>
                        </Alert>
                    ) : preview.inTrash ? (
                        <Alert>
                            <Trash2Icon />
                            <AlertDescription>This is in the Trash.</AlertDescription>
                            <AlertAction>
                                <Button
                                    onClick={() => props.onTrashRestore(preview.itemId)}
                                    size="xs"
                                    variant="outline"
                                >
                                    Restore
                                </Button>
                            </AlertAction>
                        </Alert>
                    ) : null}
                    {older ? (
                        <Alert>
                            <HistoryIcon />
                            <AlertTitle>{`Showing version ${String(shown)}`}</AlertTitle>
                            <AlertDescription>
                                {`The newest is version ${String(entry.latestVersion)}.`}
                            </AlertDescription>
                            <AlertAction>
                                <Button
                                    onClick={() => props.onVersionSelect(undefined)}
                                    size="xs"
                                    variant="outline"
                                >
                                    Show newest
                                </Button>
                            </AlertAction>
                        </Alert>
                    ) : null}
                </div>
            ) : null}
            {preview.panel === "preview" ? (
                <VaultPreviewContent {...props} />
            ) : (
                <VaultHistory {...props} />
            )}
        </Card>
    );
}

function VaultPreviewContent(props: VaultPreviewPaneProps) {
    const preview = props.preview;
    const entry = preview.file;
    const content = preview.content;
    const shown = preview.versionShown;
    const history = preview.history;
    const version =
        history.status === "ready" && shown !== undefined
            ? history.versions.find((item) => item.number === shown)
            : undefined;
    const size = version?.size ?? entry?.size;
    const common = {
        className: "h-auto flex-1",
        "data-testid": "happy-vault-preview-file",
        path: happyAgentVaultPathShown(preview.path),
        // The breadcrumb above names the file and where it is.
        pathHidden: true,
        ...(entry?.kind === "artifact"
            ? { type: { family: vaultItemFamily(entry), glyph: VAULT_APP_GLYPH } }
            : {}),
        ...(shown === undefined ? {} : { cacheKey: `${preview.itemId}@${String(shown)}` }),
        ...(size === undefined ? {} : { size: vaultSizeText(size) }),
        ...(entry === undefined
            ? {}
            : { onDownload: () => props.onDownload(preview.itemId, shown) }),
    };
    if (content.type === "markdownArtifact") {
        const references: MarkdownDocumentReferences = {
            image: (src) => {
                const target = happyAgentArtifactReferenceResolve(content.entryPath, src);
                return target.type === "file" ? content.files.get(target.path) : undefined;
            },
            link: (href) => {
                const target = happyAgentArtifactReferenceResolve(content.entryPath, href);
                return target.type === "file" && content.files.has(target.path)
                    ? target.path
                    : undefined;
            },
        };
        return (
            <FilePreview
                {...common}
                content={{ type: "text", text: content.text }}
                kind="markdown"
                rendered={<MarkdownDocument references={references} text={content.text} />}
            />
        );
    }
    if (content.type === "genUiArtifact")
        return (
            <FilePreview
                {...common}
                content={{ type: "text", text: content.render }}
                kind="text"
                rendered={
                    // A Gen UI app scrolls inside the preview, its document on the reading column.
                    <ScrollArea
                        axes="both"
                        className="min-h-0 min-w-0 flex-1"
                        data-testid="happy-vault-preview-gen-ui"
                        viewportClassName="flex flex-col overflow-auto"
                    >
                        <CardContent className="mx-auto flex w-full max-w-(--happy-content-measure) flex-col py-4">
                            <GenUiArtifact
                                actionsSupported={props.genUi?.actionsSupported ?? new Set()}
                                files={content.files}
                                render={content.render}
                                {...(props.genUi ? { onAction: props.genUi.onAction } : {})}
                            />
                        </CardContent>
                    </ScrollArea>
                }
            />
        );
    if (content.type === "htmlArtifact") {
        const page = content.page;
        const rendered: ReactNode =
            page.kind === "site" ? (
                <HtmlPreviewFrame
                    canvas="none"
                    data-testid="happy-vault-preview-app"
                    {...(props.renderPage ? { renderContent: props.renderPage } : {})}
                    source={page.url}
                />
            ) : (
                <HappyAgentArtifactHtmlFrame
                    assets={page.assets}
                    entryPath={content.entryPath}
                    omitted={page.omitted}
                    reason={page.reason}
                    text={page.text}
                    title={entry ? happyAgentVaultNameShown(entry.name) : "App"}
                />
            );
        return (
            <FilePreview
                {...common}
                content={
                    page.kind === "static"
                        ? { type: "text", text: page.text }
                        : { type: "unavailable" }
                }
                kind="html"
                rendered={rendered}
            />
        );
    }
    return <FilePreview {...common} content={fileContent(content)} />;
}

/** The name of a folder a record names, as the reader knows it; `null` is the vault's root. */
function folderName(props: VaultPreviewPaneProps, folderId: HappyAgentVaultItemId | null) {
    if (folderId === null) return props.rootName;
    const folder = props.items.get(folderId);
    return folder ? happyAgentVaultNameShown(folder.name) : "another folder";
}

/** What a record says happened, after who did it. */
function activityText(props: VaultPreviewPaneProps, activity: HappyAgentVaultActivity): string {
    switch (activity.kind) {
        case "created":
            return activity.copiedFrom === null
                ? `created it in ${folderName(props, activity.parentId)}`
                : `made it as a copy in ${folderName(props, activity.parentId)}`;
        case "moved": {
            const renamed = activity.fromName !== activity.toName;
            const moved = activity.fromParentId !== activity.toParentId;
            if (renamed && moved)
                return `moved it to ${folderName(props, activity.toParentId)} and renamed it “${happyAgentVaultNameShown(activity.toName)}”`;
            if (renamed)
                return `renamed it from “${happyAgentVaultNameShown(activity.fromName)}” to “${happyAgentVaultNameShown(activity.toName)}”`;
            return `moved it from ${folderName(props, activity.fromParentId)} to ${folderName(props, activity.toParentId)}`;
        }
        case "deleted":
            return "moved it to the Trash";
        case "restored":
            return `restored it from the Trash to ${folderName(props, activity.parentId)}`;
        case "version_created":
            return activity.restoredFrom === null
                ? `made version ${String(activity.number)}`
                : `made version ${String(activity.number)} from version ${String(activity.restoredFrom)}`;
        case "pinned":
            return `pinned version ${String(activity.number)}`;
        case "unpinned":
            return `unpinned version ${String(activity.number)}`;
        case "changed":
            return "changed it";
    }
}

/** A person's or an agent's mark beside their name. */
function ActorMark(props: { agent: boolean }) {
    return props.agent ? (
        <BotIcon aria-hidden="true" className="size-3 flex-none" />
    ) : (
        <UserIcon aria-hidden="true" className="size-3 flex-none" />
    );
}

/**
 * The open file's versions and what happened to it. The versions are a stock
 * RadioGroup of choice rows, as radio-group-example "With Descriptions" draws
 * them: picking one shows it, with Restore and Pin beside it. What happened is
 * a list of stock Items.
 */
function VaultHistory(props: VaultPreviewPaneProps) {
    const baseId = useId();
    const preview = props.preview;
    const history = preview.history;
    const latest = preview.file?.latestVersion;
    const shown = preview.versionShown ?? latest;
    if (history.status === "loading")
        return (
            <Empty>
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <Spinner />
                    </EmptyMedia>
                    <EmptyTitle>Reading the history…</EmptyTitle>
                </EmptyHeader>
            </Empty>
        );
    if (history.status === "failed")
        return (
            <CardContent className="flex flex-none flex-col">
                <Alert>
                    <TriangleAlertIcon />
                    <AlertTitle>The history could not be read</AlertTitle>
                    <AlertDescription>{history.error.message}</AlertDescription>
                </Alert>
            </CardContent>
        );
    const version = (item: HappyAgentVaultVersion) => {
        const newest = item.number === latest;
        const id = `${baseId}-${String(item.number)}`;
        return (
            <div className="flex items-center gap-1" key={item.number}>
                <FieldLabel
                    className="min-w-0 flex-1"
                    data-happy-desktop-ui="vault-history-version"
                    htmlFor={id}
                >
                    <Field orientation="horizontal">
                        <FieldContent className="min-w-0">
                            <FieldTitle>
                                Version {String(item.number)}
                                {newest ? <Badge variant="secondary">Newest</Badge> : null}
                                {item.pinned ? <Badge variant="outline">Pinned</Badge> : null}
                            </FieldTitle>
                            <FieldDescription>
                                <span className="flex min-w-0 items-center gap-1.5">
                                    <ActorMark agent={item.actor.agentId !== null} />
                                    <span className="min-w-0 truncate">
                                        {vaultActorName(item.actor, props.names)} ·{" "}
                                        {vaultTimeText(item.createdAt, props.now, props.zone)} ·{" "}
                                        {vaultSizeText(item.size)}
                                    </span>
                                </span>
                                {item.restoredFrom === null ? null : (
                                    <span className="block">
                                        Restored from version {String(item.restoredFrom)}
                                    </span>
                                )}
                            </FieldDescription>
                        </FieldContent>
                        <RadioGroupItem id={id} value={String(item.number)} />
                    </Field>
                </FieldLabel>
                <span className="flex flex-none items-center gap-1">
                    {newest ? null : (
                        <Button
                            onClick={() => props.onVersionRestore(item.number)}
                            size="sm"
                            title={`Make version ${String(item.number)} the newest`}
                            variant="ghost"
                        >
                            Restore
                        </Button>
                    )}
                    <Button
                        aria-label={
                            item.pinned
                                ? `Unpin version ${String(item.number)}`
                                : `Pin version ${String(item.number)}`
                        }
                        aria-pressed={item.pinned}
                        onClick={() => props.onVersionPinnedChange(item.number, !item.pinned)}
                        size="icon-sm"
                        title={
                            item.pinned
                                ? "Unpin: it may be removed by the vault’s retention"
                                : "Pin: never removed by the vault’s retention"
                        }
                        variant="ghost"
                    >
                        {item.pinned ? <PinOffIcon /> : <PinIcon />}
                    </Button>
                </span>
            </div>
        );
    };
    return (
        <ScrollArea
            className="min-h-0 w-full flex-1"
            data-happy-desktop-ui="vault-history"
            viewportClassName="overflow-x-hidden overflow-y-auto"
        >
            <CardContent>
                <div className="flex flex-col items-start gap-4 pt-1 pb-2">
                    <FieldSet className="w-full">
                        <FieldLegend variant="label">Versions</FieldLegend>
                        {history.versions.length === 0 ? (
                            <Empty>
                                <EmptyHeader>
                                    <EmptyTitle>No versions to show.</EmptyTitle>
                                </EmptyHeader>
                            </Empty>
                        ) : (
                            <RadioGroup
                                aria-label="Versions"
                                onValueChange={(value) => {
                                    const number = Number(value);
                                    props.onVersionSelect(number === latest ? undefined : number);
                                }}
                                value={shown === undefined ? null : String(shown)}
                            >
                                {history.versions.map(version)}
                            </RadioGroup>
                        )}
                    </FieldSet>
                    {history.activity.length > 0 ? (
                        <FieldSet className="w-full">
                            <FieldLegend variant="label">Activity</FieldLegend>
                            <ItemGroup>
                                {history.activity.map((activity) => (
                                    <Item
                                        data-happy-desktop-ui="vault-history-activity"
                                        data-kind={activity.kind}
                                        key={activity.id}
                                        role="listitem"
                                        size="xs"
                                    >
                                        <ItemMedia variant="icon">
                                            <ActorMark agent={activity.actor.agentId !== null} />
                                        </ItemMedia>
                                        <ItemContent className="min-w-0">
                                            <p className="m-0 wrap-anywhere">
                                                {vaultActorName(activity.actor, props.names)}{" "}
                                                {activityText(props, activity)}
                                            </p>
                                            <ItemDescription>
                                                {vaultTimeText(activity.at, props.now, props.zone)}
                                            </ItemDescription>
                                        </ItemContent>
                                    </Item>
                                ))}
                            </ItemGroup>
                        </FieldSet>
                    ) : null}
                    {history.hasMore ? (
                        <Button
                            disabled={history.loadingMore}
                            onClick={props.onHistoryMoreLoad}
                            size="sm"
                            variant="ghost"
                        >
                            {history.loadingMore ? <Spinner data-icon="inline-start" /> : null}
                            Show older
                        </Button>
                    ) : null}
                </div>
            </CardContent>
        </ScrollArea>
    );
}
