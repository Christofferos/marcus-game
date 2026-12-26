// A blue line carriage in the tunnel: seat bays, poles, doors and windows with the tunnel streaking past.
// When the train pulls in, the windows switch to Stadshagen's platform.
import * as THREE from "three";
import { basicMaterial, createSignTexture, lambertMaterial } from "../engine/rendering/textures.js";
import { createBox, createCylinder, createPlane, createRoomShell } from "../engine/rendering/primitives.js";
import { addSolidCollider, createArea } from "../engine/scenes/area.js";
import { stadshagenTexture, subwayFloorTexture, subwayWallTexture, tunnelTexture } from "../textures.js";

const LENGTH = 20;
const WIDTH = 2.9;
const HEIGHT = 2.35;

export const SUBWAY = {
	offsetX: 300,
	start: [-8.8, 0],
	exitDoor: [6, -0.75],
	doorsX: [-6, 0, 6],
	poles: [-8, -3, 3, 8],
};

export function createSubwayArea(scene) {
	const area = createArea(
		scene,
		"subway",
		SUBWAY.offsetX,
		{ x0: -9.5, x1: 9.5, z0: -0.95, z1: 0.95 },
		{ sky: 0x0d0f10, fogNear: 12, fogFar: 40, amb: 0.95, sun: 0.25, sunCol: 0xfff4d8, dist: 2.7, h: 1.7 },
	);
	const group = area.group;

	createRoomShell(group, {
		width: LENGTH,
		depth: WIDTH,
		height: HEIGHT,
		floorMat: lambertMaterial(0xffffff, subwayFloorTexture, 10, 2),
		ceilingMat: lambertMaterial(0xe6e8e4),
		wallTexture: subwayWallTexture,
	});

	// Light strip along the ceiling
	createBox(group, LENGTH - 1, 0.03, 0.3, new THREE.MeshBasicMaterial({ color: 0xfdfcf2 }), 0, HEIGHT - 0.02, 0);

	// Windows on both sides between the doors; their tunnel texture scrolls while the train runs
	const tunnelMaps = [];
	const stationMaps = [];
	const windowMats = [];
	const doorMat = lambertMaterial(0x2f6db8);
	const doorGlassMat = lambertMaterial(0x15191c);
	for (const side of [-1, 1]) {
		const z = side * (WIDTH / 2 - 0.01);
		const rotY = side > 0 ? Math.PI : 0;
		for (const [x0, x1] of [
			[-9.6, -6.8],
			[-5.2, -0.8],
			[0.8, 5.2],
			[6.8, 9.6],
		]) {
			const map = tunnelTexture.clone();
			map.repeat.set((x1 - x0) / 4, 1);
			map.needsUpdate = true;
			tunnelMaps.push(map);
			const stationMap = stadshagenTexture.clone();
			stationMap.repeat.set((x1 - x0) / 8, 1);
			stationMap.needsUpdate = true;
			stationMaps.push(stationMap);
			const windowMat = basicMaterial(map);
			windowMats.push(windowMat);
			createPlane(group, x1 - x0, 0.75, windowMat, (x0 + x1) / 2, 1.45, z, rotY);
		}
		for (const doorX of SUBWAY.doorsX) {
			createPlane(group, 1.5, 2.0, doorMat, doorX, 1.0, z * 0.995, rotY);
			createPlane(group, 0.5, 0.8, doorGlassMat, doorX - 0.36, 1.35, z * 0.99, rotY);
			createPlane(group, 0.5, 0.8, doorGlassMat, doorX + 0.36, 1.35, z * 0.99, rotY);
		}
		// Line map above the windows
		for (const x of [-3, 3]) {
			createPlane(
				group,
				3.4,
				0.28,
				basicMaterial(
					createSignTexture("T  BLÅ LINJEN · Fridhemsplan · Stadshagen · Hjulsta", 512, 42, "#f4f1e8", "#1f5fae", 22),
				),
				x,
				2.0,
				z * 0.99,
				rotY,
			);
		}
	}

	// Seat bays along both walls
	const seatMat = lambertMaterial(0x2b4f86);
	const seatFrameMat = lambertMaterial(0x8a8d90);
	for (const [x0, x1] of [
		[-9.5, -6.8],
		[-5.2, -0.8],
		[0.8, 5.2],
		[6.8, 9.5],
	]) {
		for (const side of [-1, 1]) {
			const z = side * 1.18;
			createBox(group, x1 - x0, 0.1, 0.5, seatMat, (x0 + x1) / 2, 0.45, z);
			createBox(group, x1 - x0, 0.5, 0.08, seatMat, (x0 + x1) / 2, 0.75, side * 1.42);
			createBox(group, x1 - x0, 0.4, 0.4, seatFrameMat, (x0 + x1) / 2, 0.2, z + side * 0.05);
		}
	}

	// Poles in the aisle and the grab rail
	const poleMat = lambertMaterial(0xe7bb00);
	for (const x of SUBWAY.poles) {
		createCylinder(group, 0.03, 0.03, HEIGHT, poleMat, x, HEIGHT / 2, 0, 8);
		addSolidCollider(area, x, 0, 0.08, 0.08);
	}
	for (const side of [-1, 1]) {
		createCylinder(group, 0.02, 0.02, LENGTH - 1, poleMat, 0, 2.05, side * 0.75, 6).rotation.z = Math.PI / 2;
	}

	let tunnelOffset = 0;
	function updateSubway(dt, speed) {
		tunnelOffset += dt * speed;
		[tunnelMaps, stationMaps].forEach((maps) =>
			maps.forEach((map, i) => {
				// Each side scrolls the way the walls pass it
				map.offset.x = i < 4 ? -tunnelOffset : tunnelOffset;
			}),
		);
	}

	// Windows show the tunnel while running, or the platform once the train pulls in.
	function showStation(atStation) {
		windowMats.forEach((mat, i) => {
			mat.map = atStation ? stationMaps[i] : tunnelMaps[i];
			mat.needsUpdate = true;
		});
	}

	return { subwayArea: area, updateSubway, showStation };
}
