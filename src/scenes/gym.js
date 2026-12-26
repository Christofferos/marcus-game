// The gym, styled after a big Scandinavian chain gym: dark ceiling with light strips and ducts, navy walls,
// mirror wall, dumbbell rack, squat rack, press bench, treadmills, a turf sled lane and the cycling studio's glass wall.
import * as THREE from "three";
import { basicMaterial, createSignTexture, lambertMaterial } from "../engine/rendering/textures.js";
import {
	createBox,
	createCylinder,
	createPlane,
	createRoomShell,
	createRoundedBox,
	createSphere,
} from "../engine/rendering/primitives.js";
import { addSolidCollider, createArea } from "../engine/scenes/area.js";
import { gymWallTexture, rubberFloorTexture, studioTexture, turfTexture } from "../textures.js";

const WIDTH = 11;
const DEPTH = 9;
const HEIGHT = 3.4;

// Where things are, in the room's own coordinates. Each station is where Marcus stands to show the lift,
// and family is where the family member he coaches waits.
export const GYM = {
	offsetX: 450,
	enter: [0, 2.8],
	family: [0, 0.6],
	stations: {
		curl: { at: [-3.2, -1.8], family: [-4.3, -1.5] },
		squat: { at: [0, -1.9], family: [1.3, -1.3] },
		press: { at: [3.2, -1.8], family: [4.3, -1.4] },
	},
	treadmill: [-4.4, 2.2],
	turf: [4.3, 1.6],
	exit: [-3.0, 3.7],
};

const plateMat = lambertMaterial(0x15171a);
const steelMat = lambertMaterial(0xb8bcc0);

function addDumbbell(parent, x, y, z) {
	createCylinder(parent, 0.016, 0.016, 0.28, steelMat, x, y, z, 6).rotation.z = Math.PI / 2;
	for (const dx of [-0.1, 0.1]) {
		createCylinder(parent, 0.055, 0.055, 0.07, plateMat, x + dx, y, z, 10).rotation.z = Math.PI / 2;
	}
}

// Props Marcus holds while lifting: one dumbbell per hand, or a bar across his shoulders.
export function createLiftProps(person) {
	const dumbbells = person.arms.map((arm) => {
		const holder = new THREE.Group();
		holder.position.set(0, -0.31, 0.02);
		arm.el.add(holder);
		addDumbbell(holder, 0, 0, 0);
		holder.rotation.y = Math.PI / 2;
		holder.visible = false;
		return holder;
	});
	const bar = new THREE.Group();
	bar.position.set(0, 0.6, -0.12);
	person.hips.add(bar);
	createCylinder(bar, 0.018, 0.018, 1.6, steelMat, 0, 0, 0, 8).rotation.z = Math.PI / 2;
	for (const dx of [-0.66, 0.66]) {
		createCylinder(bar, 0.2, 0.2, 0.06, plateMat, dx, 0, 0, 16).rotation.z = Math.PI / 2;
	}
	bar.visible = false;

	return {
		show(kind) {
			dumbbells.forEach((holder) => {
				holder.visible = kind === "dumbbells";
			});
			bar.visible = kind === "bar";
		},
	};
}

export function createGymArea(scene) {
	const area = createArea(
		scene,
		"gym",
		GYM.offsetX,
		{ x0: -(WIDTH / 2 - 0.5), x1: WIDTH / 2 - 0.5, z0: -(DEPTH / 2 - 0.5), z1: DEPTH / 2 - 0.5 },
		{ sky: 0x15171b, fogNear: 12, fogFar: 40, amb: 1.0, sun: 0.5, sunCol: 0xf4f6ff, dist: 2.6, h: 1.8 },
	);
	const group = area.group;
	const back = -DEPTH / 2 + 0.02;
	const front = DEPTH / 2 - 0.02;
	const left = -WIDTH / 2 + 0.02;
	const right = WIDTH / 2 - 0.02;

	createRoomShell(group, {
		width: WIDTH,
		depth: DEPTH,
		height: HEIGHT,
		floorMat: lambertMaterial(0xffffff, rubberFloorTexture, 6, 5),
		ceilingMat: lambertMaterial(0x16181c),
		wallTexture: gymWallTexture,
	});

	// Dark ceiling: long light strips and a silver ventilation duct
	const lightMat = new THREE.MeshBasicMaterial({ color: 0xf6f8ff });
	for (const x of [-3, 0, 3]) createBox(group, 0.12, 0.04, DEPTH - 1.5, lightMat, x, HEIGHT - 0.05, 0);
	const ductMat = lambertMaterial(0x8d939a);
	// Along the right wall, so it never covers the sign in the wide shots
	createCylinder(group, 0.25, 0.25, DEPTH - 0.2, ductMat, WIDTH / 2 - 1.0, HEIGHT - 0.4, 0, 12).rotation.x =
		Math.PI / 2;

	// Mirror wall, and the club sign above it
	createPlane(group, WIDTH - 1, 2.0, lambertMaterial(0xaebfc8), 0, 1.25, back);
	createPlane(group, WIDTH - 1, 0.06, lambertMaterial(0x8a8d90), 0, 2.27, back + 0.01);
	createPlane(
		group,
		3.0,
		0.62,
		basicMaterial(createSignTexture("SATS", 384, 80, "#14294d", "#ffffff", 48, "STADSHAGEN")),
		0,
		2.82,
		back + 0.01,
	);
	createPlane(
		group,
		2.6,
		0.5,
		basicMaterial(createSignTexture("LÄGG TILLBAKA VIKTERNA", 384, 72, "#ffffff", "#14294d", 28)),
		right,
		2.5,
		-1.5,
		-Math.PI / 2,
	);
	createPlane(
		group,
		2.4,
		0.5,
		basicMaterial(createSignTexture("STARKARE ÄN IGÅR", 384, 72, "#14294d", "#ffffff", 34)),
		left,
		2.6,
		2.0,
		Math.PI / 2,
	);

	// The cycling studio behind a glass wall, lit purple
	createPlane(group, 2.8, 1.7, basicMaterial(studioTexture), left, 1.25, -2.4, Math.PI / 2);
	createBox(group, 0.06, 0.06, 2.9, lambertMaterial(0x15171a), left + 0.03, 2.12, -2.4);
	createPlane(
		group,
		1.2,
		0.3,
		basicMaterial(createSignTexture("SPINNING", 256, 64, "#7a2fd0", "#ffffff", 30)),
		left + 0.02,
		2.4,
		-2.4,
		Math.PI / 2,
	);

	// Dumbbell rack behind the curl spot
	const [curlX] = GYM.stations.curl.at;
	const rackZ = back + 0.75;
	createBox(group, 2.6, 0.08, 0.5, steelMat, curlX, 0.75, rackZ);
	createBox(group, 2.6, 0.08, 0.5, steelMat, curlX, 0.35, rackZ);
	for (const dx of [-1.25, 1.25]) createBox(group, 0.06, 0.8, 0.5, plateMat, curlX + dx, 0.4, rackZ);
	for (let i = 0; i < 6; i++) {
		addDumbbell(group, curlX - 1.05 + i * 0.42, 0.84, rackZ);
		addDumbbell(group, curlX - 1.05 + i * 0.42, 0.44, rackZ);
	}
	addSolidCollider(area, curlX, rackZ, 2.7, 0.6);

	// Kettlebells lined up between the rack and the squat rack
	const bellMat = lambertMaterial(0x14294d);
	for (let i = 0; i < 3; i++) {
		const x = -1.55 + i * 0.3;
		createSphere(group, 0.1 + i * 0.015, bellMat, x, 0.11, back + 0.5);
		const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 12), plateMat);
		handle.position.set(x, 0.25 + i * 0.015, back + 0.5);
		group.add(handle);
	}

	// Squat rack: two uprights with the bar parked across
	const [squatX] = GYM.stations.squat.at;
	const rackFront = back + 1.55;
	for (const dx of [-0.75, 0.75]) {
		createBox(group, 0.08, 2.3, 0.08, plateMat, squatX + dx, 1.15, rackFront);
		createBox(group, 0.08, 2.3, 0.08, plateMat, squatX + dx, 1.15, rackFront - 0.75);
		createBox(group, 0.08, 0.08, 0.8, plateMat, squatX + dx, 2.26, rackFront - 0.37);
		addSolidCollider(area, squatX + dx, rackFront - 0.37, 0.2, 0.9);
	}
	createCylinder(group, 0.018, 0.018, 1.8, steelMat, squatX, 1.5, rackFront - 0.35, 8).rotation.z = Math.PI / 2;
	for (const dx of [-0.6, 0.6]) {
		createCylinder(group, 0.22, 0.22, 0.06, plateMat, squatX + dx, 1.5, rackFront - 0.35, 16).rotation.z = Math.PI / 2;
	}
	createBox(group, 1.8, 0.02, 1.6, lambertMaterial(0x3a2a1e), squatX, 0.011, rackFront + 0.4);

	// Press bench
	const [pressX, pressZ] = GYM.stations.press.at;
	createRoundedBox(group, 0.4, 0.1, 1.2, 0.04, lambertMaterial(0x15171a), pressX, 0.45, pressZ - 1.3);
	createBox(group, 0.08, 0.4, 0.9, steelMat, pressX, 0.2, pressZ - 1.3);
	addSolidCollider(area, pressX, pressZ - 1.3, 0.5, 1.3);

	// Treadmills along the left wall, facing the mirror
	for (const z of [GYM.treadmill[1] - 1.6, GYM.treadmill[1]]) {
		const x = GYM.treadmill[0];
		createBox(group, 0.8, 0.14, 1.9, lambertMaterial(0x1d1f22), x, 0.07, z);
		createBox(group, 0.66, 0.02, 1.6, lambertMaterial(0x0c0c0c), x, 0.15, z);
		createBox(group, 0.7, 0.4, 0.08, lambertMaterial(0x1d1f22), x, 1.2, z - 0.9);
		createPlane(group, 0.5, 0.26, new THREE.MeshBasicMaterial({ color: 0x3fa0ff }), x, 1.22, z - 0.85, 0, -0.3);
		for (const dx of [-0.36, 0.36]) createBox(group, 0.04, 1.1, 0.04, steelMat, x + dx, 0.65, z - 0.88);
	}
	addSolidCollider(area, GYM.treadmill[0], GYM.treadmill[1] - 0.8, 0.9, 4.0);

	// Turf sled lane along the right wall, with the sled at the far end and plyo boxes at the start
	const [turfX, turfZ] = GYM.turf;
	createPlane(group, 1.3, 4.6, lambertMaterial(0xffffff, turfTexture, 1, 4), turfX, 0.012, turfZ, 0, -Math.PI / 2);
	createBox(group, 0.7, 0.12, 0.9, steelMat, turfX, 0.08, turfZ + 1.6);
	for (const dx of [-0.28, 0.28]) createBox(group, 0.05, 0.9, 0.05, steelMat, turfX + dx, 0.55, turfZ + 1.95);
	createCylinder(group, 0.2, 0.2, 0.12, plateMat, turfX, 0.24, turfZ + 1.6, 16);
	addSolidCollider(area, turfX, turfZ + 1.7, 0.8, 1.0);
	const boxMat = lambertMaterial(0xb08a5a);
	createBox(group, 0.6, 0.5, 0.5, boxMat, turfX, 0.25, turfZ - 1.6);
	createBox(group, 0.5, 0.3, 0.45, boxMat, turfX, 0.65, turfZ - 1.6);
	addSolidCollider(area, turfX, turfZ - 1.6, 0.7, 0.6);

	// Door out to the locker room
	createPlane(group, 1.2, 2.2, lambertMaterial(0x6a6d72), GYM.exit[0], 1.1, front, Math.PI);
	createPlane(
		group,
		1.2,
		0.26,
		basicMaterial(createSignTexture("OMKLÄDNING", 256, 56, "#14294d", "#ffffff", 26)),
		GYM.exit[0],
		2.45,
		front - 0.01,
		Math.PI,
	);

	return { gymArea: area };
}
