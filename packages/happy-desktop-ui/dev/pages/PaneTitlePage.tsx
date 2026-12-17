import { PaneTitle } from "../../src/PaneTitle";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-357";

/** The band a title heads, at the height and hairline of a pane's tab bar. */
function Band(props: { children: React.ReactNode }) {
    return (
        <div className="flex h-10 w-140 items-center border-b border-border px-1">
            {props.children}
        </div>
    );
}

export function PaneTitlePage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The name of the one document a pane shows, heading its band in place of tabs. A renamable title is a quiet ghost button; pressing it turns it into a field holding the whole name, selected, that Enter or leaving keeps and Escape puts back."
            title="Pane title"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="folder glyph, then the session's name · press it to rename in place"
                    label="Renamable"
                    number="PT-01"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Band>
                            <PaneTitle
                                icon="folder"
                                onRename={() => {}}
                                title="Find mansion assets"
                            />
                        </Band>
                        <DimensionRule label="ghost button 28 high · icon 16 · gap 6 · field the same height, sized to the name, 96–480 wide" />
                    </div>
                </Specimen>
                <Specimen
                    detail="a title something else names — a subtask's, say — is plain text, not a control"
                    label="Read-only"
                    number="PT-02"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Band>
                            <PaneTitle icon="folder" title="Fix the flaky upload test" />
                        </Band>
                        <DimensionRule label="text 28 high · pad 0 8 · no hover fill" />
                    </div>
                </Specimen>
                <Specimen
                    detail="a long name truncates at the end inside the band rather than pushing the band's controls away"
                    label="Long name"
                    number="PT-03"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Band>
                            <PaneTitle
                                icon="folder"
                                onRename={() => {}}
                                title="Address local sessions by URL through a cloud-shaped router and keep the sidebar where it was"
                            />
                        </Band>
                        <DimensionRule label="min-width 0 · ellipsis" />
                    </div>
                </Specimen>
                <Specimen
                    detail="a document laid over the conversation, such as a review of the whole change, names itself and offers the way back"
                    label="With close"
                    number="PT-04"
                    stage="app"
                >
                    <div style={{ padding: "24px" }}>
                        <Band>
                            <PaneTitle
                                closeLabel="Close review"
                                icon="file-diff"
                                onClose={() => {}}
                                title="Review changes"
                            />
                        </Band>
                        <DimensionRule label="close 28 square ghost · gap 4" />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
