import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { ButtonGroup } from "../../components/ui/button-group";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { FieldGroup } from "../../components/ui/field";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { TextField } from "../../TextField";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One tier as Settings shows it. The ids are the caller's own, handed back unchanged. */
export interface HappyAgentFileTierRow<TierId extends string = string> {
    readonly id: TierId;
    /** What its section is called. Blank while it is being written. */
    readonly name: string;
    /** Glob patterns, one per line of the field, kept verbatim. */
    readonly patterns: readonly string[];
}

/** Which way a tier moves in the match order. */
export type HappyAgentFileTierMoveDirection = "earlier" | "later";

export interface HappyAgentFileTierSettingsProps<TierId extends string = string> {
    /** The tiers, in match order. */
    readonly tiers: readonly HappyAgentFileTierRow<TierId>[];
    /** False once the list holds as many tiers as it may, or cannot be edited at all. */
    readonly canAdd?: boolean;
    /** Why the tiers cannot be read right now, when they cannot. */
    readonly unavailable?: string;
    onTierAdd(): void;
    onTierNameChange(tierId: TierId, name: string): void;
    onTierPatternsChange(tierId: TierId, patterns: readonly string[]): void;
    onTierMove(tierId: TierId, direction: HappyAgentFileTierMoveDirection): void;
    onTierRemove(tierId: TierId): void;
}

/**
 * The tiers every Changes listing splits secondary files into.
 *
 * One list for every project and node: which files count as secondary is a
 * habit of the reader's, and a tier that matches nothing in a listing is not
 * shown there. Each tier is a stock Card of its own (its place in the match
 * order as the title, the move and remove buttons as a ButtonGroup in its
 * CardAction, its name and its patterns as the content), since a changed file
 * goes to the first tier it
 * matches and the order is part of the setting. Every edit applies as it is
 * made: this is how the reader looks at their own changes, so there is nothing
 * to save.
 *
 * Props only: the caller owns the tiers and answers every handler.
 */
export function HappyAgentFileTierSettings<TierId extends string>(
    props: HappyAgentFileTierSettingsProps<TierId>,
) {
    const canAdd = props.canAdd !== false;
    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title="Hermit Agent reconnecting">
                    {props.unavailable}
                </Banner>
            ) : null}
            <HappyAgentSettingsSection>
                <FormRow
                    control={
                        <Button
                            disabled={!canAdd}
                            icon="plus"
                            onClick={props.onTierAdd}
                            size="small"
                            variant="secondary"
                            {...(canAdd || props.unavailable
                                ? {}
                                : { title: "Remove a tier to add another." })}
                        >
                            Add tier
                        </Button>
                    }
                    description="Matching changed files get their own section below the rest. One glob per line; ! excludes."
                    label="Tiers"
                />
            </HappyAgentSettingsSection>
            {props.tiers.length === 0 ? (
                <EmptyState
                    description="Every changed file is listed together."
                    icon="files"
                    size="inline"
                    title="No tiers yet"
                />
            ) : (
                <HappyAgentSettingsSection
                    description="A changed file goes to the first tier it matches."
                    rows="cards"
                    title="In match order"
                >
                    {props.tiers.map((tier, index) => (
                        <Card
                            aria-label={`Tier ${String(index + 1)}`}
                            data-happy-desktop-ui="happy-agent-file-tier"
                            key={tier.id}
                            role="group"
                        >
                            <CardHeader>
                                <CardTitle data-happy-desktop-ui="happy-agent-file-tier-order">
                                    Tier {index + 1}
                                </CardTitle>
                                <CardAction>
                                    <ButtonGroup aria-label={`Tier ${String(index + 1)} order`}>
                                        <Button
                                            aria-label="Move earlier"
                                            disabled={index === 0}
                                            icon="chevron-up"
                                            iconOnly
                                            onClick={() => props.onTierMove(tier.id, "earlier")}
                                            size="small"
                                            title="Move earlier"
                                            variant="secondary"
                                        />
                                        <Button
                                            aria-label="Move later"
                                            disabled={index === props.tiers.length - 1}
                                            icon="chevron-down"
                                            iconOnly
                                            onClick={() => props.onTierMove(tier.id, "later")}
                                            size="small"
                                            title="Move later"
                                            variant="secondary"
                                        />
                                        <Button
                                            aria-label="Remove tier"
                                            icon="trash"
                                            iconOnly
                                            onClick={() => props.onTierRemove(tier.id)}
                                            size="small"
                                            title="Remove tier"
                                            variant="secondary"
                                        />
                                    </ButtonGroup>
                                </CardAction>
                            </CardHeader>
                            <CardContent>
                                <FieldGroup>
                                    <TextField
                                        aria-label={`Tier ${String(index + 1)} name`}
                                        // A tier is added blank, and naming it
                                        // is the next thing anyone does.
                                        autoFocus={tier.name === "" && tier.patterns.length === 0}
                                        fullWidth
                                        onValueChange={(name) =>
                                            props.onTierNameChange(tier.id, name)
                                        }
                                        placeholder="Name, e.g. Tests"
                                        value={tier.name}
                                    />
                                    <TextField
                                        aria-label={`Tier ${String(index + 1)} patterns`}
                                        fullWidth
                                        multiline
                                        onValueChange={(value) =>
                                            props.onTierPatternsChange(tier.id, value.split("\n"))
                                        }
                                        placeholder={"*.test.ts\n__snapshots__/"}
                                        rows={3}
                                        value={tier.patterns.join("\n")}
                                    />
                                </FieldGroup>
                            </CardContent>
                        </Card>
                    ))}
                </HappyAgentSettingsSection>
            )}
        </>
    );
}
