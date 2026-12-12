import { Card, CardContent } from "../../src/components/ui/card";
import { Item, ItemContent, ItemMedia, ItemTitle } from "../../src/components/ui/item";
import { Icon, iconNames, type IconName } from "../../src/Icon";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-002";
const SIZES = [14, 16, 20] as const;
const OPTICAL_ROW: IconName[] = [
    "home",
    "inbox",
    "chat",
    "agents",
    "search",
    "spark",
    "branch",
    "check-circle",
    "bell",
    "star",
    "send",
    "terminal",
];
/* Shapes whose ink sits differently in their box: framed (compose, archive), a
   circle, the pencil, the plus and the cross, a branch and a clock face. */
const KEYLINE_ROW: IconName[] = [
    "compose",
    "edit",
    "archive",
    "check-circle",
    "plus",
    "close",
    "branch",
    "history",
];
const KEYLINE_SIZES = [12, 14, 16, 20] as const;
/* currentColor by default; a semantic tint is a token class, never a hex. */
const TINTS = [
    { className: "text-foreground", label: "foreground" },
    { className: "text-muted-foreground", label: "muted-foreground" },
    { className: "text-primary", label: "primary" },
    { className: "text-destructive", label: "destructive" },
    { className: "text-chart-1", label: "chart-1" },
    { className: "text-chart-2", label: "chart-2" },
] as const;

/** One curated name at the three sizes it is drawn at most, as an outline Item. */
function GlyphCell(props: { name: IconName }) {
    return (
        <Item size="sm" variant="outline">
            <ItemMedia>
                {SIZES.map((size) => (
                    <Icon key={size} name={props.name} size={size} />
                ))}
            </ItemMedia>
            <ItemContent>
                <ItemTitle>{props.name}</ItemTitle>
            </ItemContent>
        </Item>
    );
}

/** The optical row, bare on the surface it sits on. */
function OpticalRow() {
    return (
        <div className="flex gap-3">
            {OPTICAL_ROW.map((name) => (
                <Icon key={name} name={name} size={20} />
            ))}
        </div>
    );
}

export function IconPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Icon"
            summary="The curated house icon names, each drawn by a lucide-react icon — the icon library shadcn uses — at the size the call site asks for, in currentColor."
        >
            <Specimen
                number="01"
                label="Glyph set"
                detail={`All ${iconNames.length} curated names at 14 / 16 / 20 px`}
                stage="app"
            >
                <div className="flex w-full flex-col gap-3">
                    <div className="grid grid-cols-4 gap-2">
                        {iconNames.map((name) => (
                            <GlyphCell key={name} name={name} />
                        ))}
                    </div>
                    <DimensionRule label="cell sizes 14 / 16 / 20 px" />
                </div>
            </Specimen>

            <Specimen
                number="02"
                label="Size ramp"
                detail="12 / 14 / 16 (default) / 18 / 20 px — the stroke scales with the box"
                stage="surface"
            >
                <div className="flex items-end gap-5">
                    {([12, 14, 16, 18, 20] as const).map((size) => (
                        <div className="flex flex-col items-center gap-1.5" key={size}>
                            <Icon name="inbox" size={size} />
                            <span className="font-mono text-xs text-muted-foreground">{size}</span>
                        </div>
                    ))}
                </div>
            </Specimen>

            <Specimen
                number="03"
                label="Color"
                detail="currentColor by default · a token text class for a semantic tint"
                stage="surface"
            >
                <div className="flex items-end gap-5">
                    {TINTS.map((tint) => (
                        <div className="flex flex-col items-center gap-1.5" key={tint.label}>
                            <Icon className={tint.className} name="check-circle" size={20} />
                            <span className="font-mono text-xs text-muted-foreground">
                                {tint.label}
                            </span>
                        </div>
                    ))}
                </div>
            </Specimen>

            <Specimen
                number="03b"
                label="Keylines"
                detail="Framed, round, diagonal and cross shapes at 12 / 14 / 16 / 20 px"
                stage="surface"
            >
                <div className="flex flex-col gap-2.5">
                    {KEYLINE_SIZES.map((size) => (
                        <div className="flex items-center gap-4" key={size}>
                            <span className="w-5 font-mono text-xs text-muted-foreground">
                                {size}
                            </span>
                            {KEYLINE_ROW.map((name) => (
                                <Icon key={name} name={name} size={size} />
                            ))}
                        </div>
                    ))}
                    <DimensionRule label="compose · edit · archive · check-circle · plus · close · branch · history" />
                </div>
            </Specimen>

            <Specimen
                number="04"
                label="Optical row on the chrome and on a card"
                detail="The same glyphs on the sidebar surface and on a stock Card — switch Appearance to see both schemes"
                stage="chrome"
            >
                <OpticalRow />
                <Card>
                    <CardContent>
                        <OpticalRow />
                    </CardContent>
                </Card>
            </Specimen>
        </ComponentPage>
    );
}
