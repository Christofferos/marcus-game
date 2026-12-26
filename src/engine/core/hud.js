// HUD helpers shared by the games: fades, objective text, chapter cards, notifications, the clock and result cards.
// They drive elements by id: fade, objective, lvl, notes, clock and clockT.
export function createHud({ getEl, wait, playTone }) {
	async function fadeScreen(opacity) {
		getEl("fade").style.opacity = opacity;
		await wait(0.55);
	}

	function setObjective(text) {
		const el = getEl("objective");
		el.hidden = !text;
		el.lastElementChild.textContent = text || "";
	}

	async function showLevelCard(kicker, title) {
		const el = getEl("lvl");
		el.firstElementChild.textContent = kicker;
		el.lastElementChild.textContent = title;
		el.style.opacity = 1;
		await wait(2.1);
		el.style.opacity = 0;
		await wait(0.4);
	}

	function showNotification(text) {
		const container = getEl("notes");
		while (container.children.length > 2) {
			container.firstChild.remove();
		}
		const item = document.createElement("div");
		item.className = "note";
		item.textContent = text;
		container.append(item);
		playTone(988, 0.08, "triangle", 0.07);
		playTone(1319, 0.12, "triangle", 0.06, 0.08);
		setTimeout(() => {
			item.classList.add("out");
			setTimeout(() => item.remove(), 350);
		}, 3800);
	}

	const setClockVisible = (visible) => {
		getEl("clock").hidden = !visible;
	};

	const setClockMinutes = (totalMinutes) => {
		getEl("clockT").textContent = formatClock(totalMinutes);
	};

	return { fadeScreen, setObjective, showLevelCard, showNotification, setClockVisible, setClockMinutes };
}

// 61 -> "01:01". Wraps past midnight.
export function formatClock(totalMinutes) {
	const minutes = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
	return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
}

// Fills a minigame result/intro card: its h3, first p, ul (label/value rows, hidden without stats) and button.
export function fillCard(cardEl, title, body, buttonText, stats) {
	cardEl.querySelector("h3").textContent = title;
	cardEl.querySelector("p").textContent = body;
	const button = cardEl.querySelector("button");
	button.textContent = buttonText;

	const statsList = cardEl.querySelector("ul");
	if (statsList) {
		statsList.innerHTML = "";
		(stats || []).forEach(([label, value]) => {
			const li = document.createElement("li");
			const left = document.createElement("span");
			const right = document.createElement("b");
			left.textContent = label;
			right.textContent = value;
			li.append(left, right);
			statsList.append(li);
		});
		statsList.hidden = !stats;
	}
	cardEl.hidden = false;
	button.focus();
	return button;
}
