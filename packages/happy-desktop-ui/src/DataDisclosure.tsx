import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./components/ui/collapsible";
import { FieldDescription } from "./components/ui/field";
import { Item, ItemContent, ItemGroup, ItemMedia } from "./components/ui/item";

/** One side of a disclosure: what is shared, or what never is. */
export interface DataDisclosureGroup {
    readonly kind: "shared" | "withheld";
    readonly title: string;
    readonly items: readonly string[];
}

export interface DataDisclosureProps {
    readonly groups: readonly DataDisclosureGroup[];
    readonly "data-testid"?: string;
}

/**
 * Says plainly what a feature sends and what it never sends, as side-by-side
 * collapsible groups of stock Items. Shared items carry a check, withheld
 * items a cross, so the two lists read apart at a glance without relying on
 * colour alone.
 */
export function DataDisclosure(props: DataDisclosureProps) {
    return (
        <div
            className="flex flex-wrap gap-6"
            data-happy-desktop-ui="data-disclosure"
            data-testid={props["data-testid"]}
        >
            {props.groups.map((group) => (
                <Collapsible
                    className="flex min-w-60 flex-1 flex-col gap-2"
                    data-kind={group.kind}
                    defaultOpen
                    key={group.kind}
                >
                    <CollapsibleTrigger
                        render={
                            <Button className="group/disclosure w-full" size="sm" variant="ghost" />
                        }
                    >
                        <span className="flex w-full items-center justify-between gap-2">
                            <span>{group.title}</span>
                            <ChevronDownIcon className="transition-transform group-aria-expanded/disclosure:rotate-180" />
                        </span>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                        <ItemGroup>
                            {group.items.map((item) => (
                                <Item key={item} role="listitem" size="xs">
                                    <ItemMedia className="mt-0.5 self-start" variant="icon">
                                        {group.kind === "shared" ? <CheckIcon /> : <XIcon />}
                                    </ItemMedia>
                                    <ItemContent className="min-w-0">
                                        <FieldDescription>{item}</FieldDescription>
                                    </ItemContent>
                                </Item>
                            ))}
                        </ItemGroup>
                    </CollapsibleContent>
                </Collapsible>
            ))}
        </div>
    );
}
