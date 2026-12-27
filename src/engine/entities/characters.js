import * as THREE from "three";
import { colorToHex, createCanvasTexture, lambertMaterial } from "../rendering/textures.js";
import { createBox, createCylinder, createLathe, createRoundedBox, createSphere } from "../rendering/primitives.js";

function createFaceTexture(skinColor, hairColor, hasStubble) {
	return createCanvasTexture(128, 64, (ctx) => {
		ctx.fillStyle = skinColor;
		ctx.fillRect(0, 0, 128, 64);

		if (hasStubble) {
			ctx.fillStyle = "rgba(55,40,30,.3)";
			ctx.beginPath();
			ctx.ellipse(32, 52, 19, 14, 0, 0, 7);
			ctx.fill();

			ctx.fillStyle = skinColor;
			ctx.globalAlpha = 0.55;
			ctx.beginPath();
			ctx.ellipse(32, 40, 9, 5, 0, 0, 7);
			ctx.fill();
			ctx.globalAlpha = 1;
		}

		const chinShade = ctx.createLinearGradient(0, 34, 0, 64);
		chinShade.addColorStop(0, "rgba(90,40,20,0)");
		chinShade.addColorStop(1, "rgba(90,40,20,.22)");
		ctx.fillStyle = chinShade;
		ctx.fillRect(0, 0, 128, 64);

		// Cheeks
		ctx.fillStyle = "rgba(200,90,80,.16)";
		ctx.beginPath();
		ctx.arc(20, 37, 5, 0, 7);
		ctx.arc(44, 37, 5, 0, 7);
		ctx.fill();

		// Eyes
		for (const eyeX of [24, 40]) {
			ctx.fillStyle = "#fbf8f2";
			ctx.beginPath();
			ctx.ellipse(eyeX, 28, 4, 2.3, 0, 0, 7);
			ctx.fill();

			ctx.fillStyle = "#3a2a1e";
			ctx.beginPath();
			ctx.arc(eyeX, 28, 2, 0, 7);
			ctx.fill();

			ctx.fillStyle = "#0c0c0c";
			ctx.beginPath();
			ctx.arc(eyeX, 28, 1, 0, 7);
			ctx.fill();

			ctx.strokeStyle = "rgba(40,20,10,.7)";
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(eyeX - 4.5, 27);
			ctx.quadraticCurveTo(eyeX, 24.2, eyeX + 4.5, 27);
			ctx.stroke();
		}

		// Eyebrows & mouth
		ctx.strokeStyle = hairColor;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(19, 22.5);
		ctx.quadraticCurveTo(24, 20, 29, 22);
		ctx.moveTo(35, 22);
		ctx.quadraticCurveTo(40, 20, 45, 22.5);
		ctx.stroke();

		ctx.strokeStyle = "#8a4038";
		ctx.lineWidth = 1.6;
		ctx.beginPath();
		ctx.moveTo(26, 45);
		ctx.quadraticCurveTo(32, 47.5, 38, 45);
		ctx.stroke();
	});
}

function createClothTexture(kind, baseColor, innerColor) {
	return createCanvasTexture(64, 64, (ctx) => {
		ctx.fillStyle = baseColor || "#fff";
		ctx.fillRect(0, 0, 64, 64);

		if (kind === "open") {
			ctx.fillStyle = innerColor;
			ctx.fillRect(0, 0, 7, 64);
			ctx.fillRect(57, 0, 7, 64);
			ctx.fillStyle = "rgba(0,0,0,.35)";
			ctx.fillRect(7, 0, 1.2, 64);
			ctx.fillRect(55.8, 0, 1.2, 64);
			ctx.fillRect(13, 38, 8, 1);
			ctx.fillRect(43, 38, 8, 1);

			const shade = ctx.createLinearGradient(0, 0, 0, 64);
			shade.addColorStop(0, "rgba(0,0,0,0)");
			shade.addColorStop(1, "rgba(0,0,0,.18)");
			ctx.fillStyle = shade;
			ctx.fillRect(0, 0, 64, 64);
			return;
		}

		if (kind === "puffer") {
			ctx.fillStyle = "rgba(0,0,0,.16)";
			for (let y = 9; y < 64; y += 10) {
				ctx.fillRect(0, y, 64, 1.6);
			}
			ctx.fillStyle = "rgba(255,255,255,.25)";
			for (let y = 11; y < 64; y += 10) {
				ctx.fillRect(0, y, 64, 2);
			}
			ctx.fillStyle = "rgba(0,0,0,.45)";
			ctx.fillRect(0, 0, 1.2, 64);
			ctx.fillRect(62.8, 0, 1.2, 64);
			return;
		}

		const shade = ctx.createLinearGradient(0, 0, 0, 64);
		shade.addColorStop(0, "rgba(0,0,0,0)");
		shade.addColorStop(1, "rgba(0,0,0,.2)");
		ctx.fillStyle = shade;
		ctx.fillRect(0, 0, 64, 64);

		if (kind === "skin") return;

		ctx.fillStyle = "rgba(0,0,0,.4)";
		ctx.fillRect(0, 0, 1, 64);
		ctx.fillRect(63, 0, 1, 64);

		if (kind === "zip") {
			ctx.fillRect(5, 36, 8, 1);
			ctx.fillRect(51, 36, 8, 1);
			ctx.fillStyle = "rgba(0,0,0,.18)";
			ctx.fillRect(0, 56, 64, 1.5);
		} else {
			for (let y = 16; y < 60; y += 11) {
				ctx.fillRect(1.5, y, 1.6, 1.6);
			}
		}
	});
}

export function createPerson(scene, options) {
	const group = new THREE.Group();
	const person = {
		group,
		pos: { x: 0, z: 0 },
		rot: 0,
		moving: false,
		sit: false,
		seatH: 0.45,
		phase: 0,
		lean: 0,
		seed: Math.random() * 20,
		still: Math.random() * 0.8,
		idle: null,
	};

	const skinMat = lambertMaterial(options.skin);
	const topMat =
		options.inner !== undefined
			? lambertMaterial(0xffffff, createClothTexture("open", colorToHex(options.top), colorToHex(options.inner)))
			: lambertMaterial(options.top, createClothTexture(options.cloth || "zip"));
	const sleeveMat = lambertMaterial(options.sleeve !== undefined ? options.sleeve : options.top);
	const bottomMat = lambertMaterial(options.bottom);
	const shoeMat = lambertMaterial(options.shoes);
	const hairMat = lambertMaterial(options.hair);
	// Its own material, so dressPerson() can turn bare legs into trousers and back.
	const legMat = lambertMaterial(options.shorts ? options.skin : options.bottom);
	person.skinColor = options.skin;
	person.mats = { top: topMat, sleeve: sleeveMat, bottom: bottomMat, legs: legMat, shoes: shoeMat };
	person.shortsParts = [];
	person.soles = [];

	// Torso & hips
	const hips = (person.hips = new THREE.Group());
	group.add(hips);
	createLathe(
		hips,
		[
			[0, -0.13],
			[0.12, -0.125],
			[0.158, -0.08],
			[0.168, 0],
			[0.16, 0.07],
		],
		bottomMat,
		0,
		0,
		0,
		18,
	).scale.z = 0.66;
	createLathe(
		hips,
		[
			[0.174, 0],
			[0.18, 0.04],
			[0.166, 0.12],
			[0.16, 0.24],
			[0.178, 0.38],
			[0.2, 0.48],
			[0.195, 0.54],
			[0.15, 0.585],
			[0.075, 0.612],
			[0.058, 0.635],
		],
		topMat,
		0,
		0,
		0,
		20,
	).scale.set(options.puff ? 1.09 : 1, 1, options.puff ? 0.7 : 0.62);

	if (options.trim !== undefined) {
		createLathe(
			hips,
			[
				[0.177, -0.008],
				[0.187, 0.02],
				[0.184, 0.078],
			],
			lambertMaterial(options.trim),
			0,
			0,
			0,
			20,
		).scale.z = 0.64;
		const collar = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 18), lambertMaterial(options.trim));
		collar.rotation.x = Math.PI / 2;
		collar.scale.set(1, 0.8, 1);
		collar.position.set(0, 0.615, -0.005);
		hips.add(collar);
	}

	// Neck & head
	createCylinder(hips, 0.05, 0.058, 0.11, skinMat, 0, 0.665, 0, 12);
	const head = (person.head = new THREE.Group());
	head.position.y = 0.8;
	hips.add(head);

	const headMesh = new THREE.Mesh(
		new THREE.SphereGeometry(0.12, 22, 16),
		new THREE.MeshLambertMaterial({ map: createFaceTexture(options.skinCss, options.hairCss, options.stubble) }),
	);
	headMesh.scale.set(0.9, 1.13, 0.98);
	head.add(headMesh);
	createSphere(head, 0.02, skinMat, 0, -0.018, 0.116, 0.85, 1.1, 1);
	for (const sideX of [-1, 1]) {
		createSphere(head, 0.03, skinMat, sideX * 0.106, -0.005, 0, 0.4, 1, 0.7);
	}
	const speakerOrb = (person.speakerOrb = new THREE.Mesh(
		new THREE.SphereGeometry(0.055, 18, 14),
		new THREE.MeshBasicMaterial({ color: 0xffd633 }),
	));
	speakerOrb.position.y = 0.3;
	speakerOrb.visible = false;
	head.add(speakerOrb);

	const reactionFace = (person.reactionFace = new THREE.Group());
	reactionFace.visible = false;
	head.add(reactionFace);
	const eyeWhite = lambertMaterial(0xfffdf8);
	const pupil = lambertMaterial(0x111111);
	for (const side of [-1, 1]) {
		createSphere(reactionFace, 0.024, eyeWhite, side * 0.038, 0.035, 0.113, 1.05, 1.25, 0.42);
		createSphere(reactionFace, 0.009, pupil, side * 0.038, 0.035, 0.125, 1, 1.15, 0.42);
	}
	createSphere(reactionFace, 0.04, lambertMaterial(0x53151d), 0, -0.073, 0.12, 0.85, 0.62, 0.16);

	// Hat or hair
	if (options.hat) {
		const hat = new THREE.Group();
		hat.position.y = 0.018;
		hat.rotation.x = -0.2;
		head.add(hat);
		createLathe(
			hat,
			[
				[0.122, 0.05],
				[0.122, 0.1],
				[0.095, 0.15],
				[0.045, 0.178],
				[0, 0.184],
			],
			lambertMaterial(options.hat),
			0,
			0,
			0,
			18,
		);
		createLathe(
			hat,
			[
				[0.12, -0.005],
				[0.132, 0],
				[0.134, 0.05],
				[0.124, 0.058],
			],
			lambertMaterial(options.hatBand || options.hat),
			0,
			0,
			0,
			18,
		);
		if (options.pom !== false) {
			createSphere(hat, 0.036, lambertMaterial(options.hatBand || options.hat), 0, 0.2, 0);
		}
		createSphere(head, 0.1, hairMat, 0, -0.02, -0.045, 1, 1, 0.7);
	} else {
		const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.127, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
		hairCap.scale.set(0.95, 1.14, 1.03);
		hairCap.rotation.x = -0.3;
		hairCap.position.y = 0.012;
		head.add(hairCap);
		createSphere(head, 0.1, hairMat, 0, -0.015, -0.05, 1.02, 1.05, 0.75);
	}

	if (options.long) {
		createSphere(head, 0.12, hairMat, 0, -0.1, -0.065, 0.98, 1.5, 0.62);
		for (const sideX of [-1, 1]) {
			createSphere(head, 0.05, hairMat, sideX * 0.1, -0.11, -0.01, 0.6, 2.1, 0.9);
		}
	}
	if (options.bob) {
		createSphere(head, 0.125, hairMat, 0, -0.04, -0.05, 1.03, 1.28, 0.78);
		for (const sideX of [-1, 1]) {
			createSphere(head, 0.05, hairMat, sideX * 0.103, -0.075, 0.005, 0.5, 1.75, 1.05);
		}
		createSphere(head, 0.1, hairMat, 0, 0.082, 0.062, 1.06, 0.4, 0.62);
	}

	// Accessories (earrings, glasses, sunglasses, belly, scarf, tie)
	if (options.hoops) {
		for (const sideX of [-1, 1]) {
			const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0045, 6, 14), lambertMaterial(0xd9b44a));
			hoop.rotation.y = Math.PI / 2;
			hoop.position.set(sideX * 0.112, -0.06, 0.01);
			head.add(hoop);
		}
	}
	if (options.glasses) {
		for (const sideX of [-1, 1]) {
			const frame = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.004, 6, 16), lambertMaterial(0x1c1c1c));
			frame.position.set(sideX * 0.036, 0.012, 0.113);
			head.add(frame);
		}
		createBox(head, 0.02, 0.005, 0.005, lambertMaterial(0x1c1c1c), 0, 0.016, 0.116);
	}
	if (options.shades) {
		const lensMat = lambertMaterial(options.shades === true ? 0x4a2a1e : options.shades);
		for (const sideX of [-1, 1]) {
			createSphere(head, 0.033, lensMat, sideX * 0.041, 0.012, 0.104, 1, 0.8, 0.32);
			createBox(head, 0.07, 0.006, 0.006, lensMat, sideX * 0.085, 0.016, 0.06).rotation.y = sideX * 1.15;
		}
		createBox(head, 0.03, 0.006, 0.006, lensMat, 0, 0.02, 0.116);
	}
	if (options.belly) {
		createSphere(hips, 0.175, skinMat, 0, 0.17, 0.055, 1, 0.95, 0.78);
	}
	if (options.scarf) {
		const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.036, 8, 18), lambertMaterial(options.scarf));
		scarfRing.rotation.x = Math.PI / 2;
		scarfRing.scale.set(1, 0.82, 1);
		scarfRing.position.y = 0.625;
		hips.add(scarfRing);
		createRoundedBox(hips, 0.09, 0.2, 0.04, 0.02, lambertMaterial(options.scarf), 0.06, 0.5, 0.115);
	}
	if (options.tie) {
		createRoundedBox(hips, 0.045, 0.26, 0.02, 0.01, lambertMaterial(options.tie), 0, 0.41, 0.123);
		for (const sideX of [-1, 1]) {
			createBox(hips, 0.06, 0.05, 0.02, lambertMaterial(0xffffff), sideX * 0.04, 0.585, 0.075).rotation.z = sideX * 0.5;
		}
	}

	// Articulated arms
	person.arms = [-1, 1].map((side) => {
		const shoulder = new THREE.Group();
		shoulder.position.set(side * 0.228, 0.52, 0);
		hips.add(shoulder);

		const upperArm = createLathe(
			shoulder,
			[
				[0, 0.058],
				[0.042, 0.046],
				[0.061, 0.012],
				[0.06, -0.1],
				[0.05, -0.29],
			],
			sleeveMat,
			0,
			0,
			0,
			12,
		);
		if (options.puff) upperArm.scale.set(1.22, 1, 1.22);

		const elbow = new THREE.Group();
		elbow.position.y = -0.29;
		shoulder.add(elbow);

		const lowerArm = createLathe(
			elbow,
			[
				[0.05, 0.012],
				[0.05, -0.04],
				[0.043, -0.23],
				[0.045, -0.255],
				[0.036, -0.26],
			],
			sleeveMat,
			0,
			0,
			0,
			12,
		);
		if (options.puff) lowerArm.scale.set(1.22, 1, 1.22);
		if (options.trim !== undefined) {
			createLathe(
				elbow,
				[
					[0.047, -0.205],
					[0.051, -0.215],
					[0.049, -0.262],
					[0.038, -0.266],
				],
				lambertMaterial(options.trim),
				0,
				0,
				0,
				12,
			);
		}
		createSphere(elbow, 0.046, skinMat, 0, -0.305, 0.004, 0.72, 1.15, 0.52);

		shoulder.rotation.z = side * 0.07;
		return { sh: shoulder, el: elbow };
	});

	// Articulated legs
	person.legs = [-1, 1].map((side) => {
		const hip = new THREE.Group();
		hip.position.set(side * 0.086, -0.08, 0);
		hips.add(hip);

		createLathe(
			hip,
			[
				[0, 0.04],
				[0.07, 0.02],
				[0.084, -0.06],
				[0.078, -0.25],
				[0.062, -0.44],
			],
			legMat,
			0,
			0,
			0,
			12,
		);
		{
			const shorts = createLathe(
				hip,
				[
					[0, 0.045],
					[0.074, 0.025],
					[0.09, -0.05],
					[0.088, -0.17],
					[0.082, -0.175],
				],
				bottomMat,
				0,
				0,
				0,
				12,
			);
			shorts.visible = Boolean(options.shorts);
			person.shortsParts.push(shorts);
		}

		const knee = new THREE.Group();
		knee.position.y = -0.44;
		hip.add(knee);

		const shinPoints = options.wide
			? [
					[0.064, 0.02],
					[0.07, -0.03],
					[0.076, -0.2],
					[0.084, -0.4],
					[0.084, -0.435],
				]
			: [
					[0.062, 0.02],
					[0.064, -0.03],
					[0.06, -0.14],
					[0.046, -0.36],
					[0.047, -0.42],
				];
		createLathe(knee, shinPoints, legMat, 0, 0, 0, 12);
		createSphere(knee, 0.062, shoeMat, 0, -0.445, 0.05, 0.85, 0.62, 1.95);

		{
			const sole = createRoundedBox(
				knee,
				0.106,
				options.chunky ? 0.055 : 0.032,
				0.265,
				0.012,
				lambertMaterial(options.sole !== undefined ? options.sole : 0x141414),
				0,
				options.chunky ? -0.468 : -0.476,
				0.045,
			);
			sole.visible = !options.shorts;
			person.soles.push(sole);
		}
		return { hp: hip, kn: knee };
	});

	// Smartphone prop (shown during phone/texting animations)
	person.phone = createBox(person.arms[1].el, 0.052, 0.1, 0.014, lambertMaterial(0x15171a), 0, -0.34, 0.05);
	person.phone.rotation.x = -0.35;
	createBox(person.phone, 0.042, 0.085, 0.004, new THREE.MeshBasicMaterial({ color: 0x9fd3ff }), 0, 0, 0.008);
	person.phone.visible = false;

	person.stand = 1.01;
	hips.position.y = person.stand;
	if (scene) scene.add(group);
	return person;
}

// Changes clothes on a person made by createPerson. Pass only what changes:
// top (and sleeve, for bare arms), cloth (zip, shirt, puffer or skin), bottom, shorts (bare legs) and shoes.
export function dressPerson(person, outfit) {
	const mats = person.mats;
	if (outfit.top !== undefined) {
		mats.top.color.set(outfit.top);
		mats.sleeve.color.set(outfit.sleeve !== undefined ? outfit.sleeve : outfit.top);
	}
	if (outfit.cloth) {
		if (mats.top.map) mats.top.map.dispose();
		mats.top.map = createClothTexture(outfit.cloth);
		mats.top.needsUpdate = true;
	}
	if (outfit.bottom !== undefined) mats.bottom.color.set(outfit.bottom);
	if (outfit.shorts !== undefined) {
		person.shortsParts.forEach((mesh) => {
			mesh.visible = outfit.shorts;
		});
		person.soles.forEach((mesh) => {
			mesh.visible = !outfit.shorts;
		});
	}
	if (outfit.shorts !== undefined || outfit.bottom !== undefined) {
		const bareLegs = person.shortsParts[0].visible;
		mats.legs.color.set(bareLegs ? person.skinColor : mats.bottom.color);
	}
	if (outfit.shoes !== undefined) mats.shoes.color.set(outfit.shoes);
}

function pickIdleGesture(person) {
	const choices =
		person.idleKinds ||
		(person.sit
			? ["look", "look", "watch", "tap", "lean", "phone"]
			: ["look", "look", "shift", "shift", "watch", "scratch", "cross", "phone", "rub", "stretch"]);
	person.idle = {
		kind: choices[Math.floor(Math.random() * choices.length)],
		t: 0,
		dur: 1.8 + Math.random() * 2.6,
		dir: Math.random() < 0.5 ? -1 : 1,
	};
}

export function updatePersonPose(person, dt, time, { currentArea, player }) {
	const approach = (current, target, rate) => current + (target - current) * Math.min(1, dt * (rate || 10));
	const isAirborne = (person.y || 0) > 0.03;
	const seed = person.seed || 0;

	// Measured ground speed and turn rate drive the gait, blending walk/jog/run naturally
	const movedDist = Math.hypot(person.pos.x - (person.lx ?? person.pos.x), person.pos.z - (person.lz ?? person.pos.z));
	person.lx = person.pos.x;
	person.lz = person.pos.z;
	const instantSpeed = movedDist > 1 || dt <= 0 ? 0 : Math.min(8, movedDist / dt);
	person.vel = (person.vel || 0) + (instantSpeed - (person.vel || 0)) * Math.min(1, dt * 8);

	let deltaRot = person.rot - (person.lr ?? person.rot);
	deltaRot = Math.atan2(Math.sin(deltaRot), Math.cos(deltaRot));
	person.lr = person.rot;
	const instantTurn = dt > 0 && Math.abs(deltaRot) < 1 ? deltaRot / dt : 0;
	person.turnV = (person.turnV || 0) + (instantTurn - (person.turnV || 0)) * Math.min(1, dt * 6);

	const speed = person.moving ? Math.max(person.vel, 1) : person.vel;
	const runFactor = Math.max(0, Math.min(1, (speed - 4.2) / 1.6));
	const strideAmp = Math.min(0.85, 0.42 + speed * 0.06);
	const isStartled = person.startle > 0;

	// NPC-style idling: after standing or sitting still, pick a small gesture, hold it, rest, repeat
	if (person.moving || person.reach || isAirborne || person.talking || isStartled) {
		person.still = 0;
		person.idle = null;
	} else if ((person.still = (person.still || 0) + dt) > (person.sit ? 0.6 : 1.0)) {
		if (!person.idle) {
			pickIdleGesture(person);
		} else if ((person.idle.t += dt) > person.idle.dur) {
			person.idle = person.idle.kind === "rest" ? null : { kind: "rest", t: 0, dur: 0.8 + Math.random() * 2.2, dir: 1 };
		}
	}

	const idle = person.idle;
	const idleKind = idle ? idle.kind : "";
	const idleDir = idle ? idle.dir : 1;
	const breath = Math.sin(time * 1.6 + seed);
	const isTalking = person.talking || idleKind === "talk";
	const talkNod = Math.sin(time * 7.3 + seed) * (person.talking ? 0.07 : 0.04);

	let headPitch = 0;
	let headYaw = 0;
	let headTilt = 0;
	if (idleKind === "look") {
		headYaw = idle.t < idle.dur * 0.55 ? idleDir * 0.6 : -idleDir * 0.35;
		headPitch = -0.04;
	}

	if (person.sit) {
		person.hips.position.y = approach(person.hips.position.y, person.seatH + 0.13 + breath * 0.004);
		person.hips.position.x = approach(person.hips.position.x, 0);
		person.hips.rotation.y = approach(person.hips.rotation.y, 0);
		person.hips.rotation.z = approach(person.hips.rotation.z, 0);

		person.legs.forEach((leg, index) => {
			const footTap =
				idleKind === "tap" && index === (idleDir > 0 ? 1 : 0) ? Math.max(0, Math.sin(time * 11)) * 0.16 : 0;
			leg.hp.rotation.x = approach(leg.hp.rotation.x, -Math.PI / 2 + 0.04 - footTap * 0.4, 20);
			leg.kn.rotation.x = approach(leg.kn.rotation.x, Math.PI / 2 - 0.04 - footTap, 20);
		});

		const leanAmount = person.lean + (idleKind === "lean" ? 0.25 : 0);
		person.arms.forEach((arm, index) => {
			let shX = -0.42 - leanAmount;
			let shZ = index ? 0.07 : -0.07;
			let elX = -0.75 - leanAmount;

			if (idleKind === "watch" && index === 0) {
				shX = -0.95;
				shZ = 0.35;
				elX = -1.55;
			}
			if (idleKind === "phone") {
				shX = -0.8;
				shZ = index ? -0.28 : 0.3;
				elX = -1.45;
			}
			if (isTalking && index === 1) {
				shX = -0.7 + Math.sin(time * 4.3 + seed) * 0.22;
				shZ = -0.1;
				elX = -1.3 + Math.sin(time * 6.1 + seed) * 0.28;
			}
			arm.sh.rotation.x = approach(arm.sh.rotation.x, shX, 6);
			arm.sh.rotation.z = approach(arm.sh.rotation.z, shZ, 6);
			arm.el.rotation.x = approach(arm.el.rotation.x, elX, 6);
		});

		if (idleKind === "watch") {
			headPitch = 0.4;
			headYaw = -0.3;
		}
		if (idleKind === "phone") headPitch = 0.45;
		if (isTalking) {
			headPitch = talkNod;
			headYaw += Math.sin(time * 1.7 + seed) * 0.12;
		}
		person.hips.rotation.x = approach(person.hips.rotation.x, idleKind === "lean" ? 0.1 : 0, 4);
	} else {
		if (person.moving) {
			person.phase += dt * (4 + speed * 1.15);
		}
		const stride = person.moving ? Math.sin(person.phase) : 0;
		const blendRate = 12;
		const isStill = !person.moving && !person.reach && !isAirborne;
		const weightShift = idleKind === "shift" ? idleDir : 0;
		const isTextingWalk = person.moving && person.texting && runFactor < 0.5;

		const bobY = person.moving
			? Math.abs(Math.cos(person.phase)) * (0.022 + runFactor * 0.05) - runFactor * 0.05
			: breath * 0.004;
		person.hips.position.y = approach(
			person.hips.position.y,
			person.stand -
				(person.reach ? 0.24 : 0) +
				bobY -
				(weightShift ? 0.012 : 0) +
				(idleKind === "stretch" ? 0.015 : 0) -
				(isStartled ? 0.05 : 0),
			14,
		);
		person.hips.position.x = approach(
			person.hips.position.x,
			person.moving ? stride * (0.022 - runFactor * 0.01) : weightShift * 0.04 + Math.sin(time * 0.55 + seed) * 0.008,
			8,
		);
		const turnLean = Math.max(-0.16, Math.min(0.16, -person.turnV * 0.05 * Math.min(1, speed / 3)));
		person.hips.rotation.z = approach(
			person.hips.rotation.z,
			person.moving ? -stride * 0.035 + turnLean : -weightShift * 0.035,
			8,
		);
		person.hips.rotation.y = approach(
			person.hips.rotation.y,
			person.moving ? stride * (0.14 + runFactor * 0.08) : idleKind === "rub" ? Math.sin(time * 3) * 0.04 : 0,
			10,
		);

		person.legs.forEach((leg, index) => {
			const swing = index ? -stride : stride;
			const relaxedLeg = weightShift && (index ? 1 : -1) === -weightShift;
			const hipTarget = person.reach
				? -1.2 + index * 0.25
				: isAirborne
					? index
						? -1.0
						: -0.35
					: isStartled
						? index
							? -0.3
							: 0.1
						: relaxedLeg
							? -0.1
							: -swing * strideAmp;
			const kneeTarget = person.reach
				? 1.3
				: isAirborne
					? 1.15
					: isStartled
						? index
							? 0.45
							: 0.15
						: relaxedLeg
							? 0.24
							: Math.max(0, swing) * (0.95 + runFactor * 0.55) + (person.moving ? 0.12 + runFactor * 0.25 : 0);
			leg.hp.rotation.x = approach(leg.hp.rotation.x, hipTarget, isAirborne ? 18 : blendRate);
			leg.kn.rotation.x = approach(leg.kn.rotation.x, kneeTarget, isAirborne ? 18 : blendRate);
		});

		person.arms.forEach((arm, index) => {
			const side = index ? 1 : -1;
			const swing = index ? stride : -stride;
			const isReachingArm = person.reach && index;

			let shX = isReachingArm ? -0.95 : isAirborne ? -0.9 : -swing * (0.5 + runFactor * 0.35);
			let shZ = side * (person.moving ? 0.1 + runFactor * 0.06 : 0.07);
			let elX = isReachingArm
				? -0.15
				: person.moving
					? -0.25 - runFactor * 1.05 - Math.max(0, swing) * (0.45 - runFactor * 0.2)
					: -0.06;

			if (isTextingWalk) {
				if (index) {
					shX = -0.75;
					shZ = -0.14;
					elX = -1.35;
				} else {
					shX *= 0.5;
				}
			}

			if (isStartled) {
				shX = -1.5;
				shZ = side * 0.45;
				elX = -1.3;
			} else if (isStill) {
				shX = Math.sin(time * 1.2 + seed + index) * 0.035;
				elX = -0.08 - (weightShift ? 0.06 : 0);

				if (isTalking) {
					if (index) {
						shX = -0.55 + Math.sin(time * 4.3 + seed) * 0.28;
						shZ = -0.12;
						elX = -1.25 + Math.sin(time * 6.1 + seed) * 0.3;
					} else {
						shX = -0.25 + Math.sin(time * 3.1 + seed) * 0.15;
						shZ = -0.05;
						elX = -0.8 + Math.sin(time * 5 + seed) * 0.2;
					}
				} else if (idleKind === "watch" && index === 0) {
					shX = -1.05;
					shZ = 0.42;
					elX = -1.6;
				} else if (idleKind === "scratch" && index === 1) {
					shX = -2.55;
					shZ = -0.45;
					elX = -1.85 + Math.sin(time * 16) * 0.18;
				} else if (idleKind === "cross") {
					shX = -0.6;
					shZ = -side * 0.34;
					elX = -1.75;
				} else if (idleKind === "phone") {
					shX = index ? -0.85 : -0.7;
					shZ = index ? -0.28 : 0.3;
					elX = index ? -1.55 : -1.4;
				} else if (idleKind === "rub") {
					shX = -0.75;
					shZ = -side * 0.3;
					elX = -1.5 + Math.sin(time * 12 + index * Math.PI) * 0.12;
				} else if (idleKind === "stretch") {
					shX = -2.9;
					shZ = side * 0.15;
					elX = -0.25;
				}
			}

			const armRate = isStartled ? 14 : isStill ? 6 : blendRate;
			arm.sh.rotation.x = approach(arm.sh.rotation.x, shX, armRate);
			arm.sh.rotation.z = approach(arm.sh.rotation.z, shZ, isStartled ? 14 : 6);
			arm.el.rotation.x = approach(arm.el.rotation.x, elX, armRate);
		});

		if (isStill) {
			if (idleKind === "watch") {
				headPitch = 0.42;
				headYaw = -0.32;
			}
			if (idleKind === "scratch") {
				headPitch = 0.08;
				headTilt = 0.14;
				headYaw = 0.12;
			}
			if (idleKind === "phone") headPitch = 0.45;
			if (idleKind === "rub") headPitch = 0.12;
			if (idleKind === "stretch") headPitch = -0.28;
			if (isTalking) {
				headPitch = talkNod;
				headYaw += Math.sin(time * 1.7 + seed) * 0.15;
			}
		}
		if (person.moving) {
			headYaw = -stride * (0.12 + runFactor * 0.06);
			headPitch = isTextingWalk ? 0.42 : 0.03 - runFactor * 0.12;
		}
		if (isStartled) {
			headPitch = -0.12;
			headYaw = 0;
		}

		const hipTiltTarget = person.reach
			? 0.5
			: isStartled
				? -0.14
				: person.moving
					? 0.06 + runFactor * 0.17
					: idleKind === "stretch"
						? -0.06
						: 0;
		person.hips.rotation.x = approach(person.hips.rotation.x, hipTiltTarget, isStartled ? 14 : 10);

		if (person.phone) {
			person.phone.visible = isTextingWalk || (isStill && idleKind === "phone");
		}
	}

	if (person.sit && person.phone) {
		person.phone.visible = idleKind === "phone";
	}

	// Passers-by and waiting customers turn their heads toward you when nearby
	const shouldWatchPlayer =
		(person.watcher && currentArea === person.area && !person.talking && !player.hidden && !person.sit) ||
		(person.watcher && person.sit && currentArea === person.area && !person.talking);
	if (shouldWatchPlayer) {
		const dx = player.pos.x - person.pos.x;
		const dz = player.pos.z - person.pos.z;
		let angle = Math.atan2(dx, dz) - person.rot;
		angle = Math.atan2(Math.sin(angle), Math.cos(angle));
		if (Math.hypot(dx, dz) < 3.4 && Math.abs(angle) < 1.5) {
			headYaw = Math.max(-1.1, Math.min(1.1, angle));
			headPitch = Math.min(headPitch, 0.05);
		}
	}

	person.head.rotation.y = approach(person.head.rotation.y, (person.look || 0) + headYaw, 5);
	person.head.rotation.x = approach(person.head.rotation.x, headPitch, 5);
	person.head.rotation.z = approach(person.head.rotation.z, headTilt, 5);
	person.hips.scale.y = 1 + breath * 0.006;

	if (person.speakerOrb) {
		const showSpeakerOrb =
			person.talking &&
			!person.hidden &&
			(person === player || (person.area && person.area === currentArea));
		person.speakerOrb.visible = Boolean(showSpeakerOrb);
		if (showSpeakerOrb) {
			person.speakerOrb.position.y = 0.3 + Math.sin(time * 4.5) * 0.025;
			const pulse = 1 + Math.sin(time * 4.5) * 0.08;
			person.speakerOrb.scale.setScalar(pulse);
		}
	}

	person.group.position.set(person.pos.x, person.y || 0, person.pos.z);
	person.group.rotation.y = person.rot;
}

const randomRange = (min, max) => min + Math.random() * (max - min);

// A bystander in an area who turns to watch the player. appearance is createPerson's options with
// skin/hair as numbers; extra is merged onto the person (route, idleKinds, bumpLines, ...).
export function createNpcIn(scene, area, x, z, rot, appearance, extra) {
	appearance.skinCss = colorToHex(appearance.skin);
	appearance.hairCss = colorToHex(appearance.hair);
	const person = createPerson(scene, appearance);
	const isFemale = Boolean(appearance.long || appearance.bob);
	Object.assign(
		person,
		{
			area,
			watcher: true,
			voice: {
				p: isFemale ? randomRange(1.1, 1.4) : randomRange(0.7, 0.95),
				r: randomRange(0.95, 1.15),
				g: isFemale ? "f" : "m",
			},
		},
		extra || {},
	);
	person.pos = { x: area.offsetX + x, z };
	person.rot = rot;
	return person;
}

// An NPC that walks a loop of [x, z, pauseSeconds] waypoints; move it with updateWalker().
export function createWalkerIn(scene, area, waypoints, appearance, extra) {
	const initialRot = Math.atan2(waypoints[1][0] - waypoints[0][0], waypoints[1][1] - waypoints[0][1]);
	return createNpcIn(
		scene,
		area,
		waypoints[0][0],
		waypoints[0][1],
		initialRot,
		appearance,
		Object.assign({ route: waypoints, wi: 1, pause: Math.random() * 2, speed: randomRange(1.1, 1.45) }, extra),
	);
}

export function createCast({ scene, streetArea, bankArea, townArea }) {
	const player = createPerson(scene, {
		skin: 0xe3b592,
		skinCss: "#e3b592",
		hair: 0x4a3020,
		hairCss: "#4a3020",
		stubble: true,
		top: 0x2b3328,
		inner: 0xf4f1e8,
		trim: 0x191c19,
		bottom: 0x1d1f25,
		shoes: 0xf4f1e8,
		sole: 0xdedbd2,
		hat: 0xdcae2c,
		hatBand: 0xc99a22,
		pom: false,
	});

	const partner = createPerson(scene, {
		skin: 0xc99a78,
		skinCss: "#c99a78",
		hair: 0x191513,
		hairCss: "#191513",
		bob: true,
		shades: 0x111214,
		hoops: true,
		top: 0xece5d2,
		cloth: "puffer",
		puff: true,
		bottom: 0x17181c,
		wide: true,
		shoes: 0x17181c,
		chunky: true,
	});

	const teller = createPerson(scene, {
		skin: 0xe9c4a6,
		skinCss: "#e9c4a6",
		hair: 0x9a9388,
		hairCss: "#9a9388",
		top: 0xe6e8ea,
		bottom: 0x2a2d33,
		shoes: 0x1c1c1c,
		tie: 0x16332a,
		cloth: "shirt",
		glasses: true,
	});
	teller.pos = { x: bankArea.offsetX + 4.35, z: -4.75 };

	const waitingCustomer1 = createPerson(scene, {
		skin: 0xe6c1a1,
		skinCss: "#e6c1a1",
		hair: 0xd8d4cc,
		hairCss: "#d8d4cc",
		top: 0x6a5a7a,
		bottom: 0x4a4038,
		shoes: 0x1c1c1c,
		long: true,
	});
	const waitingCustomer2 = createPerson(scene, {
		skin: 0xd9ad8c,
		skinCss: "#d9ad8c",
		hair: 0x7a5a3a,
		hairCss: "#7a5a3a",
		top: 0x7a3b2f,
		bottom: 0x2b3a52,
		shoes: 0x3a3a3c,
		hat: 0x4a4a4a,
	});
	[
		[waitingCustomer1, -4.7],
		[waitingCustomer2, -1.7],
	].forEach(([npcPerson, x]) => {
		npcPerson.pos = { x: bankArea.offsetX + x, z: 1.22 };
		npcPerson.rot = Math.PI;
		npcPerson.sit = true;
	});
	waitingCustomer1.lean = 0.25;
	waitingCustomer1.watcher = waitingCustomer2.watcher = true;
	waitingCustomer1.area = waitingCustomer2.area = bankArea;
	waitingCustomer1.voice = { p: 1.15, r: 0.9, g: "f" };
	waitingCustomer2.voice = { p: 0.75, r: 1, g: "m" };

	const createNpc = (...args) => createNpcIn(scene, ...args);
	const createWalker = (...args) => createWalkerIn(scene, ...args);

	const walkers = [
		createWalker(
			streetArea,
			[
				[-12, 11.3, 3],
				[12, 11.3, 2.5],
			],
			{
				skin: 0xe9c4a6,
				hair: 0x3a2a1e,
				top: 0x355e6e,
				bottom: 0x2a2d33,
				shoes: 0x1c1c1c,
				hat: 0xa3342b,
				scarf: 0xe9e2cf,
			},
		),
		createWalker(
			streetArea,
			[
				[12, -1.0, 2.5],
				[5.9, -1.0, 3.5],
			],
			{
				skin: 0x8a5a3c,
				hair: 0x141010,
				top: 0xd9b44a,
				cloth: "puffer",
				puff: true,
				bottom: 0x1d1f25,
				shoes: 0xf4f1e8,
				sole: 0xdedbd2,
			},
		),
		createWalker(
			streetArea,
			[
				[-4.7, -1.0, 3],
				[-12, -1.0, 2],
			],
			{
				skin: 0xf0d0b4,
				hair: 0xb8b2a6,
				long: true,
				top: 0x6b7f8a,
				bottom: 0x3a3a3c,
				shoes: 0x3a2a1e,
				glasses: true,
				scarf: 0x8a1f2a,
			},
			{ texting: true },
		),
		createWalker(
			streetArea,
			[
				[12, 9.6, 0.4],
				[-12, 9.6, 0.4],
			],
			{
				skin: 0xe3b592,
				hair: 0x6a4a2a,
				top: 0x2fb5aa,
				cloth: "zip",
				bottom: 0x17181c,
				shoes: 0xf4f1e8,
				sole: 0xff4fa3,
				chunky: true,
				hat: 0x17181c,
				pom: false,
			},
			{ speed: 3.4, jogger: true },
		),
		createWalker(
			bankArea,
			[
				[6.2, 4.4, 3],
				[3.3, 4.7, 2.5],
				[5.2, 3.3, 3.5],
			],
			{
				skin: 0xd9ad8c,
				hair: 0x2a1e16,
				bob: true,
				hoops: true,
				top: 0x2f4f6b,
				cloth: "shirt",
				bottom: 0x4a4038,
				shoes: 0x1c1c1c,
			},
			{ texting: true },
		),
		// Pedestrians along the drive home
		createWalker(
			townArea,
			[
				[-4.4, -2, 2],
				[-4.4, -12, 3],
			],
			{
				skin: 0xe6c1a1,
				hair: 0x7a5a3a,
				top: 0x7a3b2f,
				bottom: 0x2b3a52,
				shoes: 0x3a3a3c,
				hat: 0xdcae2c,
				scarf: 0x16332a,
			},
		),
		createWalker(
			townArea,
			[
				[4.4, -28, 1],
				[4.4, -16, 2],
			],
			{
				skin: 0xc99a78,
				hair: 0x191513,
				long: true,
				top: 0xece5d2,
				cloth: "puffer",
				puff: true,
				bottom: 0x17181c,
				shoes: 0x17181c,
				shades: 0x111214,
			},
			{ texting: true },
		),
		createWalker(
			townArea,
			[
				[8, -30.6, 2],
				[17, -30.6, 2],
			],
			{ skin: 0x8a5a3c, hair: 0x141010, top: 0x355e6e, bottom: 0x4a4038, shoes: 0x1c1c1c, glasses: true },
		),
		createWalker(
			townArea,
			[
				[30, -39.4, 1.5],
				[18, -39.4, 2],
			],
			{ skin: 0xf0d0b4, hair: 0xd8d4cc, bob: true, top: 0x8a5f7a, bottom: 0x2a2d33, shoes: 0x1c1c1c, scarf: 0xffeb57 },
		),
		createWalker(
			townArea,
			[
				[30.6, -42, 2],
				[30.6, -50, 2],
			],
			{ skin: 0xe9c4a6, hair: 0x9a9388, top: 0x3f6b3a, bottom: 0x2a2d33, shoes: 0x1c1c1c, hat: 0x4a4a4a },
		),
		createWalker(
			townArea,
			[
				[26, -69.4, 2],
				[12, -69.4, 2.5],
			],
			{ skin: 0xd9ad8c, hair: 0x2a1e16, long: true, top: 0xa3342b, bottom: 0x1d1f25, shoes: 0xf4f1e8, hoops: true },
			{ texting: true },
		),
	];

	// Two neighbours chatting outside on the pavement
	const standers = [
		createNpc(
			streetArea,
			8.5,
			10.0,
			Math.PI / 2 - 0.3,
			{
				skin: 0xe6c1a1,
				hair: 0xb8b2a6,
				top: 0x6a5a7a,
				bottom: 0x4a4038,
				shoes: 0x1c1c1c,
				hat: 0x2fb5aa,
				scarf: 0xe9e2cf,
			},
			{ idleKinds: ["talk", "talk", "talk", "look", "shift", "cross", "rub"] },
		),
		createNpc(
			streetArea,
			9.6,
			10.25,
			-Math.PI / 2 - 0.2,
			{
				skin: 0xc98a58,
				hair: 0x191513,
				bob: true,
				hoops: true,
				top: 0xe7bb00,
				cloth: "puffer",
				puff: true,
				bottom: 0x17181c,
				shoes: 0x17181c,
			},
			{ idleKinds: ["talk", "talk", "look", "shift", "rub", "phone"] },
		),
	];

	const crowd = [...walkers, ...standers];
	const allPeople = [player, partner, teller, waitingCustomer1, waitingCustomer2, ...crowd];

	return { player, partner, teller, walkers, standers, crowd, allPeople };
}

export function updateWalker(
	person,
	dt,
	{ townArea, isDriving, car, currentArea, player, partner, gameTime, flags, showNotification, barkAtPlayer },
) {
	if (person.startle > 0) person.startle -= dt;

	// Dodge out of the car's path during the drive home
	if (person.area === townArea && isDriving && Math.abs(car.v) > 1.2) {
		const dx = person.pos.x - car.pos.x;
		const dz = person.pos.z - car.pos.z;
		const dist = Math.hypot(dx, dz);
		const forwardX = Math.sin(car.rot);
		const forwardZ = Math.cos(car.rot);
		const ahead = (dx * forwardX + dz * forwardZ) * Math.sign(car.v);

		if (dist < 5 && ahead > -1.5) {
			const sideX = forwardZ;
			const sideZ = -forwardX;
			const sideSign = Math.sign(dx * sideX + dz * sideZ) || 1;

			if (!(person.startle > 0) && gameTime - (flags.ped || -99) > 12) {
				flags.ped = gameTime;
				showNotification("Fotgängare skrämd. Grannsämja −1.");
			}
			if (!(person.startle > 0)) {
				barkAtPlayer(person, ["Hallå! Det är trettio här!", "Akta!", "Ser du inte vägen?", "Herregud."]);
			}
			person.startle = 1.1;
			person.pos.x += sideX * sideSign * 4 * dt;
			person.pos.z += sideZ * sideSign * 4 * dt;
			person.rot = Math.atan2(-dx, -dz);
			person.moving = false;
			person.pause = 1.2;
			return;
		}
	}

	if (person.startle > 0 || person.pause > 0) {
		person.pause -= dt;
		person.moving = false;
		return;
	}

	const waypoint = person.route[person.wi];
	const dx = person.area.offsetX + waypoint[0] - person.pos.x;
	const dz = waypoint[1] - person.pos.z;
	const dist = Math.hypot(dx, dz);

	if (dist < 0.2) {
		person.wi = (person.wi + 1) % person.route.length;
		person.pause = waypoint[2] || 0;
		person.moving = false;
		return;
	}

	// Yield to player and partner; complain if bumped directly
	if (currentArea === person.area) {
		for (const actor of [player, partner]) {
			const qx = actor.pos.x - person.pos.x;
			const qz = actor.pos.z - person.pos.z;
			const qDist = Math.hypot(qx, qz);
			if (!actor.hidden && qDist < 1.0 && qx * Math.sin(person.rot) + qz * Math.cos(person.rot) > 0) {
				person.moving = false;
				person.pause = 0.7;
				if (actor === player && qDist < 0.7) {
					person.startle = 0.6;
					person.rot = Math.atan2(qx, qz);
					if (gameTime - (flags.bump || -99) > 10) {
						flags.bump = gameTime;
						showNotification(
							person.bumpNote ||
								(person.jogger ? "Joggaren tappade sin pulsrytm. Karma −1." : "Förbipasserande irriterad. Charm −1."),
						);
					}
					barkAtPlayer(
						person,
						person.bumpLines ||
							(person.jogger
								? ["Ur vägen!", "Ursäkta, jag springer här."]
								: ["Ursäkta?", "Se dig för!", "Hallå där.", "Oj. Förlåt.", "Det finns plats bredvid."]),
					);
				}
				return;
			}
		}
	}

	let deltaAngle = Math.atan2(dx, dz) - person.rot;
	deltaAngle = Math.atan2(Math.sin(deltaAngle), Math.cos(deltaAngle));
	person.rot += deltaAngle * Math.min(1, dt * 5);

	const step = person.speed * dt * (Math.abs(deltaAngle) > 1 ? 0.25 : 1);
	person.pos.x += Math.sin(person.rot) * step;
	person.pos.z += Math.cos(person.rot) * step;
	person.moving = true;
}
