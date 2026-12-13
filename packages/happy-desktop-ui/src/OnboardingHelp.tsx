import { UsersIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";

interface HelpLink {
    readonly id: string;
    readonly label: string;
    readonly url: string;
}

/**
 * Where somebody stuck during first-run setup can go, and to whom. Upstream's
 * list was Happy's Discord, Happy's authors on X and Happy's issue tracker,
 * none of which answers for Hermit, and Hermit has no public channel yet, so
 * the list is empty and the menu stays hidden. Adding a link here brings it
 * back on every setup screen.
 */
const HELP_LINKS: readonly HelpLink[] = [];

/** Somewhere to turn on every screen, without leaving the step you are on: a stock DropdownMenu. */
export function OnboardingHelp(props: { onExternalOpen?(url: string): void }) {
    if (HELP_LINKS.length === 0) return null;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" />}>
                <UsersIcon data-icon="inline-start" />
                Ask a question
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top">
                <DropdownMenuGroup>
                    {HELP_LINKS.map((link) => (
                        <DropdownMenuItem
                            key={link.id}
                            onClick={() => props.onExternalOpen?.(link.url)}
                        >
                            {link.label}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
