import { expect, test } from "claude-code/testing";

import { cooldownMilliseconds, cueForState, cueForTurnEnd, isProgressStep, shouldPlay, willAskPerson } from "../hooks/triggers";

const askInManualMode = { tool: "Edit", decision: "ask", hasApprover: true, mode: "default" };
const readTool = { id: "tool-1", name: "Read", input: {} };
const questionToolUse = { id: "tool-2", name: "AskUserQuestion", input: {} };

test("turn ends map to the turn end and error cues, and an interruption plays nothing", async () => {

	expect(cueForTurnEnd("answer")).toBe("turnEnd");
	expect(cueForTurnEnd("error")).toBe("error");
	expect(cueForTurnEnd("refusal")).toBe("error");
	expect(cueForTurnEnd("aborted")).toBeUndefined();

});

test("going idle plays the pending turn end cue, and nothing without one", async () => {

	expect(cueForState({ status: "idle" }, "turnEnd")).toBe("turnEnd");
	expect(cueForState({ status: "idle" }, "error")).toBe("error");
	expect(cueForState({ status: "idle" }, undefined)).toBeUndefined();

});

test("a busy or waiting session plays nothing: dialogs announce themselves before they open", async () => {

	expect(cueForState({ status: "busy" }, "turnEnd")).toBeUndefined();
	expect(cueForState({ status: "waiting", waitingFor: "permission prompt" }, "turnEnd")).toBeUndefined();

});

test("a progress step wrote visible text and asked for tools", async () => {

	expect(isProgressStep({ answer: "Reading the file.", toolUses: [readTool] })).toBe(true);
	expect(isProgressStep({ answer: "  \n", toolUses: [readTool] })).toBe(false);
	expect(isProgressStep({ answer: "Done.", toolUses: [] })).toBe(false);

});

test("a step that asks the person a question is no progress", async () => {

	expect(isProgressStep({ answer: "One question first.", toolUses: [questionToolUse] })).toBe(false);
	expect(isProgressStep({ answer: "Reading, then asking.", toolUses: [readTool, questionToolUse] })).toBe(false);

});

test("an ask with someone to answer it, in a mode that asks, opens a dialog", async () => {

	expect(willAskPerson(askInManualMode)).toBe(true);
	expect(willAskPerson({ ...askInManualMode, mode: "acceptEdits" })).toBe(true);
	expect(willAskPerson({ ...askInManualMode, mode: "plan" })).toBe(true);

});

test("an allow, a deny, or an ask nobody can answer opens no dialog", async () => {

	expect(willAskPerson({ ...askInManualMode, decision: "allow" })).toBe(false);
	expect(willAskPerson({ ...askInManualMode, decision: "deny" })).toBe(false);
	expect(willAskPerson({ ...askInManualMode, hasApprover: false })).toBe(false);

});

test("modes that settle an ask alone open no dialog", async () => {

	expect(willAskPerson({ ...askInManualMode, mode: "bypassPermissions" })).toBe(false);
	expect(willAskPerson({ ...askInManualMode, mode: "dontAsk" })).toBe(false);
	expect(willAskPerson({ ...askInManualMode, mode: "auto" })).toBe(false);

});

test("a question's permission check is left to the question cue", async () => {

	expect(willAskPerson({ ...askInManualMode, tool: "AskUserQuestion" })).toBe(false);

});

test("an unreadable mode counts as asking, so a dialog is never left silent", async () => {

	expect(willAskPerson({ ...askInManualMode, mode: undefined })).toBe(true);

});

test("the first cue always plays", async () => {

	expect(shouldPlay("turnEnd", undefined, 0)).toBe(true);

});

test("a cue does not repeat itself within the cooldown", async () => {

	const lastPlayed = { kind: "question", at: 1000 } as const;

	expect(shouldPlay("question", lastPlayed, 1000 + cooldownMilliseconds - 1)).toBe(false);
	expect(shouldPlay("question", lastPlayed, 1000 + cooldownMilliseconds)).toBe(true);

});

test("a different cue plays within the cooldown", async () => {

	expect(shouldPlay("turnEnd", { kind: "progress", at: 1000 }, 1500)).toBe(true);
	expect(shouldPlay("permission", { kind: "question", at: 1000 }, 1500)).toBe(true);

});

test("a progress cue never plays over another cue within the cooldown", async () => {

	expect(shouldPlay("progress", { kind: "turnEnd", at: 1000 }, 1500)).toBe(false);
	expect(shouldPlay("progress", { kind: "turnEnd", at: 1000 }, 1000 + cooldownMilliseconds)).toBe(true);

});
