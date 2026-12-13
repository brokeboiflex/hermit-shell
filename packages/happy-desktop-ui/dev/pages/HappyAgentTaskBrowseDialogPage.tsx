import {
    HappyAgentTaskBrowseDialog,
    type HappyAgentTaskBrowseEntry,
} from "../../src/HappyAgentTaskBrowseDialog";
import { ComponentPage, Specimen } from "../kit";
import { DialogTrigger } from "../specimenDialog";

export const componentNumber = "C-286";

const PHOTO =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAT0lEQVR4nGPorvk+ufrTrOp3i6perqx8srHiwY6K2wfKrzNgFT1edokBq+j5srMMWEWvlZ5kwCp6r+QIA1bRp8X7GbCKvi3ezYBV9EvRNgD7aoNVazUeBQAAAABJRU5ErkJggg==";

/** Every way of closing the open state closes it; joining and opening close it too. */
function handlers(close: () => void) {
    return { onClose: close, onJoin: () => undefined, onOpen: close };
}

const TASKS: readonly HappyAgentTaskBrowseEntry[] = [
    {
        id: "task-launch",
        joined: true,
        name: "Ship the launch checklist",
        owner: { imageUrl: PHOTO, name: "Steve Korshakov" },
    },
    {
        id: "task-billing",
        joined: false,
        name: "Fix invoice rounding",
        owner: { name: "Ada Park" },
    },
    {
        id: "task-docs",
        joined: false,
        name: "Rewrite the onboarding guide so it reads well end to end for new members",
        owner: { imageUrl: PHOTO, name: "Grace Lin" },
    },
    { id: "task-orphan", joined: false, name: "Triage nightly failures", owner: {} },
];

/** A standalone Happy Agent: every task is the reader's own, so no owner is shown. */
const STANDALONE_TASKS: readonly HappyAgentTaskBrowseEntry[] = TASKS.map(
    ({ owner: _owner, ...task }) => task,
);

export function HappyAgentTaskBrowseDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Every active task on one Hermit Agent, each wearing its owner's face: join one, or open one already joined. Each trigger opens one state of the stock dialog, which shadcn draws over the whole window."
            title="HappyAgentTaskBrowseDialog"
        >
            <Specimen
                detail="480px · team · photo, initials, and generated faces · joined row offers Open"
                label="Default"
                number="01"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => <HappyAgentTaskBrowseDialog {...handlers(close)} tasks={TASKS} />}
                </DialogTrigger>
            </Specimen>

            <Specimen detail="480px · one join in flight" label="Joining" number="02" stage="app">
                <DialogTrigger>
                    {(close) => (
                        <HappyAgentTaskBrowseDialog
                            {...handlers(close)}
                            tasks={TASKS.map((task) =>
                                task.id === "task-billing" ? { ...task, joining: true } : task,
                            )}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · the host refused the last join"
                label="Error"
                number="03"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <HappyAgentTaskBrowseDialog
                            {...handlers(close)}
                            error="That task was archived before you joined it."
                            tasks={TASKS}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · Hermit Agent offline · Join unavailable"
                label="Unavailable"
                number="04"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <HappyAgentTaskBrowseDialog
                            {...handlers(close)}
                            joinDisabledReason="This Hermit Agent is reconnecting. Try again when it is online."
                            tasks={TASKS}
                        />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen
                detail="480px · standalone Hermit Agent · no owner face or name"
                label="Standalone"
                number="05"
                stage="app"
            >
                <DialogTrigger>
                    {(close) => (
                        <HappyAgentTaskBrowseDialog {...handlers(close)} tasks={STANDALONE_TASKS} />
                    )}
                </DialogTrigger>
            </Specimen>

            <Specimen detail="480px · no active tasks" label="Empty" number="06" stage="app">
                <DialogTrigger>
                    {(close) => <HappyAgentTaskBrowseDialog {...handlers(close)} tasks={[]} />}
                </DialogTrigger>
            </Specimen>
        </ComponentPage>
    );
}
