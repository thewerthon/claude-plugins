/** What `/audio-cues` was asked to do. */
export type ToggleAction = { kind: "set"; isEnabled: boolean } | { kind: "status" } | { kind: "invalid" };

const onArgument = "on";
const offArgument = "off";

/** Reads `/audio-cues`'s argument: `on` or `off` switch the sounds, nothing shows their state. */
export function parseToggle(args: string): ToggleAction {

	const argument = args.trim().toLowerCase();

	if (argument === "") return { kind: "status" };

	if (argument === onArgument) return { kind: "set", isEnabled: true };

	if (argument === offArgument) return { kind: "set", isEnabled: false };

	return { kind: "invalid" };

}

/** The line `/audio-cues` answers with for an action, given whether the sounds are on now. */
export function describeToggle(action: ToggleAction, isEnabled: boolean): string {

	if (action.kind === "invalid") return "Usage: /audio-cues on | off";

	const state = action.kind === "set" ? action.isEnabled : isEnabled;

	return state ? "Audio cues are on." : "Audio cues are off.";

}
