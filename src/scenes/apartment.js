// Kristopher's living room on board game night: the table with the game laid out, a shelf of game boxes.
import * as THREE from "three";
import {
	basicMaterial,
	createCanvasTexture,
	lambertMaterial,
	rugTexture,
	woodTexture,
} from "../engine/rendering/textures.js";
import {
	createBox,
	createCylinder,
	createFloor,
	createPalmFronds,
	createPlane,
	createRoomShell,
	createRoundedBox,
} from "../engine/rendering/primitives.js";
import { addSolidCollider, createArea } from "../engine/scenes/area.js";
import { warmWallTexture } from "../textures.js";

// Where things are, in the room's own coordinates. Seats are [x, z, facing].
export const APARTMENT = {
	offsetX: 750,
	enter: [3.0, 2.6],
	table: [0, -0.6],
	seats: {
		marcus: [0, 0.38, Math.PI],
		kriss: [0, -1.58, 0],
		mikael: [-1.4, -0.6, Math.PI / 2],
		erik: [1.4, -0.6, -Math.PI / 2],
	},
	clock: [2.8, 2.0, -3.47],
};

// A generic dungeon map for the board on the table.
function drawBoard(ctx, w, h) {
	ctx.fillStyle = "#3a2a1e";
	ctx.fillRect(0, 0, w, h);
	ctx.fillStyle = "#7a6a52";
	ctx.fillRect(6, 6, w - 12, h - 12);
	const rooms = [
		[20, 20],
		[70, 20],
		[120, 30],
		[170, 18],
		[40, 70],
		[100, 80],
		[160, 72],
		[210, 60],
	];
	ctx.strokeStyle = "#e9dcc0";
	ctx.lineWidth = 4;
	ctx.beginPath();
	rooms.forEach(([x, y], i) => {
		if (i) ctx.lineTo(x + 14, y + 14);
		else ctx.moveTo(x + 14, y + 14);
	});
	ctx.stroke();
	rooms.forEach(([x, y], i) => {
		ctx.fillStyle = i === rooms.length - 1 ? "#a3342b" : "#c9b48a";
		ctx.fillRect(x, y, 28, 28);
		ctx.strokeStyle = "#2a1e16";
		ctx.lineWidth = 2;
		ctx.strokeRect(x, y, 28, 28);
	});
}

export function createApartmentArea(scene) {
	const area = createArea(
		scene,
		"apartment",
		APARTMENT.offsetX,
		{ x0: -4.1, x1: 4.1, z0: -3.1, z1: 3.1 },
		{ sky: 0x1c1a22, fogNear: 10, fogFar: 40, amb: 0.6, sun: 0.45, sunCol: 0xffd9a0, dist: 2.6, h: 1.95 },
	);
	const group = area.group;

	createRoomShell(group, {
		width: 9,
		depth: 7,
		height: 2.7,
		floorMat: lambertMaterial(0xffffff, woodTexture, 5, 4),
		ceilingMat: lambertMaterial(0xe9e3d3),
		wallTexture: warmWallTexture,
	});
	createFloor(group, 3.6, 2.8, lambertMaterial(0xffffff, rugTexture), 0, 0.012, -0.6);

	// Table with the board, pawns, card piles and snacks
	const [tableX, tableZ] = APARTMENT.table;
	const wood = lambertMaterial(0xffffff, woodTexture);
	createBox(group, 2.0, 0.07, 1.3, wood, tableX, 0.76, tableZ);
	for (const dx of [-0.9, 0.9]) {
		for (const dz of [-0.55, 0.55]) createBox(group, 0.06, 0.76, 0.06, wood, tableX + dx, 0.38, tableZ + dz);
	}
	addSolidCollider(area, tableX, tableZ, 2.1, 1.4);

	const boardTexture = createCanvasTexture(256, 128, drawBoard);
	boardTexture.wrapS = boardTexture.wrapT = THREE.ClampToEdgeWrapping;
	createPlane(group, 1.3, 0.65, basicMaterial(boardTexture), tableX, 0.8, tableZ, 0, -Math.PI / 2);
	[0x3fa0ff, 0xe8557a, 0x3f6b3a, 0xffeb57].forEach((color, i) => {
		createCylinder(group, 0.025, 0.03, 0.07, lambertMaterial(color), tableX - 0.5 + i * 0.07, 0.835, tableZ - 0.2, 8);
	});
	for (const [dx, dz, color] of [
		[-0.82, -0.3, 0xa3342b],
		[0.8, 0.3, 0x2f4f6b],
		[0.75, -0.35, 0xe9e2cf],
	]) {
		createBox(group, 0.18, 0.04, 0.26, lambertMaterial(color), tableX + dx, 0.82, tableZ + dz);
	}
	createCylinder(group, 0.16, 0.1, 0.08, lambertMaterial(0xf4f1e8), tableX + 0.55, 0.84, tableZ + 0.42, 14);
	createCylinder(group, 0.13, 0.13, 0.02, lambertMaterial(0xd9a441), tableX + 0.55, 0.88, tableZ + 0.42, 14);

	// Chairs around the table
	const chairMat = lambertMaterial(0x4a4038);
	for (const [x, z, facing] of Object.values(APARTMENT.seats)) {
		const chair = new THREE.Group();
		chair.position.set(x, 0, z);
		chair.rotation.y = facing;
		group.add(chair);
		createBox(chair, 0.46, 0.05, 0.44, chairMat, 0, 0.45, 0.02);
		createBox(chair, 0.46, 0.5, 0.05, chairMat, 0, 0.72, -0.2);
		for (const dx of [-0.2, 0.2]) {
			for (const dz of [-0.18, 0.2]) createBox(chair, 0.04, 0.45, 0.04, chairMat, dx, 0.22, dz);
		}
	}

	// Pendant lamp over the table
	createCylinder(group, 0.005, 0.005, 0.9, lambertMaterial(0x222222), tableX, 2.25, tableZ, 4);
	createCylinder(group, 0.12, 0.32, 0.25, new THREE.MeshBasicMaterial({ color: 0xffe2a6 }), tableX, 1.75, tableZ, 20);
	const lamp = new THREE.PointLight(0xffd59a, 6, 5, 2);
	lamp.position.set(tableX, 1.6, tableZ);
	group.add(lamp);

	// Shelf of board game boxes, sofa, plant, window and the wall clock
	createBox(group, 2.2, 1.9, 0.4, wood, -2.6, 0.95, -3.25);
	addSolidCollider(area, -2.6, -3.25, 2.3, 0.5);
	const boxColors = [0xa3342b, 0x2f4f6b, 0xd9b44a, 0x3f6b3a, 0x6a5a7a, 0xe9e2cf, 0x8a5f3a];
	for (let row = 0; row < 4; row++) {
		for (let col = 0; col < 4; col++) {
			const color = boxColors[(row * 3 + col) % boxColors.length];
			createBox(
				group,
				0.45,
				0.12 + (col % 2) * 0.05,
				0.3,
				lambertMaterial(color),
				-3.3 + col * 0.48,
				0.2 + row * 0.45,
				-3.04,
			);
		}
	}
	createRoundedBox(group, 0.95, 0.5, 2.4, 0.1, lambertMaterial(0x587563), 3.6, 0.3, -1.2);
	createRoundedBox(group, 0.25, 0.6, 2.4, 0.1, lambertMaterial(0x4f6b5a), 3.95, 0.7, -1.2);
	addSolidCollider(area, 3.6, -1.2, 1.1, 2.5);
	createCylinder(group, 0.2, 0.15, 0.35, lambertMaterial(0xc9c2b0), -3.7, 0.175, 2.6, 8);
	createPalmFronds(group, -3.7, 0.35, 2.6, 9, 0.9, 0.3);

	const windowTex = createCanvasTexture(64, 48, (ctx, w, h) => {
		ctx.fillStyle = "#f1eee4";
		ctx.fillRect(0, 0, w, h);
		const sky = ctx.createLinearGradient(0, 0, 0, h);
		sky.addColorStop(0, "#1b1440");
		sky.addColorStop(1, "#6a3a70");
		ctx.fillStyle = sky;
		ctx.fillRect(3, 3, w - 6, h - 6);
		ctx.fillStyle = "#f3d27a";
		for (let i = 0; i < 9; i++) ctx.fillRect(6 + ((i * 11) % 50), 26 + ((i * 7) % 14), 2, 3);
		ctx.fillStyle = "#f1eee4";
		ctx.fillRect(w / 2 - 1, 3, 2, h - 6);
	});
	createPlane(group, 1.6, 1.2, basicMaterial(windowTex), 0.6, 1.6, -3.48);

	let clockCtx;
	const clockTexture = createCanvasTexture(128, 56, (ctx) => {
		clockCtx = ctx;
	});
	clockTexture.wrapS = clockTexture.wrapT = THREE.ClampToEdgeWrapping;
	const [clockX, clockY, clockZ] = APARTMENT.clock;
	createPlane(group, 0.5, 0.22, basicMaterial(clockTexture), clockX, clockY, clockZ);
	createPlane(group, 1.0, 2.1, lambertMaterial(0xe9e3d3), APARTMENT.enter[0], 1.05, 3.49, Math.PI);

	function drawWallClock(text) {
		clockCtx.fillStyle = "#050607";
		clockCtx.fillRect(0, 0, 128, 56);
		clockCtx.fillStyle = "#7dff8c";
		clockCtx.font = "bold 40px ui-monospace, monospace";
		clockCtx.textAlign = "center";
		clockCtx.textBaseline = "middle";
		clockCtx.fillText(text, 64, 30);
		clockTexture.needsUpdate = true;
	}
	drawWallClock("19:00");

	return { apartmentArea: area, drawWallClock };
}
