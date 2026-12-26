// The maths classroom: whiteboard, Marcus's desk, two rows of pupils' desks and the bin by the door.
import * as THREE from "three";
import {
	basicMaterial,
	ceilingTexture,
	createCanvasTexture,
	createWindowTexture,
	lambertMaterial,
	linoleumTexture,
	woodTexture,
} from "../engine/rendering/textures.js";
import { createBox, createCylinder, createPlane, createRoomShell } from "../engine/rendering/primitives.js";
import { addSolidCollider, createArea } from "../engine/scenes/area.js";
import { schoolWallTexture } from "../textures.js";

// Where things are, in the room's own coordinates.
export const CLASSROOM = {
	offsetX: 150,
	board: [0, -4.1],
	teacherDesk: [-2.8, -3.35],
	deskSpot: [-2.8, -2.6],
	bin: [5.0, 2.7],
	door: [5.55, 3.7],
	enter: [4.8, 3.6],
	// Pupils sit at these spots, facing the board.
	seats: [-3.3, -1.1, 1.1, 3.3].flatMap((x) => [
		[x, -0.4],
		[x, 2.0],
	]),
};

export function createClassroomArea(scene) {
	const area = createArea(
		scene,
		"classroom",
		CLASSROOM.offsetX,
		{ x0: -5.6, x1: 5.6, z0: -4.5, z1: 4.5 },
		{ sky: 0xb9c6c9, fogNear: 14, fogFar: 50, amb: 0.85, sun: 0.45, sunCol: 0xfff0d0, dist: 3.2, h: 2.1 },
	);
	const group = area.group;

	createRoomShell(group, {
		width: 12,
		depth: 10,
		height: 3,
		floorMat: lambertMaterial(0xffffff, linoleumTexture, 6, 5),
		ceilingMat: lambertMaterial(0xffffff, ceilingTexture, 6, 5),
		wallTexture: schoolWallTexture,
	});

	// Whiteboard, redrawn as the lesson goes
	createBox(group, 4.3, 1.5, 0.05, lambertMaterial(0x9aa0a6), 0, 1.65, -4.97);
	let boardCtx;
	const boardTexture = createCanvasTexture(512, 176, (ctx) => {
		boardCtx = ctx;
	});
	boardTexture.wrapS = boardTexture.wrapT = THREE.ClampToEdgeWrapping;
	createPlane(group, 4.15, 1.4, basicMaterial(boardTexture), 0, 1.65, -4.94);

	// Marcus's desk, with the homework pile that grows as the pupils leave
	const wood = lambertMaterial(0xffffff, woodTexture);
	const [deskX, deskZ] = CLASSROOM.teacherDesk;
	createBox(group, 1.7, 0.06, 0.8, wood, deskX, 0.78, deskZ);
	createBox(group, 1.66, 0.7, 0.05, wood, deskX, 0.42, deskZ - 0.35);
	for (const dx of [-0.8, 0.8]) createBox(group, 0.05, 0.76, 0.76, wood, deskX + dx, 0.38, deskZ);
	addSolidCollider(area, deskX, deskZ, 1.8, 0.9);
	createCylinder(group, 0.045, 0.04, 0.11, lambertMaterial(0xf3efe2), deskX + 0.6, 0.86, deskZ - 0.1, 8);
	const paperMat = lambertMaterial(0xf8f6ef);
	const homeworkPile = CLASSROOM.seats.map((_, i) => {
		const sheet = createBox(group, 0.3, 0.012, 0.4, paperMat, deskX - 0.3, 0.82 + i * 0.014, deskZ + 0.05);
		sheet.rotation.y = (i % 3) * 0.12 - 0.1;
		sheet.visible = false;
		return sheet;
	});

	// Pupils' desks and chairs
	const deskTopMat = lambertMaterial(0xd9c49a);
	const metalMat = lambertMaterial(0x3a3d42);
	const chairMat = lambertMaterial(0x2f4f6b);
	for (const [x, z] of CLASSROOM.seats) {
		createBox(group, 0.95, 0.05, 0.6, deskTopMat, x, 0.72, z - 0.62);
		for (const dx of [-0.42, 0.42]) createBox(group, 0.04, 0.72, 0.5, metalMat, x + dx, 0.36, z - 0.62);
		addSolidCollider(area, x, z - 0.62, 1.0, 0.65);
		createBox(group, 0.42, 0.04, 0.4, chairMat, x, 0.45, z + 0.02);
		createBox(group, 0.42, 0.4, 0.04, chairMat, x, 0.68, z + 0.24);
		createPlane(group, 0.2, 0.28, paperMat, x - 0.15, 0.751, z - 0.6, 0, -Math.PI / 2).rotation.z = 0.2;
	}

	// The bin by the door, filled with cans and bottles for the deposit
	const [binX, binZ] = CLASSROOM.bin;
	createCylinder(group, 0.26, 0.22, 0.62, lambertMaterial(0x3b4a3a), binX, 0.31, binZ, 14);
	addSolidCollider(area, binX, binZ, 0.55, 0.55);
	const canColors = [0xc0392b, 0x2fb5aa, 0xd9b44a, 0xc9ccd0, 0x2f4f6b, 0x8a1f2a, 0x3f6b3a, 0xe7bb00];
	const binItems = canColors.map((color, i) => {
		const angle = i * 2.4;
		const can = createCylinder(
			group,
			0.035,
			0.035,
			0.12,
			lambertMaterial(color),
			binX + Math.cos(angle) * 0.12,
			0.6 + (i % 3) * 0.04,
			binZ + Math.sin(angle) * 0.12,
			10,
		);
		can.rotation.set(0.5 + (i % 2) * 0.6, angle, 0.3);
		can.visible = false;
		return can;
	});
	for (const [i, color] of [0x9fd3c7, 0xc9e3f0].entries()) {
		const bottle = createCylinder(
			group,
			0.045,
			0.05,
			0.3,
			new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.85 }),
			binX - 0.06 + i * 0.12,
			0.72,
			binZ - 0.04,
			10,
		);
		bottle.rotation.z = i ? -0.35 : 0.3;
		binItems.push(bottle);
	}

	// Windows, the door, a wall clock and a periodic table nobody reads
	for (const z of [-2.5, 0.5, 3.0]) {
		createPlane(group, 1.4, 1.5, basicMaterial(createWindowTexture(true)), -5.98, 1.7, z, Math.PI / 2);
	}
	createPlane(group, 1.0, 2.1, lambertMaterial(0x7a5a3a), 5.98, 1.05, CLASSROOM.door[1], -Math.PI / 2);
	createCylinder(group, 0.25, 0.25, 0.04, lambertMaterial(0xf4f1e8), 3.2, 2.45, -4.97, 20).rotation.x = Math.PI / 2;
	const tableTex = createCanvasTexture(96, 56, (ctx) => {
		ctx.fillStyle = "#f4f1e8";
		ctx.fillRect(0, 0, 96, 56);
		const colors = ["#e8557a", "#ffd08a", "#9fdde3", "#b9e0a5"];
		for (let r = 0; r < 6; r++) {
			for (let c = 0; c < 16; c++) {
				if (r < 2 && c > 1 && c < 13) continue;
				ctx.fillStyle = colors[(r + c) % 4];
				ctx.fillRect(4 + c * 5.6, 6 + r * 7.5, 5, 6.5);
			}
		}
	});
	createPlane(group, 1.8, 1.05, basicMaterial(tableTex), -3.5, 1.9, -4.97);

	function drawBoard(lines) {
		const ctx = boardCtx;
		ctx.fillStyle = "#f7f8f5";
		ctx.fillRect(0, 0, 512, 176);
		ctx.textAlign = "left";
		ctx.textBaseline = "top";
		lines.forEach(([text, color], i) => {
			ctx.fillStyle = color || "#1d3f8a";
			ctx.font =
				i === 0 ? "bold 30px 'Comic Sans MS', 'Chalkboard SE', sans-serif" : "28px 'Comic Sans MS', sans-serif";
			ctx.fillText(text, 24, 16 + i * 46);
		});
		boardTexture.needsUpdate = true;
	}

	drawBoard([["Matte 2c", "#1d3f8a"]]);
	return { classroomArea: area, drawBoard, homeworkPile, binItems, binCans: binItems.slice(0, canColors.length) };
}
