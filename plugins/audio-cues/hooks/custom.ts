/** The largest clip the desktop app takes from a plugin. */
export const maximumClipBytes = 1048576;

/** How many bytes of a file tell whether it is a PCM WAV: the RIFF header and the start of its format chunk. */
export const waveHeaderBytes = 24;

const waveExtension = ".wav";
const pcmFormat = 1;
const extensibleFormat = 0xfffe;
const trailingSeparators = /[\\/]+$/;

/** Whether a file's name marks it as a WAV file. */
export function isWaveFileName(name: string): boolean {

	return name.toLowerCase().endsWith(waveExtension);

}

/** Joins a folder and a file name; Windows takes forward slashes as well. */
export function joinPath(folder: string, name: string): string {

	return `${folder.replace(trailingSeparators, "")}/${name}`;

}

/**
 * Picks one of `paths` from `random`, a number from 0 up to 1; with more than one, the last pick is left out, so a
 * folder never plays the same file twice in a row.
 */
export function pickClip(paths: readonly string[], lastPicked: string | undefined, random: number): string | undefined {

	const choices = paths.length > 1 ? paths.filter((path) => path !== lastPicked) : paths;

	return choices[Math.floor(random * choices.length)];

}

/** Decodes the first `byteCount` bytes of base64 text. */
export function decodeBase64Prefix(base64: string, byteCount: number): Uint8Array {

	const charactersPerGroup = 4;
	const bytesPerGroup = 3;
	const characterCount = Math.ceil(byteCount / bytesPerGroup) * charactersPerGroup;
	const text = atob(base64.slice(0, characterCount));

	return Uint8Array.from(text.slice(0, byteCount), (character) => character.charCodeAt(0));

}

/** Whether a header is a RIFF WAVE file whose first chunk holds uncompressed PCM audio. */
export function isPcmWave(header: Uint8Array): boolean {

	if (header.length < waveHeaderBytes) return false;

	const text = (start: number): string => String.fromCharCode(...header.subarray(start, start + 4));
	const format = header[20]! | (header[21]! << 8);

	return text(0) === "RIFF" && text(8) === "WAVE" && text(12) === "fmt " && (format === pcmFormat || format === extensibleFormat);

}
