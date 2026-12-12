import { FileAttachment } from "../../src/FileAttachment";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-049";

const column: Record<string, string> = {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "10px",
};

export function FileAttachmentPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A non-image file attachment with a compact treatment and a larger bounded card for chat message lists."
            title="FileAttachment"
        >
            <Specimen
                detail="stock Attachment · bounded 384px card · stacked metadata · download action"
                label="Chat-list attachment"
                number="01"
                stage="app"
            >
                <div style={column}>
                    <FileAttachment
                        name="Relay Flagship (standalone).html"
                        onOpen={() => {}}
                        size="283 KB"
                        variant="chat"
                    />
                    <FileAttachment
                        actionsVisible
                        name="Relay Flagship (standalone).html"
                        onOpen={() => {}}
                        size="283 KB"
                        variant="chat"
                    />
                </div>
                <DimensionRule label="58px high · never stretches beyond 384px · AttachmentAction download" />
            </Specimen>

            <Specimen
                detail="stock Attachment size sm · kind glyph · AttachmentTrigger over the tile"
                label="Compact attachment"
                number="02"
                stage="app"
            >
                <div style={column}>
                    <FileAttachment
                        name="Relay Flagship (standalone).html"
                        onOpen={() => {}}
                        size="283 KB"
                    />
                    <FileAttachment
                        kind="archive"
                        name="release-assets.zip"
                        onOpen={() => {}}
                        size="4.2 MB"
                    />
                    <FileAttachment name="notes.txt" onOpen={() => {}} />
                    <DimensionRule label="Attachment size sm" />
                </div>
            </Specimen>

            <Specimen
                detail="A long name truncates with an ellipsis; the size never shrinks"
                label="Truncation"
                number="03"
                stage="app"
            >
                <div style={{ width: "320px" }}>
                    <FileAttachment
                        name="Q3-mobile-launch-readiness-review-final-FINAL-v2.pdf"
                        onOpen={() => {}}
                        size="1.7 MB"
                    />
                </div>
            </Specimen>

            <Specimen
                detail="Read-only (no onOpen) renders a static div rather than a button"
                label="Read-only"
                number="04"
                stage="app"
            >
                <FileAttachment name="shared-config.json" size="12 KB" />
            </Specimen>
        </ComponentPage>
    );
}
