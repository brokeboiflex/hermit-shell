import { Toasts, toastDismiss, toastErrorShow, type ToastErrorInput } from "../../src";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-359";

const noop = () => undefined;

/** The Hermit Agent's own words, as it reports imports it read but could not put into use. */
const DESCRIPTION =
    "Hermit couldn't load the imported MCP servers because its own MCP settings file ~/Happy/Config/mcp.toml is invalid. It will try again at the next sync.";

const TITLE = "Couldn’t apply Claude Code & Codex settings";

/** The window the toast lies over: wide and tall enough for the toast and its offsets. */
const FRAME = { width: 440, height: 260 } as const;

interface ToastSpecimen {
    /** The specimen's own region, so its toast shows there and in no other specimen. */
    readonly region: string;
    readonly number: string;
    readonly label: string;
    readonly detail: string;
    readonly toast: Omit<ToastErrorInput, "id" | "toasterId">;
}

const specimens: readonly ToastSpecimen[] = [
    {
        region: "toasts-error-action",
        number: "359.1",
        label: "Error with an action",
        detail: "Its title, the reason under it, the way out as the toast’s button, and a close button. It stays until closed, its action is taken, or its owner takes it away.",
        toast: {
            title: TITLE,
            description: DESCRIPTION,
            action: { label: "Open settings", onClick: noop },
        },
    },
    {
        region: "toasts-error",
        number: "359.2",
        label: "Error without an action",
        detail: "Nothing to offer but the reason: the text takes the button’s width, and only the close button takes it away.",
        toast: { title: TITLE, description: DESCRIPTION },
    },
    {
        region: "toasts-error-long-title",
        number: "359.3",
        label: "A title that wraps",
        detail: "Another machine named in the title, by the name the window shows it under: the title wraps rather than ending in an ellipsis.",
        toast: {
            title: `${TITLE} on Studio Mac Pro in the Upstairs Office`,
            description: DESCRIPTION,
            action: { label: "Open settings", onClick: noop },
        },
    },
];

/**
 * Shows a specimen's toast as its frame mounts and takes it away as it
 * unmounts. A ref callback, so the page opens on the toast without an effect;
 * made once per specimen here, so a render of the page shows it no second time.
 */
const toastShows = new Map(
    specimens.map((specimen) => [
        specimen.region,
        (node: HTMLDivElement | null) => {
            if (node === null) return undefined;
            toastErrorShow({ ...specimen.toast, id: specimen.region, toasterId: specimen.region });
            return () => toastDismiss(specimen.region);
        },
    ]),
);

export function ToastsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Where a window's toasts appear: shadcn's stock Sonner Toaster, mounted once at the window's root, in the window's own light or dark. An error toast is the destructive colour on the popover surface, at the window's bottom right, over whatever is there and moving none of it."
            title="Toasts"
        >
            {specimens.map((specimen) => (
                <Specimen
                    detail={specimen.detail}
                    key={specimen.region}
                    label={specimen.label}
                    number={specimen.number}
                >
                    {/* Containing paint makes the frame the box the fixed
                        toast region is placed in, as the app's window is. */}
                    <div
                        className="flex rounded-md border bg-background [contain:paint]"
                        data-toast-specimen={specimen.region}
                        ref={toastShows.get(specimen.region)}
                        style={{
                            width: `${FRAME.width}px`,
                            minWidth: `${FRAME.width}px`,
                            height: `${FRAME.height}px`,
                        }}
                    >
                        <Toasts id={specimen.region} />
                    </div>
                    <DimensionRule label={`${FRAME.width} × ${FRAME.height} window`} />
                </Specimen>
            ))}
        </ComponentPage>
    );
}
