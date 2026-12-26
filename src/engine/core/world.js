// Shared 3D plumbing for the games: renderer and camera, area lighting, the objective marker,
// walking physics, collisions and the follow camera. Areas come from scenes/area.js.
import * as THREE from "three";

export const getForwardVector = (entity) => ({ x: Math.sin(entity.rot), z: Math.cos(entity.rot) });

// Returns null when the browser has no WebGL.
export function createRenderer(canvas) {
	let renderer;
	try {
		renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
	} catch {
		return null;
	}

	renderer.setPixelRatio(1);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;

	const camera = new THREE.PerspectiveCamera(58, 4 / 3, 0.1, 170);

	function handleResize() {
		const width = innerWidth;
		const height = innerHeight;
		// Low internal resolution, upscaled softly for a retro look.
		const scale = Math.min(1, 720 / Math.min(width, height));
		renderer.setSize(Math.round(width * scale), Math.round(height * scale), false);
		camera.aspect = width / height;
		camera.fov = width < height ? 74 : 58;
		camera.updateProjectionMatrix();
	}

	addEventListener("resize", handleResize);
	handleResize();
	return { renderer, camera };
}

export function createLighting(scene) {
	const ambientLight = new THREE.HemisphereLight(0xffffff, 0x8f887c, 0.9);
	const sunLight = new THREE.DirectionalLight(0xffffff, 0.5);
	sunLight.position.set(-7, 12, 9);
	sunLight.castShadow = true;
	sunLight.shadow.mapSize.set(1024, 1024);
	sunLight.shadow.bias = -0.0008;
	sunLight.shadow.normalBias = 0.03;
	const shadowCam = sunLight.shadow.camera;
	shadowCam.left = -21;
	shadowCam.right = 21;
	shadowCam.top = 21;
	shadowCam.bottom = -21;
	shadowCam.near = 1;
	shadowCam.far = 60;
	scene.add(ambientLight, sunLight, sunLight.target);
	scene.fog = new THREE.Fog(0x9aa4ab, 10, 52);
	return { ambientLight, sunLight };
}

// Sky, fog and light for an area. `look` defaults to the area's own look properties.
export function applyAreaLook(scene, { ambientLight, sunLight }, area, look = area) {
	scene.background = look.skyTex || new THREE.Color(look.sky);
	scene.fog.color.set(look.sky);
	scene.fog.near = look.fogNear;
	scene.fog.far = look.fogFar;
	ambientLight.intensity = look.amb * 1.18 * Math.PI;
	ambientLight.color.set(look.ambCol || 0xffffff);
	sunLight.intensity = look.sun * Math.PI;
	sunLight.color.set(look.sunCol || 0xffffff);
	sunLight.position.set(area.offsetX - 7, 12, 9);
	sunLight.target.position.set(area.offsetX, 0, 0);
}

// Lit meshes cast and receive shadows, except flat planes and see-through materials.
export function enableShadows(scene) {
	scene.traverse((obj) => {
		if (!obj.isMesh) return;
		const mat = obj.material;
		const isLit = Boolean(mat.isMeshLambertMaterial);
		obj.receiveShadow = isLit;
		obj.castShadow = isLit && !obj.userData.flat && !mat.transparent && !mat.alphaTest;
	});
}

// The pulsing yellow cylinder that marks where to go next.
export function createObjectiveMarker(scene) {
	const marker = new THREE.Group();
	scene.add(marker);
	marker.visible = false;

	const tube = new THREE.Mesh(
		new THREE.CylinderGeometry(0.75, 0.75, 1.5, 20, 1, true),
		new THREE.MeshBasicMaterial({
			color: 0xffeb57,
			transparent: true,
			opacity: 0.3,
			side: THREE.DoubleSide,
			depthWrite: false,
		}),
	);
	tube.position.y = 0.75;
	marker.add(tube);

	const ring = new THREE.Mesh(
		new THREE.RingGeometry(0.72, 0.86, 24),
		new THREE.MeshBasicMaterial({ color: 0xffeb57, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
	);
	ring.rotation.x = -Math.PI / 2;
	ring.position.y = 0.03;
	marker.add(ring);

	function animate(time) {
		tube.material.opacity = 0.22 + Math.sin(time * 4) * 0.08;
		ring.scale.setScalar(1 + Math.sin(time * 4) * 0.05);
	}
	return { marker, animate };
}

export function placeInArea(area, person, x, z, rot) {
	person.pos.x = area.offsetX + x;
	person.pos.z = z;
	if (rot !== undefined) person.rot = rot;
	person.moving = false;
}

export function faceTarget(person, target) {
	person.rot = Math.atan2(target.pos.x - person.pos.x, target.pos.z - person.pos.z);
}

// Pushes the entity out of the area's box colliders and keeps it inside the bounds.
// Returns true if it ran into a low, jumpable collider (one with a height `h`).
export function resolveAreaCollisions(area, entity) {
	const radius = 0.3;
	const bounds = area.bounds;
	let hitJumpableObstacle = false;

	for (const collider of area.colliders) {
		if (collider.h && (entity.ghost || (entity.y || 0) > collider.h - 0.14)) continue;

		const x0 = area.offsetX + collider.x0 - radius;
		const x1 = area.offsetX + collider.x1 + radius;
		const z0 = collider.z0 - radius;
		const z1 = collider.z1 + radius;

		if (entity.pos.x > x0 && entity.pos.x < x1 && entity.pos.z > z0 && entity.pos.z < z1) {
			const overlaps = [entity.pos.x - x0, x1 - entity.pos.x, entity.pos.z - z0, z1 - entity.pos.z];
			const minOverlap = Math.min(...overlaps);
			if (minOverlap === overlaps[0]) entity.pos.x = x0;
			else if (minOverlap === overlaps[1]) entity.pos.x = x1;
			else if (minOverlap === overlaps[2]) entity.pos.z = z0;
			else entity.pos.z = z1;

			if (collider.h) hitJumpableObstacle = true;
		}
	}

	entity.pos.x = Math.min(area.offsetX + bounds.x1, Math.max(area.offsetX + bounds.x0, entity.pos.x));
	entity.pos.z = Math.min(bounds.z1, Math.max(bounds.z0, entity.pos.z));
	return hitJumpableObstacle;
}

// Walks the player from steering input (see input.js getSteering): accelerate, turn, step forward.
export function stepWalkingPlayer(player, dt, { turn, move, running }) {
	const targetSpeed = move > 0 ? (running ? 6.4 : 3.7) * Math.min(1, move) : 1.8 * Math.max(-1, move);
	const prevSpeed = player.spd || 0;
	const accel = Math.abs(targetSpeed) > Math.abs(prevSpeed) ? 5 : 9;
	player.spd = prevSpeed + (targetSpeed - prevSpeed) * Math.min(1, dt * accel);
	player.rot += turn * (player.spd > 4.5 ? 2.0 : 2.5) * dt;

	const forward = getForwardVector(player);
	player.pos.x += forward.x * player.spd * dt;
	player.pos.z += forward.z * player.spd * dt;
	player.moving = Math.abs(player.spd) > 0.3;
}

// Softly pushes the player out of the people standing in the same area. Returns the person it touched, if any.
export function pushOutOfPeople(player, people, area, minDist = 0.55) {
	let touched = null;
	for (const npc of people) {
		if (npc.area !== area || npc.hidden) continue;
		const dx = player.pos.x - npc.pos.x;
		const dz = player.pos.z - npc.pos.z;
		const dist = Math.hypot(dx, dz);
		if (dist < minDist && dist > 1e-4) {
			player.pos.x = npc.pos.x + (dx / dist) * minDist;
			player.pos.z = npc.pos.z + (dz / dist) * minDist;
			touched = npc;
		}
	}
	return touched;
}

// Cutscene walking: each actor with a `walk` list of [x, z] waypoints walks them in order.
// A waypoint may carry a function as its third item; it is called with the actor on arrival.
export function stepScriptedWalks(actors, dt, speed = 2.5) {
	for (const actor of actors) {
		if (!actor.walk || !actor.walk.length) continue;
		const waypoint = actor.walk[0];
		const dx = waypoint[0] - actor.pos.x;
		const dz = waypoint[1] - actor.pos.z;
		const dist = Math.hypot(dx, dz);
		if (dist < 0.12) {
			actor.walk.shift();
			if (typeof waypoint[2] === "function") waypoint[2](actor);
			if (!actor.walk.length) actor.moving = false;
		} else {
			const step = Math.min(dist, (actor.walkSpeed || speed) * dt);
			actor.pos.x += (dx / dist) * step;
			actor.pos.z += (dz / dist) * step;
			actor.rot = Math.atan2(dx, dz);
			actor.moving = true;
		}
	}
}

export function stepJumpGravity(actors, dt) {
	for (const actor of actors) {
		if (actor.y > 0) {
			actor.vy -= 12 * dt;
			actor.y += actor.vy * dt;
			if (actor.y <= 0) {
				actor.y = 0;
				actor.vy = 0;
			}
		}
	}
}

// Keeps the camera inside the area. outerMargin lets it leave through the sides and the front (open streets).
export function clampCameraToArea(cameraPos, area, outerMargin = 0.35) {
	const bounds = area.bounds;
	cameraPos.x = Math.min(
		area.offsetX + bounds.x1 + outerMargin,
		Math.max(area.offsetX + bounds.x0 - outerMargin, cameraPos.x),
	);
	cameraPos.z = Math.min(bounds.z1 + outerMargin, Math.max(bounds.z0 - 0.35, cameraPos.z));
}

export function snapCameraBehind(cameraPos, lookTarget, target, area, outerMargin) {
	const forward = getForwardVector(target);
	cameraPos.set(target.pos.x - forward.x * area.dist, area.h, target.pos.z - forward.z * area.dist);
	clampCameraToArea(cameraPos, area, outerMargin);
	lookTarget.set(target.pos.x, 1.35, target.pos.z);
}

export function followCameraBehind(cameraPos, lookTarget, target, area, dt, rate, outerMargin) {
	const forward = getForwardVector(target);
	const smoothing = 1 - Math.exp(-dt * rate);
	cameraPos.x += (target.pos.x - forward.x * area.dist - cameraPos.x) * smoothing;
	cameraPos.z += (target.pos.z - forward.z * area.dist - cameraPos.z) * smoothing;
	cameraPos.y = area.h;
	clampCameraToArea(cameraPos, area, outerMargin);

	lookTarget.x += (target.pos.x - lookTarget.x) * Math.min(1, dt * 10);
	lookTarget.z += (target.pos.z - lookTarget.z) * Math.min(1, dt * 10);
	lookTarget.y = 1.35;
}
