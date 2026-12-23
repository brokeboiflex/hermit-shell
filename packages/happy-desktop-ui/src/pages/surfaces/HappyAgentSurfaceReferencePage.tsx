import type { CSSProperties } from "react";
import type { HappyAgentSurfaceReferenceKind } from "happy-desktop-state";
import { Button } from "../../components/ui/button";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import { Icon } from "../../Icon";
import {
    HappyAgentSurfaceHeader,
    type HappyAgentSurfaceChatToggle,
} from "./HappyAgentSurfaceHeader";
import { surfaceTypeIcon, type HappyAgentSurfaceView } from "./surfacePresentation";

/** What a reference Surface's page can say about what it points at. */
export type HappyAgentSurfaceReferenceView =
    /** Not resolved for this reader yet; it will be in a moment. */
    | { readonly phase: "resolving" }
    | {
          readonly phase: "available";
          readonly kind: HappyAgentSurfaceReferenceKind;
          /** The target's own, current name. */
          readonly name: string;
      }
    | { readonly phase: "unavailable"; readonly kind: HappyAgentSurfaceReferenceKind };

export interface HappyAgentSurfaceReferencePageProps {
    surface: HappyAgentSurfaceView;
    reference: HappyAgentSurfaceReferenceView;
    /** Opens the target where it always opens. */
    onOpen: () => void;
    /** The Surface's shared chat, toggled from the header. */
    chat?: HappyAgentSurfaceChatToggle;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

const OPEN_LABELS = {
    artifact: "Open artifact",
    bot: "Open chat",
} as const satisfies Record<HappyAgentSurfaceReferenceKind, string>;

const GONE = {
    artifact: "It was deleted, or you can’t see it. It stays here in case it comes back.",
    bot: "It was archived, or you can’t see it. It stays here in case it comes back.",
} as const satisfies Record<HappyAgentSurfaceReferenceKind, string>;

/**
 * HappyAgentSurfaceReferencePage — an artifact or bot kept among the Surfaces,
 * when opening its row did not go straight to it: it has not been resolved
 * yet, or it is no longer there for this reader. Opening an available one goes
 * where it always opens — the artifact viewer, or the bot's own chat — so this
 * page never stands in for that.
 *
 * A target that is gone is said quietly, not as a failure: the Surface keeps
 * its place and its name, and comes back to life if the target does.
 */
export function HappyAgentSurfaceReferencePage(props: HappyAgentSurfaceReferencePageProps) {
    const reference = props.reference;
    const body = () => {
        switch (reference.phase) {
            case "resolving":
                return null;
            case "available":
                return (
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <Icon name={surfaceTypeIcon({ kind: reference.kind })} />
                            </EmptyMedia>
                            <EmptyTitle>{reference.name}</EmptyTitle>
                        </EmptyHeader>
                        <EmptyContent>
                            <Button onClick={props.onOpen} variant="outline">
                                {OPEN_LABELS[reference.kind]}
                            </Button>
                        </EmptyContent>
                    </Empty>
                );
            case "unavailable":
                return (
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <Icon name={surfaceTypeIcon({ kind: reference.kind })} />
                            </EmptyMedia>
                            <EmptyTitle>{`${props.surface.name} isn’t available`}</EmptyTitle>
                            <EmptyDescription>{GONE[reference.kind]}</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                );
        }
    };
    return (
        <div
            className={[
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-surface-reference"
            data-phase={reference.phase}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <HappyAgentSurfaceHeader
                {...(props.chat ? { chat: props.chat } : {})}
                surface={props.surface}
            />
            {body()}
        </div>
    );
}
