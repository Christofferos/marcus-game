// "Rätta läxorna": one homework sheet at a time; decide whether the pupil or an AI wrote it.
const SHEETS = [
	{
		name: "Elin",
		ai: false,
		text: "Jag räknade uppgift 1–5. På 4 fick jag fel svar men jag förstår typ varför. Kan vi gå igenom den?",
		why: "Ett ärligt fel och en fråga. Mycket mänskligt.",
	},
	{
		name: "Omar",
		ai: true,
		text: "Absolut! Här är en genomtänkt och strukturerad lösning. Derivatan beskriver förändringshastighet, vilket gör den till ett kraftfullt verktyg i en mängd olika sammanhang. Sammanfattningsvis är derivatan både fascinerande och användbar.",
		why: "Ingen sjuttonåring börjar en matteläxa med ”Absolut!”.",
	},
	{
		name: "Saga",
		ai: false,
		text: "uppg 3: x = 7?? kollade facit, där stod 7 så antar att det är rätt. (sorry för kladdet, skrev på bussen)",
		why: "Kladd, bussen och facit. Äkta vara.",
	},
	{
		name: "Hugo",
		ai: true,
		text: "Som en AI-språkmodell kan jag tyvärr inte göra din läxa, men här är några tips för att komma igång med derivator!",
		why: "Han glömde att ta bort första meningen.",
	},
	{
		name: "Noah",
		ai: false,
		text: "Jag glömde läxan. Min hund åt den. Vi har ingen hund, men om vi hade haft en hade den ätit den.",
		why: "Ingen AI ljuger så dåligt.",
	},
	{
		name: "Alva",
		ai: true,
		text: "Låt oss dyka djupare i denna fascinerande ekvation! 🚀 Steg 1: Identifiera nyckelkomponenterna. Steg 2: Utnyttja derivatans fulla potential.",
		why: "Raketemoji och ”dyka djupare”. Klassiskt.",
	},
	{
		name: "Wilma",
		ai: false,
		text: "Svar: 42. Jag vet inte vad frågan var men jag har sett en film.",
		why: "Fel, men helt hennes eget.",
	},
	{
		name: "Leo",
		ai: true,
		text: "I denna uppsats utforskar vi derivatans rika historia, från Newton och Leibniz till dagens tillämpningar inom maskininlärning.",
		why: "Uppgiften var tre tal. Han lämnade in en uppsats.",
	},
];

export function createHomeworkCheck({ getEl, initAudio, playTone, onAnswer }) {
	const state = { on: false };
	let finish = null;

	function show(index) {
		const sheet = SHEETS[index];
		state.index = index;
		state.answered = false;
		getEl("checkName").textContent = sheet.name;
		getEl("checkCount").textContent = `Läxa ${index + 1} av ${SHEETS.length}`;
		getEl("checkText").textContent = sheet.text;
		getEl("checkVerdict").hidden = true;
		getEl("checkChoices").hidden = false;
		getEl("checkNext").hidden = true;
		getEl("checkHuman").focus();
	}

	function answer(saidAi) {
		if (!state.on || state.answered) return;
		initAudio();
		state.answered = true;
		const sheet = SHEETS[state.index];
		const correct = saidAi === sheet.ai;
		if (correct) state.correct++;
		const verdict = getEl("checkVerdict");
		verdict.className = correct ? "right" : "wrong";
		verdict.textContent =
			(correct ? "Rätt! " : "Fel. ") + (sheet.ai ? "AI skrev den. " : "Eleven skrev den. ") + sheet.why;
		verdict.hidden = false;
		getEl("checkChoices").hidden = true;
		getEl("checkNext").hidden = false;
		getEl("checkNext").textContent = state.index + 1 < SHEETS.length ? "Nästa läxa" : "Klar";
		getEl("checkNext").focus();
		if (correct) {
			playTone(784, 0.08, "triangle", 0.08);
			playTone(1047, 0.12, "triangle", 0.07, 0.08);
		} else {
			playTone(220, 0.25, "square", 0.06);
		}
		onAnswer(correct, sheet);
	}

	function next() {
		if (!state.on || !state.answered) return;
		if (state.index + 1 < SHEETS.length) {
			show(state.index + 1);
			return;
		}
		state.on = false;
		getEl("check").hidden = true;
		finish({ correct: state.correct, total: SHEETS.length });
	}

	getEl("checkHuman").onclick = () => answer(false);
	getEl("checkAi").onclick = () => answer(true);
	getEl("checkNext").onclick = next;

	function run() {
		return new Promise((resolve) => {
			finish = resolve;
			Object.assign(state, { on: true, correct: 0 });
			getEl("check").hidden = false;
			show(0);
		});
	}

	function handleKey(event) {
		if (!state.on) return false;
		if (event.code === "Digit1" || event.code === "KeyH") answer(false);
		if (event.code === "Digit2" || event.code === "KeyA") answer(true);
		return true;
	}

	function reset() {
		state.on = false;
		getEl("check").hidden = true;
	}

	return { state, run, reset, handleKey };
}
