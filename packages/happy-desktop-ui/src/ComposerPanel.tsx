import type { CSSProperties, ReactNode } from "react";
import { XIcon } from "lucide-react";
import { Button } from "./components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import { ScrollArea } from "./Scrollbar";

export type ComposerPanelProps = {
    /** What the reading is, said in the words the command that opened it uses. */
    title: string;
    /** A word about the reading's own freshness, beside the title. */
    status?: string;
    /**
     * Puts the panel away. It is required rather than optional: a reading the
     * reader cannot close is one they are stuck in.
     */
    onClose: () => void;
    /** The reading itself — a content block, not a surface of its own. */
    children: ReactNode;
    className?: string;
    "data-testid"?: string;
    /** Layout placement only (margin, position). */
    style?: CSSProperties;
};

/**
 * ComposerPanel — a bounded, dismissible card the write end carries directly
 * above the composer: a stock Card size="sm" whose CardHeader names the
 * reading (CardTitle, CardDescription) and holds the close Button in its
 * CardAction, and whose CardContent scrolls inside a capped native scroller,
 * as card-example's scrollable content does.
 *
 * It exists because a reading about the session — what its subagents are doing,
 * what it has spent — is not a place to go. Given the whole surface it replaces
 * the transcript with a screen that has no way back; given this card it sits in
 * the one part of the conversation the reader cannot scroll away from, while
 * the transcript stays where it was. Its height is capped and its body scrolls,
 * so a session with forty subagents in it takes no more room than a session
 * with one.
 *
 * Props only: it holds nothing, fetches nothing, and reports the close upward.
 */
export function ComposerPanel(props: ComposerPanelProps) {
    return (
        <section
            className={["flex w-full flex-none flex-col", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="composer-panel"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <Card size="sm">
                <CardHeader data-happy-desktop-ui="composer-panel-header">
                    <CardTitle data-happy-desktop-ui="composer-panel-title">
                        {props.title}
                    </CardTitle>
                    {props.status === undefined ? null : (
                        <CardDescription data-happy-desktop-ui="composer-panel-status">
                            {props.status}
                        </CardDescription>
                    )}
                    <CardAction>
                        <Button
                            aria-label={`Close ${props.title}`}
                            onClick={props.onClose}
                            size="icon-sm"
                            variant="ghost"
                        >
                            <XIcon />
                        </Button>
                    </CardAction>
                </CardHeader>
                <CardContent data-happy-desktop-ui="composer-panel-body">
                    {/* Capped so a long reading never pushes the transcript off
                        the surface it is a reading about; the viewport term keeps
                        that promise in the smallest window. */}
                    <ScrollArea
                        axes="both"
                        className="max-h-[min(15rem,35vh)]"
                        data-scrollbar-always=""
                        viewportClassName="flex flex-col"
                    >
                        {props.children}
                    </ScrollArea>
                </CardContent>
            </Card>
        </section>
    );
}
