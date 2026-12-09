import type { SessionState, TurnCompleteReason, TurnStepResult } from "claude-code";

import type { CueKind } from "./config";

/** The cue that played last, and when, in milliseconds. */
export interface PlayedCue {

	kind: CueKind;
	at: number;

}

/** The session status reached once a turn and its background work are done. */
export const idleStatus = "idle";

const waitingStatus = "waiting";

/** How long a cue holds back a repeat of itself, and any progress cue. */
export const cooldownMilliseconds = 2000;

type WaitingReason = NonNullable<SessionState["waitingFor"]>;

// A dialog the person opened themselves (`/model`, `/config`) also reads as `dialog open`, so it plays nothing.
const waitingCues: Partial<Record<WaitingReason, CueKind>> = {
	"permission prompt": "permission",
	"sandbox request": "permission",
	"worker request": "permission",
	"input needed": "question",
	"goal proposal": "question",
};

const turnEndCues: Partial<Record<TurnCompleteReason, CueKind>> = {
	answer: "turnEnd",
	error: "error",
	refusal: "error",
};

/**
 * The cue for a change of the session's status: waiting on the person plays that wait's cue, and going idle plays
 * the cue of the turn end that came before it, if any.
 */
export function cueForState(state: SessionState, pendingTurnEndCue: CueKind | undefined): CueKind | undefined {

	if (state.status === waitingStatus) return cueForWaiting(state.waitingFor);

	if (state.status === idleStatus) return pendingTurnEndCue;

	return undefined;

}

/** The cue for a session that starts waiting on the person, if any. */
export function cueForWaiting(waitingFor: SessionState["waitingFor"]): CueKind | undefined {

	if (waitingFor === undefined) return undefined;

	return waitingCues[waitingFor];

}

/** The cue for a main-loop turn that ended for `reason`; an interrupted turn plays nothing. */
export function cueForTurnEnd(reason: TurnCompleteReason): CueKind | undefined {

	return turnEndCues[reason];

}

/** Whether a model step wrote visible text and asked for tools, so the turn goes on past it. */
export function isProgressStep(step: Pick<TurnStepResult, "answer" | "toolUses">): boolean {

	return step.answer.trim() !== "" && step.toolUses.length > 0;

}

/**
 * Whether `kind` may play at `now`: within the cooldown a cue does not repeat itself (a question heard both as a tool
 * call and as the session waiting), and a progress cue never plays over another cue; different cues always play.
 */
export function shouldPlay(kind: CueKind, lastPlayed: PlayedCue | undefined, now: number): boolean {

	if (!lastPlayed || now - lastPlayed.at >= cooldownMilliseconds) return true;

	return kind !== lastPlayed.kind && kind !== "progress";

}
