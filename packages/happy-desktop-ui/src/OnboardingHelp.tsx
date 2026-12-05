import { MenuButton } from "./MenuButton";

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

/** Somewhere to turn on every screen, without leaving the step you are on. */
export function OnboardingHelp(props: { onExternalOpen?(url: string): void }) {
    if (HELP_LINKS.length === 0) return null;
    return (
        <MenuButton
            align="end"
            icon="users"
            items={HELP_LINKS.map((link) => ({ id: link.id, kind: "item", label: link.label }))}
            label="Ask a question"
            menuLabel="Ask a question"
            placement="above"
            onSelect={(id) => {
                const link = HELP_LINKS.find((candidate) => candidate.id === id);
                if (link) props.onExternalOpen?.(link.url);
            }}
            size="medium"
            text="Ask a question"
            variant="ghost"
        />
    );
}
