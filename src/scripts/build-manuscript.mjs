// Writes the voice recording manuscript for "En dag i Marcus liv" from ../lines.js, grouped per voice.
// Usage: node src/scripts/build-manuscript.mjs
// Writes src/voice-manuscript.md with every voice, and src/manus/<voice>.md with one file per person,
// so each person who records gets only their own lines.
//
// Record each line with its exact wording: the game finds a take by speaker + text. Turn a recording of one voice
// into game audio with import-voices.mjs.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { linesBySpeaker } from "./speaker-lines.mjs";

const { bySpeaker, speakers, total } = linesBySpeaker();
const count = (n) => `${n} ${n === 1 ? "replik" : "repliker"}`;

const HOW_TO_READ = [
	"Läs varje replik ordagrant: spelet hittar inspelningen på talare + exakt text. Läser du hela listan flera varv används alla tagningarna, och spelet slumpar vilken som hörs.",
	"Repliker märkta _(slumpas)_ spelas när något händer, till exempel när Marcus krockar med någon.",
];
const GENERATED =
	"Genererat från `src/lines.js` med `node src/scripts/build-manuscript.mjs`. Ändra repliker där, inte här.";

// One voice's lines, grouped by chapter, as checkboxes.
function speakerSection(who, heading) {
	const out = [`${heading} ${who}`];
	let chapter = null;
	bySpeaker.get(who).forEach((entry) => {
		if (entry.chapter !== chapter) {
			chapter = entry.chapter;
			out.push("", `_${chapter}_`, "");
		}
		const extras = [entry.note, entry.bark ? "slumpas" : null].filter(Boolean).join(", ");
		out.push(`- [ ] ${entry.text}${extras ? ` _(${extras})_` : ""}`);
	});
	out.push("");
	return out;
}

const fileName = (who) =>
	who
		.toLowerCase()
		.replace(/[åä]/g, "a")
		.replace(/ö/g, "o")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "") + ".md";

const out = [
	"# En dag i Marcus liv – röstmanus",
	"",
	GENERATED,
	"",
	`${count(total)}, ${bySpeaker.size} röster. Varje röst finns också som egen fil i \`src/manus/\`.`,
	"",
	...HOW_TO_READ,
	"",
	"## Röster",
	"",
	...speakers.map((who) => `- ${who}: ${count(bySpeaker.get(who).length)} (\`manus/${fileName(who)}\`)`),
	"",
	...speakers.flatMap((who) => speakerSection(who, "##")),
];

const target = new URL("../voice-manuscript.md", import.meta.url);
writeFileSync(target, out.join("\n"));

// One file per person; old files are cleared first so a removed voice doesn't leave a stale manuscript behind.
const perPersonDir = new URL("../manus/", import.meta.url);
mkdirSync(perPersonDir, { recursive: true });
for (const old of readdirSync(perPersonDir)) {
	if (old.endsWith(".md")) rmSync(new URL(old, perPersonDir));
}
for (const who of speakers) {
	const file = [
		`# ${who} – röstmanus för En dag i Marcus liv`,
		"",
		GENERATED,
		"",
		`${count(bySpeaker.get(who).length)}.`,
		"",
		...HOW_TO_READ,
		"",
		// Without the heading and the blank line after it: the file title already names the voice
		...speakerSection(who, "##").slice(2),
	];
	writeFileSync(new URL(fileName(who), perPersonDir), file.join("\n"));
}
console.log(`${total} lines for ${bySpeaker.size} voices -> ${target.pathname} and ${perPersonDir.pathname}`);
