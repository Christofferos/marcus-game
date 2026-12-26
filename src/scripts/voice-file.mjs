// Reading audio and keeping the voice takes in src/audio/voices.json. Shared by import-voices.mjs (people's
// recordings) and render-speech.mjs (generated speech for lines nobody has recorded yet). Needs ffmpeg.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { linesBySpeaker } from "./speaker-lines.mjs";

export const RATE = 22050;
const PAD_BEFORE = 0.08;
const PAD_AFTER = 0.15;
const FADE = 0.02;
const VOICES_FILE = new URL("../audio/voices.json", import.meta.url);

// A recording as 16-bit mono samples, optionally through an ffmpeg audio filter on the way
export function decode(path, filter) {
	const raw = execFileSync(
		"ffmpeg",
		[
			...["-loglevel", "error", "-i", path, ...(filter ? ["-af", filter] : [])],
			...["-f", "s16le", "-ac", "1", "-ar", String(RATE), "pipe:1"],
		],
		{ maxBuffer: 1 << 30 },
	);
	return new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
}

// The samples from `start` to `end` seconds as mono MP3 at 32 kbps, with a little silence kept around the words and
// short fades at both ends so that a clip never starts or stops with a click. The game trims the rest of the silence.
export function encodeMp3(samples, start = 0, end = samples.length / RATE) {
	const from = Math.max(0, Math.floor((start - PAD_BEFORE) * RATE));
	const to = Math.min(samples.length, Math.ceil((end + PAD_AFTER) * RATE));
	const clip = samples.subarray(from, to);
	const mp3 = execFileSync(
		"ffmpeg",
		[
			...["-loglevel", "error", "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "pipe:0"],
			...["-af", `afade=t=in:d=${FADE},areverse,afade=t=in:d=${FADE},areverse`],
			...["-c:a", "libmp3lame", "-b:a", "32k", "-f", "mp3", "pipe:1"],
		],
		{ input: Buffer.from(clip.buffer, clip.byteOffset, clip.byteLength) },
	);
	return { data: mp3.toString("base64"), ms: Math.round(((to - from) / RATE) * 10000) / 10 };
}

export function readTakes() {
	return JSON.parse(readFileSync(VOICES_FILE, "utf8"));
}

// Adds takes to voices.json. A new take replaces the takes of the same line by the same actor, and a recorded take
// also replaces generated speech for its line. Takes for which `alsoDrop` says so go too, and so do takes of lines
// that are no longer in lines.js.
export function saveTakes(takes, alsoDrop = () => false) {
	const existing = readTakes();
	const lineOf = (take) => `${take.who}|${take.text}`;
	const current = new Set([...linesBySpeaker().bySpeaker.values()].flat().map(lineOf));
	const replaced = new Set(takes.map((take) => `${lineOf(take)}|${take.actor ?? ""}`));
	const recorded = new Set(takes.filter((take) => !take.synthetic).map(lineOf));
	const kept = existing.filter(
		(take) =>
			current.has(lineOf(take)) &&
			!replaced.has(`${lineOf(take)}|${take.actor ?? ""}`) &&
			!(take.synthetic && recorded.has(lineOf(take))) &&
			!alsoDrop(take),
	);
	const all = [...kept, ...takes];
	writeFileSync(VOICES_FILE, JSON.stringify(all));
	return { total: all.length, stale: existing.filter((take) => !current.has(lineOf(take))).length };
}
