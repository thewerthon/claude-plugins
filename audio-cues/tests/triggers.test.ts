import { expect, test } from "claude-code/testing";

import { cooldownMilliseconds, cueForState, cueForTurnEnd, cueForWaiting, isProgressStep, shouldPlay } from "../hooks/triggers";

test("permission waits play the permission cue", async () => {

	expect(cueForWaiting("permission prompt")).toBe("permission");
	expect(cueForWaiting("sandbox request")).toBe("permission");
	expect(cueForWaiting("worker request")).toBe("permission");

});

test("input and goal proposals play the question cue", async () => {

	expect(cueForWaiting("input needed")).toBe("question");
	expect(cueForWaiting("goal proposal")).toBe("question");

});

test("a dialog the person opened, or no reason, plays nothing", async () => {

	expect(cueForWaiting("dialog open")).toBeUndefined();
	expect(cueForWaiting(undefined)).toBeUndefined();

});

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

test("a busy session plays nothing, even with a pending turn end", async () => {

	expect(cueForState({ status: "busy" }, "turnEnd")).toBeUndefined();

});

test("a waiting session plays the wait's cue, not the pending turn end", async () => {

	expect(cueForState({ status: "waiting", waitingFor: "permission prompt" }, "turnEnd")).toBe("permission");

});

test("a progress step wrote visible text and asked for tools", async () => {

	const toolUse = { id: "tool-1", name: "Read", input: {} };

	expect(isProgressStep({ answer: "Reading the file.", toolUses: [toolUse] })).toBe(true);
	expect(isProgressStep({ answer: "  \n", toolUses: [toolUse] })).toBe(false);
	expect(isProgressStep({ answer: "Done.", toolUses: [] })).toBe(false);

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
