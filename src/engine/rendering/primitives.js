import * as THREE from "three";
import { lambertMaterial, palmFrondTexture } from "./textures.js";

export function createBox(parent, width, height, depth, material, x, y, z) {
	const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
	mesh.position.set(x, y, z);
	parent.add(mesh);
	return mesh;
}

export function createCylinder(parent, topRadius, bottomRadius, height, material, x, y, z, segments) {
	const mesh = new THREE.Mesh(new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments || 10), material);
	mesh.position.set(x, y, z);
	parent.add(mesh);
	return mesh;
}

export function createPlane(parent, width, height, material, x, y, z, rotY, rotX) {
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
	mesh.userData.flat = true;
	mesh.position.set(x, y, z);
	mesh.rotation.set(rotX || 0, rotY || 0, 0);
	parent.add(mesh);
	return mesh;
}

export function createFloor(parent, width, depth, material, x, y, z) {
	return createPlane(parent, width, depth, material, x, y, z, 0, -Math.PI / 2);
}

// Floor, ceiling and four inward-facing walls of a room centred on the parent's origin.
// The wall texture repeats once every two metres along each wall.
export function createRoomShell(parent, { width, depth, height, floorMat, ceilingMat, wallTexture }) {
	createFloor(parent, width, depth, floorMat, 0, 0, 0);
	createPlane(parent, width, depth, ceilingMat, 0, height, 0, 0, Math.PI / 2);
	const wallMat = (length) => lambertMaterial(0xffffff, wallTexture, length / 2, 1);
	createPlane(parent, width, height, wallMat(width), 0, height / 2, -depth / 2, 0);
	createPlane(parent, width, height, wallMat(width), 0, height / 2, depth / 2, Math.PI);
	createPlane(parent, depth, height, wallMat(depth), -width / 2, height / 2, 0, Math.PI / 2);
	createPlane(parent, depth, height, wallMat(depth), width / 2, height / 2, 0, -Math.PI / 2);
}

export function createLathe(parent, points, material, x, y, z, segments) {
	const orderedPoints = points[0][1] > points[points.length - 1][1] ? points.slice().reverse() : points;
	const vectors = orderedPoints.map(([radius, height]) => new THREE.Vector2(Math.max(radius, 0.0001), height));
	const mesh = new THREE.Mesh(new THREE.LatheGeometry(vectors, segments || 16), material);
	mesh.position.set(x || 0, y || 0, z || 0);
	parent.add(mesh);
	return mesh;
}

export function createSphere(parent, radius, material, x, y, z, scaleX, scaleY, scaleZ) {
	const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), material);
	mesh.position.set(x, y, z);
	mesh.scale.set(scaleX || 1, scaleY || 1, scaleZ || 1);
	parent.add(mesh);
	return mesh;
}

export function createRoundedBox(parent, width, height, depth, radius, material, x, y, z) {
	const bevel = Math.min(radius, width / 2 - 0.002, height / 2 - 0.002, depth / 2 - 0.002) * 0.55;
	const innerW = width - 2 * bevel;
	const innerH = height - 2 * bevel;
	const corner = Math.min(bevel, innerW / 2, innerH / 2);
	const x0 = -innerW / 2;
	const y0 = -innerH / 2;

	const shape = new THREE.Shape();
	shape.moveTo(x0 + corner, y0);
	shape.lineTo(x0 + innerW - corner, y0);
	shape.quadraticCurveTo(x0 + innerW, y0, x0 + innerW, y0 + corner);
	shape.lineTo(x0 + innerW, y0 + innerH - corner);
	shape.quadraticCurveTo(x0 + innerW, y0 + innerH, x0 + innerW - corner, y0 + innerH);
	shape.lineTo(x0 + corner, y0 + innerH);
	shape.quadraticCurveTo(x0, y0 + innerH, x0, y0 + innerH - corner);
	shape.lineTo(x0, y0 + corner);
	shape.quadraticCurveTo(x0, y0, x0 + corner, y0);

	const geometry = new THREE.ExtrudeGeometry(shape, {
		depth: depth - 2 * bevel,
		bevelEnabled: true,
		bevelThickness: bevel,
		bevelSize: bevel,
		bevelSegments: 3,
		curveSegments: 5,
	});
	geometry.translate(0, 0, -(depth - 2 * bevel) / 2);

	const mesh = new THREE.Mesh(geometry, material);
	mesh.position.set(x, y, z);
	parent.add(mesh);
	return mesh;
}

export function createOrganicBlob(parent, radius, material, x, y, z, amplitude, scaleY) {
	const geometry = new THREE.SphereGeometry(radius, 16, 12);
	const positions = geometry.attributes.position;

	for (let i = 0; i < positions.count; i++) {
		const vx = positions.getX(i);
		const vy = positions.getY(i);
		const vz = positions.getZ(i);
		const noise =
			1 +
			amplitude *
				(Math.sin((vx * 5.1) / radius + 1) * Math.cos((vy * 4.3) / radius) * Math.sin((vz * 4.7) / radius + 2) +
					0.5 * Math.sin(((vx + vy + vz) * 7) / radius));
		positions.setXYZ(i, vx * noise, vy * noise, vz * noise);
	}

	geometry.computeVertexNormals();
	const mesh = new THREE.Mesh(geometry, material);
	mesh.position.set(x, y, z);
	mesh.scale.y = scaleY || 1;
	parent.add(mesh);
	return mesh;
}

export function createPalmFronds(parent, x, y, z, count, length, width) {
	const crown = new THREE.Group();
	crown.position.set(x, y, z);
	parent.add(crown);

	for (let i = 0; i < count; i++) {
		const frondLen = length * (0.85 + (i % 3) * 0.12);
		const geometry = new THREE.PlaneGeometry(frondLen, width, 8, 2);
		geometry.translate(frondLen / 2, 0, 0);
		geometry.rotateX(-Math.PI / 2);

		const positions = geometry.attributes.position;
		for (let k = 0; k < positions.count; k++) {
			const t = positions.getX(k) / frondLen;
			const zPos = positions.getZ(k);
			const arch = frondLen * (0.3 * Math.sin(t * Math.PI * 0.7) - (0.5 + (i % 2) * 0.2) * t * t);
			positions.setY(k, arch - Math.abs(zPos) * 0.45);
		}
		geometry.computeVertexNormals();

		const frond = new THREE.Mesh(
			geometry,
			new THREE.MeshLambertMaterial({
				color: i % 2 ? 0x2f8a52 : 0x257a5e,
				map: palmFrondTexture,
				alphaTest: 0.4,
				side: THREE.DoubleSide,
			}),
		);
		frond.userData.flat = true;

		const pivot = new THREE.Group();
		pivot.rotation.y = (i * Math.PI * 2) / count + 0.2;
		pivot.add(frond);
		crown.add(pivot);
	}
	return crown;
}

export function buildCar() {
	const group = new THREE.Group();
	const bodyMat = lambertMaterial(0x2a9d94);
	const darkMat = lambertMaterial(0x1c2126);
	const glassMat = lambertMaterial(0x1d2b33);
	const chromeMat = lambertMaterial(0xc9ccd0);

	function extrudeProfile(points, depth, material, bevel) {
		const shape = new THREE.Shape();
		shape.moveTo(points[0][0], points[0][1]);
		for (let i = 1; i < points.length; i++) {
			const pt = points[i];
			if (pt.length === 4) {
				shape.quadraticCurveTo(pt[0], pt[1], pt[2], pt[3]);
			} else {
				shape.lineTo(pt[0], pt[1]);
			}
		}

		const geometry = new THREE.ExtrudeGeometry(shape, {
			depth: depth - 2 * bevel,
			bevelEnabled: true,
			bevelThickness: bevel,
			bevelSize: bevel,
			bevelSegments: 3,
			curveSegments: 6,
		});
		geometry.translate(0, 0, -(depth - 2 * bevel) / 2);

		const mesh = new THREE.Mesh(geometry, material);
		group.add(mesh);
		return mesh;
	}

	// Lower body & cabin glass
	extrudeProfile(
		[
			[-2.1, 0.4],
			[2.05, 0.4],
			[2.22, 0.42, 2.22, 0.56],
			[2.2, 0.84],
			[2.18, 0.93, 2.02, 0.94],
			[0.95, 0.98],
			[-2.08, 0.98],
			[-2.24, 0.97, -2.24, 0.82],
			[-2.24, 0.52],
			[-2.24, 0.4, -2.1, 0.4],
		],
		1.74,
		bodyMat,
		0.07,
	);
	extrudeProfile(
		[
			[-2.1, 0.97],
			[0.98, 0.97],
			[0.42, 1.45],
			[-1.98, 1.47],
			[-2.1, 0.97],
		],
		1.54,
		glassMat,
		0.03,
	);

	// Roof and window pillars
	createRoundedBox(group, 2.6, 0.07, 1.6, 0.03, bodyMat, -0.78, 1.49, 0);
	for (const [pillarX, rotZ, width] of [
		[0.72, -0.86, 0.09],
		[-0.35, 0, 0.08],
		[-1.3, 0, 0.08],
		[-2.04, 0.22, 0.14],
	]) {
		const pillar = createBox(group, width, 0.56, 1.6, bodyMat, pillarX, 1.21, 0);
		pillar.rotation.z = rotZ;
	}

	// Wheels
	for (const wheelX of [-1.42, 1.42]) {
		for (const wheelZ of [-0.82, 0.82]) {
			createCylinder(group, 0.34, 0.34, 0.24, darkMat, wheelX, 0.34, wheelZ, 22).rotation.x = Math.PI / 2;
			createCylinder(group, 0.2, 0.2, 0.26, chromeMat, wheelX, 0.34, wheelZ, 14).rotation.x = Math.PI / 2;
			createCylinder(group, 0.07, 0.07, 0.28, darkMat, wheelX, 0.34, wheelZ, 8).rotation.x = Math.PI / 2;
		}
	}

	// Bumpers, grille, lights, plate & mirrors
	createRoundedBox(group, 0.16, 0.17, 1.78, 0.05, darkMat, 2.24, 0.5, 0);
	createRoundedBox(group, 0.16, 0.17, 1.78, 0.05, darkMat, -2.26, 0.5, 0);
	createBox(group, 0.04, 0.13, 0.7, darkMat, 2.24, 0.74, 0);

	for (const sideZ of [-0.6, 0.6]) {
		createRoundedBox(
			group,
			0.06,
			0.15,
			0.36,
			0.03,
			new THREE.MeshBasicMaterial({ color: 0xfff0b8 }),
			2.24,
			0.76,
			sideZ,
		);
		createRoundedBox(
			group,
			0.06,
			0.2,
			0.3,
			0.03,
			new THREE.MeshBasicMaterial({ color: 0xc2281f }),
			-2.27,
			0.8,
			sideZ * 1.05,
		);
	}

	createBox(group, 0.03, 0.11, 0.46, lambertMaterial(0xf4f1e8), -2.29, 0.62, 0);
	createBox(group, 0.06, 0.05, 0.12, bodyMat, 0.85, 1.02, 0.93);
	createBox(group, 0.06, 0.05, 0.12, bodyMat, 0.85, 1.02, -0.93);
	return group;
}
