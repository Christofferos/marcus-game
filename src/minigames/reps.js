// Gym sets: a needle swings across a bar; press when it is in the green zone to lift a rep.
// A miss is a bad rep and costs health. At zero health Marcus has to rest and the set starts over.
const LIFT_SECONDS = 0.9;
const MISS_DAMAGE = 20;

export function createRepsMinigame({ getEl, initAudio, playTone, playNoise, onRep, onMiss, onFaint, setLift }) {
	const state = { on: false, health: 100 };
	let finish = null;

	const zoneEl = getEl("repsZone");
	const needleEl = getEl("repsNeedle");

	function renderHealth() {
		const bar = getEl("health");
		bar.firstElementChild.style.width = state.health + "%";
		bar.classList.toggle("low", state.health <= 30);
	}

	function placeZone() {
		state.zoneW = Math.max(0.11, 0.26 - state.done * 0.025);
		state.zoneC = state.zoneW / 2 + 0.05 + Math.random() * (0.9 - state.zoneW);
		zoneEl.style.left = (state.zoneC - state.zoneW / 2) * 100 + "%";
		zoneEl.style.width = state.zoneW * 100 + "%";
		state.speed = 0.85 + state.done * 0.12;
	}

	function renderCount() {
		getEl("repsCount").textContent = `Rep ${state.done} av ${state.exercise.reps}`;
		const dots = getEl("repsDots");
		dots.innerHTML = "";
		for (let i = 0; i < state.exercise.reps; i++) {
			const dot = document.createElement("i");
			if (i < state.done) dot.className = "done";
			dots.append(dot);
		}
	}

	async function press() {
		if (!state.on || state.lifting > 0 || state.paused) return;
		initAudio();
		const hit = Math.abs(state.needle - state.zoneC) <= state.zoneW / 2;
		if (hit) {
			state.done++;
			state.lifting = LIFT_SECONDS;
			playTone(392 + state.done * 60, 0.12, "triangle", 0.09);
			renderCount();
			onRep(state.done, state.exercise);
			if (state.done >= state.exercise.reps) {
				state.finishing = true;
				return;
			}
			placeZone();
			return;
		}

		state.health = Math.max(0, state.health - MISS_DAMAGE);
		renderHealth();
		playNoise(0.18, 0.35, 380);
		playTone(140, 0.25, "sawtooth", 0.07);
		const hurt = getEl("hurt");
		hurt.classList.remove("on");
		void hurt.offsetWidth;
		hurt.classList.add("on");
		state.lifting = 0.5;
		state.failedLift = true;

		if (state.health <= 0) {
			state.paused = true;
			await onFaint();
			state.health = 60;
			state.done = 0;
			renderHealth();
			renderCount();
			placeZone();
			state.paused = false;
		} else {
			onMiss(state.exercise);
		}
	}

	function frame(now) {
		if (!state.on) return;
		const dt = Math.min(0.05, (now - state.last) / 1000);
		state.last = now;

		if (!state.paused) {
			state.phase += dt * state.speed;
			// Ping-pong 0..1
			const cycle = state.phase % 2;
			state.needle = cycle < 1 ? cycle : 2 - cycle;
			needleEl.style.left = state.needle * 100 + "%";
		}

		if (state.lifting > 0) {
			state.lifting -= dt;
			const total = state.failedLift ? 0.5 : LIFT_SECONDS;
			const progress = 1 - Math.max(0, state.lifting) / total;
			// Up and back down; a failed lift only gets a third of the way
			setLift(Math.sin(progress * Math.PI) * (state.failedLift ? 0.35 : 1));
			if (state.lifting <= 0) {
				state.failedLift = false;
				setLift(0);
				if (state.finishing) {
					state.on = false;
					getEl("reps").hidden = true;
					finish({ health: state.health });
					return;
				}
			}
		}
		requestAnimationFrame(frame);
	}

	// exercise: { name, reps }
	function run(exercise) {
		return new Promise((resolve) => {
			finish = resolve;
			Object.assign(state, {
				on: true,
				exercise,
				done: 0,
				phase: Math.random(),
				needle: 0,
				lifting: 0,
				paused: false,
				finishing: false,
				failedLift: false,
				last: performance.now(),
			});
			getEl("repsName").textContent = exercise.name;
			getEl("reps").hidden = false;
			getEl("health").hidden = false;
			renderHealth();
			renderCount();
			placeZone();
			requestAnimationFrame(frame);
		});
	}

	getEl("repsLift").onclick = press;

	function handleKey(event) {
		if (!state.on) return false;
		if (event.code === "Space" || event.code === "Enter") {
			event.preventDefault();
			if (!event.repeat) press();
		}
		return true;
	}

	function reset() {
		state.on = false;
		state.health = 100;
		getEl("reps").hidden = true;
		getEl("health").hidden = true;
	}

	function heal(amount) {
		state.health = Math.min(100, state.health + amount);
	}

	return { state, run, reset, handleKey, heal };
}
