import type { AudioClip, EngineInterface, Register } from "claude-code";

import { isCueEnabled, readConfig } from "./config";
import type { AudioCuesConfig, CueKind } from "./config";
import { playInTurn, readCustomClip } from "./playback";
import { describeToggle, parseToggle } from "./toggle";
import { askDecision, cueForState, cueForTurnEnd, idleStatus, isProgressStep, questionTool, shouldPlay, willAskPerson } from "./triggers";
import type { PlayedCue } from "./triggers";

// Sounds play only where the desktop app draws the session; terminals are left for a later version.
const desktopSurface = "desktop";
// The desktop app silences a clip that starts while a question or permission dialog is open, so those cues hold the
// dialog back until they have played, never longer than this.
const maximumHoldMilliseconds = 2500;
// A step's tool may ask for permission right after it; the progress cue waits this long and gives way to that cue.
const progressDelayMilliseconds = 250;

// Module variables on purpose: a reload starts them over, which at worst skips or repeats one cue.
// The cue of the main loop's last turn end, held until the session goes idle, so a turn that leaves background agents
// running sounds once everything is done.
let pendingTurnEndCue: CueKind | undefined;
let lastPlayed: PlayedCue | undefined;
// Counts the cues other than progress asked for, so a waiting progress cue can tell another one came after it.
let urgentCueCount = 0;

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

	if (isCueEnabled(config, "question")) {

		on("tool.call", { tool: "AskUserQuestion" }, async ($, event, next) => {

			await holdFor($, playCue($, config, "question"));

			return next(event);

		}).catch(($, event, next) => next(event));

	}

	if (isCueEnabled(config, "permission")) {

		on("tool.check", async ($, event, next) => {

			const verdict = await next(event);
			const mode = await readPermissionMode($);
			const isAsking = willAskPerson({ tool: event.tool, decision: verdict.decision, hasApprover: event.approver !== undefined, mode });

			if (isAsking) await holdFor($, playCue($, config, "permission"));

			return verdict;

		}).catch(($, event, next) => next(event));

		// In auto mode an ask goes to the classifier first: its ask is the one that opens a dialog.
		on("tool.judge", async ($, event, next) => {

			const verdict = await next(event);

			if (verdict.decision === askDecision && event.approver !== undefined && event.tool !== questionTool) {

				await holdFor($, playCue($, config, "permission"));

			}

			return verdict;

		}).catch(($, event, next) => next(event));

	}

	// Streaming hooks run on every model request, so this one is only added when its cue is on.
	if (isCueEnabled(config, "progress")) {

		on("turn.step", async function* ($, event, next) {

			const step = yield* next(event);

			if (event.agentId === undefined && isProgressStep(step)) void playProgressUnlessOvertaken($, config);

			return step;

		});

	}

};

// Waits for a cue to finish playing, never longer than the hold allows.
async function holdFor($: EngineInterface, playback: Promise<void>): Promise<void> {

	await Promise.race([playback, $.clock.sleep(maximumHoldMilliseconds)]);

}

async function playProgressUnlessOvertaken($: EngineInterface, config: AudioCuesConfig): Promise<void> {

	const countBefore = urgentCueCount;

	await $.clock.sleep(progressDelayMilliseconds);

	if (urgentCueCount === countBefore) await playCue($, config, "progress");

}

async function readPermissionMode($: EngineInterface): Promise<string | undefined> {

	try {

		const mode = await $.state.get({ plugin: "engine", key: "mode" });

		return typeof mode.value === "string" ? mode.value : undefined;

	} catch {

		return undefined;

	}

}

async function playCue($: EngineInterface, config: AudioCuesConfig, kind: CueKind): Promise<void> {

	if (!isCueEnabled(config, kind)) return;

	if (kind !== "progress") urgentCueCount++;

	const now = await $.clock.now();

	if (!shouldPlay(kind, lastPlayed, now)) return;

	// Recorded before the next wait, so a cue raised in the same moment already sees it.
	lastPlayed = { kind, at: now };

	const surfaces = await $.session.surfaces();

	if (!surfaces.includes(desktopSurface)) return;

	const clip = await chooseClip($, config, kind);

	if (clip) await playInTurn($, clip, kind);

}

// The moment's own file or folder first; when it holds nothing playable, the built-in sound, if any.
async function chooseClip($: EngineInterface, config: AudioCuesConfig, kind: CueKind): Promise<AudioClip | undefined> {

	const customPath = config.customPaths[kind];
	const customClip = customPath ? await readCustomClip($, customPath) : undefined;

	if (customClip) return customClip;

	const sound = config.sounds[kind];

	return sound ? { asset: `sounds/${sound}.wav` } : undefined;

}
