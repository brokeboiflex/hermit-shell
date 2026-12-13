import { Badge } from "../../src/Badge";
import { Box } from "../../src/Box";
import { Button } from "../../src/Button";
import { FieldGroup, FieldSeparator } from "../../src/components/ui/field";
import { FormRow } from "../../src/FormRow";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-029";
export function FormRowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Settings row on a stock shadcn Field: FieldContent with the label and optional description, then the control, inline (horizontal) or stacked (vertical). Rows carry no divider; a list is a FieldGroup, split by FieldSeparators."
            title="Form row"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="inline · label + description"
                    label="Inline"
                    number="F-01"
                    stage="surface"
                >
                    <div style={{ display: "grid", width: "440px", padding: "24px", gap: "8px" }}>
                        <DimensionRule label="width 440 · control right-aligned" />
                        <FormRow
                            control={
                                <Button size="small" variant="secondary">
                                    Change
                                </Button>
                            }
                            description="Applies across every workspace on this device"
                            htmlFor="theme"
                            label="Appearance"
                        />
                    </div>
                </Specimen>

                <Specimen
                    detail="inline · label only · no description"
                    label="Label only"
                    number="F-02"
                    stage="surface"
                >
                    <div style={{ display: "grid", width: "440px", padding: "24px" }}>
                        <FormRow
                            control={
                                <Button
                                    aria-label="Edit display name"
                                    icon="edit"
                                    iconOnly
                                    size="small"
                                    variant="ghost"
                                />
                            }
                            label="Display name"
                        />
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="stacked · control below the text"
                    label="Stacked"
                    number="F-03"
                    stage="surface"
                >
                    <div style={{ display: "grid", width: "440px", padding: "24px", gap: "8px" }}>
                        <DimensionRule label="stacked · control left-aligned below" />
                        <FormRow
                            align="start"
                            control={
                                <Button size="medium" variant="secondary" width={220}>
                                    Upload a new avatar
                                </Button>
                            }
                            description="PNG or JPG, at least 256×256 pixels"
                            label="Profile photo"
                            layout="stacked"
                        />
                    </div>
                </Specimen>

                <Specimen
                    detail="align start vs center against a two-line text block"
                    label="Vertical align"
                    number="F-04"
                    stage="surface"
                >
                    <div style={{ display: "grid", width: "440px", padding: "24px", gap: "16px" }}>
                        <FormRow
                            align="center"
                            control={<Badge label="PRO" variant="accent" />}
                            description="align=center keeps the badge on the middle line"
                            label="Plan"
                        />
                        <FormRow
                            align="start"
                            control={<Badge label="ADMIN" variant="success" />}
                            description="align=start pins the badge to the first line"
                            label="Role"
                        />
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="rows in a stock FieldGroup, split by FieldSeparators"
                    label="Settings list"
                    number="F-05"
                    stage="surface"
                >
                    <div style={{ width: "480px", padding: "24px" }}>
                        <FieldGroup>
                            <FormRow
                                control={
                                    <Button size="small" variant="secondary">
                                        Manage
                                    </Button>
                                }
                                description="Require a code from an authenticator app on sign in"
                                label="Two-factor authentication"
                            />
                            <FieldSeparator />
                            <FormRow
                                control={<Badge icon="check" label="ON" variant="success" />}
                                description="Show a preview of new messages in notifications"
                                label="Message previews"
                            />
                            <FieldSeparator />
                            <FormRow
                                control={
                                    <Box
                                        height={24}
                                        style={{
                                            borderRadius: "calc(var(--radius) * 0.6)",
                                            background: "var(--text-link)",
                                        }}
                                        width={24}
                                    />
                                }
                                description="Accent color used across the app"
                                label="Theme color"
                            />
                            <FieldSeparator />
                            <FormRow
                                control={
                                    <Button size="small" variant="danger">
                                        Sign out
                                    </Button>
                                }
                                description="End this session on this device"
                                label="Sessions"
                            />
                        </FieldGroup>
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
