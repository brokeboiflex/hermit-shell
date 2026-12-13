import { Button } from "./components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "./components/ui/card";

export type WorkCoordinationSummaryProps = {
    title: string;
    text: string;
    links: readonly { id: string; label: string; onOpen: () => void }[];
};

/**
 * The useful outcome of agent coordination, with links to the work it affects:
 * a stock Card whose header names the outcome, whose content states it, and
 * whose footer holds one outline Button per piece of affected work.
 */
export function WorkCoordinationSummary(props: WorkCoordinationSummaryProps) {
    return (
        <Card className="w-full max-w-xl self-start" data-happy-desktop-ui="work-coordination">
            <CardHeader>
                <CardTitle>{props.title}</CardTitle>
            </CardHeader>
            <CardContent>
                <p>{props.text}</p>
            </CardContent>
            {props.links.length ? (
                <CardFooter className="gap-2">
                    {props.links.map((link) => (
                        <Button key={link.id} onClick={link.onOpen} size="sm" variant="outline">
                            {link.label}
                        </Button>
                    ))}
                </CardFooter>
            ) : null}
        </Card>
    );
}
