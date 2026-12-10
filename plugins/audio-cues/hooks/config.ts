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

	return { isEnabled: options.enabled !== false, sounds, customPaths };

}

/** Whether a moment plays: the sounds are on and it has its own file or folder, or a built-in sound. */
export function isCueEnabled(config: AudioCuesConfig, kind: CueKind): boolean {

	return config.isEnabled && (config.customPaths[kind] !== undefined || config.sounds[kind] !== undefined);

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
