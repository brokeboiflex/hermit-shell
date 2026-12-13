import { CircleAlertIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { Alert, AlertDescription } from "./components/ui/alert";
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "./components/ui/empty";
import { LottieScene } from "./LottieScene";
import magicWandStill from "./assets/animations/stills/magic-wand.webp?inline";

export type HappyAgentCreateTaskPageProps = {
    /**
     * What the task is for. A bug report is the same task, headed by the crow
     * and a word about why reports matter. Defaults to an ordinary task.
     */
    purpose?: "task" | "bugReport";
    /** A refused creation, stated here rather than thrown away. */
    error?: string;
    /** Why the task cannot currently be made on its Happy Agent. */
    submitDisabledReason?: string;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/**
 * C-287 HappyAgentCreateTaskPage — what a task is, standing in the body of the
 * conversation it is about to become.
 *
 * It is reached from the "+" on the sidebar's Tasks heading and rendered as
 * the empty content of a conversation view whose composer is the task's own:
 * the first message is written down there, and sending it is the one way the
 * task is made. Nothing is decided up here — the host names the task from that
 * first message — so this panel is only the magic wand (a piece of work
 * about to begin), the title, and a sentence about what a task is for. Under
 * them, why the task cannot be made right now, or why it was not.
 *
 * A bug report is a task with its own draft, so the same panel heads it: the
 * crow in place of the magic wand, and a word on why reports matter.
 *
 * Props only, and every state is directly renderable: fresh, one the machine
 * refused, one whose Happy Agent is away, and a bug report.
 */
const PURPOSES = {
    task: {
        scene: "magic-wand",
        motion: { play: "on-hover", rest: "start", still: magicWandStill },
        replayLabel: "Play the magic wand",
        title: "Create a new task",
        lede: "A task is one piece of work, big or small. It can reach across several projects and hand parts off to subtasks.",
    },
    bugReport: {
        scene: "crow-eating-worm",
        motion: {},
        replayLabel: "Play the crow again",
        title: "Create a bug report",
        lede: "Your report helps us reproduce what is different about your setup. Hermit is young and changing fast, so bugs come before features.",
    },
} as const;

export function HappyAgentCreateTaskPage(props: HappyAgentCreateTaskPageProps) {
    const purpose = PURPOSES[props.purpose ?? "task"];
    return (
        <Empty
            className={props.className}
            data-happy-desktop-ui="happy-agent-create-task"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <EmptyHeader data-happy-desktop-ui="happy-agent-create-task-header">
                <EmptyMedia data-happy-desktop-ui="happy-agent-create-task-stage">
                    {/* The magic wand is still on its first frame until a
                        pointer enters it: one whole play each time, then back
                        to that frame. The crow plays once as the bug report
                        opens, then replays on click. */}
                    <LottieScene
                        name={purpose.scene}
                        {...purpose.motion}
                        replayLabel={purpose.replayLabel}
                        size={80}
                    />
                </EmptyMedia>
                <EmptyTitle data-happy-desktop-ui="happy-agent-create-task-title">
                    <h1>{purpose.title}</h1>
                </EmptyTitle>
                <EmptyDescription data-happy-desktop-ui="happy-agent-create-task-lede">
                    {purpose.lede}
                </EmptyDescription>
            </EmptyHeader>
            {props.submitDisabledReason || props.error ? (
                <EmptyContent data-happy-desktop-ui="happy-agent-create-task-status">
                    {props.submitDisabledReason ? (
                        <p
                            className="text-muted-foreground"
                            data-happy-desktop-ui="happy-agent-create-task-reason"
                        >
                            {props.submitDisabledReason}
                        </p>
                    ) : null}
                    {props.error ? (
                        <Alert variant="destructive">
                            <CircleAlertIcon />
                            <AlertDescription>{props.error}</AlertDescription>
                        </Alert>
                    ) : null}
                </EmptyContent>
            ) : null}
        </Empty>
    );
}
