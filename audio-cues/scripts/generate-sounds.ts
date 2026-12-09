// Generates the plugin's sounds into sounds/ as 48 kHz, 16-bit mono PCM WAV files, replacing any there.
// Runs with Node 23.6 or newer, which strips the types: node scripts/generate-sounds.ts
//
// The sounds follow the sound language of the Claude desktop app's dictation: soft, near-pure blips that swell in a few
// milliseconds and fade almost at once, dry, around 600 to 1200 Hz, in short, quick runs.

import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sampleRate = 48000;
const bitsPerSample = 16;
const maximumSampleValue = 32767;
const waveExtension = ".wav";
const outputDirectory = join(dirname(fileURLToPath(import.meta.url)), "..", "sounds");

// Every sound is built from the same blip, so matching their peaks makes each blip equally loud: the cues sit just
// under full scale, to carry across a room, and the subtle progress cue lower on purpose.
const cuePeakDecibels = -1;
const subtlePeakDecibels = -12;
// Below this level (relative to the peak) the tail is inaudible and is cut.
const tailFloorDecibels = -45;
const fadeInSeconds = 0.001;
const fadeOutSeconds = 0.03;

interface Overtone {

	ratio: number;
	gain: number;
	decaySeconds: number;

}

interface Timbre {

	overtones: Overtone[];
	attackSeconds: number;
	lowpassHertz: number;

}

interface Note {

	frequency: number;
	startSeconds: number;
	gain: number;

}

interface Sound {

	name: string;
	timbre: Timbre;
	notes: Note[];
	peakDecibels: number;
	maximumSeconds: number;

}

// A blip: a sine that swells in about 6 ms and fades with a 5 ms time constant, over a faint, longer tail of the same
// pitch about 30 dB down, as the app's dictation taps do.
const blip: Timbre = {
	overtones: [
		{ ratio: 1, gain: 1, decaySeconds: 0.005 },
		{ ratio: 1, gain: 0.02, decaySeconds: 0.08 },
		{ ratio: 2, gain: 0.015, decaySeconds: 0.004 },
	],
	attackSeconds: 0.006,
	lowpassHertz: 6000,
};

const sounds: Sound[] = [
	run("double", ["A5", "A5"], 0.085),
	run("query", ["E5", "E5", "B5"], 0.07),
	run("ready", ["C6", "G5", "E5"], 0.08),
	run("fall", ["F5", "D5"], 0.11),
	run("rise", ["G5", "C6"], 0.085),
	run("triple", ["D6", "D6", "D6"], 0.06),
	run("ladder", ["D5", "E5", "G5", "A5"], 0.06),
	run("cascade", ["A5", "G5", "E5", "D5"], 0.06),
	run("swing", ["A5", "D6", "A5"], 0.085),
	{ ...run("echo", ["C6", "C6", "C6"], 0.1), notes: echoNotes("C6", 0.1, [1, 0.45, 0.2]) },
	{ ...run("pop", ["B5"], 0), peakDecibels: subtlePeakDecibels },
];

main();

function main(): void {

	mkdirSync(outputDirectory, { recursive: true });
	removeOldSounds();

	for (const sound of sounds) {

		const samples = render(sound);

		writeFileSync(join(outputDirectory, sound.name + waveExtension), encodeWave(samples));
		console.log(describe(sound.name, samples));

	}

}

function removeOldSounds(): void {

	for (const file of readdirSync(outputDirectory)) {

		if (file.endsWith(waveExtension)) unlinkSync(join(outputDirectory, file));

	}

}

// A run of blips, one per note, `stepSeconds` apart.
function run(name: string, noteNames: string[], stepSeconds: number): Sound {

	const tailSeconds = 0.25;
	const notes = noteNames.map((noteName, index) => note(noteName, index * stepSeconds, 1));
	const maximumSeconds = (noteNames.length - 1) * stepSeconds + tailSeconds;

	return { name, timbre: blip, notes, peakDecibels: cuePeakDecibels, maximumSeconds };

}

// The same blip repeated, each one softer, as an echo fading away.
function echoNotes(noteName: string, stepSeconds: number, gains: number[]): Note[] {

	return gains.map((gain, index) => note(noteName, index * stepSeconds, gain));

}

function note(name: string, startSeconds: number, gain: number): Note {

	return { frequency: noteFrequency(name), startSeconds, gain };

}

function noteFrequency(name: string): number {

	const semitones: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
	const match = /^([A-G])(#?)(\d)$/.exec(name);

	if (!match) throw new Error(`Unknown note ${name}`);

	const [, letter, sharp, octave] = match;
	const fromA4 = semitones[letter!]! + (sharp ? 1 : 0) + (Number(octave) - 4) * 12;

	return 440 * 2 ** (fromA4 / 12);

}

function render(sound: Sound): Float64Array {

	const samples = new Float64Array(Math.ceil(sound.maximumSeconds * sampleRate));
	for (const item of sound.notes) addNote(samples, item, sound.timbre);

	lowpass(samples, sound.timbre.lowpassHertz);
	removeDirectCurrent(samples);

	const trimmed = trimTail(samples);

	fadeIn(trimmed);
	fadeOut(trimmed);
	normalize(trimmed, sound.peakDecibels);

	return trimmed;

}

function addNote(target: Float64Array, item: Note, timbre: Timbre): void {

	const start = Math.round(item.startSeconds * sampleRate);
	const overtoneSum = timbre.overtones.reduce((sum, overtone) => sum + overtone.gain, 0);

	for (let index = start; index < target.length; index++) {

		const time = (index - start) / sampleRate;
		const envelope = smoothAttack(time, timbre.attackSeconds);
		const cycles = item.frequency * time;
		let value = 0;

		for (const overtone of timbre.overtones) {

			value += overtone.gain * Math.exp(-time / overtone.decaySeconds) * Math.sin(2 * Math.PI * cycles * overtone.ratio);

		}

		target[index]! += (value / overtoneSum) * envelope * item.gain;

	}

}

// A raised-cosine ramp: no click at the onset, and still a crisp start.
function smoothAttack(time: number, attackSeconds: number): number {

	if (time >= attackSeconds) return 1;

	return 0.5 - 0.5 * Math.cos((Math.PI * time) / attackSeconds);

}

interface BiquadCoefficients {

	b0: number;
	b1: number;
	b2: number;
	a1: number;
	a2: number;

}

// A two-pole Butterworth low-pass (RBJ biquad).
function lowpass(samples: Float64Array, cutoffHertz: number): void {

	const omega = (2 * Math.PI * cutoffHertz) / sampleRate;
	const alpha = Math.sin(omega) / (2 * Math.SQRT1_2);
	const cosine = Math.cos(omega);
	const normalizer = 1 + alpha;

	applyBiquad(samples, {
		b0: (1 - cosine) / 2 / normalizer,
		b1: (1 - cosine) / normalizer,
		b2: (1 - cosine) / 2 / normalizer,
		a1: (-2 * cosine) / normalizer,
		a2: (1 - alpha) / normalizer,
	});

}

function applyBiquad(samples: Float64Array, coefficients: BiquadCoefficients): void {

	const { b0, b1, b2, a1, a2 } = coefficients;
	let input1 = 0;
	let input2 = 0;
	let output1 = 0;
	let output2 = 0;

	for (let index = 0; index < samples.length; index++) {

		const input = samples[index]!;
		const output = b0 * input + b1 * input1 + b2 * input2 - a1 * output1 - a2 * output2;

		input2 = input1;
		input1 = input;
		output2 = output1;
		output1 = output;
		samples[index] = output;

	}

}

function removeDirectCurrent(samples: Float64Array): void {

	const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;

	for (let index = 0; index < samples.length; index++) samples[index]! -= mean;

}

function trimTail(samples: Float64Array): Float64Array {

	const floor = peak(samples) * 10 ** (tailFloorDecibels / 20);
	let end = samples.length;

	while (end > 0 && Math.abs(samples[end - 1]!) < floor) end--;

	return samples.slice(0, end);

}

// Removing the direct current shifts the first sample off zero, so the onset is faded in again.
function fadeIn(samples: Float64Array): void {

	const fadeLength = Math.min(Math.round(fadeInSeconds * sampleRate), samples.length);

	for (let index = 0; index < fadeLength; index++) {

		samples[index]! *= 0.5 - 0.5 * Math.cos((Math.PI * index) / fadeLength);

	}

}

function fadeOut(samples: Float64Array): void {

	const fadeLength = Math.min(Math.round(fadeOutSeconds * sampleRate), samples.length);
	const fadeStart = samples.length - fadeLength;

	for (let index = fadeStart; index < samples.length; index++) {

		samples[index]! *= 0.5 + 0.5 * Math.cos((Math.PI * (index - fadeStart)) / fadeLength);

	}

}

function normalize(samples: Float64Array, peakDecibels: number): void {

	const gain = 10 ** (peakDecibels / 20) / (peak(samples) || 1);

	for (let index = 0; index < samples.length; index++) samples[index]! *= gain;

}

function peak(samples: Float64Array): number {

	return samples.reduce((maximum, value) => Math.max(maximum, Math.abs(value)), 0);

}

function encodeWave(samples: Float64Array): Uint8Array {

	const bytesPerSample = bitsPerSample / 8;
	const dataSize = samples.length * bytesPerSample;
	const headerSize = 44;
	const view = new DataView(new ArrayBuffer(headerSize + dataSize));
	const writeText = (offset: number, text: string): void => {

		for (let index = 0; index < text.length; index++) view.setUint8(offset + index, text.charCodeAt(index));

	};

	writeText(0, "RIFF");
	view.setUint32(4, headerSize - 8 + dataSize, true);
	writeText(8, "WAVE");
	writeText(12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * bytesPerSample, true);
	view.setUint16(32, bytesPerSample, true);
	view.setUint16(34, bitsPerSample, true);
	writeText(36, "data");
	view.setUint32(40, dataSize, true);

	for (let index = 0; index < samples.length; index++) {

		const value = Math.max(-1, Math.min(1, samples[index]!));

		view.setInt16(headerSize + index * bytesPerSample, Math.round(value * maximumSampleValue), true);

	}

	return new Uint8Array(view.buffer);

}

function describe(name: string, samples: Float64Array): string {

	const seconds = (samples.length / sampleRate).toFixed(2);
	const peakDecibels = (20 * Math.log10(peak(samples))).toFixed(1);
	const kilobytes = Math.round((samples.length * bitsPerSample) / 8 / 1024);

	return `${name.padEnd(7)} ${seconds} s  peak ${peakDecibels} dBFS  ${kilobytes} KiB`;

}
