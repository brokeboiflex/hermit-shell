import { type CSSProperties } from "react";
import { Button } from "./components/ui/button";

export type AudienceValue = "people" | "agents";
export type AudienceToggleProps = {
    className?: string;
    "data-testid"?: string;
    disabled?: boolean;
    onChange?: (value: AudienceValue) => void;
    /** Layout placement only (margin, position). */
    style?: CSSProperties;
    value: AudienceValue;
};
/**
 * C-065 AudienceToggle — says who the message is for and switches it: a quiet
 * ghost xs Button beneath the input. Click and Shift+Tab switch the
 * host-owned audience.
 */
export function AudienceToggle(props: AudienceToggleProps) {
    return (
        <span className={props.className} style={props.style}>
            <Button
                aria-label={
                    props.value === "people"
                        ? "Switch to talk to agents"
                        : "Switch to talk to people"
                }
                aria-pressed={props.value === "people"}
                data-happy-desktop-ui="audience-toggle"
                data-testid={props["data-testid"]}
                data-value={props.value}
                disabled={props.disabled}
                onClick={() => props.onChange?.(props.value === "people" ? "agents" : "people")}
                size="xs"
                title={`Shift+Tab switches to talk to ${props.value === "people" ? "agents" : "people"}`}
                variant="ghost"
            >
                {props.value === "people" ? "Talk to people" : "Talk to agents"}
            </Button>
        </span>
    );
}
