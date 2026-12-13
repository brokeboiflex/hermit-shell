import { XIcon } from "lucide-react";
import { happyAgentVaultNameShown, type HappyAgentVaultUpload } from "happy-desktop-state";
import { Button } from "../../../components/ui/button";
import { Card, CardContent } from "../../../components/ui/card";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemGroup,
    ItemMedia,
    ItemTitle,
} from "../../../components/ui/item";
import { Progress } from "../../../components/ui/progress";
import { FileTreeFamilyIcon, fileTreeFamily } from "../../../FileTree";
import { VAULT_APP_GLYPH, vaultSizeText } from "./vaultPresentation";

/** Where one upload stands, in words. */
function phaseText(upload: HappyAgentVaultUpload): string {
    switch (upload.phase) {
        case "waiting":
            return "Waiting";
        case "sending":
            return `${vaultSizeText(upload.sent)} of ${vaultSizeText(upload.size)}`;
        case "placing":
            return upload.kind === "artifact" ? "Reading the app" : "Finishing";
        case "done":
            return "Done";
        case "failed":
            return upload.error.message;
    }
}

/**
 * The files this window is sending, newest first, as a stock Card of their own
 * under the folder's: one Item per file, its stock Progress under its name.
 * Each says how far it has gone; a failed one can be sent again unless the
 * daemon refused the file itself, and any one can be taken off the list,
 * which cancels it while it is still going.
 */
export function VaultUploads(props: {
    uploads: readonly HappyAgentVaultUpload[];
    onRetry: (uploadId: string) => void;
    onDismiss: (uploadId: string) => void;
}) {
    if (props.uploads.length === 0) return null;
    const going = props.uploads.filter(
        (upload) => upload.phase !== "done" && upload.phase !== "failed",
    ).length;
    return (
        <section
            aria-label="Uploads"
            className="flex flex-none flex-col gap-2"
            data-happy-desktop-ui="vault-uploads"
        >
            <h2 className="m-0 px-4 text-sm font-medium text-muted-foreground">
                {going === 0
                    ? "Uploads"
                    : `Uploading ${String(going)} ${going === 1 ? "file" : "files"}`}
            </h2>
            <Card size="sm">
                <CardContent>
                    <ItemGroup>
                        {props.uploads.map((upload) => {
                            const active = upload.phase !== "done" && upload.phase !== "failed";
                            const progress =
                                upload.phase === "done" || upload.phase === "placing"
                                    ? 1
                                    : upload.size === 0
                                      ? 0
                                      : Math.min(1, upload.sent / upload.size);
                            const name = happyAgentVaultNameShown(upload.name);
                            // An artifact shows as the app it becomes, not as the zip it is.
                            const family =
                                upload.kind === "artifact"
                                    ? "code"
                                    : fileTreeFamily({ kind: "file", name: upload.name });
                            return (
                                <Item
                                    data-happy-desktop-ui="vault-upload"
                                    data-phase={upload.phase}
                                    key={upload.id}
                                    role="listitem"
                                    size="sm"
                                >
                                    <ItemMedia variant="icon">
                                        <FileTreeFamilyIcon
                                            family={family}
                                            {...(upload.kind === "artifact"
                                                ? { glyph: VAULT_APP_GLYPH }
                                                : {})}
                                        />
                                    </ItemMedia>
                                    <ItemContent>
                                        <ItemTitle className="w-full">
                                            <span className="min-w-0 flex-1 truncate" title={name}>
                                                {name}
                                            </span>
                                            <span
                                                className={
                                                    upload.phase === "failed"
                                                        ? "min-w-0 truncate text-xs font-normal text-destructive"
                                                        : "min-w-0 truncate text-xs font-normal text-muted-foreground tabular-nums"
                                                }
                                                title={phaseText(upload)}
                                            >
                                                {phaseText(upload)}
                                            </span>
                                        </ItemTitle>
                                        <Progress
                                            aria-label={`${name}: ${phaseText(upload)}`}
                                            value={Math.round(progress * 100)}
                                        />
                                    </ItemContent>
                                    <ItemActions>
                                        {upload.phase === "failed" && upload.retryable ? (
                                            <Button
                                                onClick={() => props.onRetry(upload.id)}
                                                size="sm"
                                                variant="ghost"
                                            >
                                                Retry
                                            </Button>
                                        ) : null}
                                        <Button
                                            aria-label={
                                                active
                                                    ? `Cancel ${name}`
                                                    : `Take ${name} off the list`
                                            }
                                            onClick={() => props.onDismiss(upload.id)}
                                            size="icon-sm"
                                            title={active ? "Cancel" : "Dismiss"}
                                            variant="ghost"
                                        >
                                            <XIcon />
                                        </Button>
                                    </ItemActions>
                                </Item>
                            );
                        })}
                    </ItemGroup>
                </CardContent>
            </Card>
        </section>
    );
}
