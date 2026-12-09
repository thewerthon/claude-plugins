import type { AudioClip, EngineInterface, Register } from "claude-code";

import { isCueEnabled, readConfig } from "./config";
import type { AudioCuesConfig, CueKind } from "./config";
import { cueForState, cueForTurnEnd, idleStatus, isProgressStep, shouldPlay } from "./triggers";
import type { PlayedCue } from "./triggers";
import { readCustomClip } from "./playback";
import { describeToggle, parseToggle } from "./toggle";

// Sounds play only where the desktop app draws the session; terminals are left for a later version.
const desktopSurface = "desktop";

// Module variables on purpose: a reload starts them over, which at worst skips or repeats one cue.
// The cue of the main loop's last turn end, held until the session goes idle, so a turn that leaves background agents
// running sounds once everything is done.
let pendingTurnEndCue: CueKind | undefined;
let lastPlayed: PlayedCue | undefined;

/** Registers the hooks that play a sound at each moment that needs the person. */
export const register: Register = (on, options) => {

	const config = readConfig(options);

	on("session.start", async ($, event, next) => {

		const result = await next(event);

		await $.command.register({
			name: "audio-cues",
			description: "Turns the audio cues on or off",
			argumentHint: "on|off",
			immediate: true,
		});

		return result;

	});

	// The option is the switch's one source of truth: setting it saves it and reloads this module with the new value.
	on("command.run", { command: "audio-cues" }, async ($, event) => {

		const action = parseToggle(event.args);

		if (action.kind === "set") await $.config.set({ key: `${$.plugin.name}.enabled`, value: action.isEnabled });

		return { text: describeToggle(action, config.isEnabled), isTextDisplayOnly: true };

	});

	on("session.state", ($, event, next) => {

		const kind = cueForState(event, pendingTurnEndCue);

		if (event.status === idleStatus) pendingTurnEndCue = undefined;

		if (kind) void playCue($, config, kind);

		return next(event);

	});

	on("turn.complete", ($, event, next) => {

		if (event.agentId === undefined) pendingTurnEndCue = cueForTurnEnd(event.reason);

		return next(event);

	});

	// The session may not report a question as waiting on input, so the tool call itself also plays the cue; the
	// cooldown keeps the two from sounding twice.
	if (isCueEnabled(config, "question")) {

		on("tool.call", { tool: "AskUserQuestion" }, ($, event, next) => {

			void playCue($, config, "question");

			return next(event);

		}).catch(($, event, next) => next(event));

	}

	// Streaming hooks run on every model request, so this one is only added when its cue is on.
	if (isCueEnabled(config, "progress")) {

		on("turn.step", async function* ($, event, next) {

			const step = yield* next(event);

			if (event.agentId === undefined && isProgressStep(step)) void playCue($, config, "progress");

			return step;

		});

	}

};

async function playCue($: EngineInterface, config: AudioCuesConfig, kind: CueKind): Promise<void> {

	if (!isCueEnabled(config, kind) || config.gain === 0) return;

	const now = await $.clock.now();

	if (!shouldPlay(kind, lastPlayed, now)) return;

	// Recorded before the next wait, so a cue raised in the same moment already sees it.
	lastPlayed = { kind, at: now };

	const surfaces = await $.session.surfaces();

	if (!surfaces.includes(desktopSurface)) return;

	const clip = await chooseClip($, config, kind);

	if (!clip) return;

	try {

		await $.audio.play(clip, { gain: config.gain });

	} catch (error) {

		$.ui.log(`audio-cues: could not play the ${kind} sound: ${String(error)}`, { to: "debug" });

	}

}

// The moment's own file or folder first; when it holds nothing playable, the built-in sound, if any.
async function chooseClip($: EngineInterface, config: AudioCuesConfig, kind: CueKind): Promise<AudioClip | undefined> {

	const customPath = config.customPaths[kind];
	const customClip = customPath ? await readCustomClip($, customPath) : undefined;

	if (customClip) return customClip;

	const sound = config.sounds[kind];

	return sound ? { asset: `sounds/${sound}.wav` } : undefined;

}
