import { CheckIcon, XIcon } from "lucide-react";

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
 * lists, each its name over a plain list in the row description's type (the
 * muted foreground at text-sm, as a FieldDescription sets it). Shared items
 * carry a check, withheld items a cross, so the two lists read apart at a
 * glance without relying on colour alone.
 */
export function DataDisclosure(props: DataDisclosureProps) {
    return (
        <div
            className="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-6"
            data-happy-desktop-ui="data-disclosure"
            data-testid={props["data-testid"]}
        >
            {props.groups.map((group) => (
                <section
                    className="flex min-w-0 flex-col gap-2"
                    data-kind={group.kind}
                    key={group.kind}
                >
                    <h3 className="text-sm font-medium">{group.title}</h3>
                    <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
                        {group.items.map((item) => (
                            <li className="flex items-start gap-2" key={item}>
                                {group.kind === "shared" ? (
                                    <CheckIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
                                ) : (
                                    <XIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
                                )}
                                <span className="min-w-0">{item}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}
