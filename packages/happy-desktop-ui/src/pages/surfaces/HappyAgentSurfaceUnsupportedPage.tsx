import type { CSSProperties } from "react";
import { PackageIcon } from "lucide-react";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "../../components/ui/empty";
import { HappyAgentSurfaceHeader } from "./HappyAgentSurfaceHeader";
import type { HappyAgentSurfaceView } from "./surfacePresentation";

export interface HappyAgentSurfaceUnsupportedPageProps {
    surface: HappyAgentSurfaceView;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentSurfaceUnsupportedPage — a Surface whose type this version of
 * Happy has no view for. It is still the same Surface everywhere else: its
 * header carries its name and members, and its sidebar row joins and leaves
 * it. Only its content is replaced, by a plain statement of why it is not
 * shown, and nothing is guessed in its place.
 */
export function HappyAgentSurfaceUnsupportedPage(props: HappyAgentSurfaceUnsupportedPageProps) {
    const type = props.surface.type.kind === "unsupported" ? props.surface.type.type : "todo";
    return (
        <div
            className={[
                "flex min-h-0 w-full min-w-0 flex-1 flex-col bg-background text-foreground",
                props.className,
            ]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-surface-unsupported"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <HappyAgentSurfaceHeader surface={props.surface} />
            <Empty>
                <EmptyHeader>
                    <EmptyMedia variant="icon">
                        <PackageIcon />
                    </EmptyMedia>
                    <EmptyTitle>Can’t show this yet</EmptyTitle>
                    <EmptyDescription>
                        {`It is a “${type}”, which this version of Hermit can’t show yet. Its members and its place in the sidebar work as usual.`}
                    </EmptyDescription>
                </EmptyHeader>
            </Empty>
        </div>
    );
}
