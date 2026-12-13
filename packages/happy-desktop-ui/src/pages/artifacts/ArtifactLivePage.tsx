import { useState, type CSSProperties, type ReactNode } from "react";
import { GlobeIcon } from "lucide-react";
import type { HappyAgentArtifactId, HappyAgentArtifactLive } from "happy-desktop-state";
import {
    browserFailureDescribe,
    type BrowserContentProps,
    type BrowserController,
    type BrowserFailure,
} from "../../BrowserPanel";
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
import { cn } from "../../lib/utils";

/**
 * What the viewer hands the host's browser for a live artifact's page. Where
 * its traffic goes and whose profile it runs in are the host's to add.
 */
export type ArtifactLivePageContentProps = Pick<
    BrowserContentProps,
    | "source"
    | "browserControllerReady"
    | "browserLoadingChanged"
    | "browserLocationChanged"
    | "browserTitleChanged"
    | "browserFailed"
>;

/**
 * Draws a live artifact's page through the network it was made on, in a
 * browser profile of that artifact's own: its cookies and storage are never
 * the workspace browser's or another artifact's.
 */
export type ArtifactLiveRenderer = (
    artifactId: HappyAgentArtifactId,
    live: HappyAgentArtifactLive,
    props: ArtifactLivePageContentProps,
) => ReactNode;

export interface ArtifactLivePageProps {
    artifactId: HappyAgentArtifactId;
    /** The address the version on screen recorded, and the network it is reached through. */
    live: HappyAgentArtifactLive;
    /**
     * The host's browser. Absent where the host has none, as in a browser
     * tab, in which case the page names the address instead of showing it.
     */
    renderContent?: ArtifactLiveRenderer;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * ArtifactLivePage — a live artifact's page filling the slot it is given.
 *
 * The page is a web address on the network of the agent that made it, so only
 * a host that can reach that network shows it; anywhere else the address is
 * named, never the placeholder files a live artifact carries for clients that
 * predate it. A load that fails is drawn over the guest the way a browser tab
 * draws it, so the guest keeps its process while the page comes back.
 *
 * A live page is a site written for a browser, so the slot under it gets the
 * paper a browser puts under a page that paints none (`--page-canvas`), and
 * the host's guest fills the slot.
 */
export function ArtifactLivePage(props: ArtifactLivePageProps) {
    const live = props.live;
    return (
        <div
            className={cn(
                "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden",
                "data-[state=page]:bg-(--page-canvas)",
                "[&>webview]:flex [&>webview]:min-h-0 [&>webview]:w-full [&>webview]:min-w-0 [&>webview]:flex-1 [&>webview]:border-0",
                props.className,
            )}
            data-happy-desktop-ui="happy-agent-artifact-live"
            data-state={props.renderContent ? "page" : "unavailable"}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.renderContent ? (
                /* Another address is another page: its guest, and any failure
                   the previous one reported, belong to the page that is gone. */
                <ArtifactLiveGuest
                    artifactId={props.artifactId}
                    key={`${live.networkId}\n${live.url}`}
                    live={live}
                    renderContent={props.renderContent}
                />
            ) : (
                <Empty>
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <GlobeIcon />
                        </EmptyMedia>
                        <EmptyTitle>This live page can’t be shown here</EmptyTitle>
                        <EmptyDescription>
                            It runs on the network of the agent that made it, which only the Hermit
                            desktop app can reach. Open it there to see it.
                        </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                        <p
                            className="m-0 font-mono text-xs break-all text-muted-foreground select-text"
                            data-happy-desktop-ui="happy-agent-artifact-live-address"
                        >
                            {live.url}
                        </p>
                    </EmptyContent>
                </Empty>
            )}
        </div>
    );
}

/**
 * One address, its guest, and what that guest last said about itself. The
 * failure is local UI state: it is what the engine reported about this page,
 * and a new navigation or a different document retires it.
 */
function ArtifactLiveGuest(props: {
    artifactId: HappyAgentArtifactId;
    live: HappyAgentArtifactLive;
    renderContent: ArtifactLiveRenderer;
}) {
    const [failure, failureSet] = useState<BrowserFailure | undefined>(undefined);
    const [controller, controllerSet] = useState<BrowserController | undefined>(undefined);
    const page = failure ? browserFailureDescribe(failure) : undefined;
    return (
        <>
            {props.renderContent(props.artifactId, props.live, {
                source: props.live.url,
                browserControllerReady: (next) => controllerSet(next),
                // The failure is reported before loading stops, so only a new
                // load retires it.
                browserLoadingChanged: (loading) => {
                    if (loading) failureSet(undefined);
                },
                browserLocationChanged: (url) =>
                    failureSet((current) =>
                        current?.url && current.url !== url ? undefined : current,
                    ),
                browserTitleChanged: () => undefined,
                browserFailed: (next) => failureSet(next),
            })}
            {page ? (
                // Covers the blank guest rather than replacing it, so the guest
                // keeps its size and process while the next attempt loads.
                <div
                    className="absolute inset-0 flex flex-col bg-background"
                    data-happy-desktop-ui="happy-agent-artifact-live-error"
                    role="alert"
                >
                    <Empty>
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <Icon name={page.icon} />
                            </EmptyMedia>
                            <EmptyTitle>{page.title}</EmptyTitle>
                            <EmptyDescription>{page.description}</EmptyDescription>
                        </EmptyHeader>
                        {controller || page.code ? (
                            <EmptyContent>
                                {controller ? (
                                    <Button
                                        onClick={() =>
                                            controller.browserLoad(failure?.url ?? props.live.url)
                                        }
                                        size="sm"
                                        variant="outline"
                                    >
                                        Try again
                                    </Button>
                                ) : null}
                                {page.code ? (
                                    <p
                                        className="m-0 font-mono text-xs text-muted-foreground"
                                        data-happy-desktop-ui="happy-agent-artifact-live-error-code"
                                    >
                                        {page.code}
                                    </p>
                                ) : null}
                            </EmptyContent>
                        ) : null}
                    </Empty>
                </div>
            ) : null}
        </>
    );
}
