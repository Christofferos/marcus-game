import * as THREE from "three";

export function colorToHex(colorNumber) {
	return "#" + colorNumber.toString(16).padStart(6, "0");
}

export function createCanvasTexture(width, height, draw) {
	const texCanvas = document.createElement("canvas");
	texCanvas.width = width;
	texCanvas.height = height;
	const ctx = texCanvas.getContext("2d");
	draw(ctx, width, height);

	const texture = new THREE.CanvasTexture(texCanvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
	return texture;
}

export function drawSpeckle(ctx, width, height, baseColor, alphaAmount, count) {
	ctx.fillStyle = baseColor;
	ctx.fillRect(0, 0, width, height);

	for (let i = 0; i < count; i++) {
		const shade = Math.random() < 0.5 ? 0 : 255;
		ctx.fillStyle = `rgba(${shade},${shade},${shade},${Math.random() * alphaAmount})`;
		ctx.fillRect(Math.random() * width, Math.random() * height, 1 + Math.random() * 2, 1 + Math.random() * 2);
	}
}

export function lambertMaterial(color, map, repeatX, repeatY) {
	const options = { color };
	if (map) {
		const cloned = map.clone();
		cloned.needsUpdate = true;
		cloned.repeat.set(repeatX || 1, repeatY || 1);
		options.map = cloned;
	}
	return new THREE.MeshLambertMaterial(options);
}

export function basicMaterial(map, extraOptions) {
	return new THREE.MeshBasicMaterial(Object.assign({ map }, extraOptions || {}));
}

export const asphaltTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#4a4d52", 0.16, 700);
});

export const pavingTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#8d8f8c", 0.12, 500);
	ctx.strokeStyle = "rgba(0,0,0,.28)";
	ctx.lineWidth = 1;
	for (let i = 0; i <= 64; i += 16) {
		ctx.beginPath();
		ctx.moveTo(i, 0);
		ctx.lineTo(i, 64);
		ctx.moveTo(0, i);
		ctx.lineTo(64, i);
		ctx.stroke();
	}
});

export const grassTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#566a3a", 0.2, 900);
});

export const plasterTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#cdbf9c", 0.08, 500);
});

export const redBoardsTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#8c2f25", 0.1, 400);
	ctx.fillStyle = "rgba(0,0,0,.28)";
	for (let x = 0; x < 64; x += 8) {
		ctx.fillRect(x, 0, 1, 64);
	}
});

export const whiteBoardsTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#f2efe8", 0.07, 400);
	ctx.fillStyle = "rgba(0,0,0,.2)";
	for (let x = 0; x < 64; x += 8) {
		ctx.fillRect(x, 0, 1, 64);
	}
});

export const roofTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#3b3a3c", 0.1, 300);
	ctx.fillStyle = "rgba(0,0,0,.3)";
	for (let y = 0; y < 64; y += 8) {
		ctx.fillRect(0, y, 64, 1);
	}
});

export const linoleumTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#9aa391", 0.14, 800);
	ctx.strokeStyle = "rgba(0,0,0,.18)";
	ctx.strokeRect(0.5, 0.5, 63, 63);
});

export const bankWallTexture = createCanvasTexture(64, 128, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#d9d3bf", 0.06, 500);
	ctx.fillStyle = "#8a6a48";
	ctx.fillRect(0, 88, 64, 40);
	ctx.fillStyle = "rgba(0,0,0,.25)";
	ctx.fillRect(0, 86, 64, 2);
	for (let x = 0; x < 64; x += 16) {
		ctx.fillRect(x, 88, 1, 40);
	}
});

export const ceilingTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#d6d4cb", 0.06, 300);
	ctx.strokeStyle = "rgba(0,0,0,.2)";
	ctx.strokeRect(0.5, 0.5, 63, 63);
	ctx.fillStyle = "#fffdf0";
	ctx.fillRect(14, 24, 36, 16);
});

export const woodTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#9c7448", 0.1, 300);
	ctx.fillStyle = "rgba(0,0,0,.2)";
	for (let y = 0; y < 64; y += 10) {
		ctx.fillRect(0, y, 64, 1);
	}
	for (let i = 0; i < 8; i++) {
		ctx.fillRect((i * 23) % 64, (i % 6) * 10, 1, 10);
	}
});

export const homeWallTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#d8cdb8", 0.05, 300);
});

export const rugTexture = createCanvasTexture(64, 64, (ctx, w, h) => {
	drawSpeckle(ctx, w, h, "#6b7f8a", 0.12, 500);
	ctx.strokeStyle = "#e9e2cf";
	ctx.lineWidth = 3;
	ctx.strokeRect(5, 5, 54, 54);
});

export const birchBarkTexture = createCanvasTexture(32, 64, (ctx, w, h) => {
	ctx.fillStyle = "#e6e3da";
	ctx.fillRect(0, 0, w, h);
	ctx.fillStyle = "#2a2a2a";
	for (let i = 0; i < 14; i++) {
		ctx.fillRect(Math.random() * 26, Math.random() * h, 3 + Math.random() * 6, 1.5);
	}
});

export function createSignTexture(text, width, height, background, foreground, fontSize, subtitle) {
	const texture = createCanvasTexture(width, height, (ctx) => {
		ctx.fillStyle = background;
		ctx.fillRect(0, 0, width, height);
		ctx.fillStyle = foreground;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.font = `bold ${fontSize}px Arial, Helvetica, sans-serif`;
		ctx.fillText(text, width / 2, subtitle ? height * 0.38 : height / 2);

		if (subtitle) {
			ctx.font = `${Math.round(fontSize * 0.42)}px Arial, Helvetica, sans-serif`;
			ctx.fillText(subtitle, width / 2, height * 0.76);
		}
	});
	texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
	return texture;
}

export function createWindowTexture(isLit) {
	return createCanvasTexture(64, 96, (ctx, w, h) => {
		ctx.fillStyle = "#f4f1e8";
		ctx.fillRect(0, 0, w, h);

		const gradient = ctx.createLinearGradient(0, 0, 0, h);
		if (isLit) {
			gradient.addColorStop(0, "#ffe6a0");
			gradient.addColorStop(1, "#e3ad52");
		} else {
			gradient.addColorStop(0, "#6a7c8c");
			gradient.addColorStop(1, "#27323c");
		}
		ctx.fillStyle = gradient;
		ctx.fillRect(5, 5, w - 10, h - 10);

		if (isLit) {
			ctx.fillStyle = "rgba(255,255,255,.55)";
			ctx.beginPath();
			ctx.moveTo(5, 5);
			ctx.quadraticCurveTo(18, 40, 5, 80);
			ctx.fill();

			ctx.beginPath();
			ctx.moveTo(w - 5, 5);
			ctx.quadraticCurveTo(w - 18, 40, w - 5, 80);
			ctx.fill();

			ctx.fillStyle = "rgba(60,90,60,.8)";
			ctx.fillRect(26, 74, 12, 12);
		} else {
			ctx.fillStyle = "rgba(255,255,255,.12)";
			ctx.beginPath();
			ctx.moveTo(8, 8);
			ctx.lineTo(30, 8);
			ctx.lineTo(10, 60);
			ctx.lineTo(8, 60);
			ctx.fill();
		}

		ctx.fillStyle = "#f4f1e8";
		ctx.fillRect(w / 2 - 1.5, 5, 3, h - 10);
		ctx.fillRect(5, h / 2 - 1.5, w - 10, 3);
		ctx.strokeStyle = "rgba(0,0,0,.25)";
		ctx.strokeRect(4.5, 4.5, w - 9, h - 9);
	});
}

export const litWindowTexture = createWindowTexture(true);
export const darkWindowTexture = createWindowTexture(false);

export const skyTexture = createCanvasTexture(4, 128, (ctx, w, h) => {
	const gradient = ctx.createLinearGradient(0, 0, 0, h);
	gradient.addColorStop(0, "#3a2470");
	gradient.addColorStop(0.2, "#8a2f86");
	gradient.addColorStop(0.36, "#e8557a");
	gradient.addColorStop(0.5, "#ff9a5a");
	gradient.addColorStop(0.62, "#ffd08a");
	gradient.addColorStop(1, "#ffd08a");
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, w, h);
});
skyTexture.wrapS = skyTexture.wrapT = THREE.ClampToEdgeWrapping;

export const sunTexture = createCanvasTexture(128, 128, (ctx, w, h) => {
	const gradient = ctx.createLinearGradient(0, 0, 0, h);
	gradient.addColorStop(0, "#fff3a8");
	gradient.addColorStop(0.55, "#ff9a5a");
	gradient.addColorStop(1, "#ff4f8a");
	ctx.fillStyle = gradient;
	ctx.beginPath();
	ctx.arc(64, 64, 62, 0, 7);
	ctx.fill();

	ctx.globalCompositeOperation = "destination-out";
	for (let i = 0; i < 6; i++) {
		ctx.fillRect(0, 66 + i * 10, 128, 2 + i);
	}
});

export function createNeonSignTexture(text, width, height, color, fontSize) {
	const texture = createCanvasTexture(width, height, (ctx) => {
		ctx.fillStyle = "#160d2a";
		ctx.fillRect(0, 0, width, height);
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.font = `italic bold ${fontSize}px Arial, Helvetica, sans-serif`;

		ctx.shadowColor = color;
		ctx.shadowBlur = 10;
		ctx.strokeStyle = color;
		ctx.lineWidth = 3;
		for (let i = 0; i < 3; i++) {
			ctx.strokeText(text, width / 2, height / 2 + 1);
		}

		ctx.shadowBlur = 0;
		ctx.strokeStyle = "#fff";
		ctx.lineWidth = 1;
		ctx.strokeText(text, width / 2, height / 2 + 1);

		ctx.shadowColor = "#3fe0d0";
		ctx.shadowBlur = 6;
		ctx.strokeStyle = "#3fe0d0";
		ctx.lineWidth = 2;
		ctx.strokeRect(5, 5, width - 10, height - 10);
	});
	texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
	return texture;
}

export const palmFrondTexture = createCanvasTexture(128, 32, (ctx) => {
	ctx.strokeStyle = "#fff";
	ctx.lineWidth = 2.4;
	ctx.beginPath();
	ctx.moveTo(0, 16);
	ctx.lineTo(128, 16);
	ctx.stroke();

	ctx.lineWidth = 2.2;
	for (let x = 3; x < 124; x += 5) {
		const leafLen = 14 * (1 - x / 170);
		ctx.beginPath();
		ctx.moveTo(x, 16);
		ctx.lineTo(x + 8, 16 - leafLen);
		ctx.moveTo(x, 16);
		ctx.lineTo(x + 8, 16 + leafLen);
		ctx.stroke();
	}
});
palmFrondTexture.wrapS = palmFrondTexture.wrapT = THREE.ClampToEdgeWrapping;
