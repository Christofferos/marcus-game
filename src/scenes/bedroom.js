// Marcus's room: gaming desk with the monitor and desk clock, the bed, a window that is night or morning.
import * as THREE from "three";
import {
	basicMaterial,
	createCanvasTexture,
	createSignTexture,
	lambertMaterial,
	rugTexture,
	woodTexture,
} from "../engine/rendering/textures.js";
import {
	createBox,
	createCylinder,
	createFloor,
	createPlane,
	createRoomShell,
	createRoundedBox,
} from "../engine/rendering/primitives.js";
import { addSolidCollider, createArea } from "../engine/scenes/area.js";
import { bedroomWallTexture } from "../textures.js";

const NIGHT = { sky: 0x0b0d1a, fogNear: 8, fogFar: 30, amb: 0.3, ambCol: 0x9aa8ff, sun: 0.16, sunCol: 0x6a7cff };
const MORNING = { sky: 0xbfd8e6, fogNear: 8, fogFar: 30, amb: 0.82, ambCol: 0xffffff, sun: 0.55, sunCol: 0xffe2b0 };

// Where things are, in the room's own coordinates.
export const BEDROOM = {
	chair: [-1.2, -1.3],
	clock: [-0.5, 0.86, -2.12],
	bedFoot: [1.95, 0.5],
	door: [-1.75, 1.75],
};

function drawWindow(ctx, w, h, isNight) {
	ctx.fillStyle = "#f1eee4";
	ctx.fillRect(0, 0, w, h);
	const sky = ctx.createLinearGradient(0, 0, 0, h);
	if (isNight) {
		sky.addColorStop(0, "#070a1c");
		sky.addColorStop(1, "#1b2350");
	} else {
		sky.addColorStop(0, "#8fc6ec");
		sky.addColorStop(1, "#fbe3b4");
	}
	ctx.fillStyle = sky;
	ctx.fillRect(3, 3, w - 6, h - 6);
	ctx.fillStyle = isNight ? "#0c0f22" : "#7c8a96";
	ctx.fillRect(3, 32, w - 6, 13);
	ctx.fillRect(8, 24, 14, 9);
	ctx.fillRect(38, 27, 18, 6);
	ctx.fillStyle = isNight ? "#f3d27a" : "#c9d6e0";
	for (let i = 0; i < 7; i++) {
		ctx.fillRect(7 + ((i * 13) % 50), 34 + ((i * 5) % 8), 2, 2);
	}
	if (isNight) {
		ctx.fillStyle = "#f4f1e8";
		ctx.beginPath();
		ctx.arc(46, 12, 4, 0, 7);
		ctx.fill();
	}
	ctx.fillStyle = "#f1eee4";
	ctx.fillRect(w / 2 - 1, 3, 2, h - 6);
}

export function createBedroomArea(scene) {
	const area = createArea(
		scene,
		"bedroom",
		0,
		{ x0: -2.6, x1: 2.6, z0: -2.1, z1: 2.1 },
		Object.assign({ dist: 2.3, h: 1.8 }, NIGHT),
	);
	const group = area.group;

	createRoomShell(group, {
		width: 6,
		depth: 5,
		height: 2.6,
		floorMat: lambertMaterial(0xffffff, woodTexture, 4, 3),
		ceilingMat: lambertMaterial(0xd9d6cc),
		wallTexture: bedroomWallTexture,
	});
	createFloor(group, 2.4, 1.8, lambertMaterial(0xffffff, rugTexture), -0.4, 0.012, 0.3);

	// Gaming desk, monitor, keyboard and the desk clock
	const deskMat = lambertMaterial(0x24272c);
	createBox(group, 1.7, 0.06, 0.75, deskMat, -1.2, 0.76, -2.1);
	for (const dx of [-0.78, 0.78]) createBox(group, 0.06, 0.76, 0.7, deskMat, -1.2 + dx, 0.38, -2.1);
	addSolidCollider(area, -1.2, -2.1, 1.8, 0.85);

	createBox(group, 0.06, 0.3, 0.06, deskMat, -1.2, 0.95, -2.3);
	createRoundedBox(group, 1.0, 0.58, 0.05, 0.02, lambertMaterial(0x111214), -1.2, 1.28, -2.32);
	let monitorCtx;
	const monitorTexture = createCanvasTexture(256, 144, (ctx) => {
		monitorCtx = ctx;
	});
	monitorTexture.wrapS = monitorTexture.wrapT = THREE.ClampToEdgeWrapping;
	createPlane(group, 0.94, 0.52, basicMaterial(monitorTexture), -1.2, 1.28, -2.29);
	createRoundedBox(group, 0.5, 0.025, 0.16, 0.01, lambertMaterial(0x1a1b1e), -1.25, 0.8, -1.92);
	createRoundedBox(group, 0.07, 0.03, 0.11, 0.015, lambertMaterial(0x1a1b1e), -0.82, 0.8, -1.92);
	createCylinder(group, 0.05, 0.045, 0.12, lambertMaterial(0xd9b44a), -1.75, 0.85, -1.95, 10);

	const [clockX, clockY, clockZ] = BEDROOM.clock;
	createRoundedBox(group, 0.26, 0.12, 0.08, 0.02, lambertMaterial(0x15171a), clockX, clockY, clockZ);
	let clockCtx;
	const clockTexture = createCanvasTexture(128, 56, (ctx) => {
		clockCtx = ctx;
	});
	clockTexture.wrapS = clockTexture.wrapT = THREE.ClampToEdgeWrapping;
	createPlane(group, 0.22, 0.09, basicMaterial(clockTexture), clockX, clockY, clockZ + 0.042);

	const monitorGlow = new THREE.PointLight(0x7fb2ff, 5, 4.5, 2);
	monitorGlow.position.set(-1.2, 1.3, -1.8);
	group.add(monitorGlow);

	// Gaming chair
	const [chairX, chairZ] = BEDROOM.chair;
	const chairMat = lambertMaterial(0x8a1f2a);
	createRoundedBox(group, 0.55, 0.1, 0.52, 0.04, chairMat, chairX, 0.48, chairZ + 0.05);
	createRoundedBox(group, 0.52, 0.8, 0.1, 0.05, chairMat, chairX, 0.95, chairZ + 0.34);
	createCylinder(group, 0.04, 0.04, 0.4, lambertMaterial(0x222222), chairX, 0.24, chairZ + 0.05, 6);
	createCylinder(group, 0.3, 0.3, 0.04, lambertMaterial(0x222222), chairX, 0.04, chairZ + 0.05, 10);

	// Bed with pillow and blanket; a raised blanket covers Marcus when he sleeps
	createBox(group, 1.1, 0.32, 2.1, lambertMaterial(0xffffff, woodTexture), 1.95, 0.16, -0.95);
	createBox(group, 1.02, 0.16, 2.0, lambertMaterial(0xf4f1e8), 1.95, 0.4, -0.95);
	createRoundedBox(group, 0.6, 0.12, 0.34, 0.05, lambertMaterial(0xffffff), 1.95, 0.53, -1.72);
	createBox(group, 1.06, 0.05, 1.3, lambertMaterial(0x35506b), 1.95, 0.5, -0.55);
	const sleepBlanket = createRoundedBox(group, 1.04, 0.16, 1.45, 0.06, lambertMaterial(0x35506b), 1.95, 0.6, -0.6);
	sleepBlanket.visible = false;
	createBox(group, 1.1, 0.7, 0.08, lambertMaterial(0xffffff, woodTexture), 1.95, 0.35, -2.0);
	addSolidCollider(area, 1.95, -0.95, 1.2, 2.2);

	// Window that shows night or morning
	const windowTextures = [true, false].map((isNight) =>
		createCanvasTexture(64, 48, (ctx, w, h) => drawWindow(ctx, w, h, isNight)),
	);
	const windowMaterial = basicMaterial(windowTextures[0]);
	createPlane(group, 1.5, 1.1, windowMaterial, -2.98, 1.6, -0.2, Math.PI / 2);

	// Poster, shelf with figures, laundry pile and the door
	createPlane(
		group,
		0.75,
		1.0,
		basicMaterial(createSignTexture("GG", 96, 128, "#2a1840", "#ffeb57", 54, "NO RE")),
		2.98,
		1.6,
		0.9,
		-Math.PI / 2,
	);
	createBox(group, 0.9, 0.04, 0.25, lambertMaterial(0xffffff, woodTexture), 0.4, 1.6, -2.36);
	[0x2fb5aa, 0xd9b44a, 0xa3342b].forEach((color, i) =>
		createCylinder(group, 0.04, 0.05, 0.16, lambertMaterial(color), 0.15 + i * 0.25, 1.7, -2.36, 8),
	);
	createRoundedBox(group, 0.6, 0.22, 0.5, 0.1, lambertMaterial(0x6a5a7a), 0.6, 0.11, 1.5).rotation.y = 0.4;
	createPlane(group, 0.95, 2.05, lambertMaterial(0xe9e3d3), BEDROOM.door[0], 1.03, 2.49, Math.PI);

	function drawDeskClock(text) {
		clockCtx.fillStyle = "#050607";
		clockCtx.fillRect(0, 0, 128, 56);
		clockCtx.fillStyle = "#ff3b2f";
		clockCtx.shadowColor = "#ff3b2f";
		clockCtx.shadowBlur = 8;
		clockCtx.font = "bold 40px ui-monospace, monospace";
		clockCtx.textAlign = "center";
		clockCtx.textBaseline = "middle";
		clockCtx.fillText(text, 64, 30);
		clockCtx.shadowBlur = 0;
		clockTexture.needsUpdate = true;
	}

	// A still frame of the game for the 3D monitor: "lane" while playing, "victory" after, "off" in the morning.
	function drawMonitor(mode) {
		const ctx = monitorCtx;
		if (mode === "off") {
			ctx.fillStyle = "#050607";
			ctx.fillRect(0, 0, 256, 144);
			monitorTexture.needsUpdate = true;
			return;
		}
		ctx.fillStyle = "#1f3a2a";
		ctx.fillRect(0, 0, 256, 144);
		ctx.fillStyle = "#6b5a3a";
		ctx.beginPath();
		ctx.moveTo(0, 120);
		ctx.lineTo(0, 144);
		ctx.lineTo(40, 144);
		ctx.lineTo(256, 30);
		ctx.lineTo(256, 0);
		ctx.lineTo(220, 0);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = "#3fa0ff";
		ctx.beginPath();
		ctx.arc(22, 124, 12, 0, 7);
		ctx.fill();
		ctx.fillStyle = "#ff4f4f";
		ctx.beginPath();
		ctx.arc(234, 20, 12, 0, 7);
		ctx.fill();
		if (mode === "victory") {
			ctx.fillStyle = "rgba(3,7,23,.6)";
			ctx.fillRect(0, 0, 256, 144);
			ctx.fillStyle = "#ffeb57";
			ctx.font = "bold 40px Georgia, serif";
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText("SEGER", 128, 72);
		}
		monitorTexture.needsUpdate = true;
	}

	function setTimeOfDay(isNight) {
		Object.assign(area, isNight ? NIGHT : MORNING);
		windowMaterial.map = windowTextures[isNight ? 0 : 1];
		monitorGlow.visible = isNight;
	}

	drawDeskClock("00:41");
	drawMonitor("lane");
	return { bedroomArea: area, drawDeskClock, drawMonitor, setTimeOfDay, sleepBlanket };
}
