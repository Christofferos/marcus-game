// The locker room: lockers along two walls, benches, sinks and the clothes Marcus has to find.
import { basicMaterial, createSignTexture, lambertMaterial } from "../engine/rendering/textures.js";
import {
	createBox,
	createCylinder,
	createPlane,
	createRoomShell,
	createRoundedBox,
} from "../engine/rendering/primitives.js";
import { addSolidCollider, createArea } from "../engine/scenes/area.js";
import { lockerTexture, tileTexture } from "../textures.js";

// Where things are, in the room's own coordinates.
export const LOCKER = {
	offsetX: 600,
	start: [4.2, 2.6],
	shirt: [-2.2, 1.55],
	pensioner: [2.0, -1.0],
	shoes: [-4.9, -2.9],
	door: [-4.6, 3.4],
	mirror: [5.0, -1.5],
};

export function createLockerRoomArea(scene) {
	const area = createArea(
		scene,
		"locker",
		LOCKER.offsetX,
		{ x0: -5.6, x1: 5.6, z0: -3.6, z1: 3.6 },
		{ sky: 0x9eb0b6, fogNear: 12, fogFar: 40, amb: 0.9, sun: 0.4, sunCol: 0xeef8ff, dist: 2.8, h: 2.0 },
	);
	const group = area.group;

	createRoomShell(group, {
		width: 12,
		depth: 8,
		height: 2.7,
		floorMat: lambertMaterial(0xffffff, tileTexture, 12, 8),
		ceilingMat: lambertMaterial(0xe9eef0),
		wallTexture: tileTexture,
	});

	// Lockers along the back wall and the left wall
	createBox(group, 10, 1.95, 0.5, lambertMaterial(0xffffff, lockerTexture, 16, 1), 0.2, 0.98, -3.75);
	addSolidCollider(area, 0.2, -3.75, 10, 0.5);
	createBox(group, 0.5, 1.95, 4.2, lambertMaterial(0xffffff, lockerTexture, 7, 1), -5.75, 0.98, -0.4);
	addSolidCollider(area, -5.75, -0.4, 0.5, 4.2);
	createPlane(
		group,
		0.32,
		0.16,
		basicMaterial(createSignTexture("47", 64, 32, "#f4f1e8", "#15171a", 22)),
		-4.9,
		1.7,
		-3.49,
	);

	// Benches down the middle
	const benchMat = lambertMaterial(0xc9a26a);
	for (const z of [-1.0, 1.55]) {
		createRoundedBox(group, 5.2, 0.08, 0.42, 0.03, benchMat, 0, 0.45, z);
		for (const dx of [-2.3, 2.3]) createBox(group, 0.08, 0.42, 0.36, lambertMaterial(0x8a8d90), dx, 0.21, z);
		addSolidCollider(area, 0, z, 5.2, 0.5);
	}

	// Sinks and mirror on the right wall, shower sign
	createPlane(group, 2.6, 1.0, lambertMaterial(0xb4c6cc), 5.97, 1.6, LOCKER.mirror[1], -Math.PI / 2);
	for (const z of [-2.3, -0.7]) {
		createBox(group, 0.5, 0.15, 0.6, lambertMaterial(0xf4f1e8), 5.7, 0.85, z);
		addSolidCollider(area, 5.7, z, 0.6, 0.7);
	}
	createPlane(
		group,
		1.4,
		0.4,
		basicMaterial(createSignTexture("DUSCH →", 192, 56, "#2f4f6b", "#f4f1e8", 30)),
		5.97,
		2.2,
		2.2,
		-Math.PI / 2,
	);
	createPlane(group, 1.0, 2.1, lambertMaterial(0x6a6d72), LOCKER.door[0], 1.05, 3.99, Math.PI);

	// Marcus's clothes: shirt on a bench, trousers under the pensioner, shoes by locker 47
	const shirt = createRoundedBox(group, 0.4, 0.06, 0.32, 0.02, lambertMaterial(0x2f6b8a), LOCKER.shirt[0], 0.52, 1.55);
	const pants = createRoundedBox(
		group,
		0.45,
		0.05,
		0.3,
		0.02,
		lambertMaterial(0x23262c),
		LOCKER.pensioner[0],
		0.5,
		-1.0,
	);
	const shoeMat = lambertMaterial(0xf4f1e8);
	const shoes = [-0.1, 0.1].map((dx) =>
		createRoundedBox(group, 0.11, 0.09, 0.27, 0.04, shoeMat, LOCKER.shoes[0] + dx, 0.05, LOCKER.shoes[1]),
	);
	createCylinder(group, 0.18, 0.16, 0.4, lambertMaterial(0x3b4a3a), 3.4, 0.2, 3.3, 12);

	return { lockerArea: area, clothes: { shirt: [shirt], pants: [pants], shoes } };
}
