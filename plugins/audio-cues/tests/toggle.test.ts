import { expect, test } from "claude-code/testing";

import { describeToggle, parseToggle } from "../hooks/toggle";

test("on and off switch the sounds, whatever their case and spacing", async () => {

	expect(parseToggle("on")).toEqual({ kind: "set", isEnabled: true });
	expect(parseToggle(" OFF ")).toEqual({ kind: "set", isEnabled: false });

});

test("no argument asks for the state", async () => {

	expect(parseToggle("")).toEqual({ kind: "status" });
	expect(parseToggle("   ")).toEqual({ kind: "status" });

});

test("anything else is invalid", async () => {

	expect(parseToggle("toggle")).toEqual({ kind: "invalid" });
	expect(parseToggle("on off")).toEqual({ kind: "invalid" });

});

test("switching answers the new state", async () => {

	expect(describeToggle({ kind: "set", isEnabled: false }, true)).toBe("Audio cues are off.");
	expect(describeToggle({ kind: "set", isEnabled: true }, false)).toBe("Audio cues are on.");

});

test("asking for the state answers the current one", async () => {

	expect(describeToggle({ kind: "status" }, true)).toBe("Audio cues are on.");
	expect(describeToggle({ kind: "status" }, false)).toBe("Audio cues are off.");

});

test("an invalid argument answers the usage", async () => {

	expect(describeToggle({ kind: "invalid" }, true)).toBe("Usage: /audio-cues on | off");

});
