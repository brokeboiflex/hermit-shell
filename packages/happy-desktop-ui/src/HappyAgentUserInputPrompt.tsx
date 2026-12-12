import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { userInputRuleText, type HappyAgentUserInputPromptVariant } from "./userInputRule";
import type { HappyAgentUserInputRequest, UserError } from "happy-desktop-state";
import { Banner } from "./Banner";
import { Badge } from "./components/ui/badge";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardFooter } from "./components/ui/card";
import { Checkbox } from "./components/ui/checkbox";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSet,
    FieldTitle,
} from "./components/ui/field";
import { cn } from "./lib/utils";
import { renderMessageMarkdown } from "./MessageMarkdown";
import { ShimmerText } from "./ShimmerText";

export type HappyAgentUserInputAnswerMap = Record<string, string[]>;

/**
 * Whether the prompt follows transcript or inbox spacing. `card` frames the
 * question in the transcript's text column; `flat` inherits the inbox row around it.
 */
export type { HappyAgentUserInputPromptVariant };

export type HappyAgentUserInputPromptProps = {
    request: HappyAgentUserInputRequest;
    /**
     * Authoritative settled answers freeze the prompt in place: the same
     * questions, options, and footer, read-only, with the answers ticked.
     */
    resolvedAnswers?: Readonly<Record<string, readonly string[]>>;
    /** Absent when this surface can display choices but cannot submit them. */
    onAnswer?: (requestId: string, answers: HappyAgentUserInputAnswerMap) => void;
    /**
     * What is ticked right now, for an owner that keeps the selection across
     * view changes. Left out, the card keeps its own selection.
     */
    selection?: Readonly<Record<string, readonly string[]>>;
    /** Reports the whole selection after each tick, for an owner that keeps it. */
    onSelectionChange?: (requestId: string, answers: HappyAgentUserInputAnswerMap) => void;
    /** Disables the controls while a prior submission is in flight. */
    pending?: boolean;
    /** Disables only submission while keeping local option selection editable. */
    submitDisabled?: boolean;
    submitDisabledReason?: string;
    /** Last failed answer submission; retry resubmits the retained selections. */
    error?: UserError;
    /** The complete failed payload, including any text submitted through a composer. */
    retryAnswers?: Readonly<Record<string, readonly string[]>>;
    /** Defaults to `card`; see `HappyAgentUserInputPromptVariant`. */
    variant?: HappyAgentUserInputPromptVariant;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

function toggleValue(current: readonly string[], value: string, multiSelect: boolean): string[] {
    if (multiSelect)
        return current.includes(value)
            ? current.filter((entry) => entry !== value)
            : [...current, value];
    return current.includes(value) ? [] : [value];
}

/**
 * HappyAgentUserInputPrompt — renders a `HappyAgentUserInputRequest` as shadcn's
 * field composition. Each question is a FieldSet: its name as the
 * `variant="label"` FieldLegend with the selection rule beside it in a Badge,
 * the question itself as the FieldDescription, and its options as the field
 * docs' choice cards (a FieldLabel around a horizontal Field holding the
 * Checkbox and the option's FieldTitle and FieldDescription). A free-form
 * question holds one line for its reply instead.
 *
 * In the transcript (`card`) the questions sit in a small stock Card whose
 * CardFooter holds Submit; in the inbox (`flat`) the same sections stand in the
 * row without a frame.
 *
 * With `resolvedAnswers` it is the same card frozen: every option stays where
 * it was with the answers ticked, nothing can be changed, and its height is the
 * height it had when it was submitted. Single-select questions clear other
 * options; multi-select questions accumulate. Submit calls
 * `onAnswer(requestId, { [questionId]: string[] })` with the chosen option
 * labels, and is blocked until every `required` question has at least one
 * selection.
 *
 * The request's shared Markdown `context` reads above the first question, in
 * both the pending and answered states, through the chat's own Markdown
 * renderer, so the background reads exactly as the agent's replies do.
 *
 * The selection is the card's own state unless the owner keeps it through
 * `selection`/`onSelectionChange`, so choices can survive view changes before
 * they are submitted through the card.
 *
 * The transcript's row model (`conversationRowHeight.ts`) lays this card out
 * from the same stock geometry; a change here changes it there.
 */
export function HappyAgentUserInputPrompt(props: HappyAgentUserInputPromptProps) {
    const { request } = props;
    const idPrefix = useId();
    const [ownAnswers, setOwnAnswers] = useState<HappyAgentUserInputAnswerMap>({});
    const resolved = props.resolvedAnswers !== undefined;
    const controlled = props.selection !== undefined || resolved;
    const variant = props.variant ?? "card";
    const answers: HappyAgentUserInputAnswerMap = controlled
        ? Object.fromEntries(
              Object.entries(props.resolvedAnswers ?? props.selection ?? {}).map(([id, values]) => [
                  id,
                  [...values],
              ]),
          )
        : ownAnswers;

    const select = (questionId: string, value: string, multiSelect: boolean) => {
        const next: HappyAgentUserInputAnswerMap = {
            ...answers,
            [questionId]: toggleValue(answers[questionId] ?? [], value, multiSelect),
        };
        if (!controlled) setOwnAnswers(next);
        props.onSelectionChange?.(request.requestId, next);
    };

    /* Settled or in flight, the options stay where they are and cannot change. */
    const frozen = resolved || props.pending === true;
    const complete = request.questions.every(
        (question) => !question.required || (answers[question.id]?.length ?? 0) > 0,
    );

    const context = request.context ? (
        <div
            // The agent's background reads as one more block of its reply: the
            // chat's Markdown body at the transcript's 16px prose size.
            className="happy-message__body--markdown min-w-0 text-base wrap-break-word"
            data-happy-desktop-ui="happy-agent-user-input-context"
        >
            {renderMessageMarkdown(request.context)}
        </div>
    ) : null;

    const questions = (
        <FieldGroup data-happy-desktop-ui="happy-agent-user-input-questions">
            {request.questions.map((question, questionIndex) => {
                const selected = answers[question.id] ?? [];
                /* A free-form question holds one line for its reply from the
                   start, so answering it changes no size: it asks for the
                   reply, then quotes it on that same line. An answer to an
                   offered question that no option names is the person's own
                   message below, and the frozen form stays as it was. */
                const reply = selected
                    .filter((answer) => !question.options.some((option) => option.label === answer))
                    .join(", ");
                const replyLine =
                    question.options.length > 0
                        ? undefined
                        : !resolved
                          ? { text: "Waiting for your reply", placeholder: true }
                          : reply
                            ? { text: reply, placeholder: false }
                            : {
                                  text: question.required ? "No answer" : "Skipped",
                                  placeholder: true,
                              };
                return (
                    <FieldSet
                        // A native fieldset is never narrower than its
                        // min-content; min-w-0 keeps it in the card's column.
                        className="min-w-0"
                        data-happy-desktop-ui="happy-agent-user-input-question"
                        data-question-id={question.id}
                        key={question.id}
                    >
                        <FieldLegend variant="label">
                            {/* One 20px line in every engine: the Badge is a flex
                                item beside the name, not an inline box on its
                                baseline, and drops under it when the card is
                                too narrow for both. */}
                            <span className="flex flex-wrap items-center gap-x-2">
                                <span data-happy-desktop-ui="happy-agent-user-input-header">
                                    {question.header}
                                </span>
                                <Badge
                                    data-happy-desktop-ui="happy-agent-user-input-rule"
                                    variant="secondary"
                                >
                                    {userInputRuleText(question, variant)}
                                </Badge>
                            </span>
                        </FieldLegend>
                        <FieldDescription data-happy-desktop-ui="happy-agent-user-input-prompt">
                            {question.question}
                        </FieldDescription>
                        {replyLine ? (
                            <p
                                className={cn(
                                    "truncate",
                                    replyLine.placeholder && "text-muted-foreground",
                                )}
                                data-happy-desktop-ui="happy-agent-user-input-answers"
                                data-placeholder={replyLine.placeholder ? "" : undefined}
                                title={replyLine.placeholder ? undefined : reply}
                            >
                                {replyLine.text}
                            </p>
                        ) : (
                            <FieldGroup data-slot="checkbox-group">
                                {question.options.map((option, optionIndex) => {
                                    const optionId = `${idPrefix}-${String(questionIndex)}-${String(optionIndex)}`;
                                    const checked = selected.includes(option.label);
                                    return (
                                        <FieldLabel
                                            data-happy-desktop-ui="happy-agent-user-input-option"
                                            data-disabled={frozen ? "" : undefined}
                                            data-selected={checked ? "" : undefined}
                                            htmlFor={optionId}
                                            key={option.label}
                                        >
                                            <Field
                                                // Settled, what was chosen reads at full
                                                // strength and the options passed over recede.
                                                data-disabled={
                                                    frozen && !checked ? true : undefined
                                                }
                                                orientation="horizontal"
                                            >
                                                <Checkbox
                                                    checked={checked}
                                                    disabled={frozen}
                                                    id={optionId}
                                                    onCheckedChange={() =>
                                                        select(
                                                            question.id,
                                                            option.label,
                                                            question.multiSelect,
                                                        )
                                                    }
                                                />
                                                <FieldContent>
                                                    <FieldTitle>{option.label}</FieldTitle>
                                                    {option.description ? (
                                                        <FieldDescription>
                                                            {option.description}
                                                        </FieldDescription>
                                                    ) : null}
                                                </FieldContent>
                                            </Field>
                                        </FieldLabel>
                                    );
                                })}
                            </FieldGroup>
                        )}
                    </FieldSet>
                );
            })}
        </FieldGroup>
    );

    const failure =
        !resolved && props.error ? (
            <Banner
                {...(props.submitDisabled || props.onAnswer === undefined
                    ? {}
                    : {
                          action: {
                              label: "Retry",
                              onClick: () =>
                                  props.onAnswer?.(
                                      request.requestId,
                                      props.retryAnswers === undefined
                                          ? answers
                                          : Object.fromEntries(
                                                Object.entries(props.retryAnswers).map(
                                                    ([id, values]) => [id, [...values]],
                                                ),
                                            ),
                                  ),
                          },
                      })}
                data-testid="happy-agent-user-input-error"
                tone="danger"
                title="Answer not sent"
            >
                {props.error.message}
            </Banner>
        ) : null;

    /* Free-form replies are normal chat messages from the composer. A Submit on
       a question with no options could only send nothing. */
    const submit = request.questions.some((question) => question.options.length === 0) ? null : (
        <Button
            aria-busy={props.pending || undefined}
            data-action="submit"
            disabled={
                resolved ||
                !complete ||
                props.pending ||
                props.submitDisabled ||
                props.onAnswer === undefined
            }
            onClick={() => props.onAnswer?.(request.requestId, answers)}
            size="sm"
            title={
                resolved
                    ? undefined
                    : (props.submitDisabledReason ??
                      (props.onAnswer === undefined ? "Answers are unavailable" : undefined))
            }
            variant="outline"
        >
            {/* As wide as "Submitted" from the start, so answering moves nothing:
                both words share one grid cell and only one is visible. */}
            <span className="grid" data-happy-desktop-ui="happy-agent-user-input-submit-label">
                <span className="col-start-1 row-start-1">
                    {resolved ? (
                        "Submitted"
                    ) : props.pending ? (
                        <ShimmerText tone="inherit">Submit</ShimmerText>
                    ) : (
                        "Submit"
                    )}
                </span>
                <span aria-hidden className="invisible col-start-1 row-start-1">
                    Submitted
                </span>
            </span>
        </Button>
    );

    const shared = {
        "data-happy-desktop-ui": "happy-agent-user-input",
        "data-state": resolved ? "answered" : "pending",
        "data-testid": props["data-testid"],
        "data-variant": variant,
        style: props.style,
    } as const;

    if (variant === "flat")
        return (
            <section {...shared} className={cn("flex w-full flex-col gap-3", props.className)}>
                {context}
                {questions}
                {failure}
                {submit ? <div className="flex">{submit}</div> : null}
            </section>
        );

    const section = (node: ReactNode) => (node ? <CardContent>{node}</CardContent> : null);
    return (
        <Card
            {...shared}
            className={cn(
                // In a transcript the frame holds the agent's text column like
                // every other row: it stands out from the column by the chat
                // frame outset (12px), and the small card's 12px spacing puts
                // its content back on the column. Opening its turn, the
                // question sits in the Message that already supplies the column.
                "w-full [.happy-message-list_&]:mr-[52px] [.happy-message-list_&]:ml-[18px] [.happy-message-list_&]:w-auto [.happy-message-list_.happy-message--activity-lead_&]:-mr-3 [.happy-message-list_.happy-message--activity-lead_&]:-ml-3",
                props.className,
            )}
            size="sm"
        >
            {section(context)}
            {section(questions)}
            {section(failure)}
            {submit ? <CardFooter>{submit}</CardFooter> : null}
        </Card>
    );
}
