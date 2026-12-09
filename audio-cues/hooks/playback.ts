import type { AudioClip, EngineInterface } from "claude-code";

import {
	decodeBase64Prefix,
	isPcmWave,
	isWaveFileName,
	joinPath,
	maximumClipBytes,
	pickClip,
	waveHeaderBytes,
} from "./custom";

const waveMime = "audio/wav";

// Module variables on purpose: a reload starts them over, which at worst lets one file repeat or two clips overlap.
const lastPickedByPath = new Map<string, string>();
// The clip playing now, or settled: the desktop app drops clips that start together, so each waits for the last.
let playbackQueue: Promise<void> = Promise.resolve();

/** Plays a clip once every clip before it has finished, resolving when this one has; logs why one could not play. */
export function playInTurn($: EngineInterface, clip: AudioClip, label: string): Promise<void> {

	const turn = playbackQueue.then(() =>
		$.audio.play(clip).catch((error: unknown) => {

			$.ui.log(`audio-cues: could not play the ${label} sound: ${String(error)}`, { to: "debug" });

		}),
	);

	playbackQueue = turn;

	return turn;

}

/**
 * Reads the clip a custom path stands for: the file itself, or a random WAV of the folder, never the one it picked
 * last. Answers nothing, and logs why to the debug log, when there is no playable clip there.
 */
export async function readCustomClip($: EngineInterface, path: string): Promise<AudioClip | undefined> {

	try {

		const picked = pickClip(await listClips($, path), lastPickedByPath.get(path), Math.random());

		if (!picked) {

			$.ui.log(`audio-cues: no WAV file of at most 1 MiB at ${path}`, { to: "debug" });

			return undefined;

		}

		lastPickedByPath.set(path, picked);

		const { base64 } = await $.fs.read(picked, { as: "bytes" });

		if (!isPcmWave(decodeBase64Prefix(base64, waveHeaderBytes))) {

			$.ui.log(`audio-cues: ${picked} is not a PCM WAV file`, { to: "debug" });

			return undefined;

		}

		return { base64, mime: waveMime };

	} catch (error) {

		$.ui.log(`audio-cues: could not read ${path}: ${String(error)}`, { to: "debug" });

		return undefined;

	}

}

async function listClips($: EngineInterface, path: string): Promise<string[]> {

	const target = await $.fs.stat(path, { resolve: true });

	if (target.kind === "file") return target.size <= maximumClipBytes ? [path] : [];

	if (target.kind !== "dir") return [];

	const entries = await $.fs.list(path);

	return entries
		.filter((entry) => entry.kind === "file" && isWaveFileName(entry.name) && entry.size <= maximumClipBytes)
		.map((entry) => joinPath(path, entry.name));

}
