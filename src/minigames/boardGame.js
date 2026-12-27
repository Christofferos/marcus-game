// Board game night: one expedition into the catacombs against Mikael, Erik and Kriss, drawn as a board on the table.
// Each step deeper finds gold (the artifact waits in the last room) but can make noise: noise puts cubes of your
// colour in the dragon's bag. When the dragon attacks, cubes are drawn from the bag, and each of yours costs a heart.
// Lose every heart and you lose your gold. Leave in time to keep it; most gold wins.
// Kriss is lucky, as always: an extra coin in every room and the dragon never hurts him. To beat him Marcus has to
// go all the way for the artifact.
import { fillCard } from "../engine/core/hud.js";

const WIDTH = 480;
const HEIGHT = 270;
// The path from the entrance (0) to the artifact room (last); gold found in each room.
const ROOMS = [
	{ x: 46, y: 200, gold: 0 },
	{ x: 116, y: 196, gold: 2 },
	{ x: 186, y: 204, gold: 3 },
	{ x: 268, y: 178, gold: 4 },
	{ x: 236, y: 116, gold: 5 },
	{ x: 160, y: 98, gold: 6 },
	{ x: 270, y: 48, gold: 15 },
];
// Side rooms that are only there to make the board look like a dungeon.
const SIDE_ROOMS = [
	{ x: 70, y: 128, from: 1 },
	{ x: 60, y: 56, from: 5 },
	{ x: 310, y: 120, from: 4 },
];
const HEARTS = 4;
const DRAGON_CUBES = 8;
const DRAW_PER_ATTACK = 3;
const PLAYERS = [
	{ name: "Marcus", color: "#3fa0ff" },
	{ name: "Kriss", color: "#2fd08a", target: 5, lucky: true },
	{ name: "Mikael", color: "#ff9f43", target: 3 },
	{ name: "Erik", color: "#b07cff", target: 5 },
];
const DRAGON_COLOR = "#16181c";

export function createBoardGame({ getEl, initAudio, playTone, playNoise, onEvent }) {
	const canvas = getEl("boardCanvas");
	const ctx = canvas.getContext("2d");
	const state = { on: false };
	let finish = null;

	const marcusOf = () => state.players[0];
	const attackChance = () => Math.min(0.85, 0.25 + state.turn * 0.1);

	function addCubes(color, count) {
		for (let i = 0; i < count; i++) {
			state.bag.push({ color, x: 360 + Math.random() * 64, y: 132 + Math.random() * 26 });
		}
	}

	function setButtons(enabled) {
		const marcus = marcusOf();
		getEl("boardGo").disabled = !enabled || marcus.pos >= ROOMS.length - 1;
		getEl("boardOut").disabled = !enabled;
	}

	function setTurnLabel() {
		getEl("boardRound").textContent = `Tur ${state.turn + 1}`;
	}

	// The others play their own expedition: walk to the depth they dare, then leave.
	function moveRivals() {
		for (const rival of state.players.slice(1)) {
			if (rival.out) continue;
			if (rival.pos >= rival.target) {
				rival.out = "banked";
				continue;
			}
			if (rival.lucky || Math.random() < 0.8) {
				rival.pos++;
				rival.gold += ROOMS[rival.pos].gold + (rival.lucky ? 1 : 0);
				if (Math.random() < 0.5) addCubes(rival.color, 1);
			}
		}
	}

	// Draw cubes from the bag; dragon cubes go back, players' cubes hurt their owners.
	function dragonAttack() {
		const drawn = [];
		for (let i = 0; i < DRAW_PER_ATTACK && state.bag.length; i++) {
			const index = Math.floor(Math.random() * state.bag.length);
			drawn.push(state.bag[index].color);
			if (state.bag[index].color !== DRAGON_COLOR) state.bag.splice(index, 1);
		}
		state.drawn = drawn;
		state.drawnAt = performance.now();
		state.rage++;
		playNoise(0.6, 0.4, 160);
		playTone(98, 0.5, "sawtooth", 0.1);
		for (const player of state.players) {
			if (player.out || player.lucky) continue;
			const hits = drawn.filter((color) => color === player.color).length;
			player.hearts -= hits;
			if (player.hearts <= 0) {
				player.hearts = 0;
				player.gold = 0;
				player.out = "ko";
			}
		}
		return drawn.filter((color) => color === PLAYERS[0].color).length;
	}

	function endTurn() {
		moveRivals();
		let hits = 0;
		const attacked = Math.random() < attackChance();
		if (attacked) hits = dragonAttack();
		state.turn++;
		setTurnLabel();
		const marcus = marcusOf();
		if (marcus.out === "ko") {
			state.log = "Draken drog tre kuber. Marcus svimmar och tappar allt guld.";
			onEvent("ko");
			finishGame();
			return;
		}
		if (attacked) {
			state.log += hits
				? ` Draken anfaller: ${hits} blå ${hits === 1 ? "kub" : "kuber"}! ${marcus.hearts} hjärtan kvar.`
				: " Draken anfaller, men missar dig.";
			if (hits) onEvent("dragon");
		}
		setButtons(true);
	}

	function sneak() {
		const marcus = marcusOf();
		if (!state.on || state.over || marcus.pos >= ROOMS.length - 1) return;
		initAudio();
		marcus.pos++;
		const room = ROOMS[marcus.pos];
		marcus.gold += room.gold;
		const isArtifact = marcus.pos === ROOMS.length - 1;
		playTone(523 + marcus.pos * 40, 0.08, "triangle", 0.07);
		if (isArtifact) playTone(1319, 0.3, "triangle", 0.08, 0.1);

		const roll = Math.random();
		const noise = roll < 0.15 + marcus.pos * 0.04 ? 2 : roll < 0.45 + marcus.pos * 0.07 ? 1 : 0;
		addCubes(marcus.color, noise);
		const found = isArtifact ? `Skatten! +${room.gold} guld.` : `+${room.gold} guld.`;
		if (noise) {
			playNoise(0.25, 0.3, 900);
			state.log = `${found} KLONK! ${noise} blå ${noise === 1 ? "kub" : "kuber"} i drakens påse.`;
			onEvent("noise");
		} else {
			state.log = `${found} Tyst som en mus.`;
			onEvent("deeper");
		}
		endTurn();
	}

	function leave() {
		if (!state.on || state.over) return;
		initAudio();
		const marcus = marcusOf();
		marcus.out = "banked";
		state.log = `Marcus smiter ut med ${marcus.gold} guld.`;
		playTone(784, 0.1, "triangle", 0.08);
		playTone(1047, 0.16, "triangle", 0.07, 0.1);
		onEvent("bank");
		finishGame();
	}

	// The others finish their runs; then the score card.
	function finishGame() {
		state.over = true;
		setButtons(false);
		for (let guard = 0; guard < 10 && state.players.some((player) => !player.out); guard++) {
			moveRivals();
			if (Math.random() < attackChance()) dragonAttack();
		}
		const [[winner]] = state.players.map((player) => [player.name, player.gold]).sort((a, b) => b[1] - a[1]);
		onEvent("luck", { won: winner === "Marcus" });
		setTimeout(showResults, 2600);
	}

	/* Drawing */

	function roundRect(x, y, w, h, r) {
		ctx.beginPath();
		ctx.moveTo(x + r, y);
		ctx.arcTo(x + w, y, x + w, y + h, r);
		ctx.arcTo(x + w, y + h, x, y + h, r);
		ctx.arcTo(x, y + h, x, y, r);
		ctx.arcTo(x, y, x + w, y, r);
		ctx.closePath();
	}

	function drawTable() {
		ctx.fillStyle = "#5a3b22";
		ctx.fillRect(0, 0, WIDTH, HEIGHT);
		ctx.strokeStyle = "rgba(0,0,0,.18)";
		ctx.lineWidth = 1;
		for (let y = 6; y < HEIGHT; y += 9) {
			ctx.beginPath();
			ctx.moveTo(0, y);
			ctx.bezierCurveTo(160, y + 3, 320, y - 3, WIDTH, y + 1);
			ctx.stroke();
		}
	}

	function drawBoard() {
		// The board itself: dark stone with a worn edge
		ctx.fillStyle = "rgba(0,0,0,.35)";
		roundRect(10, 10, 322, 226, 10);
		ctx.fill();
		ctx.fillStyle = "#2c3038";
		roundRect(6, 6, 322, 226, 10);
		ctx.fill();
		ctx.strokeStyle = "#8a7350";
		ctx.lineWidth = 3;
		ctx.stroke();
		ctx.fillStyle = "rgba(255,255,255,.04)";
		for (let i = 0; i < 70; i++) {
			const x = 12 + ((i * 97) % 310);
			const y = 12 + ((i * 53) % 214);
			ctx.fillRect(x, y, 6 + (i % 4) * 3, 2);
		}

		// Corridors: side passages faint, the main path dashed like footprints
		ctx.lineCap = "round";
		for (const side of SIDE_ROOMS) {
			const from = ROOMS[side.from];
			ctx.strokeStyle = "#4a4f58";
			ctx.lineWidth = 9;
			ctx.beginPath();
			ctx.moveTo(from.x, from.y);
			ctx.lineTo(side.x, side.y);
			ctx.stroke();
		}
		ctx.strokeStyle = "#5c616b";
		ctx.lineWidth = 11;
		ctx.beginPath();
		ROOMS.forEach((room, i) => (i ? ctx.lineTo(room.x, room.y) : ctx.moveTo(room.x, room.y)));
		ctx.stroke();
		ctx.strokeStyle = "rgba(233,220,192,.5)";
		ctx.lineWidth = 2;
		ctx.setLineDash([3, 5]);
		ctx.stroke();
		ctx.setLineDash([]);

		for (const side of SIDE_ROOMS) drawRoom(side, false, false, true);
		ROOMS.forEach((room, i) => drawRoom(room, i === 0, i === ROOMS.length - 1, false, i <= marcusOf().pos, i));
	}

	function drawRoom(room, isEntrance, isArtifact, isSide, visited, index) {
		const size = isArtifact ? 40 : 30;
		const { x, y } = room;
		ctx.fillStyle = "rgba(0,0,0,.4)";
		roundRect(x - size / 2 + 2, y - size / 2 + 3, size, size, 5);
		ctx.fill();
		ctx.fillStyle = isArtifact ? "#5a2f7a" : isSide ? "#555a63" : visited ? "#a9a08c" : "#7d828c";
		roundRect(x - size / 2, y - size / 2, size, size, 5);
		ctx.fill();
		ctx.strokeStyle = isArtifact ? "#d9a7ff" : "#2a2d33";
		ctx.lineWidth = 2;
		ctx.stroke();

		if (isEntrance) {
			// Stairs up and out
			ctx.fillStyle = "#2a2d33";
			for (let step = 0; step < 4; step++) ctx.fillRect(x - 10 + step * 2, y - 8 + step * 5, 20 - step * 4, 3);
			label("UT", x, y + size / 2 + 7);
		} else if (isArtifact) {
			// The artifact: a glowing gem on a plinth
			const glow = ctx.createRadialGradient(x, y - 2, 1, x, y - 2, 18);
			glow.addColorStop(0, "rgba(255,216,74,.9)");
			glow.addColorStop(1, "rgba(255,216,74,0)");
			ctx.fillStyle = glow;
			ctx.fillRect(x - 20, y - 20, 40, 40);
			ctx.fillStyle = "#ffd84a";
			ctx.beginPath();
			ctx.moveTo(x, y - 12);
			ctx.lineTo(x + 8, y - 3);
			ctx.lineTo(x, y + 8);
			ctx.lineTo(x - 8, y - 3);
			ctx.closePath();
			ctx.fill();
			label(`SKATTEN +${room.gold}`, x, y + size / 2 + 7);
		} else if (!isSide && room.gold) {
			// Coin stack, faded once Marcus has taken it
			ctx.globalAlpha = visited && index > 0 ? 0.35 : 1;
			for (let c = 0; c < Math.min(4, room.gold); c++) {
				ctx.fillStyle = "#c8981e";
				ctx.beginPath();
				ctx.ellipse(x, y + 6 - c * 3, 8, 3.2, 0, 0, 7);
				ctx.fill();
				ctx.fillStyle = "#ffd84a";
				ctx.beginPath();
				ctx.ellipse(x, y + 5 - c * 3, 8, 3.2, 0, 0, 7);
				ctx.fill();
			}
			ctx.globalAlpha = 1;
			label(`+${room.gold}`, x, y + size / 2 + 7);
		}
	}

	function label(text, x, y) {
		ctx.fillStyle = "#e9dcc0";
		ctx.font = "800 8px Inter, system-ui, sans-serif";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText(text, x, y);
	}

	// A meeple-shaped pawn
	function drawPawn(x, y, color, faded) {
		ctx.globalAlpha = faded ? 0.35 : 1;
		ctx.fillStyle = "rgba(0,0,0,.4)";
		ctx.beginPath();
		ctx.ellipse(x + 1, y + 8, 7, 2.5, 0, 0, 7);
		ctx.fill();
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.moveTo(x - 7, y + 8);
		ctx.lineTo(x - 3, y - 2);
		ctx.lineTo(x - 7, y - 3);
		ctx.lineTo(x - 6, y - 6);
		ctx.lineTo(x + 6, y - 6);
		ctx.lineTo(x + 7, y - 3);
		ctx.lineTo(x + 3, y - 2);
		ctx.lineTo(x + 7, y + 8);
		ctx.closePath();
		ctx.fill();
		ctx.beginPath();
		ctx.arc(x, y - 10, 4, 0, 7);
		ctx.fill();
		ctx.strokeStyle = "rgba(0,0,0,.5)";
		ctx.lineWidth = 1;
		ctx.stroke();
		ctx.globalAlpha = 1;
	}

	function drawPawns() {
		const offsets = [
			[0, -4],
			[-9, 6],
			[9, 6],
			[0, 10],
		];
		state.players.forEach((player, i) => {
			const room = ROOMS[player.pos];
			const [dx, dy] = offsets[i];
			drawPawn(room.x + dx, room.y + dy, player.color, player.out === "ko");
		});
		const marcus = marcusOf();
		const room = ROOMS[marcus.pos];
		ctx.strokeStyle = "#ffeb57";
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.arc(room.x, room.y - 9, 12, 0, 7);
		ctx.stroke();
	}

	function drawSidebar(now) {
		const x = 340;
		ctx.fillStyle = "rgba(20,16,12,.55)";
		roundRect(x, 6, 134, 230, 10);
		ctx.fill();
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";

		// The dragon's head, eyes opening as its rage grows
		ctx.fillStyle = "#7a1f1f";
		ctx.beginPath();
		ctx.moveTo(x + 22, 52);
		ctx.quadraticCurveTo(x + 30, 18, x + 62, 22);
		ctx.lineTo(x + 92, 30);
		ctx.lineTo(x + 70, 42);
		ctx.quadraticCurveTo(x + 52, 56, x + 22, 52);
		ctx.fill();
		ctx.fillStyle = "#a83232";
		ctx.beginPath();
		ctx.moveTo(x + 36, 22);
		ctx.lineTo(x + 30, 8);
		ctx.lineTo(x + 46, 20);
		ctx.fill();
		const open = Math.min(1, 0.15 + state.rage * 0.2);
		ctx.fillStyle = "#ffd84a";
		ctx.beginPath();
		ctx.ellipse(x + 56, 30, 4, Math.max(0.6, open * 3.5), 0, 0, 7);
		ctx.fill();
		ctx.fillStyle = "#f4f1e8";
		ctx.font = "800 9px Inter, system-ui, sans-serif";
		ctx.fillText("DRAKEN", x + 96, 22);
		ctx.font = "600 8px Inter, system-ui, sans-serif";
		ctx.fillText(`Anfall: ${Math.round(attackChance() * 100)} %`, x + 92, 44);

		// The dragon's bag of cubes
		ctx.fillText("Drakens påse", x + 10, 76);
		ctx.fillStyle = "#6b4a2a";
		ctx.beginPath();
		ctx.moveTo(x + 14, 90);
		ctx.quadraticCurveTo(x + 4, 168, x + 50, 168);
		ctx.lineTo(x + 84, 168);
		ctx.quadraticCurveTo(x + 130, 168, x + 112, 90);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = "#4a321c";
		ctx.fillRect(x + 22, 84, 84, 8);
		for (const cube of state.bag) {
			ctx.fillStyle = cube.color;
			ctx.fillRect(cube.x - 2, cube.y - 22, 7, 7);
			ctx.strokeStyle = "rgba(255,255,255,.25)";
			ctx.lineWidth = 1;
			ctx.strokeRect(cube.x - 2, cube.y - 22, 7, 7);
		}

		// Cubes just drawn in an attack
		if (state.drawn.length && now - state.drawnAt < 2600) {
			ctx.fillStyle = "#ffd84a";
			ctx.font = "800 8px Inter, system-ui, sans-serif";
			ctx.fillText("Dragna:", x + 10, 186);
			state.drawn.forEach((color, i) => {
				ctx.fillStyle = color;
				ctx.fillRect(x + 50 + i * 14, 178, 10, 10);
				ctx.strokeStyle = "#ffd84a";
				ctx.strokeRect(x + 50 + i * 14, 178, 10, 10);
			});
		}

		// Marcus: hearts and gold
		const marcus = marcusOf();
		for (let i = 0; i < HEARTS; i++) {
			ctx.fillStyle = i < marcus.hearts ? "#e8557a" : "rgba(255,255,255,.15)";
			const hx = x + 16 + i * 16;
			ctx.beginPath();
			ctx.moveTo(hx, 212);
			ctx.bezierCurveTo(hx - 8, 205, hx - 6, 196, hx, 201);
			ctx.bezierCurveTo(hx + 6, 196, hx + 8, 205, hx, 212);
			ctx.fill();
		}
		ctx.fillStyle = "#ffd84a";
		ctx.font = "800 11px Inter, system-ui, sans-serif";
		ctx.fillText(`${marcus.gold} guld`, x + 82, 210);

		// The others
		ctx.font = "700 8px Inter, system-ui, sans-serif";
		state.players.slice(1).forEach((rival, i) => {
			ctx.fillStyle = rival.color;
			ctx.fillRect(x + 10 + i * 42, 222, 6, 6);
			ctx.fillStyle = "#e9dcc0";
			const status = rival.out === "ko" ? "KO" : `${rival.gold}`;
			ctx.fillText(`${rival.name.slice(0, 3)} ${status}`, x + 18 + i * 42, 228);
		});
	}

	function draw(now) {
		ctx.setTransform(2, 0, 0, 2, 0, 0);
		drawTable();
		drawBoard();
		drawPawns();
		drawSidebar(now);
		ctx.fillStyle = "rgba(3,7,23,.7)";
		roundRect(6, HEIGHT - 30, WIDTH - 12, 24, 6);
		ctx.fill();
		ctx.fillStyle = "#fff";
		ctx.font = "600 10px Inter, system-ui, sans-serif";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText(state.log, WIDTH / 2, HEIGHT - 18);
	}

	function frame(now) {
		if (!state.on) return;
		draw(now);
		requestAnimationFrame(frame);
	}

	function showResults() {
		const scores = state.players.map((player) => [player.name, player.gold]);
		const [winner] = scores.slice().sort((a, b) => b[1] - a[1])[0];
		const won = winner === "Marcus";
		state.won = won;
		const button = fillCard(
			getEl("boardCard"),
			won ? "Marcus vinner!" : `${winner} vinner`,
			won ? "Sannolikhetslära slår tur. Den här gången." : "Draken var inte imponerad av sannolikhetsläran.",
			"Fortsätt",
			state.players.map((player) => [player.name, player.out === "ko" ? "svimmade" : player.gold + " guld"]),
		);
		button.onclick = () => {
			state.on = false;
			getEl("board").hidden = true;
			finish({ won, total: marcusOf().gold });
		};
	}

	function run() {
		return new Promise((resolve) => {
			finish = resolve;
			Object.assign(state, {
				on: true,
				over: false,
				turn: 0,
				rage: 0,
				bag: [],
				drawn: [],
				drawnAt: 0,
				log: "Alla står vid trappan ner i katakomberna.",
				players: PLAYERS.map((player) => ({ ...player, pos: 0, gold: 0, hearts: HEARTS, out: null })),
			});
			addCubes(DRAGON_COLOR, DRAGON_CUBES);
			setTurnLabel();
			setButtons(false);
			getEl("board").hidden = false;
			requestAnimationFrame(frame);
			const button = fillCard(
				getEl("boardCard"),
				"Kvällens spel",
				"Smyg djupare för guld, skatten ligger längst in. Oväsen lägger blå kuber i drakens påse. När draken anfaller dras kuber: varje blå kostar ett hjärta. Gå ut i tid. Mest guld vinner.",
				"Spela",
			);
			button.onclick = () => {
				initAudio();
				getEl("boardCard").hidden = true;
				setButtons(true);
			};
		});
	}

	getEl("boardGo").onclick = sneak;
	getEl("boardOut").onclick = leave;

	function handleKey(event) {
		if (!state.on) return false;
		if (getEl("boardCard").hidden) {
			if (event.code === "Digit1" || event.code === "ArrowRight") sneak();
			if (event.code === "Digit2" || event.code === "ArrowLeft") leave();
		}
		return true;
	}

	function reset() {
		state.on = false;
		getEl("board").hidden = true;
	}

	return { state, run, reset, handleKey };
}
