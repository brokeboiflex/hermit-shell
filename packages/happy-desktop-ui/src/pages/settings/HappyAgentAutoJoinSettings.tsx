import { useId } from "react";
import { Banner } from "../../Banner";
import { Spinner } from "../../components/ui/spinner";
import { FormRow } from "../../FormRow";
import { Switch } from "../../Switch";
import { HappyAgentSettingsPendingInline } from "./HappyAgentSettingsPending";

export interface HappyAgentAutoJoinSettingsProps {
    readonly connectionLabel: string;
    readonly status: "loading" | "ready" | "unsupported";
    readonly autoJoinEnabled?: boolean;
    readonly saving?: boolean;
    readonly unavailable?: string;
    readonly error?: string;
    readonly saveError?: string;
    onAutoJoinChange(enabled: boolean): void;
}

/** Shared presentation for the per-user membership preferences. */
export function HappyAgentAutoJoinSettings(
    props: HappyAgentAutoJoinSettingsProps & {
        readonly entity: "task" | "Surface";
        readonly label: string;
        readonly description: string;
        readonly unsupportedMessage?: string;
    },
) {
    const id = useId();
    // What the banners call the preference; the Surface one is autojoin.
    const Noun = { task: "Task", Surface: "Autojoin" }[props.entity];
    return (
        // Rows only: HappyAgentConnectionSettingsSection names the connection
        // and says once when it is unreachable; `unavailable` only disables here.
        <>
            {props.error || props.saveError || props.status === "unsupported" ? (
                <div className="flex flex-col gap-2">
                    {props.error ? (
                        <Banner tone="danger" title={`${Noun} settings unavailable`}>
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.saveError ? (
                        <Banner tone="danger" title={`${Noun} preference not saved`}>
                            {props.saveError}
                        </Banner>
                    ) : null}
                    {props.status === "unsupported" ? (
                        <Banner tone="neutral" title={`${Noun} settings unavailable`}>
                            {props.unsupportedMessage ??
                                "This connection does not provide user settings."}
                        </Banner>
                    ) : null}
                </div>
            ) : null}
            <FormRow
                control={
                    props.status === "loading" ? (
                        <HappyAgentSettingsPendingInline label="Reading preference…" />
                    ) : (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            {props.saving ? (
                                <>
                                    <Spinner />
                                    <span role="status">Saving…</span>
                                </>
                            ) : null}
                            <Switch
                                aria-label={props.label}
                                checked={props.autoJoinEnabled === true}
                                disabled={
                                    props.status !== "ready" ||
                                    props.saving === true ||
                                    props.unavailable !== undefined ||
                                    props.error !== undefined
                                }
                                id={id}
                                onChange={props.onAutoJoinChange}
                                size="small"
                            />
                        </div>
                    )
                }
                description={props.description}
                htmlFor={id}
                label={props.label}
            />
        </>
    );
}
