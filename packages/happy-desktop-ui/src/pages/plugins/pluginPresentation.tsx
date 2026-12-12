import { useState } from "react";
import { PlugIcon } from "lucide-react";
import type {
    HappyAgentPluginImage,
    HappyAgentPluginInstallation,
    HappyAgentPluginInstallationStatus,
} from "happy-desktop-state";
import { Badge } from "../../components/ui/badge";
import { ItemMedia } from "../../components/ui/item";
import { Spinner } from "../../components/ui/spinner";
import { cn } from "../../lib/utils";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";

/**
 * A plugin's picture over its ThumbHash, or the plugin glyph when it has
 * none, as the media of its Item: the stock image media in a row, a larger
 * tile of the same look for the plugin's own page.
 */
export function PluginMark(props: {
    readonly image: HappyAgentPluginImage | null;
    readonly size: "row" | "hero";
}) {
    const placeholder = props.image?.thumbhash
        ? thumbhashDataUrl(props.image.thumbhash)
        : undefined;
    const mark = (
        <span
            aria-hidden="true"
            className={cn(
                "flex size-full items-center justify-center bg-muted bg-cover bg-center text-muted-foreground",
                props.size === "hero" && "size-14 overflow-hidden rounded-xl border",
            )}
            data-happy-desktop-ui="happy-agent-plugin-mark"
            data-size={props.size}
            {...(placeholder ? { style: { backgroundImage: `url("${placeholder}")` } } : {})}
        >
            {props.image ? (
                <img
                    alt=""
                    className="size-full object-cover"
                    draggable={false}
                    src={props.image.url}
                />
            ) : (
                <PlugIcon className={props.size === "hero" ? "size-6" : "size-4"} />
            )}
        </span>
    );
    return props.size === "row" ? (
        <ItemMedia variant="image">{mark}</ItemMedia>
    ) : (
        <ItemMedia>{mark}</ItemMedia>
    );
}

const STATUS_LABEL: Record<HappyAgentPluginInstallationStatus, string> = {
    active: "Ready",
    installing: "Installing…",
    failed: "Failed",
    notConfigured: "Needs setup",
    methodUnavailable: "Needs setup again",
};

/**
 * An installation's state as a stock Badge: a failure is the destructive
 * badge, an install under way carries the stock Spinner (badge-example "With
 * Spinner"), and every other state is an outline badge led by a dot in its
 * status colour (the domain's --success and --status-warning tokens).
 */
export function PluginInstallationStatus(props: {
    readonly installation: HappyAgentPluginInstallation;
}) {
    const status = props.installation.status;
    const label = props.installation.available ? STATUS_LABEL[status] : "Unavailable";
    if (props.installation.available && status === "failed")
        return (
            <Badge data-tone="failed" variant="destructive">
                {label}
            </Badge>
        );
    if (props.installation.available && status === "installing")
        return (
            <Badge data-tone="muted" variant="secondary">
                <Spinner data-icon="inline-start" />
                {label}
            </Badge>
        );
    const tone = !props.installation.available
        ? "muted"
        : status === "active"
          ? "ready"
          : "attention";
    return (
        <Badge data-tone={tone} variant="outline">
            <span
                aria-hidden="true"
                className={cn(
                    "size-1.5 rounded-full",
                    tone === "ready"
                        ? "bg-(--success)"
                        : tone === "attention"
                          ? "bg-(--status-warning)"
                          : "bg-muted-foreground",
                )}
            />
            {label}
        </Badge>
    );
}

/** How one installation is named beside its siblings: its label, or its number past the first. */
export function pluginInstallationTitle(installation: HappyAgentPluginInstallation): string {
    if (installation.label) return `${installation.name} · ${installation.label}`;
    return installation.ordinal > 1
        ? `${installation.name} ${String(installation.ordinal)}`
        : installation.name;
}

/**
 * Runs one promise-returning act from a control, holding it pending until it
 * settles and keeping the reason it was refused. Local to the control: the
 * store owns what the act changes.
 */
export function usePluginAct(): {
    readonly pending: boolean;
    readonly error: string | undefined;
    run(act: () => Promise<unknown>): Promise<boolean>;
    errorClear(): void;
} {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string>();
    return {
        pending,
        error,
        async run(act) {
            if (pending) return false;
            setPending(true);
            setError(undefined);
            try {
                await act();
                return true;
            } catch (refusal) {
                setError(refusal instanceof Error ? refusal.message : String(refusal));
                return false;
            } finally {
                setPending(false);
            }
        },
        errorClear: () => setError(undefined),
    };
}
