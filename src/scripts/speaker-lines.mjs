// Every spoken line from ../lines.js grouped per voice, in story order: the order the manuscript lists them in,
// and so the order people record them in. Shared by build-manuscript.mjs and import-voices.mjs.
import { CHAPTERS, ERIK, KRISS, MAMMA, MARCUS, MIKAEL, PAPPA } from "../lines.js";

// The main cast first, then everyone else in the order they appear.
const MAIN_CAST = [MARCUS, KRISS, MAMMA, PAPPA, MIKAEL, ERIK];

export function linesBySpeaker() {
	const bySpeaker = new Map();
	let total = 0;
	for (const chapter of CHAPTERS) {
		const entries = [
			...Object.values(chapter.lines).map((line) => ({ line, bark: false })),
			...Object.values(chapter.barks || {})
				.flat()
				.map((line) => ({ line, bark: true })),
		];
		for (const { line, bark } of entries) {
			if (!bySpeaker.has(line.who)) bySpeaker.set(line.who, []);
			bySpeaker.get(line.who).push({ who: line.who, chapter: chapter.title, text: line.text, note: line.note, bark });
			total++;
		}
	}
	const speakers = [...bySpeaker.keys()].sort((a, b) => {
		const rank = (who) => (MAIN_CAST.includes(who) ? MAIN_CAST.indexOf(who) : MAIN_CAST.length);
		return rank(a) - rank(b);
	});
	return { bySpeaker, speakers, total };
}
