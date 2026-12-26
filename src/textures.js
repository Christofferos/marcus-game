// Surfaces for Marcus's day that the bank game doesn't have. Built like ./engine/rendering/textures.js.
import { createCanvasTexture, drawSpeckle } from "./engine/rendering/textures.js";

export const bedroomWallTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#5d6b86", 0.06, 300);
});

export const schoolWallTexture = createCanvasTexture(64, 128, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#e9dfb8", 0.06, 400);
	ctx.fillStyle = "#4f7a6a";
	ctx.fillRect(0, 92, 64, 36);
	ctx.fillStyle = "rgba(0,0,0,.25)";
	ctx.fillRect(0, 90, 64, 2);
});

export const subwayWallTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#c9cfd6", 0.05, 200);
	ctx.fillStyle = "#1f5fae";
	ctx.fillRect(0, 50, 64, 6);
});

export const subwayFloorTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#5a5c5e", 0.2, 900);
});

// Dark tunnel wall with lamps that streak past when the texture scrolls.
export const tunnelTexture = createCanvasTexture(256, 64, (ctx, w, h) => {
	ctx.fillStyle = "#101214";
	ctx.fillRect(0, 0, w, h);
	ctx.fillStyle = "#1c1f22";
	ctx.fillRect(0, 36, w, 10);
	for (let x = 20; x < w; x += 128) {
		const glow = ctx.createRadialGradient(x, 20, 1, x, 20, 22);
		glow.addColorStop(0, "rgba(255,226,150,1)");
		glow.addColorStop(1, "rgba(255,226,150,0)");
		ctx.fillStyle = glow;
		ctx.fillRect(x - 40, 0, 80, 44);
	}
	ctx.strokeStyle = "#2a2d30";
	ctx.lineWidth = 2;
	for (let y = 52; y < h; y += 6) {
		ctx.beginPath();
		ctx.moveTo(0, y);
		ctx.lineTo(w, y);
		ctx.stroke();
	}
});

export const rubberFloorTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#2c2e31", 0.18, 900);
	ctx.strokeStyle = "rgba(0,0,0,.4)";
	ctx.strokeRect(0.5, 0.5, 63, 63);
});

// Big-chain gym: dark concrete walls with a navy band at waist height.
export const gymWallTexture = createCanvasTexture(64, 128, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#2a2d31", 0.07, 400);
	ctx.fillStyle = "#14294d";
	ctx.fillRect(0, 74, 64, 54);
	ctx.fillStyle = "rgba(255,255,255,.85)";
	ctx.fillRect(0, 72, 64, 2);
});

// Artificial turf for the sled lane, with a white line along each edge.
export const turfTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#2f7d3a", 0.22, 1200);
	ctx.fillStyle = "rgba(255,255,255,.85)";
	ctx.fillRect(0, 0, 3, h);
	ctx.fillRect(w - 3, 0, 3, h);
});

// The cycling studio seen through its glass wall: purple light and rows of bikes.
export const studioTexture = createCanvasTexture(256, 128, (ctx, w, h) => {
	const glow = ctx.createLinearGradient(0, 0, 0, h);
	glow.addColorStop(0, "#2a0f4a");
	glow.addColorStop(1, "#7a2fd0");
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, w, h);
	ctx.strokeStyle = "rgba(10,6,20,.9)";
	ctx.lineWidth = 4;
	for (let row = 0; row < 2; row++) {
		for (let x = 18 + row * 20; x < w; x += 44) {
			const y = 70 + row * 26;
			ctx.beginPath();
			ctx.arc(x, y + 18, 9, 0, 7);
			ctx.moveTo(x, y + 18);
			ctx.lineTo(x + 10, y - 6);
			ctx.lineTo(x + 22, y - 6);
			ctx.moveTo(x + 10, y - 6);
			ctx.lineTo(x + 4, y - 14);
			ctx.stroke();
		}
	}
	ctx.fillStyle = "rgba(255,255,255,.12)";
	ctx.fillRect(0, 0, w, 10);
});

// Stadshagen platform on the blue line, seen from the train: painted bedrock above,
// sports paintings on metal panels along the wall and the blue station sign.
export const stadshagenTexture = createCanvasTexture(512, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#5b6f86", 0.25, 1600);
	ctx.fillStyle = "#c9c4b4";
	ctx.fillRect(0, 50, w, 14);
	const panels = ["#e9e4d4", "#d8e6ee", "#efe2c8", "#e2ecdc"];
	for (let i = 0; i < 6; i++) {
		const x = 8 + i * 84;
		ctx.fillStyle = panels[i % panels.length];
		ctx.fillRect(x, 16, 70, 32);
		ctx.strokeStyle = "rgba(0,0,0,.12)";
		for (let ridge = x + 4; ridge < x + 70; ridge += 5) {
			ctx.beginPath();
			ctx.moveTo(ridge, 16);
			ctx.lineTo(ridge, 48);
			ctx.stroke();
		}
		// A little athlete per panel: runners and footballers at one end, skiers at the other.
		const cx = x + 35;
		ctx.strokeStyle = ["#c0392b", "#1f5fae", "#2f7d3a"][i % 3];
		ctx.lineWidth = 3;
		ctx.beginPath();
		ctx.arc(cx, 23, 3.5, 0, 7);
		ctx.moveTo(cx, 27);
		ctx.lineTo(cx - 2, 37);
		ctx.lineTo(cx - 8, 45);
		ctx.moveTo(cx - 2, 37);
		ctx.lineTo(cx + 6, 44);
		ctx.moveTo(cx - 8, 30);
		ctx.lineTo(cx + 8, 29);
		ctx.stroke();
		if (i < 3) {
			ctx.fillStyle = "#222";
			ctx.beginPath();
			ctx.arc(cx + 12, 44, 3, 0, 7);
			ctx.fill();
		} else {
			ctx.strokeStyle = "#444";
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.moveTo(cx - 16, 47);
			ctx.lineTo(cx + 14, 44);
			ctx.stroke();
		}
	}
	ctx.fillStyle = "#1f5fae";
	ctx.fillRect(196, 2, 120, 13);
	ctx.fillStyle = "#fff";
	ctx.font = "bold 11px Arial, Helvetica, sans-serif";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText("Stadshagen", 256, 9);
});

export const tileTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#dfe6e8", 0.05, 200);
	ctx.strokeStyle = "rgba(60,80,90,.35)";
	ctx.lineWidth = 1;
	for (let i = 0; i <= 64; i += 16) {
		ctx.beginPath();
		ctx.moveTo(i + 0.5, 0);
		ctx.lineTo(i + 0.5, 64);
		ctx.moveTo(0, i + 0.5);
		ctx.lineTo(64, i + 0.5);
		ctx.stroke();
	}
});

export const lockerTexture = createCanvasTexture(64, 128, (ctx, w, h) => {
	ctx.fillStyle = "#3f6f8f";
	ctx.fillRect(0, 0, w, h);
	ctx.fillStyle = "rgba(0,0,0,.35)";
	ctx.fillRect(0, 0, 2, h);
	ctx.fillRect(0, 62, w, 2);
	ctx.fillStyle = "rgba(255,255,255,.2)";
	for (let y = 8; y < 30; y += 5) ctx.fillRect(14, y, 36, 2);
	for (let y = 72; y < 94; y += 5) ctx.fillRect(14, y, 36, 2);
	ctx.fillStyle = "#c9ccd0";
	ctx.fillRect(52, 40, 4, 10);
	ctx.fillRect(52, 104, 4, 10);
});

export const warmWallTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#c9b49a", 0.05, 300);
});
