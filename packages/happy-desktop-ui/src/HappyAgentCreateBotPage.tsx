import { CircleAlertIcon } from "lucide-react";
import { useId, type CSSProperties } from "react";
import robotStill from "./assets/animations/stills/robot.webp?inline";
import { Alert, AlertDescription } from "./components/ui/alert";
import { Button } from "./components/ui/button";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "./components/ui/empty";
import { Field, FieldDescription, FieldLabel } from "./components/ui/field";
import { Input } from "./components/ui/input";
import { LottieScene } from "./LottieScene";

export type HappyAgentCreateBotPageProps = {
    /** The chosen name. Blank, the host names the bot from its first message. */
    name: string;
    /** True while the bot is being made: the surface stays up and inert. */
    submitting?: boolean;
    /** A refused creation, stated here rather than thrown away. */
    error?: string;
    /** Why the bot cannot currently be made on its Happy Agent. */
    submitDisabledReason?: string;
    onNameChange: (name: string) => void;
    /** Makes the bot without saying anything to it. */
    onSubmit: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-238 HappyAgentCreateBotPage — what is decided about a bot before it exists,
 * standing in the body of the conversation it is about to become.
 *
 * It is reached from the "+" on the sidebar's Bots heading and rendered as the
 * empty content of a conversation view whose composer is the bot's own: the
 * first message is written down there, where every later one will be, and
 * sending it makes the bot on the way. A bot is given no picture here: it
 * wears the placeholder its id picks, as the phone draws it. So this panel is
 * the robot (an agent ready to be told what to do), the title, a sentence
 * about what a bot is for, and the name — which may be left blank for the host
 * to give from the first message — with Create beside it for making the bot
 * without saying anything to it yet. Nothing here is required.
 *
 * Props only, and every state is directly renderable: fresh, filled in, a
 * creation in flight, one the machine refused, and one whose Happy Agent is
 * away. The draft belongs to the caller, so navigating away and back keeps it.
 */
export function HappyAgentCreateBotPage(props: HappyAgentCreateBotPageProps) {
    const nameId = useId();
    const submitting = props.submitting === true;
    const submittable = !submitting && props.submitDisabledReason === undefined;
    const submit = () => {
        if (submittable) props.onSubmit();
    };
    return (
        <Empty
            className={props.className}
            data-happy-desktop-ui="happy-agent-create-bot"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <EmptyHeader data-happy-desktop-ui="happy-agent-create-bot-header">
                <EmptyMedia data-happy-desktop-ui="happy-agent-create-bot-stage">
                    {/* Still until a pointer enters it: one play each time,
                        then back to the resting robot. */}
                    <LottieScene
                        name="robot"
                        play="on-hover"
                        replayLabel="Play the robot"
                        size={80}
                        still={robotStill}
                    />
                </EmptyMedia>
                <EmptyTitle data-happy-desktop-ui="happy-agent-create-bot-title">
                    <h1>Create a new bot</h1>
                </EmptyTitle>
                <EmptyDescription data-happy-desktop-ui="happy-agent-create-bot-lede">
                    A bot is like a colleague: one lasting conversation with a folder of its own.
                    Tell it what to do in your first message.
                </EmptyDescription>
            </EmptyHeader>
            {/* The name, and Create beside it: the last thing decided up here.
                The other way of making the bot is the send below. Under them,
                why the bot cannot be made right now, or why it was not. */}
            <EmptyContent data-happy-desktop-ui="happy-agent-create-bot-below">
                <Field data-happy-desktop-ui="happy-agent-create-bot-row" orientation="horizontal">
                    <FieldLabel className="sr-only" htmlFor={nameId}>
                        Name
                    </FieldLabel>
                    <Input
                        data-testid="happy-agent-create-bot-name"
                        disabled={submitting}
                        id={nameId}
                        onChange={(event) => props.onNameChange(event.currentTarget.value)}
                        onKeyDown={(event) => {
                            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                            event.preventDefault();
                            submit();
                        }}
                        placeholder="Name, generated if left blank"
                        value={props.name}
                    />
                    <Button
                        disabled={!submittable}
                        onClick={submit}
                        title={props.submitDisabledReason}
                        variant="outline"
                    >
                        {submitting ? "Creating…" : "Create"}
                    </Button>
                </Field>
                {props.submitDisabledReason ? (
                    <FieldDescription data-happy-desktop-ui="happy-agent-create-bot-reason">
                        {props.submitDisabledReason}
                    </FieldDescription>
                ) : null}
                {props.error ? (
                    <Alert variant="destructive">
                        <CircleAlertIcon />
                        <AlertDescription>{props.error}</AlertDescription>
                    </Alert>
                ) : null}
            </EmptyContent>
        </Empty>
    );
}
