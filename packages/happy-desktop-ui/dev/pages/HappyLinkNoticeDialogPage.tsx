import { HappyLinkNoticeDialog, type HappyLinkNoticeView } from "../../src/HappyLinkNoticeDialog";
import { ComponentPage, Specimen } from "../kit";
import { DialogTrigger } from "../specimenDialog";

export const componentNumber = "C-333";

const SPECIMENS: readonly {
    readonly label: string;
    readonly detail: string;
    readonly view: HappyLinkNoticeView;
}[] = [
    {
        label: "Unknown server",
        detail: "no connection is the server the link names",
        view: { kind: "unknownServer" },
    },
    {
        label: "Unreachable",
        detail: "the server is known but did not come online within a minute",
        view: { kind: "unreachable", label: "Example Engineering" },
    },
    {
        label: "Unsupported",
        detail: "a link with no server, or one Hermit for desktop does not open",
        view: { kind: "unsupported" },
    },
];

export function HappyLinkNoticeDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Why a Hermit link from a browser or another app was not opened. A link opens only on the server it names, so the notice never offers another one. Each trigger opens one notice in the stock dialog, which shadcn draws over the whole window."
            title="HappyLinkNoticeDialog"
        >
            {SPECIMENS.map((specimen, index) => (
                <Specimen
                    detail={`480px card · centered · ${specimen.detail}`}
                    key={specimen.label}
                    label={specimen.label}
                    number={String(index + 1).padStart(2, "0")}
                    stage="app"
                >
                    <DialogTrigger>
                        {(close) => <HappyLinkNoticeDialog onClose={close} view={specimen.view} />}
                    </DialogTrigger>
                </Specimen>
            ))}
        </ComponentPage>
    );
}
