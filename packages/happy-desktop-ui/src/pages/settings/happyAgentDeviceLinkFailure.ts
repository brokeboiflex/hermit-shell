/**
 * Why a code could not be made or used, or a computer not removed, as the Happy
 * Agent names it. `other` is a reason this build does not know, or a request
 * that never reached the Happy Agent.
 */
export type HappyAgentDeviceLinkRefusal =
    | "invalid_code"
    | "unsupported_code"
    | "expired"
    | "closed"
    | "refused"
    | "unreachable"
    | "rate_limited"
    | "same_node"
    | "configured"
    | "connected"
    | "too_many_invitations"
    | "listener_unavailable"
    | "no_address"
    | "not_found"
    | "failed"
    | "other";

export interface HappyAgentDeviceLinkFailure {
    readonly reason: HappyAgentDeviceLinkRefusal;
    /** The Happy Agent's own sentence. Shown only for a reason there are no words for here. */
    readonly message: string;
}

/** What was being done when it failed: showing a code, entering one, or removing a computer. */
export type HappyAgentDeviceLinkStep = "show" | "enter" | "remove";

type Known = Exclude<HappyAgentDeviceLinkRefusal, "other">;

/*
 * Each says what happened and what to do next, in the person's own terms: a
 * code, this computer, the other computer. `happy.toml` is named because the
 * person who meets it wrote that file themselves.
 */
const WORDS: Record<Known, string> = {
    invalid_code:
        "That isn’t a complete code. Check for a missing or mistyped character, or copy it again from the other computer.",
    unsupported_code:
        "This code comes from a newer Hermit Agent than the one on this computer. Update the Hermit Agent here, then try again.",
    expired: "This code has expired. Show a new code on the other computer and enter that one.",
    closed: "The other computer is no longer waiting for this code: it was already used, was cancelled, or has expired. Show a new code there.",
    refused:
        "The other computer didn’t accept this code, so nothing was linked. Show a new code there and try again.",
    unreachable:
        "The other computer couldn’t be reached. Check that it is on, that both computers are on the same network or both on Tailscale, and that its system was allowed to accept incoming connections.",
    rate_limited:
        "The other computer turned away too many attempts in the last minute. Wait a minute, then try again.",
    same_node:
        "This code was made on this computer, or on one that uses the same ID. A code is entered on the other computer, not on the one that shows it.",
    configured:
        "These two computers are already set up to link in a settings file (happy.toml), which Hermit doesn’t rewrite. Remove that entry from the file, then try again.",
    connected:
        "These two computers are already linked and connected. To link them afresh, first remove the link under Linked computers, here or on the other computer.",
    too_many_invitations:
        "Eight codes are already waiting on this computer. Wait a few minutes for one to expire, then try again.",
    listener_unavailable:
        "This computer can’t accept connections from other computers right now, for example because the network port it needs is taken.",
    no_address:
        "This computer has no network address another computer could reach. Connect it to a network or to Tailscale, then try again.",
    not_found: "This computer is no longer linked.",
    failed: "The change couldn’t be saved on this computer. Try again.",
};

/* A reason that reads differently for one step than for the others. */
const STEP_WORDS: Record<HappyAgentDeviceLinkStep, Partial<Record<Known, string>>> = {
    show: {
        failed: "This computer couldn’t be set up to show a code. Its link settings may be invalid.",
    },
    enter: {
        failed: "This computer couldn’t save the link. Try again.",
    },
    remove: {
        configured:
            "This computer was added in the settings file (happy.toml) on this computer, which Hermit doesn’t rewrite. Remove it from that file instead.",
        not_found: "This computer is no longer linked, so there is nothing left to remove.",
        failed: "The removal couldn’t be saved, or hasn’t taken effect yet. Try again.",
    },
};

/**
 * A failure in plain words. A reason this build has no words for falls back on
 * the Happy Agent's own sentence.
 */
export function happyAgentDeviceLinkFailureText(
    failure: HappyAgentDeviceLinkFailure,
    step: HappyAgentDeviceLinkStep,
): string {
    if (failure.reason === "other") return failure.message;
    return STEP_WORDS[step][failure.reason] ?? WORDS[failure.reason];
}
