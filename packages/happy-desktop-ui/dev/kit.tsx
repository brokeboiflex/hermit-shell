import { Fragment, type ReactNode } from "react";
import { Badge } from "../src/components/ui/badge";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "../src/components/ui/card";
import { Separator } from "../src/components/ui/separator";
/*
 * Shared workbench fixtures. Blueprint pages compose these primitives;
 * page-specific arrangement uses inline styles so the shared workbench.css
 * stays page-agnostic.
 *
 * Every frame is a stock shadcn Card: the page's title card follows the
 * section cards of shadcn's dashboard-01 block, and a specimen follows the
 * card example's "Content Edge to Edge" (a header, then a border-t region
 * running to the card's edges). The plain elements around and inside the cards
 * keep the class names pages and the capture tools select.
 */
export function DimensionRule(props: { label: string }) {
    return (
        <span className="dimension-rule" aria-hidden="true">
            <i />
            <b>{props.label}</b>
            <i />
        </span>
    );
}

/** The surface a specimen's component sits on: the page, the window chrome, or a card. */
type SpecimenStage = "chrome" | "app" | "surface";

const stageSurfaces: Record<SpecimenStage, string> = {
    app: "bg-background text-foreground",
    chrome: "bg-sidebar text-sidebar-foreground",
    surface: "bg-card text-card-foreground",
};

/** A specimen's header: its label and measurement note, with its number as a badge. */
function SpecimenHeader(props: { detail: string; label: string; number: string }) {
    return (
        <CardHeader>
            <CardTitle>{props.label}</CardTitle>
            <CardDescription>{props.detail}</CardDescription>
            <CardAction>
                <Badge variant="outline">{props.number}</Badge>
            </CardAction>
        </CardHeader>
    );
}

export function Specimen(props: {
    children: ReactNode;
    detail: string;
    label: string;
    number: string;
    stage?: SpecimenStage;
}) {
    const stage = props.stage ?? "app";
    return (
        <article className="specimen flex min-w-0 flex-col">
            <Card className="flex-1">
                <SpecimenHeader detail={props.detail} label={props.label} number={props.number} />
                <CardContent className="-mb-(--card-spacing) flex flex-1 flex-col px-0">
                    {/* The surface the component lives on, under the 16px
                        drafting grid, so every fixture origin lands on a grid
                        intersection. */}
                    <div
                        className={`specimen-stage flex flex-1 flex-col items-start gap-4 border-t p-8 ${stageSurfaces[stage]}`}
                        data-stage={stage}
                    >
                        {props.children}
                    </div>
                </CardContent>
            </Card>
        </article>
    );
}
/**
 * Hosts one production desktop page at 100% scale, at the minimum-window
 * geometry unless a window size is given. `screen` names the viewport for
 * `pnpm blueprint:screens`, which captures every named viewport on a page.
 */
export function FullScreenSpecimen(props: {
    children: ReactNode;
    detail: string;
    label: string;
    number: string;
    screen?: string;
    window?: { readonly width: number; readonly height: number };
}) {
    const size = props.window
        ? {
              width: `${props.window.width}px`,
              minWidth: `${props.window.width}px`,
              height: `${props.window.height}px`,
              minHeight: `${props.window.height}px`,
          }
        : undefined;
    return (
        <article className="specimen full-screen-specimen flex min-w-0 flex-col">
            <Card>
                <SpecimenHeader detail={props.detail} label={props.label} number={props.number} />
                <CardContent className="-mb-(--card-spacing) px-0">
                    {/* The stage owns the scrolling and spans its whole region; the
                        gutter around the viewport belongs to the inset so it
                        survives scrolling. */}
                    <div className="full-screen-stage flex overflow-auto border-t bg-background">
                        <div className="full-screen-inset">
                            <div
                                className="full-screen-viewport"
                                data-screen={props.screen}
                                style={size}
                            >
                                {props.children}
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </article>
    );
}

export function ComponentPage(props: {
    children: ReactNode;
    contract?: "Props only" | "Surface store";
    number: string;
    summary: string;
    title: string;
    /** A wide desktop specimen needs a card that contains its full capture. */
    width?: number;
}) {
    const meta = [
        { label: "Framework", value: "React" },
        { label: "Contract", value: props.contract ?? "Props only" },
        { label: "Capture", value: "2× retina" },
    ];
    return (
        <main
            className="component-page"
            style={props.width === undefined ? undefined : { width: props.width }}
        >
            <Card>
                <CardHeader>
                    <CardDescription>Component plan</CardDescription>
                    <CardTitle>
                        <h1>{props.title}</h1>
                    </CardTitle>
                    <CardDescription>{props.summary}</CardDescription>
                    <CardAction>
                        <Badge variant="outline">{props.number}</Badge>
                    </CardAction>
                </CardHeader>
                <CardFooter className="border-t">
                    {/* Label over value, columns split by vertical separators, as
                        in the separator example's "Vertical Menu". */}
                    <dl className="flex items-center gap-4 text-sm">
                        {meta.map((entry, index) => (
                            <Fragment key={entry.label}>
                                {index > 0 ? <Separator orientation="vertical" /> : null}
                                <div className="flex flex-col gap-1">
                                    <dt className="text-xs text-muted-foreground">{entry.label}</dt>
                                    <dd className="font-medium">{entry.value}</dd>
                                </div>
                            </Fragment>
                        ))}
                    </dl>
                </CardFooter>
            </Card>
            {props.children}
        </main>
    );
}
