// Turns recordings of the game's lines (for example Voice Memos exports) into voice takes the game plays.
// Needs ffmpeg, and whisper-cli (brew install whisper-cpp) for --transcribe.
//
//   node src/scripts/import-voices.mjs <recording>... <voice>[,<voice>...] [options] [--write]
//
// Several recordings are read one after the other and their pieces are numbered on in one series. Each recording is
// split where the speaker pauses. Several voices, comma-separated, are for one person reading more than one part:
// their lines are taken in that order. Without --write it only shows the match and writes a review page to listen to
// each piece next to its line.
//
// By default the pieces are matched in order with the lines in src/manus/<voice>.md:
//   --merge 13-15  joins pieces of one line that has a pause in it (numbers as printed)
//   --skip 7       drops coughs and false starts
//   --rounds N     the whole list was read N times over: every line gets N takes and the game picks one at random
//   --lines 2-3    only these of the voice's lines (numbered as in the manuscript) are in the recording
// With --transcribe each piece is run through speech recognition instead, and the lines are matched in order with the
// pieces, or up to four pieces in a row, that sound most like them, so chatter and retakes in between do not matter.
// On a tie the later take wins, since a retake usually comes after the slip. Lines that were not found keep what they
// had, and are listed with the pieces that were left over.
//   --assign 9=21,31=59  gives line 9 piece 21 (and so on) where the words are too far from the script to be found
//   --language en        for lines in another language than Swedish (or auto)
// In both ways --trim 1=1.5 starts line 1's clip 1.5 s later, and --trim 1=1.5:0.4 also ends it 0.4 s sooner.
//
// --actor NAME labels takes of a part that more than one person has read. The game picks one actor per part at random
// when it loads and uses that actor's takes wherever there are any. With --write the takes of the same lines, voice
// and actor in src/audio/voices.json are replaced, and takes of lines no longer in lines.js are dropped.
//
// Clips are made by voice-file.mjs. A recorded take replaces the generated speech render-speech.mjs made for its line.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, join } from "node:path";
import { linesBySpeaker } from "./speaker-lines.mjs";
import { decode, encodeMp3, RATE, saveTakes } from "./voice-file.mjs";

const WHISPER_MODEL = process.env.WHISPER_MODEL || join(homedir(), ".cache/whisper-cpp/ggml-medium-q5_0.bin");
const TRANSCRIPTS_FILE = join(tmpdir(), "voice-transcripts.json");
const MIN_LIKENESS = 0.5;
const MAX_JOINED = 4;

function parseArgs(argv) {
	const options = {
		...{ gap: 0.6, merge: [], skip: [], rounds: 1, lines: null, transcribe: false, language: "sv", actor: null },
		assign: [],
		trim: [],
		...{ write: false, positional: [] },
	};
	const numbers = (list) =>
		list.split(",").flatMap((range) => {
			const [from, to] = range.split("-").map(Number);
			return Array.from({ length: (to ?? from) - from + 1 }, (_, i) => from + i);
		});
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === "--write") options.write = true;
		else if (arg === "--gap") options.gap = Number(argv[++i]);
		else if (arg === "--rounds") options.rounds = Number(argv[++i]);
		else if (arg === "--transcribe") options.transcribe = true;
		else if (arg === "--language") options.language = argv[++i];
		else if (arg === "--actor") options.actor = argv[++i];
		else if (arg === "--lines") options.lines = numbers(argv[++i]);
		else if (arg === "--trim") {
			options.trim = argv[++i].split(",").map((pair) => {
				const [line, cut] = pair.split("=");
				const [start, end = 0] = cut.split(":").map(Number);
				return { line: Number(line), start, end };
			});
		} else if (arg === "--assign") {
			options.assign = argv[++i].split(",").map((pair) => {
				const [line, pieces] = pair.split("=");
				return { line: Number(line), pieces: numbers(pieces) };
			});
		} else if (arg === "--skip") options.skip.push(...numbers(argv[++i]));
		else if (arg === "--merge") {
			for (const range of argv[++i].split(",")) {
				const [from, to] = range.split("-").map(Number);
				options.merge.push([from, to ?? from]);
			}
		} else options.positional.push(arg);
	}
	return options;
}

// Stretches of speech separated by pauses longer than `gap` seconds, numbered on from `firstId`.
function findSegments(samples, gap, firstId = 1) {
	const win = Math.round(0.02 * RATE);
	const frames = Math.floor(samples.length / win);
	const db = new Float64Array(frames);
	for (let f = 0; f < frames; f++) {
		let sum = 0;
		for (let i = f * win; i < (f + 1) * win; i++) sum += (samples[i] / 32768) ** 2;
		db[f] = 20 * Math.log10(Math.sqrt(sum / win) + 1e-9);
	}
	const sorted = [...db].sort((a, b) => a - b);
	const noise = sorted[Math.floor(frames * 0.15)];
	const peak = sorted[Math.floor(frames * 0.99)];
	const threshold = noise + Math.max(10, (peak - noise) * 0.3);

	const segments = [];
	let start = null;
	let last = null;
	for (let f = 0; f < frames; f++) {
		if (db[f] <= threshold) continue;
		const t = (f * win) / RATE;
		if (start === null) start = t;
		else if (t - last > gap) {
			segments.push({ start, end: last });
			start = t;
		}
		last = t + win / RATE;
	}
	if (start !== null) segments.push({ start, end: last });
	return segments.filter((s) => s.end - s.start > 0.25).map((s, i) => ({ ...s, samples, ids: [firstId + i] }));
}

// The pieces of all recordings in order, each knowing which recording it came from
function findAllSegments(recordings, gap) {
	const all = [];
	for (const path of recordings) {
		const pieces = findSegments(decode(path), gap, all.length + 1);
		all.push(...pieces.map((piece) => ({ ...piece, file: basename(path) })));
	}
	return all;
}

function applyEdits(segments, { merge, skip }) {
	let result = segments.slice();
	for (const [from, to] of merge) {
		const first = result.findIndex((s) => s.ids.includes(from));
		const last = result.findIndex((s) => s.ids.includes(to));
		if (first < 0 || last < first) throw new Error(`--merge ${from}-${to}: no such pieces`);
		const joined = result.slice(first, last + 1);
		if (joined.some((s) => s.file !== joined[0].file))
			throw new Error(`--merge ${from}-${to}: the pieces are in different recordings`);
		result.splice(first, joined.length, {
			...joined[0],
			start: joined[0].start,
			end: joined[joined.length - 1].end,
			ids: joined.flatMap((s) => s.ids),
		});
	}
	return result.filter((s) => !s.ids.some((id) => skip.includes(id)));
}

const clipOf = (segment) => encodeMp3(segment.samples, segment.start, segment.end);

// What speech recognition hears in each piece. Results are kept between runs, so trying other options is quick.
function transcribe(segments, language) {
	const cache = existsSync(TRANSCRIPTS_FILE) ? JSON.parse(readFileSync(TRANSCRIPTS_FILE, "utf8")) : {};
	const wav = join(tmpdir(), "voice-piece.wav");
	segments.forEach((segment, i) => {
		const key = `${segment.file}|${language}|${segment.start.toFixed(2)}|${segment.end.toFixed(2)}`;
		if (!(key in cache)) {
			process.stderr.write(`\rTranscribing piece ${i + 1} of ${segments.length}`);
			const from = Math.max(0, Math.floor((segment.start - 0.2) * RATE));
			const clip = segment.samples.subarray(from, Math.ceil((segment.end + 0.3) * RATE));
			execFileSync(
				"ffmpeg",
				[
					...["-loglevel", "error", "-y", "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", "pipe:0"],
					...["-ar", "16000", wav],
				],
				{ input: Buffer.from(clip.buffer, clip.byteOffset, clip.byteLength) },
			);
			const text = execFileSync("whisper-cli", ["-m", WHISPER_MODEL, "-l", language, "-nt", "-np", "-f", wav], {
				stdio: ["ignore", "pipe", "ignore"],
			});
			cache[key] = text.toString().trim();
			writeFileSync(TRANSCRIPTS_FILE, JSON.stringify(cache));
		}
		segment.heard = cache[key];
	});
	process.stderr.write("\r");
}

const simplify = (text) =>
	text
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

// 1 for the same words, 0 for nothing alike: edit distance over the longer text
function likeness(a, b) {
	const [x, y] = [simplify(a), simplify(b)];
	if (!x.length || !y.length) return 0;
	let row = Array.from({ length: y.length + 1 }, (_, j) => j);
	for (let i = 1; i <= x.length; i++) {
		const next = [i];
		for (let j = 1; j <= y.length; j++)
			next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
		row = next;
	}
	return 1 - row[y.length] / Math.max(x.length, y.length);
}

function joinRun(run) {
	return { ...run[0], end: run.at(-1).end, ids: run.flatMap((s) => s.ids), heard: run.map((s) => s.heard).join(" ") };
}

// The lines matched in order with runs of up to MAX_JOINED pieces in a row so that the summed likeness is greatest.
// Pieces between matches are left over and a line nothing sounds like enough gets none. Pairs given by --assign
// (line number in the voice's list = piece numbers) are fixed first and the rest is matched around them.
function matchByText(segments, lines, assign) {
	const fixed = assign.map(({ line, pieces }) => {
		const run = segments.filter((s) => s.ids.some((id) => pieces.includes(id)));
		if (!lines[line - 1] || !run.length) throw new Error(`--assign ${line}=${pieces.join(",")}: no such line or piece`);
		return {
			segment: joinRun(run),
			line: lines[line - 1],
			score: likeness(joinRun(run).heard, lines[line - 1].text),
			run,
		};
	});
	const takenPieces = new Set(fixed.flatMap((pair) => pair.run));
	const free = segments.filter((s) => !takenPieces.has(s));
	const open = lines.filter((line) => !fixed.some((pair) => pair.line === line));

	// best[i][j]: the greatest summed likeness for the first i open lines and the first j free pieces
	const best = Array.from({ length: open.length + 1 }, () => new Float64Array(free.length + 1));
	const step = Array.from({ length: open.length + 1 }, () => new Array(free.length + 1));
	for (let i = 0; i <= open.length; i++) {
		for (let j = 0; j <= free.length; j++) {
			if (i === 0 && j === 0) continue;
			let value = -Infinity;
			let how = null;
			if (j > 0 && best[i][j - 1] > value) [value, how] = [best[i][j - 1], { skipPiece: true }];
			if (i > 0 && best[i - 1][j] > value) [value, how] = [best[i - 1][j], { skipLine: true }];
			for (let k = 1; i > 0 && k <= Math.min(MAX_JOINED, j); k++) {
				const run = free.slice(j - k, j);
				if (run.some((s) => s.file !== run[0].file)) break;
				const score = likeness(run.map((s) => s.heard).join(" "), open[i - 1].text);
				// A slight lean towards later pieces, so the last of equal takes wins
				const gain = score - MIN_LIKENESS + j * 1e-6;
				if (score >= MIN_LIKENESS && best[i - 1][j - k] + gain >= value)
					[value, how] = [best[i - 1][j - k] + gain, { k, score }];
			}
			best[i][j] = value;
			step[i][j] = how;
		}
	}
	const pairs = [...fixed];
	const used = new Set(takenPieces);
	for (let i = open.length, j = free.length; i > 0 || j > 0;) {
		const how = step[i][j];
		if (how.skipPiece) j--;
		else if (how.skipLine) i--;
		else {
			const run = free.slice(j - how.k, j);
			run.forEach((s) => used.add(s));
			pairs.push({ segment: joinRun(run), line: open[i - 1], score: how.score });
			i--;
			j -= how.k;
		}
	}
	pairs.sort((a, b) => lines.indexOf(a.line) - lines.indexOf(b.line));
	const missing = lines.filter((line) => !pairs.some((pair) => pair.line === line));
	return { pairs, missing, unused: segments.filter((s) => !used.has(s)) };
}

const label = (segment) => (segment.ids.length > 1 ? `${segment.ids[0]}-${segment.ids.at(-1)}` : `${segment.ids[0]}`);
const escapeHtml = (text) =>
	text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Each piece next to its line, then the lines that got none and the pieces that were left over, all playable,
// so a wrong match or a better leftover take can be found by ear.
function writeReviewPage(name, pairs, missing, leftovers) {
	const path = join(tmpdir(), `${name}-granskning.html`);
	const audio = (clip) => `<audio controls preload="none" src="data:audio/mpeg;base64,${clip.data}"></audio>`;
	const heard = (segment) => (segment.heard ? `<td class="heard">hörs: ${escapeHtml(segment.heard)}</td>` : "");
	const row = ({ segment, line, clip }) => `<tr>
	<td>${label(segment)}</td>
	<td>${escapeHtml(segment.file)} ${segment.start.toFixed(1)} s</td>
	<td>${audio(clip)}</td>
	<td>${line ? `${line.who === name ? "" : `<b>${escapeHtml(line.who)}:</b> `}${escapeHtml(line.text)}` : ""}</td>
	${heard(segment)}
</tr>`;
	const sections = [
		`<table>${pairs.map(row).join("\n")}</table>`,
		missing.length &&
			`<h2>Repliker utan bit</h2><ol>${missing.map((line) => `<li>${escapeHtml(line.text)}</li>`).join("")}</ol>`,
		leftovers.length && `<h2>Bitar som blev över</h2><table>${leftovers.map(row).join("\n")}</table>`,
	];
	writeFileSync(
		path,
		`<!DOCTYPE html><html lang="sv"><meta charset="utf-8"><title>${escapeHtml(name)}: granskning</title>
<style>body{font:15px system-ui;margin:24px}td{padding:6px 10px;border-bottom:1px solid #ddd}.heard{color:#777}</style>
<h1>${escapeHtml(name)}</h1><p>Lyssna på varje bit och kontrollera att den hör ihop med repliken bredvid.</p>
${sections.filter(Boolean).join("\n")}</html>`,
	);
	return path;
}

const options = parseArgs(process.argv.slice(2));
const recordings = options.positional.slice(0, -1);
const voiceArg = options.positional.at(-1);
if (!recordings.length) {
	console.error("Usage: node src/scripts/import-voices.mjs <recording>... <voice>[,<voice>] [options] [--write]");
	process.exit(1);
}
const { bySpeaker, speakers } = linesBySpeaker();
const voices = voiceArg.split(",").map((name) => {
	const who = speakers.find((speaker) => speaker.toLowerCase() === name.trim().toLowerCase());
	if (!who) {
		console.error(`No voice called "${name}". Voices: ${speakers.join(", ")}`);
		process.exit(1);
	}
	return who;
});
const allLines = voices.flatMap((who) => bySpeaker.get(who));
const lines = options.lines ? options.lines.map((n) => allLines[n - 1]).filter(Boolean) : allLines;
const name = [...voices, options.actor].filter(Boolean).join("-");

const segments = applyEdits(findAllSegments(recordings, options.gap), options);
const where = (segment) => (recordings.length > 1 ? `${segment.file}  ` : "");
const timing = (segment) =>
	`${where(segment)}${segment.start.toFixed(1).padStart(6)}s ${(segment.end - segment.start).toFixed(1)}s`;

let pairs;
let missing;
let unused;
if (options.transcribe) {
	transcribe(segments, options.language);
	({ pairs, missing, unused } = matchByText(segments, lines, options.assign));
	console.log(`${name}: ${pairs.length} of ${lines.length} lines found in ${segments.length} pieces\n`);
	pairs.forEach(({ segment, line, score }) =>
		console.log(
			`${label(segment).padStart(7)}  ${score.toFixed(2)}  ${line.text}\n${" ".repeat(15)}hörs: ${segment.heard}`,
		),
	);
	missing.forEach((line) => console.log(`      -        ${line.text}  (not found)`));
	if (unused.length) console.log("\nLeft over:");
	unused.forEach((segment) => console.log(`${label(segment).padStart(7)}  ${timing(segment)}  ${segment.heard}`));
} else {
	// The lines in the order they were read: the whole list once per round
	const script = Array.from({ length: options.rounds }, () => lines).flat();
	pairs = segments.slice(0, script.length).map((segment, i) => ({ segment, line: script[i] }));
	missing = script.slice(segments.length);
	unused = segments.slice(script.length);
	const rounds = options.rounds > 1 ? ` read ${options.rounds} times` : "";
	console.log(`${name}: ${segments.length} pieces for ${lines.length} lines${rounds}\n`);
	pairs.forEach(({ segment, line }) => console.log(`${label(segment).padStart(5)}  ${timing(segment)}  ${line.text}`));
	unused.forEach((segment) => console.log(`${label(segment).padStart(5)}  ${timing(segment)}  (no line left)`));
	missing.forEach((line) => console.log(`    -                ${line.text}  (missing)`));
}
for (const { line, start, end } of options.trim) {
	const trimmed = pairs.filter((pair) => pair.line === lines[line - 1]);
	if (!trimmed.length) throw new Error(`--trim ${line}: that line has no piece`);
	for (const pair of trimmed)
		pair.segment = { ...pair.segment, start: pair.segment.start + start, end: pair.segment.end - end };
}
pairs.forEach((pair) => (pair.clip = clipOf(pair.segment)));
const leftovers = unused.map((segment) => ({ segment, clip: clipOf(segment) }));
console.log(`\nReview page: ${writeReviewPage(name, pairs, missing, leftovers)}`);

if (!options.transcribe && (missing.length || unused.length)) {
	const whole = segments.length % lines.length === 0 && segments.length > lines.length;
	const hint = whole ? ` If the list was read over several times, try --rounds ${segments.length / lines.length}.` : "";
	console.log(`\nThe counts differ: use --merge and --skip until every line has a piece in each round.${hint}`);
	console.log("Or try --transcribe to match the pieces by what is said in them.");
	process.exit(options.write ? 1 : 0);
}
if (options.write) {
	const takes = pairs.map(({ line, clip }) => ({
		who: line.who,
		text: line.text,
		...(options.actor ? { actor: options.actor } : {}),
		mime: "audio/mpeg",
		ms: clip.ms,
		data: clip.data,
	}));
	const { total, stale } = saveTakes(takes);
	console.log(`\nWrote ${takes.length} takes for ${name} (${total} in total) to src/audio/voices.json`);
	if (stale) console.log(`Dropped ${stale} takes of lines that are no longer in lines.js`);
}
