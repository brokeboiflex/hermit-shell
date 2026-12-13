import { Button } from "../../components/ui/button";
import {
    Item,
    ItemActions,
    ItemContent,
    ItemMedia,
    ItemSeparator,
    ItemTitle,
} from "../../components/ui/item";
import { Switch } from "../../components/ui/switch";
import { cn } from "../../lib/utils";
import {
    FeedClusterGlyph,
    FeedSubjectAvatar,
    type HappyAgentFeedCluster,
} from "./feedPresentation";

/**
 * Every cluster row is this tall, so a long list of them is laid out without
 * measuring: the stock Item's 1px border and 10px block padding around its
 * 28px Peek button, and the 1px ItemSeparator under it.
 */
export const HAPPY_AGENT_FEED_CLUSTER_ROW_HEIGHT = 51;

export interface HappyAgentFeedClusterRowProps {
    cluster: HappyAgentFeedCluster;
    /** The row's place among its card's rows: the last draws no rule under it. */
    first: boolean;
    last: boolean;
    /** Follows the cluster, or mutes it. */
    onFollowChange: (clusterId: string, following: boolean) => void;
    /** Shows what is going on in the cluster without following it. */
    onPeek: (clusterId: string) => void;
}

/**
 * One place the feed gathers from, as a stock Item: its avatar, a way to look
 * in, and whether the reader follows it. Following is a stock Switch so
 * muting reads as the same control turned off; while the change is on its
 * way the switch shows where it is going and refuses another press. A muted
 * place's name is set in muted type.
 */
export function HappyAgentFeedClusterRow(props: HappyAgentFeedClusterRowProps) {
    const cluster = props.cluster;
    const following = cluster.state === "subscribed";
    return (
        <div className="flex min-w-0 flex-1 flex-col">
            <Item
                className="flex-1"
                data-cluster-id={cluster.id}
                data-first={props.first ? "" : undefined}
                data-happy-desktop-ui="happy-agent-feed-cluster"
                data-last={props.last ? "" : undefined}
                data-state={cluster.state}
            >
                <ItemMedia>
                    <FeedSubjectAvatar face={cluster.face} size="sm">
                        <FeedClusterGlyph kind={cluster.kind} size={16} />
                    </FeedSubjectAvatar>
                </ItemMedia>
                <ItemContent className="min-w-0">
                    <ItemTitle className="max-w-full">
                        <span
                            className={cn(
                                "min-w-0 truncate",
                                cluster.state === "muted" && "text-muted-foreground",
                            )}
                        >
                            {cluster.label}
                        </span>
                    </ItemTitle>
                </ItemContent>
                <ItemActions>
                    <Button onClick={() => props.onPeek(cluster.id)} size="sm" variant="ghost">
                        Peek
                    </Button>
                    <Switch
                        aria-label={`Follow ${cluster.label}`}
                        checked={following}
                        disabled={cluster.pending === true}
                        onCheckedChange={(checked) => props.onFollowChange(cluster.id, checked)}
                        size="sm"
                    />
                </ItemActions>
            </Item>
            {props.last ? null : <ItemSeparator className="my-0 flex-none" />}
        </div>
    );
}
