import type { SessionState, TurnCompleteReason, TurnStepResult } from "claude-code";

import type { CueKind } from "./config";

/** The cue that played last, and when, in milliseconds. */
export interface PlayedCue {

	kind: CueKind;
	at: number;

}

/** The session status reached once a turn and its background work are done. */
export const idleStatus = "idle";

/** How long a cue holds back a repeat of itself, and any progress cue. */
export const cooldownMilliseconds = 2000;

/** The tool that puts a question to the person; it has its own cue. */
export const questionTool = "AskUserQuestion";

/** The permission verdict that may put a tool call to the person. */
export const askDecision = "ask";

// Modes where an ask reaches the person at once. Auto mode asks its classifier first (its own ask is announced
// apart), and bypassPermissions and dontAsk never ask.
const askingModes = ["default", "acceptEdits", "plan"];

const turnEndCues: Partial<Record<TurnCompleteReason, CueKind>> = {
	answer: "turnEnd",
	error: "error",
	refusal: "error",
};

/** A permission verdict about to settle, with what decides whether the person sees a dialog for it. */
export interface PermissionVerdict {

	tool: string;
	decision: string;
	hasApprover: boolean;
	/** The permission mode, or undefined where it could not be read. */
	mode: string | undefined;

}

/** The cue for a change of the session's status: going idle plays the cue of the turn end before it, if any. */
export function cueForState(state: SessionState, pendingTurnEndCue: CueKind | undefined): CueKind | undefined {

	return state.status === idleStatus ? pendingTurnEndCue : undefined;

}

/** The cue for a main-loop turn that ended for `reason`; an interrupted turn plays nothing. */
export function cueForTurnEnd(reason: TurnCompleteReason): CueKind | undefined {

	return turnEndCues[reason];

}

/**
 * Whether a model step wrote visible text and asked for tools, so the turn goes on past it; a step that asks the
 * person a question is not, since the question has its own cue.
 */
export function isProgressStep(step: Pick<TurnStepResult, "answer" | "toolUses">): boolean {

	const isQuestion = step.toolUses.some((use) => use.name === questionTool);

	return step.answer.trim() !== "" && step.toolUses.length > 0 && !isQuestion;

}

/**
 * Whether a permission verdict will open a dialog for the person: an ask, someone to answer it, and a mode that does
 * not settle it alone. An unreadable mode counts as asking, so a dialog is never left silent.
 */
export function willAskPerson(verdict: PermissionVerdict): boolean {

	if (verdict.decision !== askDecision || !verdict.hasApprover || verdict.tool === questionTool) return false;

	return verdict.mode === undefined || askingModes.includes(verdict.mode);

}

/**
 * Whether `kind` may play at `now`: within the cooldown a cue does not repeat itself, and a progress cue never plays
 * over another cue; different cues always play.
 */
export function shouldPlay(kind: CueKind, lastPlayed: PlayedCue | undefined, now: number): boolean {

	if (!lastPlayed || now - lastPlayed.at >= cooldownMilliseconds) return true;

	return kind !== lastPlayed.kind && kind !== "progress";

}
