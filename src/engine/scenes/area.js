import * as THREE from "three";

export function createArea(scene, name, offsetX, bounds, look) {
	const group = new THREE.Group();
	group.position.x = offsetX;
	scene.add(group);
	return Object.assign({ name, offsetX, group, bounds, colliders: [] }, look);
}

export function addSolidCollider(area, x, z, width, depth) {
	area.colliders.push({
		x0: x - width / 2,
		x1: x + width / 2,
		z0: z - depth / 2,
		z1: z + depth / 2,
	});
}
