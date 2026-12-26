// "Bara en match till": a small top-down lane game on Marcus's monitor.
// Click or tap where Marcus should stand (or steer with WASD); he attacks whatever is in range by himself.
// The match picks up at the very end: both enemy towers are already down and the enemy has no minions left,
// so only Marcus's own waves walk the lane and the nexus is open from the start.
import { fillCard, formatClock } from "../engine/core/hud.js";

const WIDTH = 480;
const HEIGHT = 270;
const LANE_A = { x: 46, y: 228 };
const LANE_B = { x: 436, y: 42 };
const WAVE_SECONDS = 11;
const RESPAWN_SECONDS = 4;
const START_MINUTES = 41;

const lanePoint = (s, offset = 0) => {
	const dx = LANE_B.x - LANE_A.x;
	const dy = LANE_B.y - LANE_A.y;
	const len = Math.hypot(dx, dy);
	return { x: LANE_A.x + dx * s + (-dy / len) * offset, y: LANE_A.y + dy * s + (dx / len) * offset };
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createMobaMinigame({ getEl, initAudio, playTone, playNoise, playJingle, onEvent }) {
	const canvas = getEl("mobaCanvas");
	const ctx = canvas.getContext("2d");
	const state = { on: false, playing: false };
	let finish = null;

	function makeChampion(name, color, s) {
		const p = lanePoint(s);
		return { name, color, x: p.x, y: p.y, hp: 120, maxHp: 120, speed: 74, range: 44, cd: 0, dead: 0, target: null };
	}

	function makeStructure(kind, s, maxHp, hp = maxHp) {
		const p = lanePoint(s);
		return { kind, x: p.x, y: p.y, hp, maxHp, cd: 0, range: kind === "nexus" ? 0 : 62 };
	}

	function reset() {
		Object.assign(state, {
			on: false,
			playing: false,
			t: 0,
			waveTimer: 2,
			marcus: makeChampion("Marcus", "#3fa0ff", 0.04),
			kriss: makeChampion("Kriss", "#2fd08a", 0.06),
			towers: [makeStructure("tower", 0.56, 220, 0), makeStructure("tower", 0.76, 220, 0)],
			nexus: makeStructure("nexus", 0.95, 100),
			minions: [],
			shots: [],
			pops: [],
			clicks: [],
			kills: 0,
			deaths: 0,
			won: 0,
			idle: 0,
			hinted: false,
			warned: false,
			keys: {},
		});
		getEl("moba").hidden = true;
	}
	reset();

	const isAlive = (unit) => unit.hp > 0;

	// The one structure that may be hit right now: the first standing tower, then the nexus.
	function vulnerableStructure() {
		return state.towers.find(isAlive) || (isAlive(state.nexus) ? state.nexus : null);
	}

	function spawnWave() {
		for (let i = 0; i < 3; i++) {
			const offset = (i - 1) * 6;
			const blue = lanePoint(0.06 - i * 0.025, offset);
			const minion = { hp: 42, maxHp: 42, cd: 0, offset };
			state.minions.push(Object.assign({ team: "blue", x: blue.x, y: blue.y, s: 0.06 - i * 0.025 }, minion));
		}
	}

	function shoot(from, target, damage, color, size) {
		state.shots.push({ from, x: from.x, y: from.y - (from.kind ? 18 : 4), target, damage, color, size: size || 2.5 });
	}

	function hurt(unit, damage) {
		if (!isAlive(unit)) return;
		unit.hp -= damage;
		if (unit === state.marcus) playNoise(0.08, 0.12, 500);
		if (unit.hp <= 0) {
			unit.hp = 0;
			if (unit === state.marcus) {
				state.deaths++;
				unit.dead = RESPAWN_SECONDS;
				unit.target = null;
				playTone(220, 0.4, "sawtooth", 0.08);
				playTone(147, 0.6, "sawtooth", 0.08, 0.2);
				onEvent("death", state.deaths);
			} else if (unit.kind === "tower") {
				playNoise(0.6, 0.35, 300);
				const down = state.towers.filter((tower) => !isAlive(tower)).length;
				state.pops.push({ text: "Tornet föll!", x: unit.x, y: unit.y - 30, t: 0 });
				onEvent(down === state.towers.length ? "nexusOpen" : "tower", down);
			} else if (unit.kind === "nexus") {
				playNoise(1.2, 0.4, 200);
				state.won = state.t;
				onEvent("win");
				playJingle();
				setTimeout(showResults, 2200);
			}
		}
	}

	function moveToward(unit, target, speed, dt, stopAt = 0) {
		const dist = distance(unit, target);
		if (dist <= stopAt + 0.5) return true;
		const step = Math.min(dist - stopAt, speed * dt);
		unit.x += ((target.x - unit.x) / dist) * step;
		unit.y += ((target.y - unit.y) / dist) * step;
		return false;
	}

	function nearest(from, list, range) {
		let best = null;
		let bestDist = range;
		for (const unit of list) {
			if (!isAlive(unit)) continue;
			const dist = distance(from, unit);
			if (dist <= bestDist) {
				best = unit;
				bestDist = dist;
			}
		}
		return best;
	}

	function stepChampion(champ, dt, isPlayer) {
		if (champ.dead > 0) {
			champ.dead -= dt;
			if (champ.dead <= 0) {
				const base = lanePoint(0.04);
				Object.assign(champ, { x: base.x, y: base.y, hp: champ.maxHp });
			}
			return;
		}
		const reds = state.minions.filter((m) => m.team === "red");
		champ.cd -= dt;

		if (isPlayer) {
			const { keys } = state;
			const kx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
			const ky = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
			if (kx || ky) {
				const len = Math.hypot(kx, ky);
				champ.target = { x: champ.x + (kx / len) * 20, y: champ.y + (ky / len) * 20 };
			}
			if (champ.target && moveToward(champ, champ.target, champ.speed, dt)) champ.target = null;
			state.idle = champ.target ? 0 : state.idle + dt;
		} else {
			// Kriss walks with the front of our wave, a little behind it.
			const blues = state.minions.filter((m) => m.team === "blue");
			const front = blues.reduce((best, m) => (!best || m.s > best.s ? m : best), null);
			const holdS = front ? Math.max(0.08, front.s - 0.05) : 0.3;
			moveToward(champ, lanePoint(Math.min(holdS, 0.7), 14), champ.speed * 0.8, dt);
		}
		champ.x = Math.max(8, Math.min(WIDTH - 8, champ.x));
		champ.y = Math.max(8, Math.min(HEIGHT - 8, champ.y));

		if (champ.cd > 0) return;
		const structure = isPlayer ? vulnerableStructure() : null;
		const target =
			structure && distance(champ, structure) <= champ.range + 14 ? structure : nearest(champ, reds, champ.range);
		if (target) {
			champ.cd = 0.6;
			shoot(champ, target, target.kind ? 14 : 13, isPlayer ? "#ffeb57" : "#9effc8");
			if (isPlayer) playTone(target.kind ? 300 : 660, 0.05, "square", 0.03);
		}
	}

	function stepMinion(minion, dt) {
		const isBlue = minion.team === "blue";
		const foes = state.minions.filter((m) => m.team !== minion.team);
		if (!isBlue && state.marcus.dead <= 0) foes.push(state.marcus);
		minion.cd -= dt;

		const target = nearest(minion, foes, 36);
		const structure = isBlue ? vulnerableStructure() : null;
		const inStructureRange = structure && distance(minion, structure) < 30;

		if (target && distance(minion, target) > 16) {
			moveToward(minion, target, 30, dt, 15);
		} else if (!target && !inStructureRange) {
			minion.s += (isBlue ? 1 : -1) * (30 / 420) * dt;
			const p = lanePoint(minion.s, minion.offset);
			moveToward(minion, p, 34, dt);
		}
		if (minion.cd <= 0) {
			const hitTarget = target && distance(minion, target) <= 18 ? target : inStructureRange ? structure : null;
			if (hitTarget) {
				minion.cd = 0.9;
				shoot(minion, hitTarget, hitTarget.kind ? 4 : 6, isBlue ? "#9fd3ff" : "#ff9f9f", 1.6);
			}
		}
	}

	function stepTower(tower, dt) {
		if (!isAlive(tower) || tower.kind === "nexus") return;
		tower.cd -= dt;
		if (tower.cd > 0) return;
		const blues = state.minions.filter((m) => m.team === "blue");
		const target =
			nearest(tower, blues, tower.range) ||
			(state.marcus.dead <= 0 && distance(tower, state.marcus) <= tower.range ? state.marcus : null);
		if (target) {
			tower.cd = 1.0;
			shoot(tower, target, target === state.marcus ? 24 : 18, "#ff5a3c", 4);
			if (target === state.marcus) {
				playTone(180, 0.12, "sawtooth", 0.05);
				if (!state.warned) {
					state.warned = true;
					onEvent("towerAggro");
				}
			}
		}
	}

	function step(dt) {
		state.t += dt;
		if (!state.won) {
			state.waveTimer -= dt;
			if (state.waveTimer <= 0) {
				state.waveTimer = WAVE_SECONDS;
				spawnWave();
			}
			stepChampion(state.marcus, dt, true);
			stepChampion(state.kriss, dt, false);
			state.minions.forEach((minion) => stepMinion(minion, dt));
			state.towers.forEach((tower) => stepTower(tower, dt));
			if (!state.hinted && state.idle > 6) {
				state.hinted = true;
				onEvent("hint");
			}
		}

		for (const shot of state.shots) {
			const target = shot.target;
			const tx = target.x;
			const ty = target.y - (target.kind ? 14 : 3);
			const dist = Math.hypot(tx - shot.x, ty - shot.y);
			const travel = 280 * dt;
			if (dist <= travel || !isAlive(target)) {
				shot.done = true;
				if (isAlive(target)) {
					hurt(target, shot.damage);
					if (target.hp <= 0 && target.team === "red" && shot.from === state.marcus) {
						state.kills++;
						state.pops.push({ text: "+21 guld", x: target.x, y: target.y - 10, t: 0, gold: true });
						playTone(1319, 0.08, "triangle", 0.05);
					}
				}
			} else {
				shot.x += ((tx - shot.x) / dist) * travel;
				shot.y += ((ty - shot.y) / dist) * travel;
			}
		}
		state.shots = state.shots.filter((shot) => !shot.done);
		state.minions = state.minions.filter(isAlive);
		state.clicks = state.clicks.filter((click) => (click.t += dt) < 0.45);
		state.pops = state.pops.filter((pop) => (pop.t += dt) < 1.4);

		getEl("mobaClock").textContent = "KL. " + formatClock(START_MINUTES + Math.min(17, state.t / 7));
		getEl("mobaStats").textContent = `Sista hugg ${state.kills} · Dödsfall ${state.deaths} · Torn ${
			state.towers.filter((tower) => !isAlive(tower)).length
		}/2`;
	}

	/* Drawing */

	function hpBar(x, y, w, unit, color) {
		ctx.fillStyle = "rgba(0,0,0,.6)";
		ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
		ctx.fillStyle = color;
		ctx.fillRect(x - w / 2, y, (w * unit.hp) / unit.maxHp, 3);
	}

	function drawStructure(structure, isRed) {
		const { x, y } = structure;
		const alive = isAlive(structure);
		ctx.fillStyle = "rgba(0,0,0,.35)";
		ctx.beginPath();
		ctx.ellipse(x, y + 2, 14, 6, 0, 0, 7);
		ctx.fill();
		if (structure.kind === "nexus") {
			const shielded = state.towers.some(isAlive);
			ctx.fillStyle = alive ? (isRed ? "#ff4f6a" : "#3fa0ff") : "#4a3a3a";
			ctx.beginPath();
			ctx.moveTo(x, y - 30);
			ctx.lineTo(x + 12, y - 12);
			ctx.lineTo(x, y + 2);
			ctx.lineTo(x - 12, y - 12);
			ctx.closePath();
			ctx.fill();
			ctx.strokeStyle = "#fff";
			ctx.lineWidth = 1;
			ctx.stroke();
			if (alive && shielded) {
				ctx.strokeStyle = `rgba(255,235,87,${0.5 + Math.sin(state.t * 4) * 0.25})`;
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.arc(x, y - 14, 20, 0, 7);
				ctx.stroke();
			}
		} else {
			ctx.fillStyle = alive ? "#5a5f68" : "#3a3d42";
			ctx.fillRect(x - 6, y - (alive ? 26 : 8), 12, alive ? 26 : 8);
			if (alive) {
				ctx.fillStyle = "#ff5a3c";
				ctx.beginPath();
				ctx.arc(x, y - 29, 5, 0, 7);
				ctx.fill();
				const near = distance(state.marcus, structure) < structure.range + 40;
				if (near) {
					ctx.strokeStyle = "rgba(255,90,60,.45)";
					ctx.setLineDash([4, 4]);
					ctx.lineWidth = 1.5;
					ctx.beginPath();
					ctx.ellipse(x, y, structure.range, structure.range * 0.8, 0, 0, 7);
					ctx.stroke();
					ctx.setLineDash([]);
				}
			}
		}
		if (alive) hpBar(x, y - (structure.kind === "nexus" ? 42 : 40), 30, structure, "#ff5a3c");
	}

	function drawChampion(champ, isPlayer) {
		if (champ.dead > 0) return;
		const { x, y } = champ;
		ctx.fillStyle = "rgba(0,0,0,.35)";
		ctx.beginPath();
		ctx.ellipse(x, y + 4, 8, 3, 0, 0, 7);
		ctx.fill();
		ctx.fillStyle = champ.color;
		ctx.beginPath();
		ctx.arc(x, y - 4, 7, 0, 7);
		ctx.fill();
		ctx.strokeStyle = isPlayer ? "#ffeb57" : "#fff";
		ctx.lineWidth = isPlayer ? 2 : 1;
		ctx.stroke();
		ctx.fillStyle = "#fff";
		ctx.font = "700 7px Inter, system-ui, sans-serif";
		ctx.textAlign = "center";
		ctx.fillText(champ.name, x, y - 21);
		hpBar(x, y - 17, 20, champ, "#5fe07a");
		if (isPlayer) {
			ctx.strokeStyle = "rgba(255,235,87,.18)";
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.ellipse(x, y, champ.range, champ.range * 0.8, 0, 0, 7);
			ctx.stroke();
		}
	}

	function draw() {
		ctx.setTransform(2, 0, 0, 2, 0, 0);
		ctx.fillStyle = "#24422e";
		ctx.fillRect(0, 0, WIDTH, HEIGHT);

		// Jungle, river and the lane
		ctx.fillStyle = "#1a3324";
		for (let i = 0; i < 26; i++) {
			const x = (i * 97) % WIDTH;
			const y = (i * 53) % HEIGHT;
			ctx.beginPath();
			ctx.arc(x, y, 14 + (i % 4) * 5, 0, 7);
			ctx.fill();
		}
		ctx.strokeStyle = "#2c5a78";
		ctx.lineWidth = 22;
		ctx.beginPath();
		ctx.moveTo(0, 40);
		ctx.quadraticCurveTo(240, 160, WIDTH, 250);
		ctx.stroke();
		ctx.strokeStyle = "#7a6646";
		ctx.lineWidth = 34;
		ctx.lineCap = "round";
		ctx.beginPath();
		ctx.moveTo(LANE_A.x, LANE_A.y);
		ctx.lineTo(LANE_B.x, LANE_B.y);
		ctx.stroke();
		ctx.lineCap = "butt";

		// Bases
		ctx.fillStyle = "rgba(63,160,255,.35)";
		ctx.beginPath();
		ctx.arc(LANE_A.x, LANE_A.y, 30, 0, 7);
		ctx.fill();
		ctx.fillStyle = "rgba(255,79,106,.3)";
		ctx.beginPath();
		ctx.arc(LANE_B.x, LANE_B.y, 30, 0, 7);
		ctx.fill();

		state.towers.forEach((tower) => drawStructure(tower, true));
		drawStructure(state.nexus, true);

		for (const minion of state.minions) {
			ctx.fillStyle = minion.team === "blue" ? "#6cb8ff" : "#ff6b6b";
			ctx.beginPath();
			ctx.arc(minion.x, minion.y, 3.5, 0, 7);
			ctx.fill();
			hpBar(minion.x, minion.y - 8, 10, minion, minion.team === "blue" ? "#6cb8ff" : "#ff6b6b");
		}
		drawChampion(state.kriss, false);
		drawChampion(state.marcus, true);

		for (const shot of state.shots) {
			ctx.fillStyle = shot.color;
			ctx.beginPath();
			ctx.arc(shot.x, shot.y, shot.size, 0, 7);
			ctx.fill();
		}
		for (const click of state.clicks) {
			ctx.strokeStyle = `rgba(95,224,122,${1 - click.t / 0.45})`;
			ctx.lineWidth = 1.5;
			ctx.beginPath();
			ctx.ellipse(click.x, click.y, 4 + click.t * 18, 2 + click.t * 9, 0, 0, 7);
			ctx.stroke();
		}
		for (const pop of state.pops) {
			ctx.globalAlpha = Math.max(0, 1 - pop.t / 1.4);
			ctx.fillStyle = pop.gold ? "#ffd84a" : "#fff";
			ctx.font = "800 9px Inter, system-ui, sans-serif";
			ctx.textAlign = "center";
			ctx.fillText(pop.text, pop.x, pop.y - pop.t * 16);
			ctx.globalAlpha = 1;
		}

		if (state.marcus.dead > 0 && !state.won) {
			ctx.fillStyle = "rgba(20,20,24,.55)";
			ctx.fillRect(0, 0, WIDTH, HEIGHT);
			ctx.fillStyle = "#fff";
			ctx.font = "800 18px Inter, system-ui, sans-serif";
			ctx.textAlign = "center";
			ctx.fillText("Du dog", WIDTH / 2, HEIGHT / 2 - 6);
			ctx.font = "600 10px Inter, system-ui, sans-serif";
			ctx.fillText("Tillbaka om " + Math.ceil(state.marcus.dead) + " s", WIDTH / 2, HEIGHT / 2 + 12);
		}
		if (state.won) {
			const fade = Math.min(1, (state.t - state.won) / 0.6);
			ctx.fillStyle = `rgba(3,7,23,${0.5 * fade})`;
			ctx.fillRect(0, 0, WIDTH, HEIGHT);
			ctx.globalAlpha = fade;
			ctx.fillStyle = "#ffeb57";
			ctx.font = "700 54px Georgia, serif";
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText("SEGER", WIDTH / 2, HEIGHT / 2);
			ctx.textBaseline = "alphabetic";
			ctx.globalAlpha = 1;
		}
	}

	function frame(now) {
		if (!state.on) return;
		const dt = Math.min(0.05, (now - state.last) / 1000);
		state.last = now;
		if (state.playing) step(dt);
		draw();
		requestAnimationFrame(frame);
	}

	canvas.addEventListener("pointerdown", (event) => {
		if (!state.playing || state.won) return;
		event.preventDefault();
		initAudio();
		const rect = canvas.getBoundingClientRect();
		const x = ((event.clientX - rect.left) / rect.width) * WIDTH;
		const y = ((event.clientY - rect.top) / rect.height) * HEIGHT;
		state.marcus.target = { x, y };
		state.clicks.push({ x, y, t: 0 });
	});

	function showResults() {
		state.playing = false;
		const stats = [
			["Sista hugg", String(state.kills)],
			["Dödsfall", String(state.deaths)],
			["Torn", "2 av 2"],
			["Klockan", formatClock(START_MINUTES + Math.min(17, state.t / 7))],
			["Sömn kvar i natt", "för lite"],
		];
		const button = fillCard(getEl("mobaCard"), "Seger!", "Nexus nere. Laget bars av två personer.", "Fortsätt", stats);
		button.onclick = () => {
			state.on = false;
			getEl("moba").hidden = true;
			finish({ kills: state.kills, deaths: state.deaths });
		};
	}

	function run() {
		return new Promise((resolve) => {
			reset();
			finish = resolve;
			state.on = true;
			state.last = performance.now();
			getEl("moba").hidden = false;
			requestAnimationFrame(frame);
			const button = fillCard(
				getEl("mobaCard"),
				"Bara en match till",
				"Sista minuten av matchen: tornen är redan nere. Klicka dit Marcus ska gå, han slår automatiskt på det som är inom räckhåll. Fäll fiendens nexus.",
				"Spela",
			);
			button.onclick = () => {
				initAudio();
				getEl("mobaCard").hidden = true;
				state.playing = true;
				state.last = performance.now();
				onEvent("start");
			};
		});
	}

	// Keyboard while the overlay is open. Returns true when the minigame used the key.
	function handleKey(event, isDown) {
		if (!state.on) return false;
		if (state.playing) {
			state.keys[event.code] = isDown;
			if (event.code.startsWith("Arrow")) event.preventDefault();
		}
		return true;
	}

	return { state, run, reset, handleKey };
}
