// En dag i Marcus liv: entrypoint. Wires the rooms, the cast, the minigames and the story, chapter by chapter.
// Markup lives in index.html; styles in ./marcus.css on top of ./engine/base.css.
// Engine pieces (renderer, HUD, input, camera, collisions, audio, people) are in ./engine.
import * as THREE from "three";
import { createAudio } from "./engine/audio/audio.js";
import { createHud, formatClock } from "./engine/core/hud.js";
import { createInput } from "./engine/core/input.js";
import { createTimers } from "./engine/core/timers.js";
import {
	applyAreaLook,
	createLighting,
	createObjectiveMarker,
	createRenderer,
	enableShadows,
	faceTarget,
	followCameraBehind,
	placeInArea,
	pushOutOfPeople,
	resolveAreaCollisions,
	snapCameraBehind,
	stepScriptedWalks,
	stepWalkingPlayer,
} from "./engine/core/world.js";
import { dressPerson, updatePersonPose, updateWalker } from "./engine/entities/characters.js";
import voicesUrl from "./audio/voices.json?url";
import musicUrl from "./audio/music.m4a?url";
import { createMarcusCast, OUTFITS } from "./cast.js";
import { B, L, VOICE_PROFILES } from "./lines.js";
import { createBoardGame } from "./minigames/boardGame.js";
import { createHomeworkCheck } from "./minigames/homeworkCheck.js";
import { createMobaMinigame } from "./minigames/moba.js";
import { createRepsMinigame } from "./minigames/reps.js";
import { applyPose } from "./poses.js";
import { APARTMENT, createApartmentArea } from "./scenes/apartment.js";
import { BEDROOM, createBedroomArea } from "./scenes/bedroom.js";
import { CLASSROOM, createClassroomArea } from "./scenes/classroom.js";
import { createGymArea, createLiftProps, GYM } from "./scenes/gym.js";
import { createLockerRoomArea, LOCKER } from "./scenes/lockerRoom.js";
import { createSubwayArea, SUBWAY } from "./scenes/subway.js";

// Seconds before someone will talk again when Marcus walks into them (or presses E) a second time.
const TALK_AGAIN_SECONDS = 5;

(() => {
	const getEl = (id) => document.getElementById(id);
	const pick = (list) => list[Math.floor(Math.random() * list.length)];
	const setVisible = (objects, visible) => {
		objects.forEach((object) => {
			object.visible = visible;
		});
	};

	/* =========================================================================
	 * Renderer, rooms & cast
	 * ========================================================================= */

	const canvas = getEl("c");
	const stage = createRenderer(canvas);
	if (!stage) {
		getEl("title").querySelector(".lead").textContent =
			"Spelet kunde inte starta i den här webbläsaren. Prova en annan webbläsare eller enhet.";
		getEl("title").querySelector(".hint").hidden = true;
		getEl("start").hidden = true;
		getEl("mute").hidden = true;
		return;
	}
	const { renderer, camera } = stage;
	const scene = new THREE.Scene();
	const lights = createLighting(scene);
	const { marker, animate: animateMarker } = createObjectiveMarker(scene);

	const bedroom = createBedroomArea(scene);
	const classroom = createClassroomArea(scene);
	const { subwayArea, updateSubway, showStation } = createSubwayArea(scene);
	const { gymArea } = createGymArea(scene);
	const { lockerArea, clothes } = createLockerRoomArea(scene);
	const { apartmentArea, drawWallClock } = createApartmentArea(scene);
	const { bedroomArea } = bedroom;
	const { classroomArea } = classroom;

	const cast = createMarcusCast({
		scene,
		areas: {
			bedroom: bedroomArea,
			classroom: classroomArea,
			subway: subwayArea,
			gym: gymArea,
			locker: lockerArea,
			apartment: apartmentArea,
		},
	});
	const { marcus, kriss, mamma, pappa, mikael, erik, pupils, strangers, walkers, allPeople } = cast;
	// Dumbbells and bar for Marcus and for the family members he coaches at the gym
	const liftPropsOf = new Map([marcus, pappa, mamma, kriss].map((person) => [person, createLiftProps(person)]));
	const liftProps = liftPropsOf.get(marcus);
	const everyoneElse = allPeople.filter((person) => person !== marcus);
	const strangerPeople = new Set([...Object.values(strangers), ...walkers]);

	/* =========================================================================
	 * Timers, audio, HUD & minigames
	 * ========================================================================= */

	const timers = createTimers();
	const wait = timers.wait;
	const audio = createAudio({
		getEl,
		wait,
		getSpeakerActors: () => cast.actorsBySpeaker,
		voiceProfiles: VOICE_PROFILES,
		voicesUrl,
		musicUrl,
	});
	const {
		initAudio,
		playTone,
		playDing,
		playJingle,
		playThud,
		playNoise,
		setEngineSound,
		updateEngineSound,
		stopVoice,
		queueDialogue,
		resetDialogue,
		hasActiveSpeech,
		getPendingDialogueCount,
	} = audio;
	const { fadeScreen, setObjective, showLevelCard, showNotification: displayNotification, setClockVisible, setClockMinutes } =
		createHud({
		getEl,
		wait,
		playTone,
	});
	const notificationLog = [];
	const showNotification = (text) => {
		notificationLog.push(text);
		displayNotification(text);
	};

	// Speak a line from lines.js. The speaker in the current room talks, if there are two with the same name.
	let inChapterSix = false;
	const chapterSixUsedLines = new Set();
	const say = (line) => {
		if (!line) return Promise.resolve();
		if (inChapterSix) {
			if (chapterSixUsedLines.has(line.text)) return Promise.resolve();
			chapterSixUsedLines.add(line.text);
		}
		return queueDialogue(line.who, line.text, cast.speakerInArea(line.who, currentArea));
	};
	// Say a line unless something is already being said (for reactions that may pile up).
	const quip = (line) => {
		if (line && !getPendingDialogueCount() && !hasActiveSpeech()) say(line);
	};
	const pickChapterSixLine = (lines) => pick(lines.filter((line) => !chapterSixUsedLines.has(line.text)));

	const moba = createMobaMinigame({
		getEl,
		initAudio,
		playTone,
		playNoise,
		playJingle,
		onEvent(event) {
			const lines = L.night;
			// The match starts with the towers already down, so the nexus is open right away.
			if (event === "start") {
				say(lines.mobaGo);
				say(lines.mobaNexusOpen);
				say(lines.mobaNexusKriss);
				say(lines.mobaNexusMarcus);
			} else if (event === "hint") {
				quip(lines.mobaHint);
			} else if (event === "win") {
				say(lines.mobaVictory);
			}
		},
	});

	const homeworkCheck = createHomeworkCheck({
		getEl,
		initAudio,
		playTone,
		onAnswer: (correct) => {
			if (correct) showNotification(pick(["Pedagogisk insikt +5.", "AI-radar: skarp.", "Lärarblick +1."]));
		},
	});

	const reps = createRepsMinigame({
		getEl,
		initAudio,
		playTone,
		playNoise,
		setLift: (t) => {
			marcus.poseT = t;
		},
		onRep(done, exercise) {
			if (done === Math.ceil(exercise.reps / 2)) showNotification("Halvvägs! " + exercise.short + " +1.");
			if (done % 3 === 0) quip(pick(B.gym.good));
		},
		onMiss(exercise) {
			flags.gymFails++;
			showNotification(
				pick(["Felaktig rep. Hälsa −20.", "Dålig teknik. Ryggen protesterar.", exercise.short + " −1."]),
			);
			say(pick(B.gym.pain));
			if (Math.random() < 0.6) say(pick(B.gym.fail));
		},
		async onFaint() {
			flags.gymFails++;
			marcus.pose = "kneel";
			liftProps.show(null);
			showNotification("Marcus orkar inte mer. Setet börjar om.");
			await say(L.gym.faint1);
			await say(L.gym.faint2);
			await wait(0.6);
			marcus.pose = flags.exercise.pose;
			liftProps.show(flags.exercise.props);
		},
	});

	const boardGame = createBoardGame({
		getEl,
		initAudio,
		playTone,
		playNoise,
		onEvent(event, detail) {
			const barks = B.boardgame;
			if (event === "deeper") quip(pickChapterSixLine(barks.deeper));
			if (event === "noise") quip(pickChapterSixLine(barks.noise));
			if (event === "dragon" || event === "ko") say(pickChapterSixLine(barks.dragon));
			if (event === "bank") quip(pickChapterSixLine(barks.bank));
			// Kriss's luck, every single time, right before the scores are counted
			if (event === "luck") {
				if (detail?.won) say(L.boardgame.robotWin);
				say(L.boardgame.luckMikael);
				say(L.boardgame.luckKriss);
			}
		},
	});

	const overlays = [moba, homeworkCheck, reps, boardGame];
	const activeOverlay = () => overlays.find((overlay) => overlay.state.on);

	/* =========================================================================
	 * Input
	 * ========================================================================= */

	function skipCurrentLine() {
		if (timers.skip()) stopVoice();
	}

	const input = createInput({
		canvas,
		stickEl: getEl("stick"),
		onKeyDown(event) {
			const overlay = activeOverlay();
			if (overlay) {
				overlay.handleKey(event, true);
				return false;
			}
			if (event.code === "Space" || event.code === "Enter") skipCurrentLine();
			if (event.code === "KeyE") triggerAction();
			if (event.code.startsWith("Arrow") || event.code === "Space") event.preventDefault();
			return true;
		},
		onPointerDown: skipCurrentLine,
	});
	addEventListener("keyup", (event) => {
		if (moba.state.on) moba.handleKey(event, false);
	});

	/* =========================================================================
	 * Game state, camera & HUD helpers
	 * ========================================================================= */

	let currentArea = bedroomArea;
	let gameState = "title";
	let isBusy = true;
	let fixedCamera = null;
	let cameraTween = null;
	let goal = null;
	let pendingAction = null;
	let shownAction = null;
	let trainSpeed = 0;
	let gameTime = 0;
	let prevFrameTime = performance.now();
	let cash = 0;
	const flags = {};
	const cameraPos = new THREE.Vector3();
	const cameraLookTarget = new THREE.Vector3();

	const areas = [bedroomArea, classroomArea, subwayArea, gymArea, lockerArea, apartmentArea];

	// Only the current room and the people in it are drawn.
	function setArea(area) {
		currentArea = area;
		areas.forEach((each) => {
			each.group.visible = each === area;
		});
		allPeople.forEach((person) => {
			if (person !== marcus && person.area !== area) person.group.visible = false;
		});
		applyAreaLook(scene, lights, area);
	}

	function placePerson(person, x, z, rot) {
		placeInArea(currentArea, person, x, z, rot);
		person.area = currentArea;
		person.walk = null;
	}

	// A fixed camera shot in the current room's coordinates.
	function shot(px, py, pz, tx, ty, tz) {
		const offset = currentArea.offsetX;
		return { p: new THREE.Vector3(offset + px, py, pz), t: new THREE.Vector3(offset + tx, ty, tz) };
	}

	function setShot(next) {
		fixedCamera = next;
		cameraTween = null;
	}

	// Glides from wherever the camera is to the shot.
	function moveShot(next, seconds) {
		cameraTween = { fromP: cameraPos.clone(), fromT: cameraLookTarget.clone(), dur: seconds, el: 0 };
		fixedCamera = next;
	}

	function followMarcus() {
		fixedCamera = null;
		cameraTween = null;
		snapCameraBehind(cameraPos, cameraLookTarget, marcus, currentArea);
	}

	function stopMarcus() {
		marcus.spd = 0;
		marcus.moving = false;
		input.releaseKeys();
	}

	// Shows an objective and its marker, lets the player walk, and resolves when Marcus gets there.
	async function reach(objective, [x, z], radius = 1.0) {
		setObjective(objective);
		marker.position.set(currentArea.offsetX + x, 0, z);
		marker.visible = true;
		followMarcus();
		isBusy = false;
		await new Promise((resolve) => {
			goal = { x: currentArea.offsetX + x, z, radius, resolve };
		});
		marker.visible = false;
		setObjective("");
		isBusy = true;
		stopMarcus();
	}

	// The action button (or E) during a scripted moment, e.g. "Panta".
	function waitForAction(label) {
		return new Promise((resolve) => {
			pendingAction = { label, resolve };
		});
	}

	// Walks a person along waypoints and resolves when they arrive.
	async function walkTo(person, points, speed) {
		person.sit = false;
		person.walkSpeed = speed;
		person.walk = points.map(([x, z, onArrive]) => [currentArea.offsetX + x, z, onArrive]);
		while (person.walk && person.walk.length) await wait(0.1);
	}

	function addCash(amount) {
		cash += amount;
		const total = getEl("cash");
		total.hidden = false;
		total.textContent = cash + " kr";
		const pop = document.createElement("div");
		pop.className = "cashPop" + (amount < 0 ? " minus" : "");
		pop.textContent = (amount < 0 ? "−" : "+") + Math.abs(amount) + " kr";
		getEl("cashPops").append(pop);
		setTimeout(() => pop.remove(), 1600);
		if (amount > 0) {
			playTone(1568, 0.06, "square", 0.05);
			playTone(2093, 0.12, "square", 0.04, 0.06);
		} else {
			playTone(330, 0.2, "triangle", 0.07);
		}
	}

	// The stat box that fills up when Marcus gets stronger.
	async function showStat(label, from, to) {
		const box = getEl("stat");
		box.querySelector("small").textContent = label;
		const fill = box.querySelector("i");
		fill.style.transition = "none";
		fill.style.width = from + "%";
		box.hidden = false;
		void fill.offsetWidth;
		fill.style.transition = "";
		await wait(0.3);
		fill.style.width = to + "%";
		playTone(660, 0.1, "triangle", 0.07);
		playTone(880, 0.16, "triangle", 0.07, 0.12);
		await wait(2.4);
		box.hidden = true;
	}

	async function teleportFlash() {
		const flash = getEl("flash");
		flash.classList.add("on");
		for (let i = 0; i < 6; i++) playTone(400 + i * 180, 0.12, "sine", 0.06, i * 0.05);
		await wait(0.45);
	}

	// The busker's song once he has been paid: a wheezy accordion, off-key and out of time, until Marcus gets off.
	async function playBadMusic() {
		const tune = [0, 4, 7, 4, 0, 4, 7, 12, 11, 7, 5, 2, 0];
		while (flags.badMusic && currentArea === subwayArea) {
			for (const step of tune) {
				if (!flags.badMusic || currentArea !== subwayArea) return;
				const wrongNote = Math.random() < 0.3 ? (Math.random() < 0.5 ? -1 : 1) : 0;
				const frequency = 262 * 2 ** ((step + wrongNote) / 12) * (1 + (Math.random() - 0.5) * 0.05);
				playTone(frequency, 0.32, "sawtooth", 0.035);
				playTone(frequency * 1.49, 0.32, "square", 0.014);
				await wait(0.2 + Math.random() * 0.18);
			}
			await wait(0.6);
		}
	}

	function playSchoolBell() {
		for (let i = 0; i < 10; i++) playTone(i % 2 ? 1175 : 1319, 0.11, "square", 0.05, i * 0.11);
	}

	function playAlarm() {
		for (let i = 0; i < 4; i++) {
			playTone(1760, 0.08, "square", 0.06, i * 0.22);
			playTone(1760, 0.08, "square", 0.06, i * 0.22 + 0.1);
		}
	}

	function barkAtPlayer(person, lines) {
		if (
			isBusy ||
			gameState !== "play" ||
			getPendingDialogueCount() ||
			hasActiveSpeech() ||
			gameTime - (person.lastBarkAt ?? -99) < TALK_AGAIN_SECONDS
		) {
			return;
		}
		person.lastBarkAt = gameTime;
		const line = pick(lines);
		// The engine's default bump lines are plain strings
		if (typeof line === "string") queueDialogue("Förbipasserande", line, person);
		else queueDialogue(line.who, line.text, person);
	}

	// Bumping into someone who stands or sits still (walkers react in updateWalker).
	function bumpInto(person) {
		if (!person.bumpLines || person.route || !marcus.moving) return;
		if (!(person.startle > 0) && !person.sit) person.startle = 0.6;
		if (person.bumpNote && gameTime - (flags.bumpNoteAt || -99) > 10) {
			flags.bumpNoteAt = gameTime;
			showNotification(person.bumpNote);
		}
		barkAtPlayer(person, person.bumpLines);
	}

	/* =========================================================================
	 * Interactions: talk to people and pick things up with the action button or E
	 * ========================================================================= */

	const interactables = [];

	// readyAt: the game time from which the conversation can start again (TALK_AGAIN_SECONDS after it last ended).
	function addInteraction(area, person, label, run, options) {
		interactables.push(Object.assign({ area, person, label, run, radius: 1.35, readyAt: 0, inside: false }, options));
	}

	const isReady = (item) => item.area === currentArea && gameTime >= item.readyAt && (!item.when || item.when());

	// Walking into someone with something to say starts the conversation.
	function talkOnBump(person) {
		const item = interactables.find(
			(candidate) => candidate.person === person && !candidate.auto && candidate.bump !== false && isReady(candidate),
		);
		if (!item || getPendingDialogueCount() || hasActiveSpeech()) return false;
		runInteraction(item);
		return true;
	}

	function nearbyInteraction() {
		if (gameState !== "play" || isBusy) return null;
		let best = null;
		let bestDist = Infinity;
		for (const item of interactables) {
			if (item.auto || !isReady(item)) continue;
			const dist = Math.hypot(marcus.pos.x - item.person.pos.x, marcus.pos.z - item.person.pos.z);
			if (dist < item.radius && dist < bestDist) {
				best = item;
				bestDist = dist;
			}
		}
		return best;
	}

	async function runInteraction(item) {
		item.readyAt = Infinity;
		isBusy = true;
		stopMarcus();
		faceTarget(marcus, item.person);
		if (!item.person.sit) faceTarget(item.person, marcus);
		if (strangerPeople.has(item.person)) flags.strangerInteractions = (flags.strangerInteractions || 0) + 1;
		item.person.startle = 0;
		await item.run();
		isBusy = false;
		item.readyAt = gameTime + TALK_AGAIN_SECONDS;
	}

	function triggerAction() {
		initAudio();
		if (pendingAction) {
			const action = pendingAction;
			pendingAction = null;
			action.resolve();
			return;
		}
		const item = nearbyInteraction();
		if (item) runInteraction(item);
	}
	getEl("act").onclick = triggerAction;

	function updateActionButton() {
		const item = nearbyInteraction();
		const label = pendingAction ? pendingAction.label : item ? item.label : null;
		if (label !== shownAction) {
			shownAction = label;
			getEl("act").hidden = !label;
			getEl("act").textContent = label ? label + " (E)" : "";
		}
		// Lines people say on their own when Marcus walks past
		if (gameState === "play" && !isBusy) {
			for (const passing of interactables) {
				if (!passing.auto || passing.area !== currentArea) continue;
				const dist = Math.hypot(marcus.pos.x - passing.person.pos.x, marcus.pos.z - passing.person.pos.z);
				const inside = dist < passing.radius;
				// Fires on stepping into the radius, so standing next to them doesn't repeat it every few seconds
				if (inside && !passing.inside && isReady(passing) && !getPendingDialogueCount()) {
					passing.readyAt = Infinity;
					Promise.resolve(passing.run()).then(() => {
						passing.readyAt = gameTime + TALK_AGAIN_SECONDS;
					});
				}
				passing.inside = inside;
			}
		}
	}

	function setupInteractions() {
		interactables.length = 0;
		const subway = L.subway;
		const s = strangers;
		addInteraction(subwayArea, s.knitter, "Prata", () => say(subway.knitter));
		addInteraction(subwayArea, s.tourist, "Prata", async () => {
			await say(subway.tourist1);
			await say(subway.tourist2);
			await say(subway.tourist3);
		});
		addInteraction(subwayArea, s.busker, "Prata", async () => {
			await say(subway.busker1);
			if (cash > 0) await say(subway.busker2);
			flags.buskerAsked = true;
		});
		// Paying is a choice: it costs the class's fika money and buys a very bad song
		addInteraction(
			subwayArea,
			s.busker,
			"Ge fikapengarna",
			async () => {
				addCash(-cash);
				showNotification("Fikapengarna är borta. Musiken är inte bättre.");
				await say(subway.busker3);
				flags.badMusic = true;
				playBadMusic();
			},
			{ when: () => flags.buskerAsked && cash > 0 && !flags.badMusic, bump: false },
		);
		addInteraction(subwayArea, s.cyclist, "Prata", () => say(subway.cyclist));
		addInteraction(subwayArea, s.inspector, "Prata", async () => {
			s.inspector.pause = 6;
			await say(subway.inspector1);
			await say(subway.inspector2);
			await say(subway.inspector3);
			showNotification("Biljett godkänd med 1 % batteri kvar.");
		});
		addInteraction(subwayArea, s.teen, "Prata", async () => {
			await say(subway.teen1);
			await say(subway.teen2);
			await say(subway.teen3);
		});
		// He talks in his sleep: each time Marcus comes close, one of his lines at random but not the last one again
		const sleepTalk = [subway.sleeper, subway.sleeperKing, subway.sleeperCheck];
		let lastSleepTalk = null;
		addInteraction(
			subwayArea,
			s.sleeper,
			"",
			() => say((lastSleepTalk = pick(sleepTalk.filter((talk) => talk !== lastSleepTalk)))),
			{ auto: true, radius: 1.1 },
		);
		addInteraction(lockerArea, s.mirrorGuy, "Prata", () => say(L.locker.gymGuy));
		addInteraction(gymArea, s.gymGuy, "Prata", () => say(L.locker.gymGuy));
	}

	/* =========================================================================
	 * Story
	 * ========================================================================= */

	async function enterRoom(area, x, z, rot) {
		setArea(area);
		placePerson(marcus, x, z, rot);
		marcus.sit = false;
		marcus.pose = null;
		followMarcus();
	}

	async function chapterCard(minutes, kicker, title) {
		setClockVisible(true);
		setClockMinutes(minutes);
		await showLevelCard(formatClock(minutes) + " · " + kicker, title);
	}

	async function chapterNight() {
		const night = L.night;
		bedroom.setTimeOfDay(true);
		setArea(bedroomArea);
		bedroom.drawMonitor("lane");
		bedroom.drawDeskClock("00:41");
		dressPerson(marcus, OUTFITS.night);
		sitMarcusAtDesk();
		setShot(shot(-0.55, 1.55, -0.55, -1.2, 1.2, -2.3));
		await fadeScreen(0);
		await chapterCard(41, "KAPITEL 1", "Bara en match till");

		await say(night.intro1);
		await say(night.intro2);
		await say(night.intro3);
		await say(night.intro4);

		gameState = "overlay";
		getEl("stage").classList.add("overlayOn");
		const result = await moba.run();
		flags.mobaDeaths = result.deaths;
		getEl("stage").classList.remove("overlayOn");
		gameState = "play";
		resetDialogueSoon();

		bedroom.drawMonitor("victory");
		setClockMinutes(58);
		bedroom.drawDeskClock("00:58");
		showNotification("Rankad match vunnen. Sömn −1 timme.");
		for (const line of [
			night.after1,
			night.after2,
			night.after3,
			night.after4,
			night.after5,
			night.after6,
			night.after7,
			night.after8,
		]) {
			await say(line);
		}

		// The desk clock turns 01:00, then the camera closes in on Marcus
		marcus.pose = null;
		const [clockX, clockY, clockZ] = BEDROOM.clock;
		moveShot(shot(clockX + 0.05, clockY + 0.08, clockZ + 0.55, clockX, clockY, clockZ), 0.8);
		await wait(1.2);
		bedroom.drawDeskClock("01:00");
		setClockMinutes(60);
		playTone(1760, 0.1, "square", 0.06);
		await wait(1.0);

		marcus.sit = false;
		placePerson(marcus, BEDROOM.chair[0], BEDROOM.chair[1] + 0.45, 0);
		setShot(shot(-1.2, 1.6, 1.6, -1.2, 1.55, -0.85));
		await wait(0.5);
		marcus.pose = "handsOnHead";
		playNoise(0.35, 0.25, 1800);
		moveShot(shot(-1.2, 1.85, 0.1, -1.2, 1.72, -0.85), 1.1);
		await say(night.gasp);
		await say(night.panic);
		await say(night.sleepFast);
		marcus.pose = null;
		bedroom.drawMonitor("off");

		await reach("Gå och lägg dig", BEDROOM.bedFoot);

		// Sleep, then the alarm
		await fadeScreen(1);
		placePerson(marcus, 1.95, 0.08, 0);
		marcus.pose = "sleep";
		marcus.lieY = 0.62;
		bedroom.sleepBlanket.visible = true;
		setShot(shot(0.6, 2.2, 1.6, 1.95, 0.6, -1.0));
		bedroom.drawDeskClock("01:04");
		setClockMinutes(64);
		await fadeScreen(0);
		showNotification("Zzz...");
		await wait(1.6);
		await fadeScreen(1);
		bedroom.setTimeOfDay(false);
		setArea(bedroomArea);
		bedroom.drawDeskClock("06:45");
		setClockMinutes(405);
		await fadeScreen(0);
		playAlarm();
		await wait(0.9);
		await say(night.alarm);
		playAlarm();
		showNotification("Snooze-knappen: tryckt 3 gånger.");
		await wait(1.2);

		await fadeScreen(1);
		marcus.pose = null;
		bedroom.sleepBlanket.visible = false;
		dressPerson(marcus, OUTFITS.school);
		placePerson(marcus, 1.0, 0.9, Math.PI * 0.85);
		followMarcus();
		setClockMinutes(412);
		await fadeScreen(0);
		showNotification("Frukost: överhoppad. Energi −30.");
		await say(night.noBreakfast);
		await reach("Gå till jobbet", BEDROOM.door);
		await fadeScreen(1);
	}

	function sitMarcusAtDesk() {
		placePerson(marcus, BEDROOM.chair[0], BEDROOM.chair[1], Math.PI);
		marcus.sit = true;
		marcus.seatH = 0.5;
		marcus.pose = "typing";
	}

	async function chapterSchool() {
		const school = L.school;
		const [elin, , , , , saga] = pupils;
		classroom.drawBoard([["Matte 2c · Derivator"], ["f(x) = x²"]]);
		await enterRoom(classroomArea, CLASSROOM.enter[0], CLASSROOM.enter[1], -Math.PI * 0.7);
		await fadeScreen(0);
		await chapterCard(495, "KAPITEL 2", "Lektionen");
		await reach("Gå till tavlan", CLASSROOM.board);

		placePerson(marcus, 0.2, -4.0, 0);
		setShot(shot(-1.6, 2.0, 3.6, 0, 1.35, -3.6));
		await say(school.hello);
		classroom.drawBoard([["Matte 2c · Derivator"], ["f(x) = x²"], ["f'(x) = ?", "#a3342b"]]);
		elin.pose = "raiseHand";
		await wait(0.4);
		await say(school.question);
		elin.pose = null;
		await say(school.nextExam);
		await say(school.dontKnow);
		await say(school.secret);
		saga.pose = "raiseHand";
		await say(school.guess);
		saga.pose = null;
		await say(school.confirm);
		classroom.drawBoard([["Matte 2c · Derivator"], ["f(x) = x²"], ["f'(x) = (kommer på provet)", "#a3342b"]]);
		await say(school.hugo);
		playSchoolBell();
		await wait(0.6);
		await say(school.classOver);

		// Everyone leaves past the desk (homework) and the bin (a can)
		setShot(shot(-4.6, 2.6, -1.0, 1.5, 0.8, 0.5));
		const [deskX] = CLASSROOM.teacherDesk;
		const [binX, binZ] = CLASSROOM.bin;
		let handedIn = 0;
		const leaving = pupils.map(async (pupil, i) => {
			await wait(i * 0.7);
			const [x, z] = pupil.homeSeat;
			const laneZ = z + 0.62;
			await walkTo(
				pupil,
				[
					[x, laneZ],
					[-4.7, laneZ],
					[-4.7, -2.3],
					[
						deskX + (i % 3) * 0.3 - 0.3,
						-2.55,
						() => {
							classroom.homeworkPile[handedIn++].visible = true;
							playTone(880, 0.04, "triangle", 0.04);
						},
					],
					[4.6, -2.2],
					[
						binX - 0.55,
						binZ - 0.2,
						() => {
							classroom.binCans[i].visible = true;
							playNoise(0.12, 0.3, 2600);
							playTone(1900, 0.05, "square", 0.03);
						},
					],
					[
						CLASSROOM.door[0],
						CLASSROOM.door[1],
						(person) => {
							person.hidden = true;
						},
					],
				],
				3.4,
			);
		});
		await wait(2.5);
		await say(school.can1);
		await wait(1.4);
		await say(school.can2);
		await say(school.notHomework);
		await Promise.all(leaving);
		showNotification("Läxor inlämnade: 8. Burkar i papperskorgen: 8.");

		await reach("Rätta läxorna vid katedern", CLASSROOM.deskSpot);
		placePerson(marcus, CLASSROOM.deskSpot[0], CLASSROOM.deskSpot[1] + 0.1, Math.PI);
		setShot(shot(-1.6, 1.9, -1.0, -2.8, 0.9, -3.3));
		await say(school.checkIntro);
		gameState = "overlay";
		getEl("stage").classList.add("overlayOn");
		const result = await homeworkCheck.run();
		getEl("stage").classList.remove("overlayOn");
		gameState = "play";
		flags.homework = result.correct;
		showNotification(`Rättat: ${result.correct} av ${result.total} rätt.`);
		await say(result.correct >= 6 ? school.checkGood : school.checkBad);

		await reach("Panta burkarna", [binX - 0.75, binZ], 1.1);
		faceTarget(marcus, { pos: { x: classroomArea.offsetX + binX, z: binZ } });
		setShot(shot(binX - 2.2, 1.7, binZ + 1.6, binX - 0.3, 0.7, binZ));
		await say(school.pantIntro);
		for (const item of classroom.binItems) {
			await waitForAction("Panta");
			marcus.reach = true;
			playNoise(0.1, 0.25, 2400);
			await wait(0.25);
			item.visible = false;
			addCash(item.geometry.parameters.height > 0.2 ? 2 : 1);
			marcus.reach = false;
			await wait(0.15);
		}
		flags.pant = cash;
		showNotification("Pant: 12 kr. Ekonomisk frihet: 0,0001 %.");
		await say(school.pantDone);
		await say(school.toGym);
		await say(school.route);

		await reach("Gå ut genom dörren", CLASSROOM.door, 1.0);
		await teleportFlash();
		showNotification("Snabbresa: Thorildsplan → Stadshagen.");
	}

	async function chapterSubway() {
		const subway = L.subway;
		await enterRoom(subwayArea, SUBWAY.start[0], SUBWAY.start[1], Math.PI / 2);
		trainSpeed = 1.6;
		showStation(false);
		setEngineSound(true);
		getEl("flash").classList.remove("on");
		// Normally already faded in from the school; needed when starting here with ?kapitel=3
		await fadeScreen(0);
		await chapterCard(965, "KAPITEL 3", "Blå linjen");
		await say(subway.next);
		showNotification("Valfritt: prata med medresenärerna (E).");
		await reach("Gå till dörren vid Stadshagen", SUBWAY.exitDoor, 1.0);
		await say(subway.arriving);
		showStation(true);
		for (let i = 0; i < 20; i++) {
			trainSpeed *= 0.82;
			await wait(0.08);
		}
		trainSpeed = 0;
		setEngineSound(false);
		playDing();
		await fadeScreen(1);
	}

	const EXERCISES = [
		{
			key: "curl",
			name: "BICEPSCURLS",
			short: "Biceps",
			reps: 6,
			pose: "curl",
			props: "dumbbells",
			trainee: () => pappa,
			traineeName: "Pappa",
			start: () => L.gym.curlStart,
			copy: () => L.gym.curlCopy,
			feedback: () => L.gym.curlFeedback,
		},
		{
			key: "squat",
			name: "KNÄBÖJ",
			short: "Ben",
			reps: 6,
			pose: "squat",
			props: "bar",
			trainee: () => mamma,
			traineeName: "Mamma",
			start: () => L.gym.squatStart,
			copy: () => L.gym.squatCopy,
			feedback: () => L.gym.squatFeedback,
		},
		{
			key: "press",
			name: "AXELPRESS",
			short: "Axlar",
			reps: 6,
			pose: "press",
			props: "dumbbells",
			trainee: () => kriss,
			traineeName: "Kriss",
			start: () => L.gym.pressStart,
			copy: () => L.gym.pressCopy,
			feedback: () => L.gym.pressFeedback,
		},
	];

	// A family member does a few reps of the lift Marcus just showed, while they say their line.
	async function copyLift(person, exercise, station) {
		const [fx, fz] = station.family;
		faceTarget(marcus, person);
		// Film from beyond Marcus, so the family member is framed and nothing by the walls gets in the way
		const cameraX = station.at[0] + (station.at[0] - fx) * 0.6;
		setShot(shot(cameraX, 1.5, fz + 2.2, (fx + station.at[0]) / 2, 1.0, fz));
		const props = liftPropsOf.get(person);
		person.pose = exercise.pose;
		person.poseT = 0;
		props.show(exercise.props);
		const lifting = (async () => {
			const reps = 3;
			const steps = 60;
			for (let i = 0; i <= steps; i++) {
				person.poseT = (1 - Math.cos((i / steps) * reps * 2 * Math.PI)) / 2;
				await wait(0.05);
			}
		})();
		await say(exercise.copy());
		await lifting;
		person.pose = null;
		props.show(null);
		await say(exercise.feedback());
	}

	async function chapterGym() {
		const gym = L.gym;
		dressPerson(marcus, OUTFITS.gym);
		dressPerson(kriss, OUTFITS.krissGym);
		await enterRoom(gymArea, GYM.enter[0], GYM.enter[1], Math.PI);
		const [fx, fz] = GYM.family;
		placePerson(pappa, fx - 0.9, fz - 0.2, 0);
		placePerson(mamma, fx, fz - 0.5, 0);
		placePerson(kriss, fx + 0.9, fz - 0.2, 0);
		// Establishing shot of the gym and its sign, then back behind Marcus
		setShot(shot(3.8, 2.3, 3.7, -0.4, 1.7, -4.2));
		await fadeScreen(0);
		await chapterCard(990, "KAPITEL 4", "Coach Marcus");
		followMarcus();
		await reach("Hitta familjen", [fx, fz + 1.1], 1.1);

		faceTarget(marcus, mamma);
		setShot(shot(fx + 2.6, 1.7, fz + 2.8, fx, 1.25, fz - 0.2));
		for (const line of [gym.hi1, gym.hi2, gym.hi3, gym.hi4, gym.hi5]) await say(line);

		// Each family member walks to the station where Marcus will coach them
		EXERCISES.forEach((exercise) => {
			const [x, z] = GYM.stations[exercise.key].family;
			exercise.trainee().walk = [[gymArea.offsetX + x, z]];
		});

		let strength = 20;
		for (const [index, exercise] of EXERCISES.entries()) {
			const station = GYM.stations[exercise.key];
			await reach(
				`Set ${index + 1} av 3: visa ${exercise.traineeName} ${exercise.name.toLowerCase()}`,
				station.at,
				0.9,
			);
			const trainee = exercise.trainee();
			placePerson(marcus, station.at[0], station.at[1], 0);
			faceTarget(trainee, marcus);
			// Film from the side away from the family member, so they don't stand in front of the camera
			const cameraSide = Math.sign(station.at[0] - station.family[0]) || -1;
			const cameraX = station.at[0] + cameraSide * 1.5;
			setShot(shot(cameraX, 1.55, station.at[1] + 2.4, station.at[0], 1.1, station.at[1]));
			await say(exercise.start());
			flags.exercise = exercise;
			marcus.pose = exercise.pose;
			marcus.poseT = 0;
			liftProps.show(exercise.props);
			gameState = "overlay";
			await reps.run(exercise);
			gameState = "play";
			marcus.pose = null;
			liftProps.show(null);
			// Now the family member copies the lift while Marcus watches
			await copyLift(trainee, exercise, station);
			reps.heal(25);
			showNotification(`Set ${index + 1} av 3 klart. ${exercise.short} +5 %.`);
			await showStat("STYRKA", strength, strength + 15);
			strength += 15;
			flags.gymSets = index + 1;
			flags.gymStrength = strength;
		}
		getEl("health").hidden = true;

		placePerson(mamma, 0.6, -1.0, 0);
		placePerson(pappa, -0.4, -1.1, 0);
		placePerson(kriss, 1.4, -0.9, 0);
		placePerson(marcus, 0.5, 0.4, Math.PI);
		setShot(shot(2.8, 1.8, 2.4, 0.5, 1.2, -0.6));
		showNotification("Uppdrag klart: Coach Marcus.");
		await say(gym.done1);
		await say(gym.done2);
		await say(gym.done3);
		await reach("Gå till omklädningsrummet", GYM.exit, 1.1);
		await fadeScreen(1);
	}

	async function chapterLocker() {
		const locker = L.locker;
		dressPerson(marcus, OUTFITS.underwear);
		setVisible([...clothes.shirt, ...clothes.pants, ...clothes.shoes], true);
		await enterRoom(lockerArea, LOCKER.start[0], LOCKER.start[1], -Math.PI / 2);
		await fadeScreen(0);
		await chapterCard(1040, "KAPITEL 5", "Omklädningsrummet");
		showNotification("Duschat. Kläder: saknas.");
		await say(locker.where);

		await reach("Hitta tröjan", [LOCKER.shirt[0], LOCKER.shirt[1] + 0.8]);
		setVisible(clothes.shirt, false);
		dressPerson(marcus, OUTFITS.shirt);
		playThud();
		showNotification("Tröja på. Värdighet +10.");
		await say(locker.shirt);

		const { pensioner } = strangers;
		await reach("Hitta byxorna", [LOCKER.pensioner[0], LOCKER.pensioner[1] + 1.0]);
		faceTarget(marcus, pensioner);
		setShot(
			shot(LOCKER.pensioner[0] + 1.8, 1.4, LOCKER.pensioner[1] + 1.6, LOCKER.pensioner[0], 0.9, LOCKER.pensioner[1]),
		);
		await say(locker.pants1);
		await say(locker.pants2);
		await say(locker.pants3);
		setVisible(clothes.pants, false);
		dressPerson(marcus, OUTFITS.pants);
		playThud();
		showNotification("Byxor på. Lätt förvärmda.");

		await reach("Hitta skorna", [LOCKER.shoes[0] + 0.3, LOCKER.shoes[1] + 0.5]);
		setVisible(clothes.shoes, false);
		dressPerson(marcus, OUTFITS.shoes);
		playThud();
		showNotification("Fullt påklädd. Värdighet återställd.");
		await say(locker.shoes);
		await say(locker.out);
		await reach("Gå till spelkvällen", LOCKER.door, 1.0);
		await fadeScreen(1);
	}

	async function chapterBoardGame() {
		inChapterSix = true;
		chapterSixUsedLines.clear();
		const evening = L.boardgame;
		dressPerson(kriss, OUTFITS.krissEvening);
		await enterRoom(apartmentArea, APARTMENT.enter[0], APARTMENT.enter[1], Math.PI);
		for (const [person, key] of [
			[kriss, "kriss"],
			[mikael, "mikael"],
			[erik, "erik"],
		]) {
			const [x, z, facing] = APARTMENT.seats[key];
			placePerson(person, x, z, facing);
			person.sit = true;
			person.seatH = 0.45;
		}
		drawWallClock("19:00");
		await fadeScreen(0);
		await chapterCard(1140, "KAPITEL 6", "Spelkväll hos Kristopher");
		say(evening.hi1);
		say(evening.hi2);
		const [seatX, seatZ, seatFacing] = APARTMENT.seats.marcus;
		await reach("Sätt dig vid bordet", [seatX + 0.3, seatZ + 0.55], 0.9);

		placePerson(marcus, seatX, seatZ, seatFacing);
		marcus.sit = true;
		marcus.seatH = 0.45;
		setShot(shot(0.9, 1.9, 1.7, -0.1, 0.85, -0.7));
		await say(evening.hi3);
		await say(evening.hi3b);
		marcus.pose = "think";
		await say(evening.hi4);
		marcus.pose = null;
		await say(evening.hi5);

		gameState = "overlay";
		getEl("stage").classList.add("overlayOn");
		const result = await boardGame.run();
		getEl("stage").classList.remove("overlayOn");
		gameState = "play";
		flags.boardWon = result.won;
		flags.boardGold = result.total;
		await say(result.won ? evening.winMarcus : evening.loseMarcus);

		await say(evening.end1);
		await say(evening.end2);
		await say(evening.end3);
		const [clockX, clockY, clockZ] = APARTMENT.clock;
		moveShot(shot(clockX - 0.3, clockY - 0.1, clockZ + 1.4, clockX, clockY, clockZ), 0.8);
		drawWallClock("00:59");
		setClockMinutes(1439);
		await wait(1.3);
		drawWallClock("01:00");
		setClockMinutes(60);
		playTone(1760, 0.1, "square", 0.06);
		await wait(0.8);
		setShot(shot(0, 1.55, -0.95, seatX, 1.35, seatZ));
		marcus.pose = "handsOnHead";
		moveShot(shot(0, 1.42, -0.15, seatX, 1.38, seatZ), 1.0);
		await say(evening.end4);
		marcus.pose = null;
		setShot(shot(0.9, 1.9, 1.7, -0.1, 0.85, -0.7));
		await say(evening.end5);
		await say(evening.end6);

		getEl("banner").style.opacity = 1;
		await wait(2.8);
		getEl("banner").style.opacity = 0;
		await fadeScreen(1);
	}

	function showEnd() {
		gameState = "end";
		setClockVisible(false);
		getEl("cash").hidden = true;
		const homeworkPoints = (flags.homework || 0) * 5;
		const strangerPoints = (flags.strangerInteractions || 0) * 5;
		const gymPoints = Math.max(0, (flags.gymStrength || 0) - 20 - flags.gymFails * 5);
		const title =
			(flags.strangerInteractions || 0) >= 3
				? "Gillar att interagera med främlingar"
				: flags.gymFails >= 3
					? "Finns utvecklingspotential på gymmet"
					: (flags.homework || 0) <= 3
						? "AI:n tar över aaaah!"
						: flags.gymFails === 0
							? "Gym bro deluxe"
							: "Skarp men trött";
		const stats = [
			["Dödsfall i matchen", String(flags.mobaDeaths ?? 0)],
			["AI-rättning", `${flags.homework ?? 0}/8 rätt · ${homeworkPoints} poäng`],
			["Främlingsinteraktioner", `${flags.strangerInteractions || 0} · ${strangerPoints} poäng`],
			["Gym", `${flags.gymSets || 0}/3 set · ${gymPoints} poäng · ${flags.gymFails || 0} missar`],
			["Pant", `${flags.pant ?? 0} kr`],
			["Spelkvällen", `${flags.boardWon ? "Vann" : "Förlorade"} · ${flags.boardGold || 0} guld`],
			["Sömn", "5 h 41 min"],
		];
		getEl("finTitle").textContent = title;
		const list = getEl("finStats");
		list.innerHTML = "";
		for (const [label, value] of stats) {
			const li = document.createElement("li");
			const left = document.createElement("span");
			const right = document.createElement("b");
			left.textContent = label;
			right.textContent = value;
			li.append(left, right);
			list.append(li);
		}
		const notifications = getEl("finNotifications");
		notifications.innerHTML = "";
		for (const text of notificationLog) {
			const item = document.createElement("li");
			item.textContent = text;
			notifications.append(item);
		}
		getEl("fin").hidden = false;
		getEl("fade").style.opacity = 0;
		getEl("again").focus();
	}

	// Lines queued by the minigame are dropped once it ends, so the story's own lines come next.
	function resetDialogueSoon() {
		if (getPendingDialogueCount() > 1) resetDialogue();
	}

	function resetGame() {
		resetDialogue();
		timers.clear();
		overlays.forEach((overlay) => overlay.reset());
		getEl("notes").innerHTML = "";
		getEl("cashPops").innerHTML = "";
		getEl("cash").hidden = true;
		getEl("stat").hidden = true;
		getEl("act").hidden = true;
		getEl("flash").classList.remove("on");
		getEl("stage").classList.remove("overlayOn");
		shownAction = null;
		pendingAction = null;
		goal = null;
		cash = 0;
		trainSpeed = 0;
		inChapterSix = false;
		chapterSixUsedLines.clear();
		notificationLog.length = 0;
		setEngineSound(false);
		for (const key in flags) delete flags[key];
		flags.gymFails = 0;

		for (const person of allPeople) {
			person.talking = false;
			person.hidden = false;
			person.walk = null;
			if (person.pose !== "flex" && person.pose !== "think") person.pose = null;
		}
		strangers.sleeper.pose = "think";
		pupils.forEach((pupil) => {
			placeInArea(classroomArea, pupil, pupil.homeSeat[0], pupil.homeSeat[1], Math.PI);
			pupil.sit = true;
		});
		setVisible(classroom.homeworkPile, false);
		setVisible(classroom.binCans, false);
		setVisible(classroom.binItems.slice(classroom.binCans.length), true);
		setupInteractions();
		liftPropsOf.forEach((props) => props.show(null));
		marcus.reach = false;
		bedroom.sleepBlanket.visible = false;
	}

	async function startGame() {
		initAudio();
		getEl("title").hidden = true;
		getEl("fin").hidden = true;
		resetGame();
		gameState = "play";
		isBusy = true;
		getEl("fade").style.opacity = 1;
		await wait(0.1);
		const chapters = [chapterNight, chapterSchool, chapterSubway, chapterGym, chapterLocker, chapterBoardGame];
		for (const chapter of chapters.slice(firstChapter - 1)) await chapter();
		showEnd();
	}

	// ?kapitel=4 starts at chapter 4. In development, marcusDebug.warp() also jumps to the current objective.
	const firstChapter = Math.min(6, Math.max(1, Number(new URLSearchParams(location.search).get("kapitel")) || 1));
	if (import.meta.env.DEV) {
		window.marcusDebug = {
			warp() {
				if (!goal) return false;
				marcus.pos.x = goal.x;
				marcus.pos.z = goal.z;
				return true;
			},
			// Put Marcus at x, z in the current room's own coordinates
			place(x, z) {
				placePerson(marcus, x, z, marcus.rot);
			},
			state: () => ({ gameState, isBusy, area: currentArea.name, goal: Boolean(goal), action: shownAction, cash }),
			moba: moba.state,
		};
	}

	getEl("start").onclick = startGame;
	getEl("again").onclick = startGame;

	/* =========================================================================
	 * Main loop
	 * ========================================================================= */

	function renderFrame(now) {
		const dt = Math.min(0.1, (now - prevFrameTime) / 1000);
		prevFrameTime = now;
		gameTime += dt;
		timers.tick(dt);

		if (gameState === "title") {
			// Slow drift around Marcus at his desk
			const angle = Math.sin(gameTime * 0.15) * 0.6;
			cameraPos.set(bedroomArea.offsetX - 1.2 + Math.sin(angle) * 2.2, 1.7, -1.3 + Math.cos(angle) * 2.2);
			cameraLookTarget.set(bedroomArea.offsetX - 1.2, 1.1, -1.9);
		} else {
			if (gameState === "play" && !isBusy) {
				stepWalkingPlayer(marcus, dt, input.getSteering());
				// Nobody can be walked through: strangers, family and pupils all push Marcus out
				const touched = pushOutOfPeople(marcus, everyoneElse, currentArea, 0.6);
				if (touched && !talkOnBump(touched)) bumpInto(touched);
				resolveAreaCollisions(currentArea, marcus);

				if (goal && Math.hypot(marcus.pos.x - goal.x, marcus.pos.z - goal.z) < goal.radius) {
					const reached = goal;
					goal = null;
					reached.resolve();
				}
			}

			if (fixedCamera) {
				if (cameraTween) {
					cameraTween.el += dt;
					const k = Math.min(1, cameraTween.el / cameraTween.dur);
					const eased = k * k * (3 - 2 * k);
					cameraPos.lerpVectors(cameraTween.fromP, fixedCamera.p, eased);
					cameraLookTarget.lerpVectors(cameraTween.fromT, fixedCamera.t, eased);
					if (k >= 1) cameraTween = null;
				} else {
					cameraPos.copy(fixedCamera.p);
					cameraLookTarget.copy(fixedCamera.t);
				}
			} else {
				followCameraBehind(cameraPos, cameraLookTarget, marcus, currentArea, dt, 5.5);
			}
			stepScriptedWalks(allPeople, dt);
			updateActionButton();
		}

		walkers.forEach((walker) =>
			updateWalker(walker, dt, {
				townArea: null,
				isDriving: false,
				car: null,
				currentArea,
				player: marcus,
				partner: marcus,
				gameTime,
				flags,
				showNotification,
				barkAtPlayer,
			}),
		);
		for (const person of allPeople) {
			if (person.startle > 0 && !person.route) person.startle -= dt;
			if (person.area !== currentArea && person !== marcus) continue;
			updatePersonPose(person, dt, gameTime, { currentArea, player: marcus });
			applyPose(person, dt, gameTime);
			person.group.visible =
				!person.hidden &&
				(person === marcus || Math.hypot(person.pos.x - cameraPos.x, person.pos.z - cameraPos.z) > 0.6);
		}

		if (currentArea === subwayArea) {
			updateSubway(dt, trainSpeed);
			updateEngineSound(trainSpeed * 4);
		}
		animateMarker(gameTime);

		camera.position.copy(cameraPos);
		camera.lookAt(cameraLookTarget);
		renderer.render(scene, camera);
		requestAnimationFrame(renderFrame);
	}

	/* =========================================================================
	 * Boot: the title screen shows Marcus at his desk
	 * ========================================================================= */

	setArea(bedroomArea);
	sitMarcusAtDesk();
	setupInteractions();
	flags.gymFails = 0;
	enableShadows(scene);
	requestAnimationFrame(renderFrame);
})();
