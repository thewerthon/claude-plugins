import { expect, test } from "claude-code/testing";

import { decodeBase64Prefix, isPcmWave, isWaveFileName, joinPath, pickClip, waveHeaderBytes } from "../hooks/custom";

function waveHeader(format: number, riff = "RIFF", wave = "WAVE", chunk = "fmt "): Uint8Array {

	const header = new Uint8Array(waveHeaderBytes);
	const writeText = (start: number, text: string): void => header.set([...text].map((character) => character.charCodeAt(0)), start);

	writeText(0, riff);
	writeText(8, wave);
	writeText(12, chunk);
	header[20] = format & 0xff;
	header[21] = format >> 8;

	return header;

}

test("WAV file names are recognized whatever their case", async () => {

	expect(isWaveFileName("finished.wav")).toBe(true);
	expect(isWaveFileName("Finished.WAV")).toBe(true);
	expect(isWaveFileName("finished.mp3")).toBe(false);
	expect(isWaveFileName("wav")).toBe(false);

});

test("a folder and a name are joined without doubling separators", async () => {

	expect(joinPath("C:\\Voices", "a.wav")).toBe("C:\\Voices/a.wav");
	expect(joinPath("C:\\Voices\\", "a.wav")).toBe("C:\\Voices/a.wav");
	expect(joinPath("/home/me/voices/", "a.wav")).toBe("/home/me/voices/a.wav");

});

test("an empty list picks nothing", async () => {

	expect(pickClip([], undefined, 0.5)).toBeUndefined();

});

test("a single file is always picked, even when it was the last one", async () => {

	expect(pickClip(["a.wav"], "a.wav", 0.9)).toBe("a.wav");

});

test("a folder never picks its last file twice in a row", async () => {

	const paths = ["a.wav", "b.wav", "c.wav"];

	for (const random of [0, 0.34, 0.67, 0.99]) expect(pickClip(paths, "b.wav", random)).not.toBe("b.wav");

});

test("the random number spreads the pick over every file", async () => {

	const paths = ["a.wav", "b.wav", "c.wav"];

	expect(pickClip(paths, undefined, 0)).toBe("a.wav");
	expect(pickClip(paths, undefined, 0.5)).toBe("b.wav");
	expect(pickClip(paths, undefined, 0.99)).toBe("c.wav");

});

test("the start of base64 text decodes to its bytes", async () => {

	expect([...decodeBase64Prefix(btoa("RIFF1234WAVE"), 4)]).toEqual([82, 73, 70, 70]);
	expect(decodeBase64Prefix(btoa("RIFF1234WAVE"), 12).length).toBe(12);

});

test("PCM and extensible WAV headers are playable", async () => {

	expect(isPcmWave(waveHeader(1))).toBe(true);
	expect(isPcmWave(waveHeader(0xfffe))).toBe(true);

});

test("compressed, foreign and short headers are not", async () => {

	expect(isPcmWave(waveHeader(85))).toBe(false);
	expect(isPcmWave(waveHeader(1, "ID3\u0004"))).toBe(false);
	expect(isPcmWave(waveHeader(1, "RIFF", "AVI "))).toBe(false);
	expect(isPcmWave(waveHeader(1, "RIFF", "WAVE", "JUNK"))).toBe(false);
	expect(isPcmWave(new Uint8Array(8))).toBe(false);

});
