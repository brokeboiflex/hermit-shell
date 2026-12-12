import { type CSSProperties } from "react";
import { Button } from "./components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "./components/ui/card";
import { cn } from "./lib/utils";
import { LottieScene, type LottieSceneName } from "./LottieScene";

/** One of the two ways forward: a picture, what it means, and the button for it. */
export interface SetupChoiceOption {
    /** Stable identity, reported to `onSelect` and used as the React key. */
    readonly id: string;
    /** The animation that stands for this choice. */
    readonly scene: LottieSceneName;
    readonly title: string;
    readonly description: string;
    /** What its button says. Names the act, not the option: "Use this setup". */
    readonly actionLabel: string;
    /**
     * `primary` for the one recommended way; anything else draws the outline
     * button, so a fork with no recommendation has none.
     */
    readonly actionVariant?: "primary" | "secondary" | "ghost" | "danger" | "success";
    readonly disabled?: boolean;
}

export interface SetupChoiceProps {
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
    /** One available path, or two equal choices in left-to-right order. */
    readonly options:
        | readonly [SetupChoiceOption]
        | readonly [SetupChoiceOption, SetupChoiceOption];
    onSelect(id: string): void;
}

/**
 * C-251 SetupChoice — a fork in setup, drawn as the two ways themselves: two
 * equal stock Cards side by side, each the animation that stands for a choice,
 * its title and description, and the button that takes it in the card footer.
 *
 * The clickable thing is the button, not the card: the art is just art and its
 * own replay never reads as choosing. The cards share one grid row, so they are
 * the same height whatever their words weigh and both buttons land on one line.
 *
 * Props only: no selected state. Picking is an event; what happens next belongs
 * to the flow that asked the question.
 */
export function SetupChoice(props: SetupChoiceProps) {
    return (
        <div
            className={cn(
                "grid w-full gap-4",
                props.options.length > 1 ? "grid-cols-2" : "grid-cols-1",
                props.className,
            )}
            data-happy-desktop-ui="setup-choice"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {props.options.map((option) => (
                <Card
                    data-happy-desktop-ui="setup-choice-panel"
                    data-id={option.id}
                    key={option.id}
                >
                    <CardHeader>
                        <div className="mb-2 flex size-22 items-center justify-center">
                            <LottieScene name={option.scene} replayLabel={option.title} size={88} />
                        </div>
                        <CardTitle>{option.title}</CardTitle>
                        <CardDescription>{option.description}</CardDescription>
                    </CardHeader>
                    <CardFooter className="mt-auto">
                        <Button
                            className="w-full"
                            disabled={option.disabled}
                            onClick={() => props.onSelect(option.id)}
                            variant={option.actionVariant === "primary" ? "default" : "outline"}
                        >
                            {option.actionLabel}
                        </Button>
                    </CardFooter>
                </Card>
            ))}
        </div>
    );
}
