import { useState } from "react";
import { Box } from "../../Box";
import { Button } from "../../Button";
import {
    happyAgentDeviceLinkFailureText,
    type HappyAgentDeviceLinkFailure,
    type HappyAgentDeviceLinkStep,
} from "./happyAgentDeviceLinkFailure";

/**
 * What went wrong while linking or removing a computer, in plain words, with
 * the Chief of Staff as the one way out. It is a part of the two device dialogs
 * (C-353, C-354), which reserve its room so it arriving resizes nothing.
 *
 * A reason there are no words for is the Happy Agent's own sentence, which is
 * cut at four lines here and whole in the title.
 */
export function HappyAgentDeviceLinkProblem(props: {
    readonly failure: HappyAgentDeviceLinkFailure;
    readonly step: HappyAgentDeviceLinkStep;
    /** What could not be done, over the reason. */
    readonly title?: string;
    /** Hands the failure to the Chief of Staff; rejects when it cannot be asked. */
    readonly onAssist?: () => Promise<void>;
}) {
    const text = happyAgentDeviceLinkFailureText(props.failure, props.step);
    // Asking is this failure's own short errand: a refused one takes the button
    // away rather than leaving one that leads nowhere.
    const [asking, setAsking] = useState<"idle" | "pending" | "refused">("idle");
    const assist = asking === "refused" ? undefined : props.onAssist;
    return (
        <Box
            className="happy-agent-device-problem"
            data-happy-desktop-ui="happy-agent-device-problem"
            role="alert"
        >
            {props.title ? (
                <span className="happy-agent-device-problem__title">{props.title}</span>
            ) : null}
            <span className="happy-agent-device-problem__text" title={text}>
                {text}
            </span>
            {assist ? (
                <Box className="happy-agent-device-problem__actions">
                    <Button
                        disabled={asking === "pending"}
                        onClick={() => {
                            setAsking("pending");
                            assist().then(
                                () => setAsking("idle"),
                                () => setAsking("refused"),
                            );
                        }}
                        size="small"
                        variant="secondary"
                    >
                        Ask Chief of Staff
                    </Button>
                </Box>
            ) : null}
        </Box>
    );
}
