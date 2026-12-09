import type { PluginOptions } from "claude-code";

/** The moments that can play a sound. */
export type CueKind = "permission" | "question" | "turnEnd" | "error" | "progress";

/** The sounds the plugin ships, one file each under `sounds/`. */
export const soundNames = [
	"double",
	"query",
	"ready",
	"fall",
	"rise",
	"triple",
	"ladder",
	"cascade",
	"swing",
	"echo",
	"pop",
] as const;

/** One of the sounds the plugin ships. */
export type SoundName = (typeof soundNames)[number];

/** Everything that can be configured about the plugin. */
export interface AudioCuesConfig {

	/** Whether any sound plays at all. */
	isEnabled: boolean;
	/** The built-in sound of each moment; a moment left out has none. */
	sounds: Partial<Record<CueKind, SoundName>>;
	/** A WAV file, or a folder of them, that each moment plays instead of its built-in sound. */
	customPaths: Partial<Record<CueKind, string>>;
	/** The engine's linear gain, from 0 (silent) to 4. */
	gain: number;

}

const defaultSounds: Record<CueKind, SoundName | undefined> = {
	permission: "rise",
	question: "query",
	turnEnd: "ready",
	error: "fall",
	progress: "pop",
};

const soundOptionNames: Record<CueKind, string> = {
	permission: "permissionSound",
	question: "questionSound",
	turnEnd: "turnEndSound",
	error: "errorSound",
	progress: "progressSound",
};

const customPathOptionNames: Record<CueKind, string> = {
	permission: "permissionCustomSound",
	question: "questionCustomSound",
	turnEnd: "turnEndCustomSound",
	error: "errorCustomSound",
	progress: "progressCustomSound",
};

const silentSoundName = "none";
// Windows' "Copy as path" wraps the path in double quotes.
const surroundingQuotes = /^"(.*)"$/;
const defaultVolume = 5;
const minimumVolume = 0;
const maximumVolume = 10;
const maximumGain = 4;

/** Reads the plugin's options, falling back to the defaults for missing or invalid values. */
export function readConfig(options: PluginOptions): AudioCuesConfig {

	const sounds: Partial<Record<CueKind, SoundName>> = {};
	const customPaths: Partial<Record<CueKind, string>> = {};

	for (const kind of Object.keys(soundOptionNames) as CueKind[]) {

		const sound = readSound(options[soundOptionNames[kind]], defaultSounds[kind]);
		const customPath = readPath(options[customPathOptionNames[kind]]);

		if (sound) sounds[kind] = sound;

		if (customPath) customPaths[kind] = customPath;

	}

	return { isEnabled: options.enabled !== false, sounds, customPaths, gain: volumeToGain(readVolume(options.volume)) };

}

/** Whether a moment plays: the sounds are on and it has its own file or folder, or a built-in sound. */
export function isCueEnabled(config: AudioCuesConfig, kind: CueKind): boolean {

	return config.isEnabled && (config.customPaths[kind] !== undefined || config.sounds[kind] !== undefined);

}

/**
 * Maps the 0 to 10 volume scale onto the engine's linear gain along a square curve, which the ear hears as even
 * steps: 0 is silent, 5 is the sounds' natural level (gain 1) and 10 is the loudest the engine plays (gain 4).
 */
export function volumeToGain(volume: number): number {

	const ratio = clamp(volume, minimumVolume, maximumVolume) / maximumVolume;

	return maximumGain * ratio * ratio;

}

function readSound(value: unknown, fallback: SoundName | undefined): SoundName | undefined {

	if (value === silentSoundName) return undefined;

	if (isSoundName(value)) return value;

	return fallback;

}

function isSoundName(value: unknown): value is SoundName {

	return typeof value === "string" && (soundNames as readonly string[]).includes(value);

}

function readPath(value: unknown): string | undefined {

	if (typeof value !== "string") return undefined;

	const path = value.trim().replace(surroundingQuotes, "$1").trim();

	return path === "" ? undefined : path;

}

function readVolume(value: unknown): number {

	if (typeof value !== "number" || !Number.isFinite(value)) return defaultVolume;

	return value;

}

function clamp(value: number, minimum: number, maximum: number): number {

	return Math.min(maximum, Math.max(minimum, value));

}
