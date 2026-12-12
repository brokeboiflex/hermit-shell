import { useContext, useRef, useState, type ReactNode } from "react";
import {
    ArrowDownIcon,
    ChevronDownIcon,
    CircleAlertIcon,
    CopyIcon,
    ExternalLinkIcon,
    FileDiffIcon,
    FileTextIcon,
    FolderOpenIcon,
} from "lucide-react";
import { Button } from "./components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import { Spinner } from "./components/ui/spinner";
import { FileRevealContext } from "./LinkContextMenu";

export interface FileActionsMenuProps {
    readonly path: string;
    /** Current displayed text, including any unsaved draft. */
    readonly text?: string;
    readonly onOpenInTab?: () => void;
    readonly onShowChanges?: () => void;
    readonly onDownload?: () => void | Promise<void>;
    readonly disabled?: boolean;
}

/**
 * Actions for the actual file being read, shared by source and media viewers:
 * a small ghost button that opens shadcn's DropdownMenu. The button wears the
 * last action's outcome — a spinner while it runs, an alert glyph if it
 * failed — and a polite live region announces it.
 */
export function FileActionsMenu(props: FileActionsMenuProps) {
    const reveal = useContext(FileRevealContext);
    const busy = useRef<{ path: string } | undefined>(undefined);
    const [result, setResult] = useState<{
        path: string;
        type: "pending" | "done" | "error";
        message: string;
    }>();
    const outcome = result?.path === props.path ? result : undefined;
    const name = props.path.split(/[\\/]/).at(-1) ?? props.path;
    const run = (action: () => void | Promise<void>, completed: string): void => {
        if (busy.current?.path === props.path) return;
        const attempt = { path: props.path };
        busy.current = attempt;
        setResult({ ...attempt, type: "pending", message: "Working…" });
        const settle = (type: "done" | "error", message: string) => {
            if (busy.current !== attempt) return;
            busy.current = undefined;
            setResult({ ...attempt, type, message });
        };
        try {
            // Keep clipboard and download calls inside the initiating gesture.
            Promise.resolve(action()).then(
                () => settle("done", completed),
                (error: unknown) =>
                    settle("error", error instanceof Error ? error.message : "The action failed."),
            );
        } catch (error) {
            settle("error", error instanceof Error ? error.message : "The action failed.");
        }
    };
    const pending = outcome?.type === "pending";
    const item = (
        label: string,
        icon: ReactNode,
        action: () => void | Promise<void>,
        result = label,
    ) => (
        <DropdownMenuItem disabled={pending} onClick={() => run(action, result)}>
            {icon}
            {label}
        </DropdownMenuItem>
    );
    return (
        <span className="flex flex-none items-center" data-happy-desktop-ui="file-actions">
            <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                    render={
                        <Button
                            aria-label="File actions"
                            data-testid="file-actions-trigger"
                            disabled={props.disabled}
                            size="sm"
                            title={outcome?.message ?? "File actions"}
                            variant="ghost"
                        />
                    }
                >
                    {pending ? (
                        <Spinner data-icon="inline-start" />
                    ) : outcome?.type === "error" ? (
                        <CircleAlertIcon data-icon="inline-start" />
                    ) : (
                        <ExternalLinkIcon data-icon="inline-start" />
                    )}
                    Open
                    <ChevronDownIcon data-icon="inline-end" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    aria-label={`Actions for ${name}`}
                    className="w-56"
                >
                    {/* The file's name heads every action, and Base UI's label
                        must sit inside the group it names. */}
                    <DropdownMenuGroup>
                        <DropdownMenuLabel title={props.path}>{name}</DropdownMenuLabel>
                        {props.onOpenInTab || props.onShowChanges ? (
                            <>
                                <DropdownMenuGroup>
                                    {props.onOpenInTab
                                        ? item(
                                              "Open in main tab",
                                              <FileTextIcon />,
                                              props.onOpenInTab,
                                          )
                                        : null}
                                    {props.onShowChanges
                                        ? item(
                                              "Show changes",
                                              <FileDiffIcon />,
                                              props.onShowChanges,
                                          )
                                        : null}
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                            </>
                        ) : null}
                        {reveal?.openWith && reveal.openWith.targets.length > 0 ? (
                            <>
                                <DropdownMenuGroup>
                                    <DropdownMenuLabel>Open with</DropdownMenuLabel>
                                    {reveal.openWith.targets.map((target) => (
                                        <DropdownMenuItem
                                            key={target.id}
                                            disabled={pending}
                                            onClick={() =>
                                                run(
                                                    () => reveal.openWith!.open(props.path, target),
                                                    `Opened with ${target.label}`,
                                                )
                                            }
                                        >
                                            {target.iconUrl ? (
                                                <img
                                                    alt=""
                                                    className="size-4 shrink-0"
                                                    src={target.iconUrl}
                                                />
                                            ) : (
                                                <ExternalLinkIcon />
                                            )}
                                            {target.label}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                            </>
                        ) : null}
                        <DropdownMenuGroup>
                            {reveal
                                ? item(reveal.label ?? "Show in folder", <FolderOpenIcon />, () =>
                                      reveal.path(props.path),
                                  )
                                : null}
                            {props.onDownload
                                ? item(
                                      "Save as…",
                                      <ArrowDownIcon />,
                                      props.onDownload,
                                      "Download started",
                                  )
                                : null}
                        </DropdownMenuGroup>
                        {reveal || props.onDownload ? <DropdownMenuSeparator /> : null}
                        <DropdownMenuGroup>
                            {item(
                                "Copy path",
                                <CopyIcon />,
                                () => navigator.clipboard.writeText(props.path),
                                "Path copied",
                            )}
                            {item(
                                "Copy file name",
                                <CopyIcon />,
                                () => navigator.clipboard.writeText(name),
                                "File name copied",
                            )}
                            {props.text !== undefined
                                ? item(
                                      "Copy contents",
                                      <CopyIcon />,
                                      () => navigator.clipboard.writeText(props.text ?? ""),
                                      "Contents copied",
                                  )
                                : null}
                        </DropdownMenuGroup>
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenu>
            <span aria-live="polite" className="sr-only" role="status">
                {outcome?.message}
            </span>
        </span>
    );
}
