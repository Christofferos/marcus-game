// Speech for every line nobody has recorded yet, made with macOS's Swedish voice (say -v Alva), so the game never
// needs the browser's own speech: that sounds different on every device and clicks at the end on some.
//
//   node src/scripts/render-speech.mjs [--write]
//
// Each voice's pitch and pace come from VOICE_PROFILES in lines.js; robot voices sound as if through a loudspeaker.
// Run it again after lines change: the generated takes are all made anew. A recording import-voices.mjs writes
// later replaces the generated take of its line. Without --write it only lists the lines.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VOICE_PROFILES } from "../lines.js";
import { linesBySpeaker } from "./speaker-lines.mjs";
import { decode, encodeMp3, RATE, readTakes, saveTakes } from "./voice-file.mjs";

const SAY_VOICE = "Alva";
const WORDS_PER_MINUTE = 175;
// Alva is a woman's voice: men's parts are pitched a little further down than their profile says
const MALE_PITCH = 0.9;
// Through a loudspeaker: thin, a little echo, and turned up to make up for what the filters take away
const LOUDSPEAKER = "highpass=f=350,lowpass=f=3200,aecho=0.8:0.6:45|90:0.3|0.15,volume=1.8";

function render(line, folder) {
	const profile = VOICE_PROFILES[line.who] || VOICE_PROFILES._;
	const pitch = Math.min(1.5, Math.max(0.6, profile.p * (profile.g === "m" ? MALE_PITCH : 1)));
	const pace = Math.round(WORDS_PER_MINUTE * profile.r * (profile.robot ? 0.92 : 1));
	const aiff = join(folder, "line.aiff");
	execFileSync("say", ["-v", SAY_VOICE, "-r", String(pace), "-o", aiff, line.text]);
	// Changing the sample rate shifts the pitch, and atempo puts the pace back
	const filters = [`asetrate=${Math.round(RATE * pitch)}`, `aresample=${RATE}`, `atempo=${(1 / pitch).toFixed(4)}`];
	if (profile.robot) filters.push(LOUDSPEAKER);
	return encodeMp3(decode(aiff, [`aresample=${RATE}`, ...filters].join(",")));
}

const recorded = new Set(
	readTakes()
		.filter((take) => !take.synthetic)
		.map((take) => `${take.who}|${take.text}`),
);
const missing = [...linesBySpeaker().bySpeaker.values()]
	.flat()
	.filter((line, index, all) => all.findIndex((other) => other.who === line.who && other.text === line.text) === index)
	.filter((line) => !recorded.has(`${line.who}|${line.text}`));

console.log(`${missing.length} lines have no recording:`);
missing.forEach((line) => console.log(`  ${line.who}: ${line.text}`));

if (process.argv.includes("--write")) {
	const folder = mkdtempSync(join(tmpdir(), "render-speech-"));
	try {
		const takes = missing.map((line) => {
			const clip = render(line, folder);
			return { who: line.who, text: line.text, synthetic: true, mime: "audio/mpeg", ms: clip.ms, data: clip.data };
		});
		const { total } = saveTakes(takes, (take) => take.synthetic);
		console.log(`\nWrote ${takes.length} generated takes (${total} takes in total) to src/audio/voices.json`);
	} finally {
		rmSync(folder, { recursive: true });
	}
}
