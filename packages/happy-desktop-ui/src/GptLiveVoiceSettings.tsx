import { CircleAlertIcon, CopyIcon, HistoryIcon } from "lucide-react";
import { useId } from "react";
import type { HappyAgentMenusSnapshot, HappyAgentThinkingLevel } from "happy-desktop-state";
import { Alert, AlertDescription, AlertTitle } from "./components/ui/alert";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardFooter,
    CardHeader,
    CardTitle,
} from "./components/ui/card";
import { Field, FieldLabel } from "./components/ui/field";
import { Spinner } from "./components/ui/spinner";
import { Textarea } from "./components/ui/textarea";
import { ComposerModelControl, type ComposerModelControlProps } from "./ComposerModelControl";
import { FormRow } from "./FormRow";
import { HappyAgentSessionControls } from "./HappyAgentSessionControls";
import { Switch } from "./Switch";
import { HappyAgentSettingsSection } from "./pages/settings/HappyAgentSettingsShell";

export interface GptLiveVoiceSettingsProps {
    /** Set until the machine has answered, so nothing is shown that it did not say. */
    loading?: boolean;
    /** Why there is nothing to edit: the machine could not be read, or has no voice settings. */
    unavailable?: string;
    /** The controller picker: the session model picker, opened on the controller in effect. */
    controller?: ComposerModelControlProps;
    /** Menus snapshot for the controller model so an inline Effort picker can sit beside it. */
    readonly controllerMenus?: HappyAgentMenusSnapshot;
    readonly onControllerEffortChange?: (effort?: HappyAgentThinkingLevel) => void;
    /** Why the controller in effect is not exactly the one chosen, in the machine's words. */
    controllerNotice?: string;
    fastMode: boolean;
    /** Why Fast mode cannot be had for the controller model; absent when it can. */
    fastModeUnavailable?: string;
    onFastModeChange(enabled: boolean): void;
    /** What the editor holds: the unsaved draft while there is one, else the prompt in effect. */
    prompt: string;
    /** The machine keeps a prompt of the reader's own rather than the shipped one. */
    promptCustom: boolean;
    /** There is an unsaved draft for Save to keep or Cancel to drop. */
    promptEditing: boolean;
    onPromptChange(text: string): void;
    onPromptSave(): void;
    onPromptCancel(): void;
    onPromptReset(): void;
    /** An established call can explicitly reload a successfully saved prompt. */
    promptRestart?: "available" | "restarting";
    onPromptRestart?(): void;
    promptRestartError?: string;
    /** Copies the shipped prompt; nothing is saved. */
    onPromptDefaultCopy(): void;
    /** A change is on its way to the machine. */
    saving?: boolean;
    /** Why the last change was refused, in the machine's words. */
    saveError?: string;
}

/**
 * The voice controller and prompt a call starts with. Both belong to the
 * machine, so every window shows the same ones, and both are read when a call
 * starts, so a change here applies from the next call.
 */
export function GptLiveVoiceSettings(props: GptLiveVoiceSettingsProps) {
    const fastModeId = useId();
    const promptId = useId();
    if (props.loading)
        return (
            <HappyAgentSettingsSection rows="cards" title="Voice controller">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Spinner />
                    <span>Reading voice settings…</span>
                </div>
            </HappyAgentSettingsSection>
        );
    if (props.unavailable)
        return (
            <HappyAgentSettingsSection rows="cards" title="Voice controller">
                <Alert role="status">
                    <CircleAlertIcon />
                    <AlertTitle>Voice settings unavailable</AlertTitle>
                    <AlertDescription>{props.unavailable}</AlertDescription>
                </Alert>
            </HappyAgentSettingsSection>
        );
    const hasControllerEffortPicker = Boolean(
        props.controllerMenus &&
        props.controllerMenus.effortOptions.length > 0 &&
        props.onControllerEffortChange,
    );
    return (
        <div className="flex w-full flex-col gap-8" data-happy-desktop-ui="gpt-live-voice-settings">
            <HappyAgentSettingsSection
                description="Changes apply from the next call."
                title="Voice controller"
            >
                <FormRow
                    control={
                        props.controller ? (
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <ComposerModelControl
                                    {...props.controller}
                                    align={props.controller.align ?? "end"}
                                    hideEffortLabel={hasControllerEffortPicker}
                                />
                                {hasControllerEffortPicker ? (
                                    <HappyAgentSessionControls
                                        disabled={props.controller.disabled}
                                        fields={["effort"]}
                                        menus={props.controllerMenus}
                                        onEffortChange={props.onControllerEffortChange}
                                    />
                                ) : null}
                            </div>
                        ) : null
                    }
                    description={props.controllerNotice ?? "The model voice hands your requests to"}
                    label="Model"
                />
                <FormRow
                    control={
                        <Switch
                            aria-label="Fast mode"
                            checked={props.fastMode && props.fastModeUnavailable === undefined}
                            disabled={props.fastModeUnavailable !== undefined}
                            id={fastModeId}
                            onChange={props.onFastModeChange}
                            size="small"
                        />
                    }
                    description={
                        props.fastModeUnavailable ??
                        "Asks for the priority tier: quicker answers, at a higher cost."
                    }
                    htmlFor={fastModeId}
                    label="Fast mode"
                />
            </HappyAgentSettingsSection>
            <HappyAgentSettingsSection
                description="What voice is told when a call starts. Changes apply from the next call."
                rows="cards"
                title="Voice prompt"
            >
                <Card data-happy-desktop-ui="gpt-live-voice-prompt">
                    <CardHeader>
                        <CardTitle>
                            <Badge
                                data-happy-desktop-ui="gpt-live-voice-prompt-status"
                                variant={props.promptCustom ? "default" : "secondary"}
                            >
                                {props.promptCustom ? "Custom" : "Default"}
                            </Badge>
                        </CardTitle>
                        <CardAction>
                            <Button onClick={props.onPromptDefaultCopy} size="sm" variant="ghost">
                                <CopyIcon data-icon="inline-start" />
                                Copy default
                            </Button>
                            <Button
                                disabled={!props.promptCustom || props.saving}
                                onClick={props.onPromptReset}
                                size="sm"
                                variant="ghost"
                            >
                                <HistoryIcon data-icon="inline-start" />
                                Reset saved prompt
                            </Button>
                        </CardAction>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-col gap-2">
                            <Field>
                                <FieldLabel className="sr-only" htmlFor={promptId}>
                                    Voice prompt
                                </FieldLabel>
                                <Textarea
                                    id={promptId}
                                    onChange={(event) =>
                                        props.onPromptChange(event.currentTarget.value)
                                    }
                                    rows={14}
                                    value={props.prompt}
                                />
                            </Field>
                            {props.saveError ? (
                                <Alert variant="destructive">
                                    <CircleAlertIcon />
                                    <AlertTitle>Not saved</AlertTitle>
                                    <AlertDescription>{props.saveError}</AlertDescription>
                                </Alert>
                            ) : null}
                            {props.promptRestartError ? (
                                <Alert variant="destructive">
                                    <CircleAlertIcon />
                                    <AlertTitle>Call not restarted</AlertTitle>
                                    <AlertDescription>{props.promptRestartError}</AlertDescription>
                                </Alert>
                            ) : null}
                        </div>
                    </CardContent>
                    {props.promptRestart || props.promptEditing ? (
                        <CardFooter className="justify-end gap-2">
                            {props.promptRestart ? (
                                <Button
                                    disabled={
                                        props.saving ||
                                        props.saveError !== undefined ||
                                        props.promptRestart === "restarting"
                                    }
                                    onClick={props.onPromptRestart}
                                    size="sm"
                                    variant="outline"
                                >
                                    {props.promptRestart === "restarting" ? (
                                        <Spinner data-icon="inline-start" />
                                    ) : null}
                                    {props.promptRestart === "restarting"
                                        ? "Restarting call…"
                                        : "Restart call to apply changes"}
                                </Button>
                            ) : null}
                            {props.promptEditing ? (
                                <>
                                    <Button
                                        disabled={props.saving}
                                        onClick={props.onPromptCancel}
                                        size="sm"
                                        variant="outline"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        disabled={props.saving}
                                        onClick={props.onPromptSave}
                                        size="sm"
                                    >
                                        {props.saving ? <Spinner data-icon="inline-start" /> : null}
                                        Save
                                    </Button>
                                </>
                            ) : null}
                        </CardFooter>
                    ) : null}
                </Card>
            </HappyAgentSettingsSection>
        </div>
    );
}
