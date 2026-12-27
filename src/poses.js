// Poses the shared animation (updatePersonPose in ./engine/entities/characters.js) doesn't have.
// Set person.pose to a name below and person.poseT (0..1) for the lifts; applyPose() runs after updatePersonPose
// each frame and blends the joints toward the pose. Clear person.pose to blend back to normal.

const POSES = {
	// Arms only: Marcus at the keyboard; legs come from sitting.
	typing: (t, time) => ({
		arms: [-1, 1].map((side) => ({
			shX: -0.7,
			shZ: side * -0.12,
			elX: -0.95 + Math.max(0, Math.sin(time * (side > 0 ? 17 : 11))) * 0.08,
		})),
		headX: 0.05,
	}),
	handsOnHead: (t, time) => ({
		// Upper arm twisted (shY) out to the side and raised, forearm folded back so the hands land on the temples.
		arms: [-1, 1].map((side) => ({ shX: 0, shY: side * (Math.PI / 2), shZ: side * 2.5, elX: -1.87 })),
		headX: -0.15,
		headY: Math.sin(time * 10.5) * 0.48,
		reactionFace: true,
	}),
	raiseHand: () => ({ arms: [null, { shX: -2.95, shZ: -0.1, elX: -0.25 }] }),
	think: () => ({ arms: [null, { shX: -1.25, shZ: -0.25, elX: -2.25 }], headX: 0.12 }),
	sleep: () => ({
		lie: true,
		arms: [-1, 1].map((side) => ({ shX: 0, shZ: side * 0.1, elX: -0.05 })),
		legs: [
			{ hp: 0, kn: 0 },
			{ hp: 0, kn: 0.1 },
		],
		headX: -0.1,
	}),
	curl: (t) => ({ arms: [-1, 1].map((side) => ({ shX: -0.12, shZ: side * 0.1, elX: -0.15 - 2.05 * t })) }),
	squat: (t) => ({
		arms: [-1, 1].map((side) => ({ shX: -2.5, shZ: side * 1.05, elX: -2.0 })),
		legs: [0, 1].map(() => ({ hp: -1.45 * t, kn: 2.15 * t })),
		hipsDrop: 0.42 * t,
		hipsRotX: 0.4 * t,
	}),
	press: (t) => ({
		arms: [-1, 1].map((side) => ({ shX: -1.35 - 1.65 * t, shZ: side * (0.95 - 0.8 * t), elX: -2.2 + 2.05 * t })),
	}),
	kneel: () => ({
		arms: [-1, 1].map((side) => ({ shX: -0.6, shZ: side * 0.05, elX: -0.3 })),
		legs: [0, 1].map(() => ({ hp: -0.2, kn: 2.4 })),
		hipsDrop: 0.42,
		hipsRotX: 0.35,
		headX: 0.4,
	}),
	flex: (t, time) => ({
		arms: [-1, 1].map((side) => ({ shX: -0.3, shZ: side * 1.35, elX: -1.9 - Math.sin(time * 3) * 0.2 })),
	}),
};

const lerp = (from, to, amount) => from + (to - from) * amount;

export function applyPose(person, dt, time) {
	const pose = person.pose && POSES[person.pose] ? POSES[person.pose](person.poseT || 0, time) : null;
	const blendTarget = pose ? 1 : 0;
	person.poseBlend = lerp(person.poseBlend || 0, blendTarget, Math.min(1, dt * 9));
	if (person.reactionFace) {
		person.reactionFace.visible = Boolean(pose?.reactionFace);
	}

	const group = person.group;
	const lying = pose && pose.lie ? 1 : 0;
	person.lieBlend = lerp(person.lieBlend || 0, lying, Math.min(1, dt * 6));
	group.rotation.order = "YXZ";
	group.rotation.x = (-Math.PI / 2) * person.lieBlend;
	group.position.y += (person.lieY || 0) * person.lieBlend;

	// The shared animation never twists the shoulder, so undo a twist left by a previous pose here.
	person.arms.forEach((arm, index) => {
		const target = pose && pose.arms && pose.arms[index];
		if ((target && target.shY !== undefined) || arm.sh.rotation.order !== "ZYX") return;
		arm.sh.rotation.y = lerp(arm.sh.rotation.y, 0, Math.min(1, dt * 9));
		if (Math.abs(arm.sh.rotation.y) < 0.01) {
			arm.sh.rotation.y = 0;
			arm.sh.rotation.order = "XYZ";
		}
	});

	if (!pose) return;
	const blend = person.poseBlend;

	(pose.arms || []).forEach((target, index) => {
		if (!target) return;
		const arm = person.arms[index];
		arm.sh.rotation.x = lerp(arm.sh.rotation.x, target.shX, blend);
		arm.sh.rotation.z = lerp(arm.sh.rotation.z, target.shZ, blend);
		arm.el.rotation.x = lerp(arm.el.rotation.x, target.elX, blend);
		if (target.shY !== undefined) {
			arm.sh.rotation.order = "ZYX";
			arm.sh.rotation.y = lerp(arm.sh.rotation.y, target.shY, blend);
		}
	});
	(pose.legs || []).forEach((target, index) => {
		const leg = person.legs[index];
		leg.hp.rotation.x = lerp(leg.hp.rotation.x, target.hp, blend);
		leg.kn.rotation.x = lerp(leg.kn.rotation.x, target.kn, blend);
	});
	if (pose.hipsDrop !== undefined) {
		person.hips.position.y = lerp(person.hips.position.y, person.stand - pose.hipsDrop, blend);
	}
	if (pose.hipsRotX !== undefined) {
		person.hips.rotation.x = lerp(person.hips.rotation.x, pose.hipsRotX, blend);
	}
	if (pose.headX !== undefined) {
		person.head.rotation.x = lerp(person.head.rotation.x, pose.headX, blend);
	}
	if (pose.headY !== undefined) {
		person.head.rotation.y = lerp(person.head.rotation.y, pose.headY, blend);
	}
}
