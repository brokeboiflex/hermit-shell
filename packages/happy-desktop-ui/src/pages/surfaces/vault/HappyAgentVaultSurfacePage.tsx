import {
    ArrowUpIcon,
    ChevronLeftIcon,
    ClockIcon,
    PlusIcon,
    SettingsIcon,
    SparklesIcon,
    Trash2Icon,
    TriangleAlertIcon,
    VaultIcon,
    XIcon,
} from "lucide-react";
import { useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";
import {
    happyAgentVaultNameShown,
    type HappyAgentVaultDialog,
    type HappyAgentVaultFolderRole,
    type HappyAgentVaultItem,
    type HappyAgentVaultItemId,
    type HappyAgentVaultRetention,
    type HappyAgentVaultSnapshot,
    type HappyAgentVaultUploadFile,
} from "happy-desktop-state";
import { Alert, AlertAction, AlertDescription } from "../../../components/ui/alert";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "../../../components/ui/breadcrumb";
import { Button } from "../../../components/ui/button";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../../components/ui/empty";
import { Spinner } from "../../../components/ui/spinner";
import { Toggle } from "../../../components/ui/toggle";
import { ContextMenu } from "../../../ContextMenu";
import type { HtmlPreviewRenderer } from "../../../htmlPreview";
import type { LocalTimeZone } from "../../../localTime";
import type { MenuItem } from "../../../Menu";
import {
    HappyAgentSurfaceHeader,
    type HappyAgentSurfaceChatToggle,
} from "../HappyAgentSurfaceHeader";
import type { HappyAgentSurfaceView } from "../surfacePresentation";
import type { GenUiInlineHost } from "../../artifacts/ArtifactInlineContent";
import { VaultMoveDialog, VaultNameDialog, VaultSettingsDialog } from "./VaultDialogs";
import { VaultItemList } from "./VaultItemList";
import { VaultPreviewPane } from "./VaultPreviewPane";
import { VaultUploads } from "./VaultUploads";
import {
    VAULT_ENTRY_DRAG_TYPE,
    VAULT_SKILLS_NOTE,
    vaultDragKind,
    vaultDroppedFiles,
    type VaultNames,
} from "./vaultPresentation";

export interface HappyAgentVaultSurfacePageProps {
    surface: HappyAgentSurfaceView;
    /** The vault as its store holds it, with this window's own changes applied. */
    vault: HappyAgentVaultSnapshot;
    /** The Surface's shared chat, toggled from the header. */
    chat?: HappyAgentSurfaceChatToggle;
    /** Who is reading, so their own changes say "You". */
    viewer?: { readonly userId: string | null };
    /** Now, in epoch milliseconds, for "Today" and "Yesterday". */
    now: number;
    /** Whose clock times are told on; the viewer's own by default. */
    zone?: LocalTimeZone;
    /** The host's engine for an app whose scripts run. */
    renderPage?: HtmlPreviewRenderer;
    /** Runs a Gen UI app's controls. */
    genUi?: GenUiInlineHost;
    /** A picture's thumbnail for its tile. */
    thumbnailOf?: (entry: HappyAgentVaultItem) => string | undefined;
    /** Saves an entry, a folder or an artifact as a zip; `version` defaults to the newest. */
    onItemDownload: (itemId: HappyAgentVaultItemId, version?: number) => Promise<void>;
    onFolderOpen: (folderId: HappyAgentVaultItemId | null) => void;
    onTrashShow: () => void;
    onItemSelect: (itemId: HappyAgentVaultItemId | undefined) => void;
    onItemOpen: (itemId: HappyAgentVaultItemId) => void;
    onPreviewClose: () => void;
    onPreviewPanelChange: (panel: "preview" | "history") => void;
    onPreviewVersionSelect: (number: number | undefined) => void;
    onHistoryMoreLoad: () => void;
    onVersionRestore: (number: number) => void;
    onVersionPinnedChange: (number: number, pinned: boolean) => void;
    onDialogOpen: (dialog: HappyAgentVaultDialog) => void;
    onDialogClose: () => void;
    /** Makes a folder in the folder shown; `skills` makes it a Skills folder. */
    onFolderCreate: (name: string, role?: HappyAgentVaultFolderRole) => void;
    /** Makes a folder a Skills folder, or an ordinary one again; offered where `vault.folderRoles`. */
    onFolderRoleChange: (
        itemId: HappyAgentVaultItemId,
        role: HappyAgentVaultFolderRole | null,
    ) => void;
    onItemRename: (itemId: HappyAgentVaultItemId, name: string) => void;
    onItemMove: (itemId: HappyAgentVaultItemId, folderId: HappyAgentVaultItemId | null) => void;
    onItemDelete: (itemId: HappyAgentVaultItemId) => void;
    onTrashRestore: (itemId: HappyAgentVaultItemId) => void;
    onFilesUpload: (
        folderId: HappyAgentVaultItemId | null,
        files: readonly HappyAgentVaultUploadFile[],
    ) => void;
    onUploadRetry: (uploadId: string) => void;
    onUploadDismiss: (uploadId: string) => void;
    onRetentionChange: (retention: HappyAgentVaultRetention) => void;
    onFailureDismiss: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/** Where a drop lands: a folder, `null` being the root, and the element that shows it. */
interface DropTarget {
    readonly element: HTMLElement;
    readonly folderId: HappyAgentVaultItemId | null;
}

/** The nearest drop target under the pointer: a folder row, a crumb, or the listing's own space. */
const DROP_SELECTOR = "[data-vault-drop]";

/** Whether a folder is the entry itself or lies somewhere inside it. */
function folderWithin(
    vault: HappyAgentVaultSnapshot,
    folderId: HappyAgentVaultItemId | null,
    itemId: HappyAgentVaultItemId,
): boolean {
    for (let at = folderId; at !== null; at = vault.items.get(at)?.parentId ?? null)
        if (at === itemId) return true;
    return false;
}

/**
 * HappyAgentVaultSurfacePage — one shared vault, browsed as the phone browses
 * it: one inset grouped card of the folder's folders, then its files, on the
 * grouped background. A click on a folder goes into it, and a click on a file
 * opens it in the folder's place; a bar over the card says where you are and
 * goes back. The Trash holds what was deleted until it is restored or its
 * time runs out. Finding a file is the global search's job.
 *
 * Entries are carried by dragging them onto a folder: a row, a crumb, or the
 * listing's own space for the folder shown. Files dragged in from the computer are sent to wherever they are
 * dropped, a dropped folder with everything in it. A drop target is marked by
 * an outline drawn inside its own box, so nothing moves while something is
 * carried over it.
 *
 * Props only. Every change is the owner's to make through its callback; the
 * page holds only what is passing: where the drag is, which row's menu is
 * open, and what is typed into a dialog.
 */
export function HappyAgentVaultSurfacePage(props: HappyAgentVaultSurfacePageProps) {
    const vault = props.vault;
    const zone = props.zone ?? {};
    const [menu, setMenu] = useState<{ entry: HappyAgentVaultItem; x: number; y: number }>();
    const [downloadFailure, setDownloadFailure] = useState<string>();
    const fileInput = useRef<HTMLInputElement>(null);
    const dragged = useRef<HappyAgentVaultItemId | undefined>(undefined);
    const dropShown = useRef<HTMLElement | null>(null);
    const names: VaultNames = {
        viewerUserId: props.viewer?.userId ?? null,
        people: vault.people,
        agents: vault.agents,
    };
    const inTrash = vault.location.kind === "trash";
    const folderId = vault.location.kind === "folder" ? vault.location.folderId : null;
    const folder = folderId === null ? undefined : vault.items.get(folderId);
    const preview = vault.preview;

    const download = (itemId: HappyAgentVaultItemId) => {
        setDownloadFailure(undefined);
        props.onItemDownload(itemId).catch((error: unknown) => {
            setDownloadFailure(
                error instanceof Error ? error.message : "The download could not be started.",
            );
        });
    };
    const open = (entry: HappyAgentVaultItem) => {
        // A folder in the Trash has no listing to show; picking it is all there is.
        if (inTrash && entry.kind === "folder") props.onItemSelect(entry.id);
        else props.onItemOpen(entry.id);
    };

    /** The drop outline is drawn on the target's own element, never by re-rendering the page. */
    const dropShow = (element: HTMLElement | null) => {
        if (dropShown.current === element) return;
        dropShown.current?.removeAttribute("data-vault-drop-over");
        dropShown.current = element;
        element?.setAttribute("data-vault-drop-over", "");
    };
    const dropTargetOf = (event: DragEvent<HTMLElement>): DropTarget | undefined => {
        const kind = vaultDragKind(event.dataTransfer);
        if (kind === undefined) return undefined;
        const element = (event.target as Element).closest<HTMLElement>(DROP_SELECTOR);
        if (!element || !event.currentTarget.contains(element)) return undefined;
        const raw = element.dataset.vaultDrop ?? element.dataset.path ?? "";
        const target = {
            element,
            folderId: raw === "" ? null : (raw as HappyAgentVaultItemId),
        };
        if (kind === "files") return target;
        const itemId = dragged.current;
        if (itemId === undefined) return undefined;
        const entry = vault.items.get(itemId);
        // Into the folder it is already in, or into itself, is not a move.
        if (!entry || entry.parentId === target.folderId) return undefined;
        if (folderWithin(vault, target.folderId, itemId)) return undefined;
        return target;
    };
    const dragEnd = () => {
        dragged.current = undefined;
        dropShow(null);
    };

    const menuItems = (entry: HappyAgentVaultItem): MenuItem[] =>
        inTrash
            ? [
                  ...(entry.kind === "folder"
                      ? []
                      : [
                            {
                                kind: "item" as const,
                                id: "open",
                                label: "Open",
                                icon: "eye" as const,
                            },
                        ]),
                  { kind: "item", id: "restore", label: "Restore", icon: "reply" },
              ]
            : [
                  { kind: "item", id: "open", label: "Open", icon: "eye" },
                  { kind: "item", id: "rename", label: "Rename…", icon: "edit" },
                  { kind: "item", id: "move", label: "Move to…", icon: "arrow-right" },
                  { kind: "item", id: "download", label: "Download", icon: "arrow-down" },
                  ...(entry.kind === "folder" && vault.folderRoles
                      ? [
                            {
                                kind: "item" as const,
                                id: "role",
                                label:
                                    entry.role === "skills"
                                        ? "Make an ordinary folder"
                                        : "Make a Skills folder",
                                icon: "spark" as const,
                            },
                        ]
                      : []),
                  ...(entry.kind === "folder"
                      ? []
                      : [
                            {
                                kind: "item" as const,
                                id: "history",
                                label: "History",
                                icon: "history" as const,
                            },
                        ]),
                  { kind: "separator" },
                  {
                      kind: "item",
                      id: "delete",
                      label: "Move to Trash",
                      icon: "trash",
                      danger: true,
                  },
              ];
    const menuSelect = (id: string) => {
        const entry = menu?.entry;
        setMenu(undefined);
        if (!entry) return;
        switch (id) {
            case "open":
                props.onItemOpen(entry.id);
                return;
            case "rename":
                props.onDialogOpen({
                    kind: "rename",
                    itemId: entry.id,
                    name: happyAgentVaultNameShown(entry.name),
                });
                return;
            case "move":
                props.onDialogOpen({ kind: "move", itemId: entry.id });
                return;
            case "download":
                download(entry.id);
                return;
            case "role":
                if (entry.kind === "folder")
                    props.onFolderRoleChange(entry.id, entry.role === "skills" ? null : "skills");
                return;
            case "history":
                props.onItemOpen(entry.id);
                props.onPreviewPanelChange("history");
                return;
            case "delete":
                props.onItemDelete(entry.id);
                return;
            case "restore":
                props.onTrashRestore(entry.id);
                return;
        }
    };

    const trashDays =
        vault.settings.status === "ready" ? vault.settings.retention.trashDays : undefined;
    const trashNote =
        trashDays === undefined
            ? undefined
            : trashDays === null
              ? "Items stay in the Trash until they are restored."
              : `Items are removed for good after ${String(trashDays)} ${trashDays === 1 ? "day" : "days"}.`;

    const uploads = (
        <VaultUploads
            onDismiss={props.onUploadDismiss}
            onRetry={props.onUploadRetry}
            uploads={vault.uploads}
        />
    );
    const dismiss = (onDismiss: () => void) => (
        <AlertAction>
            <Button aria-label="Dismiss" onClick={onDismiss} size="icon-xs" variant="ghost">
                <XIcon />
            </Button>
        </AlertAction>
    );
    const notices =
        vault.failure || vault.error || downloadFailure ? (
            <div className="flex flex-none flex-col gap-2">
                {vault.failure ? (
                    <Alert data-testid="happy-vault-failure">
                        <TriangleAlertIcon />
                        <AlertDescription>{vault.failure.message}</AlertDescription>
                        {dismiss(props.onFailureDismiss)}
                    </Alert>
                ) : null}
                {downloadFailure ? (
                    <Alert>
                        <TriangleAlertIcon />
                        <AlertDescription>{downloadFailure}</AlertDescription>
                        {dismiss(() => setDownloadFailure(undefined))}
                    </Alert>
                ) : null}
                {vault.error ? (
                    <Alert>
                        <ClockIcon />
                        <AlertDescription>
                            {`The vault could not be read: ${vault.error.message} Trying again…`}
                        </AlertDescription>
                    </Alert>
                ) : null}
            </div>
        ) : null;

    const listing = () => {
        if (vault.status === "loading")
            return (
                <VaultEmpty
                    description="Reading what is in it."
                    icon={<Spinner />}
                    title="Opening the vault…"
                />
            );
        if (inTrash) {
            const trash = vault.trash;
            if (trash.status === "loading")
                return <VaultEmpty icon={<Spinner />} title="Opening the Trash…" />;
            if (trash.status === "failed")
                return (
                    <VaultEmpty
                        description={trash.error.message}
                        icon={<TriangleAlertIcon />}
                        title="The Trash could not be read"
                    />
                );
            return (
                <VaultItemList
                    empty={
                        <VaultEmpty
                            {...(trashNote === undefined ? {} : { description: trashNote })}
                            icon={<Trash2Icon />}
                            title="The Trash is empty"
                        />
                    }
                    items={trash.items.map((held) => held.item)}
                    label="Trash"
                    lead={
                        <>
                            {notices}
                            {trashNote !== undefined && trash.items.length > 0 ? (
                                <p className="flex-none px-4 text-xs leading-normal text-muted-foreground">
                                    {trashNote}
                                </p>
                            ) : null}
                        </>
                    }
                    mode={{
                        kind: "trash",
                        paths: new Map(trash.items.map((held) => [held.item.id, held.path])),
                    }}
                    now={props.now}
                    onDelete={() => undefined}
                    onMenu={(entry, x, y) => setMenu({ entry, x, y })}
                    onOpen={open}
                    onRestore={props.onTrashRestore}
                    onSelect={props.onItemSelect}
                    {...(vault.selectedId === undefined ? {} : { selectedId: vault.selectedId })}
                    zone={zone}
                />
            );
        }
        return (
            <VaultItemList
                dropFolderId={folderId}
                empty={
                    <VaultEmpty
                        description="Drop files here, or use Upload."
                        icon={<VaultIcon />}
                        title={folderId === null ? "This vault is empty" : "This folder is empty"}
                    />
                }
                items={vault.listing}
                label={vault.crumbs.at(-1)?.name ?? props.surface.name}
                lead={
                    folder?.kind === "folder" && folder.role === "skills" ? (
                        <>
                            {notices}
                            <p className="flex-none px-4 text-xs leading-normal text-muted-foreground">
                                {VAULT_SKILLS_NOTE}
                            </p>
                        </>
                    ) : (
                        notices
                    )
                }
                mode={{ kind: "folder" }}
                now={props.now}
                onDelete={props.onItemDelete}
                onMenu={(entry, x, y) => setMenu({ entry, x, y })}
                onOpen={open}
                onRestore={props.onTrashRestore}
                onSelect={props.onItemSelect}
                {...(vault.selectedId === undefined ? {} : { selectedId: vault.selectedId })}
                {...(props.thumbnailOf ? { thumbnailOf: props.thumbnailOf } : {})}
                trail={uploads}
                zone={zone}
            />
        );
    };

    const crumbName = (crumb: HappyAgentVaultSnapshot["crumbs"][number]) =>
        crumb.id === null ? props.surface.name : happyAgentVaultNameShown(crumb.name);
    const parent = vault.crumbs.at(-2);
    /** Where the bar's back goes: out of the file, out of the Trash, or up a folder. */
    const back: { label: string; go: () => void } | undefined =
        preview !== undefined
            ? {
                  label: inTrash ? "Back to the Trash" : "Back to the folder",
                  go: props.onPreviewClose,
              }
            : inTrash
              ? { label: "Leave the Trash", go: () => props.onFolderOpen(null) }
              : folderId !== null
                ? {
                      label: `Back to ${parent ? crumbName(parent) : props.surface.name}`,
                      go: () => props.onFolderOpen(parent?.id ?? null),
                  }
                : undefined;

    const dialog = vault.dialog;
    const renamed = dialog?.kind === "rename" ? vault.items.get(dialog.itemId) : undefined;
    const moved = dialog?.kind === "move" ? vault.items.get(dialog.itemId) : undefined;

    return (
        <div
            className={[
                // The content column every page of the main lane reads down.
                "flex bg-background text-foreground min-h-0 w-full min-w-0 flex-1 flex-col [--happy-agent-surface-column-inset:var(--happy-content-gutter)] [--happy-agent-surface-column:var(--happy-content-measure)]",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-vault-surface"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <HappyAgentSurfaceHeader
                actions={
                    vault.status === "missing" ? undefined : (
                        <>
                            <Button
                                disabled={inTrash}
                                onClick={() =>
                                    props.onDialogOpen({ kind: "folderCreate", role: null })
                                }
                                size="sm"
                                variant="ghost"
                            >
                                <PlusIcon data-icon="inline-start" />
                                New folder
                            </Button>
                            {vault.folderRoles ? (
                                <Button
                                    disabled={inTrash}
                                    onClick={() =>
                                        props.onDialogOpen({ kind: "folderCreate", role: "skills" })
                                    }
                                    size="sm"
                                    variant="ghost"
                                >
                                    <SparklesIcon data-icon="inline-start" />
                                    New Skills folder
                                </Button>
                            ) : null}
                            <Button
                                disabled={inTrash}
                                onClick={() => fileInput.current?.click()}
                                size="sm"
                                variant="ghost"
                            >
                                <ArrowUpIcon data-icon="inline-start" />
                                Upload
                            </Button>
                            <Toggle
                                aria-label="Trash"
                                onPressedChange={() =>
                                    inTrash ? props.onFolderOpen(null) : props.onTrashShow()
                                }
                                pressed={inTrash}
                                size="sm"
                                title={inTrash ? "Leave the Trash" : "Show the Trash"}
                            >
                                <Trash2Icon />
                            </Toggle>
                            <Button
                                aria-label="Vault settings"
                                onClick={() => props.onDialogOpen({ kind: "settings" })}
                                size="icon-sm"
                                title="Vault settings"
                                variant="ghost"
                            >
                                <SettingsIcon />
                            </Button>
                            <input
                                data-testid="happy-vault-upload-input"
                                hidden
                                multiple
                                onChange={(event) => {
                                    const files = [...(event.currentTarget.files ?? [])];
                                    event.currentTarget.value = "";
                                    if (files.length > 0)
                                        props.onFilesUpload(
                                            folderId,
                                            files.map((file) => ({ file })),
                                        );
                                }}
                                ref={fileInput}
                                type="file"
                            />
                        </>
                    )
                }
                {...(props.chat ? { chat: props.chat } : {})}
                {...(vault.settings.status === "ready" && vault.settings.defaultVault
                    ? { marker: "Default" }
                    : {})}
                surface={props.surface}
            />
            {vault.status === "missing" ? (
                <VaultEmpty
                    description="This vault is no longer on this Hermit Agent."
                    icon={<VaultIcon />}
                    title="Vault not found"
                />
            ) : (
                <div
                    className="flex min-h-0 min-w-0 flex-1 flex-col"
                    onDragEnd={dragEnd}
                    onDragLeave={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                            dropShow(null);
                    }}
                    onDragOver={(event) => {
                        const target = dropTargetOf(event);
                        dropShow(target?.element ?? null);
                        if (!target) return;
                        event.preventDefault();
                        event.dataTransfer.dropEffect =
                            vaultDragKind(event.dataTransfer) === "entry" ? "move" : "copy";
                    }}
                    onDragStart={(event) => {
                        const row = (event.target as Element).closest<HTMLElement>(
                            "[data-vault-entry]",
                        );
                        const id = row?.dataset.vaultEntry as HappyAgentVaultItemId | undefined;
                        if (id === undefined) return;
                        dragged.current = id;
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData(VAULT_ENTRY_DRAG_TYPE, id);
                    }}
                    onDrop={(event) => {
                        const target = dropTargetOf(event);
                        const kind = vaultDragKind(event.dataTransfer);
                        dragEnd();
                        if (!target) return;
                        event.preventDefault();
                        if (kind === "entry") {
                            const id = event.dataTransfer.getData(VAULT_ENTRY_DRAG_TYPE);
                            if (id) props.onItemMove(id as HappyAgentVaultItemId, target.folderId);
                            return;
                        }
                        void vaultDroppedFiles(event.dataTransfer).then((files) => {
                            if (files.length > 0) props.onFilesUpload(target.folderId, files);
                        });
                    }}
                >
                    {back === undefined ? null : (
                        // On the column's edges, as the header's title is. Back
                        // docks 4px nearer the edge than the crumbs, so its glyph
                        // rather than its hover box is on the gutter.
                        <div className="mx-auto box-border flex min-h-10 w-full max-w-(--happy-agent-surface-column) flex-none items-center gap-1 pr-(--happy-agent-surface-column-inset) pl-[calc(var(--happy-agent-surface-column-inset)-4px)]">
                            <Button
                                aria-label={back.label}
                                onClick={back.go}
                                size="icon-sm"
                                title={back.label}
                                variant="ghost"
                            >
                                <ChevronLeftIcon />
                            </Button>
                            <Breadcrumb aria-label="Where you are" className="min-w-0 flex-1">
                                <BreadcrumbList>
                                    {vault.crumbs.map((crumb, index) => {
                                        const current =
                                            index === vault.crumbs.length - 1 &&
                                            !inTrash &&
                                            preview === undefined;
                                        return (
                                            <CrumbStep first={index === 0} key={crumb.id ?? ""}>
                                                <span
                                                    className="flex min-w-0 rounded-md data-[vault-drop-over]:bg-muted data-[vault-drop-over]:ring-2 data-[vault-drop-over]:ring-ring"
                                                    data-vault-drop={crumb.id ?? ""}
                                                >
                                                    {current ? (
                                                        <BreadcrumbPage
                                                            aria-current="location"
                                                            title={crumbName(crumb)}
                                                        >
                                                            {crumbName(crumb)}
                                                        </BreadcrumbPage>
                                                    ) : (
                                                        <BreadcrumbLink
                                                            onClick={() =>
                                                                props.onFolderOpen(crumb.id)
                                                            }
                                                            render={
                                                                <Button size="xs" variant="ghost" />
                                                            }
                                                            title={crumbName(crumb)}
                                                        >
                                                            {crumbName(crumb)}
                                                        </BreadcrumbLink>
                                                    )}
                                                </span>
                                            </CrumbStep>
                                        );
                                    })}
                                    {inTrash || preview !== undefined ? (
                                        <CrumbStep first={false}>
                                            <BreadcrumbPage aria-current="location">
                                                {preview !== undefined
                                                    ? happyAgentVaultNameShown(
                                                          preview.file?.name ??
                                                              preview.path.slice(
                                                                  preview.path.lastIndexOf("/") + 1,
                                                              ),
                                                      )
                                                    : "Trash"}
                                            </BreadcrumbPage>
                                        </CrumbStep>
                                    ) : null}
                                </BreadcrumbList>
                            </Breadcrumb>
                        </div>
                    )}
                    {preview ? (
                        // The file or app open in its folder's place, on the
                        // column: notices over the card that holds the pane.
                        <div className="mx-auto box-border flex min-h-0 w-full max-w-(--happy-agent-surface-column) flex-1 flex-col gap-3 px-(--happy-agent-surface-column-inset) pb-4">
                            {notices}
                            <VaultPreviewPane
                                items={vault.items}
                                names={names}
                                now={props.now}
                                onDownload={props.onItemDownload}
                                onHistoryMoreLoad={props.onHistoryMoreLoad}
                                onPanelChange={props.onPreviewPanelChange}
                                onTrashRestore={props.onTrashRestore}
                                onVersionPinnedChange={props.onVersionPinnedChange}
                                onVersionRestore={props.onVersionRestore}
                                onVersionSelect={props.onPreviewVersionSelect}
                                preview={preview}
                                {...(props.renderPage ? { renderPage: props.renderPage } : {})}
                                {...(props.genUi ? { genUi: props.genUi } : {})}
                                rootName={props.surface.name}
                                zone={zone}
                            />
                        </div>
                    ) : (
                        listing()
                    )}
                </div>
            )}
            {menu ? (
                <ContextMenu
                    items={menuItems(menu.entry)}
                    onClose={() => setMenu(undefined)}
                    onSelect={menuSelect}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null}
            {dialog?.kind === "folderCreate" ? (
                <VaultNameDialog
                    action="Create"
                    initialName=""
                    kind="folder"
                    onClose={props.onDialogClose}
                    onSubmit={(name) =>
                        dialog.role === null
                            ? props.onFolderCreate(name)
                            : props.onFolderCreate(name, dialog.role)
                    }
                    title={dialog.role === "skills" ? "New Skills folder" : "New folder"}
                    {...(dialog.role === "skills" ? { note: VAULT_SKILLS_NOTE } : {})}
                />
            ) : dialog?.kind === "rename" ? (
                <VaultNameDialog
                    action="Rename"
                    initialName={dialog.name}
                    key={dialog.itemId}
                    kind={renamed?.kind ?? "file"}
                    onClose={props.onDialogClose}
                    onSubmit={(name) => props.onItemRename(dialog.itemId, name)}
                    title={`Rename ${renamed?.kind === "folder" ? "folder" : renamed?.kind === "artifact" ? "app" : "file"}`}
                />
            ) : dialog?.kind === "move" && moved !== undefined ? (
                <VaultMoveDialog
                    folders={vault.children}
                    item={moved}
                    key={dialog.itemId}
                    onClose={props.onDialogClose}
                    onSubmit={(folderId) => props.onItemMove(dialog.itemId, folderId)}
                    rootName={props.surface.name}
                />
            ) : dialog?.kind === "settings" ? (
                <VaultSettingsDialog
                    onClose={props.onDialogClose}
                    onSave={(retention) => {
                        props.onRetentionChange(retention);
                        props.onDialogClose();
                    }}
                    settings={vault.settings}
                />
            ) : null}
        </div>
    );
}

/** One step of the breadcrumb: its separator after the first, then the crumb. */
function CrumbStep(props: { first: boolean; children: ReactNode }) {
    return (
        <>
            {props.first ? null : <BreadcrumbSeparator />}
            <BreadcrumbItem>{props.children}</BreadcrumbItem>
        </>
    );
}

/** The listing's place when there is nothing to list: a stock Empty. */
function VaultEmpty(props: { icon: ReactNode; title: string; description?: string }) {
    return (
        <Empty>
            <EmptyHeader>
                <EmptyMedia variant="icon">{props.icon}</EmptyMedia>
                <EmptyTitle>{props.title}</EmptyTitle>
                {props.description === undefined ? null : (
                    <EmptyDescription>{props.description}</EmptyDescription>
                )}
            </EmptyHeader>
        </Empty>
    );
}
