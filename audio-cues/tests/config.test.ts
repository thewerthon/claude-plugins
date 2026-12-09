import { expect, test } from "claude-code/testing";

import { isCueEnabled, readConfig, volumeToGain } from "../hooks/config";

test("missing options fall back to the default sounds at the natural level", async () => {

	const config = readConfig({});

	expect(config.sounds).toEqual({ permission: "rise", question: "query", turnEnd: "ready", error: "fall", progress: "pop" });
	expect(config.gain).toBe(1);

});

test("each moment takes the sound its option names", async () => {

	const config = readConfig({
		permissionSound: "triple",
		questionSound: "swing",
		turnEndSound: "ladder",
		errorSound: "cascade",
		progressSound: "pop",
	});

	expect(config.sounds).toEqual({
		permission: "triple",
		question: "swing",
		turnEnd: "ladder",
		error: "cascade",
		progress: "pop",
	});

});

test("none silences a moment", async () => {

	const config = readConfig({ turnEndSound: "none", permissionSound: "none" });

	expect(config.sounds.turnEnd).toBeUndefined();
	expect(config.sounds.permission).toBeUndefined();
	expect(config.sounds.question).toBe("query");

});

test("unknown sounds and wrongly typed options fall back to the defaults", async () => {

	const config = readConfig({ turnEndSound: "siren", errorSound: 3, volume: "loud" });

	expect(config.sounds.turnEnd).toBe("ready");
	expect(config.sounds.error).toBe("fall");
	expect(config.gain).toBe(1);

});

test("a non-finite volume falls back to the default", async () => {

	expect(readConfig({ volume: Number.NaN }).gain).toBe(1);
	expect(readConfig({ volume: Number.POSITIVE_INFINITY }).gain).toBe(1);

});

test("the volume scale maps onto the gain along a square curve", async () => {

	expect(volumeToGain(0)).toBe(0);
	expect(volumeToGain(5)).toBe(1);
	expect(volumeToGain(10)).toBe(4);
	expect(Math.abs(volumeToGain(3) - 0.36)).toBeLessThan(1e-9);

});

test("volumes outside the scale are clamped to its ends", async () => {

	expect(volumeToGain(-2)).toBe(0);
	expect(volumeToGain(15)).toBe(4);

});

test("custom paths are read per moment, trimmed and without the quotes Windows copies", async () => {

	const config = readConfig({
		turnEndCustomSound: "  \"C:\Voices\Finished\"  ",
		permissionCustomSound: "C:\Voices\approve.wav",
		errorCustomSound: "   ",
	});

	expect(config.customPaths).toEqual({ turnEnd: "C:\Voices\Finished", permission: "C:\Voices\approve.wav" });

});

test("without custom paths, no moment has one", async () => {

	expect(readConfig({}).customPaths).toEqual({});
	expect(readConfig({ questionCustomSound: 7 }).customPaths).toEqual({});

});

test("a moment silenced with none still plays its custom path", async () => {

	const config = readConfig({ turnEndSound: "none", turnEndCustomSound: "C:\Voices" });

	expect(isCueEnabled(config, "turnEnd")).toBe(true);

});

test("a moment with neither a sound nor a custom path is off", async () => {

	expect(isCueEnabled(readConfig({ progressSound: "none" }), "progress")).toBe(false);
	expect(isCueEnabled(readConfig({}), "progress")).toBe(true);

});

test("the sounds are on unless the master option turns them off", async () => {

	expect(readConfig({}).isEnabled).toBe(true);
	expect(readConfig({ enabled: true }).isEnabled).toBe(true);
	expect(readConfig({ enabled: false }).isEnabled).toBe(false);

});

test("with the sounds off, no moment plays, custom paths included", async () => {

	const config = readConfig({ enabled: false, turnEndCustomSound: "C:\Voices" });

	expect(isCueEnabled(config, "turnEnd")).toBe(false);
	expect(isCueEnabled(config, "permission")).toBe(false);

});
