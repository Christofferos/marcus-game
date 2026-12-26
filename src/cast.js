// Everyone in Marcus's day: Marcus and his outfits, the family, the friends, the pupils and the strangers.
import * as THREE from "three";
import { createNpcIn, createPerson, createWalkerIn } from "./engine/entities/characters.js";
import { colorToHex, lambertMaterial } from "./engine/rendering/textures.js";
import { createCylinder } from "./engine/rendering/primitives.js";
import * as S from "./lines.js";
import { CLASSROOM } from "./scenes/classroom.js";
import { LOCKER } from "./scenes/lockerRoom.js";

const MARCUS_SKIN = 0xe0b08e;

// Outfits for dressPerson(). Underwear is a vest and boxers: bare arms and legs, nothing less.
export const OUTFITS = {
	night: { top: 0x3a3d55, cloth: "zip", bottom: 0x55585e, shorts: false, shoes: 0x2a2a2a },
	school: { top: 0x8fb3d9, cloth: "shirt", bottom: 0x2b3a52, shorts: false, shoes: 0x5a3a22 },
	gym: { top: 0x2fb5aa, cloth: "skin", bottom: 0x17181c, shorts: true, shoes: 0xf4f1e8 },
	underwear: { top: 0xf4f1e8, sleeve: MARCUS_SKIN, cloth: "skin", bottom: 0x2f4f6b, shorts: true, shoes: MARCUS_SKIN },
	shirt: { top: 0x2f6b8a, cloth: "shirt" },
	pants: { bottom: 0x23262c, shorts: false },
	shoes: { shoes: 0xf4f1e8 },
	krissGym: { top: 0xa3342b, cloth: "skin", bottom: 0x17181c, shorts: true, shoes: 0x17181c },
	krissEvening: { top: 0x2b3328, cloth: "zip", bottom: 0x1d1f25, shorts: false, shoes: 0xf4f1e8 },
};

const withCss = (appearance) =>
	Object.assign(appearance, { skinCss: colorToHex(appearance.skin), hairCss: colorToHex(appearance.hair) });

// A simple bicycle leaning next to the cyclist.
function createBike(scene, x, z) {
	const bike = new THREE.Group();
	bike.position.set(x, 0, z);
	scene.add(bike);
	const frameMat = lambertMaterial(0xa3342b);
	const tyreMat = lambertMaterial(0x15171a);
	for (const dx of [-0.5, 0.5]) {
		const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 20), tyreMat);
		wheel.position.set(dx, 0.34, 0);
		bike.add(wheel);
	}
	createCylinder(bike, 0.02, 0.02, 1.0, frameMat, 0, 0.6, 0, 6).rotation.z = Math.PI / 2;
	createCylinder(bike, 0.02, 0.02, 0.6, frameMat, 0.4, 0.55, 0, 6).rotation.z = 0.5;
	createCylinder(bike, 0.02, 0.02, 0.6, frameMat, -0.3, 0.55, 0, 6).rotation.z = -0.4;
	createCylinder(bike, 0.015, 0.015, 0.5, lambertMaterial(0x2a2a2a), 0.5, 0.95, 0, 6).rotation.x = Math.PI / 2;
	return bike;
}

export function createMarcusCast({ scene, areas }) {
	const { bedroom, classroom, subway, gym, locker, apartment } = areas;
	const npc = (...args) => createNpcIn(scene, ...args);
	const walker = (...args) => createWalkerIn(scene, ...args);

	const marcus = createPerson(
		scene,
		withCss(Object.assign({ skin: MARCUS_SKIN, hair: 0x2a1e16, stubble: true }, OUTFITS.night)),
	);
	marcus.role = S.MARCUS;
	marcus.area = bedroom;

	const kriss = createPerson(
		scene,
		withCss(Object.assign({ skin: 0xe3b592, hair: 0x4a3020, stubble: true }, OUTFITS.krissGym)),
	);
	const mamma = createPerson(
		scene,
		withCss({
			skin: 0xe9c4a6,
			hair: 0xb8a080,
			bob: true,
			top: 0xe8557a,
			cloth: "zip",
			bottom: 0x17181c,
			shoes: 0xf4f1e8,
		}),
	);
	const pappa = createPerson(
		scene,
		withCss({
			skin: 0xe6c1a1,
			hair: 0x9a9388,
			glasses: true,
			top: 0x3f6b3a,
			cloth: "skin",
			bottom: 0x2a2d33,
			shorts: true,
			shoes: 0x1c1c1c,
		}),
	);
	const mikael = createPerson(
		scene,
		withCss({
			skin: 0xe3b592,
			hair: 0x3a2a1e,
			glasses: true,
			top: 0x6a5a7a,
			cloth: "zip",
			bottom: 0x2b3a52,
			shoes: 0x1c1c1c,
		}),
	);
	const erik = createPerson(
		scene,
		withCss({
			skin: 0xf0d0b4,
			hair: 0xb07a3a,
			stubble: true,
			top: 0x355e6e,
			cloth: "shirt",
			bottom: 0x1d1f25,
			shoes: 0x3a2a1e,
		}),
	);
	Object.assign(kriss, { role: S.KRISS, area: gym });
	Object.assign(mamma, { role: S.MAMMA, area: gym });
	Object.assign(pappa, { role: S.PAPPA, area: gym });
	Object.assign(mikael, { role: S.MIKAEL, area: apartment });
	Object.assign(erik, { role: S.ERIK, area: apartment });

	// Pupils: four speak, all eight hand in homework and a can
	const pupilLooks = [
		{ role: S.ELIN, skin: 0xf0d0b4, hair: 0xd9b46a, long: true, top: 0xe8557a },
		{ skin: 0xc98a58, hair: 0x191513, top: 0x2f4f6b, hat: 0x15171a, pom: false },
		{ role: S.OMAR, skin: 0x8a5a3c, hair: 0x141010, top: 0xd9b44a, cloth: "puffer", puff: true },
		{ skin: 0xe9c4a6, hair: 0x7a5a3a, bob: true, top: 0x3f6b3a },
		{ skin: 0xe6c1a1, hair: 0x6a4a2a, top: 0x8a1f2a, glasses: true },
		{ role: S.SAGA, skin: 0xd9ad8c, hair: 0x2a1e16, long: true, hoops: true, top: 0x6b7f8a },
		{ skin: 0xf0d0b4, hair: 0xb8b2a6, bob: true, top: 0x2fb5aa },
		{ role: S.HUGO, skin: 0xe3b592, hair: 0x4a3020, top: 0x17181c, cloth: "zip" },
	];
	const pupils = pupilLooks.map(({ role, ...look }, i) => {
		const [x, z] = CLASSROOM.seats[i];
		const pupil = npc(classroom, x, z, Math.PI, Object.assign({ bottom: 0x2b3a52, shoes: 0xf4f1e8 }, look), {
			watcher: false,
		});
		Object.assign(pupil, { role, sit: true, seatH: 0.45, homeSeat: [x, z] });
		if (role) pupil.voice = S.VOICE_PROFILES[role];
		return pupil;
	});

	// Strangers on the blue line
	const stranger = (role, extra) => Object.assign({ role, voice: S.VOICE_PROFILES[role] }, extra);
	const knitter = npc(
		subway,
		-7.6,
		-1.05,
		0,
		{ skin: 0xf0d0b4, hair: 0xd8d4cc, long: true, glasses: true, top: 0x8a5f7a, bottom: 0x4a4038, shoes: 0x3a2a1e },
		stranger(S.KNITTER, { sit: true, seatH: 0.45, idleKinds: ["tap", "look", "phone"] }),
	);
	const tourist = npc(
		subway,
		-4.2,
		0.55,
		-Math.PI / 2,
		{
			skin: 0xf0c8a8,
			hair: 0xd9b46a,
			top: 0xffeb57,
			bottom: 0x6a5a3a,
			shorts: true,
			shoes: 0xf4f1e8,
			hat: 0xe9e2cf,
			pom: false,
			shades: 0x111214,
		},
		stranger(S.TOURIST, { idleKinds: ["look", "look", "phone", "scratch"] }),
	);
	const busker = npc(
		subway,
		-1.6,
		-0.55,
		Math.PI / 2,
		{
			skin: 0xc99a78,
			hair: 0x191513,
			stubble: true,
			top: 0x7a3b2f,
			bottom: 0x2a2d33,
			shoes: 0x1c1c1c,
			hat: 0x2a2a2a,
			pom: false,
		},
		stranger(S.BUSKER, { idleKinds: ["talk", "talk", "shift"] }),
	);
	const teen = npc(
		subway,
		2.2,
		1.05,
		Math.PI,
		{
			skin: 0xd9ad8c,
			hair: 0x2a1e16,
			top: 0x17181c,
			cloth: "zip",
			bottom: 0x2b3a52,
			shoes: 0xff4fa3,
			hat: 0x2fb5aa,
			pom: false,
		},
		stranger(S.TEEN, { sit: true, seatH: 0.45, idleKinds: ["phone", "phone", "tap"] }),
	);
	const sleeper = npc(
		subway,
		4.2,
		-1.05,
		0,
		{ skin: 0xe6c1a1, hair: 0x9a9388, top: 0x355e6e, bottom: 0x2a2d33, shoes: 0x1c1c1c, scarf: 0xa3342b },
		stranger(S.SLEEPER, { sit: true, seatH: 0.45, lean: 0.3, watcher: false, idleKinds: ["lean"] }),
	);
	sleeper.pose = "think";
	const cyclist = npc(
		subway,
		7.6,
		0.5,
		-Math.PI / 2,
		{
			skin: 0xe9c4a6,
			hair: 0x6a4a2a,
			top: 0x3f6b3a,
			cloth: "zip",
			bottom: 0x17181c,
			shoes: 0x1c1c1c,
			hat: 0xd9b44a,
			pom: false,
		},
		stranger(S.CYCLIST, { bumpLines: S.B.subway.cyclistBump, bumpNote: "Cyklisten är sur. Karma −1." }),
	);
	createBike(scene, subway.offsetX + 8.3, 0.75);
	const inspector = walker(
		subway,
		[
			[8.6, -0.35, 2],
			[-8.6, -0.35, 2],
		],
		{
			skin: 0xd9ad8c,
			hair: 0x2a1e16,
			bob: true,
			top: 0x2f4f6b,
			cloth: "shirt",
			bottom: 0x2a2d33,
			shoes: 0x1c1c1c,
			hat: 0x2f4f6b,
			pom: false,
		},
		stranger(S.INSPECTOR, { speed: 0.9, bumpLines: S.B.subway.inspectorBump, bumpNote: "Kontrollanten noterar dig." }),
	);
	const commuter = walker(
		subway,
		[
			[-9, 0.35, 3],
			[5, 0.35, 3],
		],
		{
			skin: 0xf0d0b4,
			hair: 0x7a5a3a,
			long: true,
			top: 0xece5d2,
			cloth: "puffer",
			puff: true,
			bottom: 0x17181c,
			shoes: 0x17181c,
		},
		stranger(S.COMMUTER, {
			texting: true,
			bumpLines: S.B.subway.commuterBump,
			bumpNote: "Pendlaren suckar. Charm −1.",
		}),
	);

	// Gym regulars
	const gymGuy = npc(
		gym,
		1.9,
		-3.7,
		Math.PI,
		{
			skin: 0xc98a58,
			hair: 0x141010,
			top: 0x15171a,
			cloth: "skin",
			sleeve: 0xc98a58,
			bottom: 0x2f4f6b,
			shorts: true,
			shoes: 0xf4f1e8,
		},
		stranger(S.GYM_GUY, { bumpLines: S.B.gym.gymGuyBump, idleKinds: ["look"] }),
	);
	gymGuy.pose = "flex";
	const gymJogger = walker(
		gym,
		[
			[1.4, 3.6, 0.5],
			[3.0, 3.6, 0.5],
			[3.0, 0.6, 0.5],
			[1.4, 0.6, 0.5],
		],
		{
			skin: 0xe3b592,
			hair: 0x6a4a2a,
			top: 0x2fb5aa,
			cloth: "zip",
			bottom: 0x17181c,
			shoes: 0xf4f1e8,
			sole: 0xff4fa3,
			chunky: true,
		},
		{ speed: 2.6, jogger: true, role: S.GYM_GUY, voice: S.VOICE_PROFILES[S.GYM_GUY], bumpLines: S.B.gym.gymGuyBump },
	);

	// Locker room: towels and vests only
	const towel = (skin, hair, extra) =>
		withCss(
			Object.assign(
				{ skin, hair, top: 0xf4f1e8, sleeve: skin, cloth: "skin", bottom: 0xf4f1e8, shorts: true, shoes: skin },
				extra,
			),
		);
	const towelExtra = stranger(S.TOWEL_MAN, {
		bumpLines: S.B.locker.towelBump,
		bumpNote: "Handduksincident undviken. Nästan.",
	});
	const towelMen = [
		walker(
			locker,
			[
				[-3.5, 0.25, 2],
				[4.5, 0.25, 1.5],
			],
			towel(0xe6c1a1, 0x3a2a1e),
			Object.assign({}, towelExtra),
		),
		walker(
			locker,
			[
				[4.5, 2.9, 1],
				[-3.8, 2.9, 2.5],
			],
			towel(0x8a5a3c, 0x141010, { stubble: true }),
			Object.assign({}, towelExtra),
		),
	];
	const mirrorGuy = npc(
		locker,
		LOCKER.mirror[0] - 0.4,
		LOCKER.mirror[1],
		Math.PI / 2,
		towel(0xc98a58, 0x141010, { top: 0x15171a }),
		stranger(S.GYM_GUY, { bumpLines: S.B.gym.gymGuyBump }),
	);
	mirrorGuy.pose = "flex";
	const pensioner = npc(
		locker,
		LOCKER.pensioner[0],
		LOCKER.pensioner[1] + 0.05,
		0,
		towel(0xe9c4a6, 0xd8d4cc, { glasses: true }),
		stranger(S.PENSIONER, { sit: true, seatH: 0.45, bumpLines: S.B.locker.pensionerBump }),
	);

	const walkers = [inspector, commuter, gymJogger, ...towelMen];
	const strangers = [knitter, tourist, busker, teen, sleeper, cyclist, gymGuy, mirrorGuy, pensioner];
	const crowd = [...walkers, ...strangers];
	const family = [kriss, mamma, pappa, mikael, erik];
	const allPeople = [marcus, ...family, ...pupils, ...crowd];

	// Subtitle speaker name -> the person who talks
	const actorsBySpeaker = { [S.MARCUS]: marcus };
	for (const person of [...family, ...pupils, ...strangers, ...walkers]) {
		if (person.role && !actorsBySpeaker[person.role]) actorsBySpeaker[person.role] = person;
	}
	// The gym regular who speaks in the locker room is the one at the mirror there
	const speakerInArea = (speaker, area) =>
		allPeople.find((person) => person.role === speaker && person.area === area) || actorsBySpeaker[speaker];

	return {
		marcus,
		kriss,
		mamma,
		pappa,
		mikael,
		erik,
		pupils,
		strangers: { knitter, tourist, busker, teen, sleeper, cyclist, inspector, commuter, gymGuy, mirrorGuy, pensioner },
		walkers,
		allPeople,
		actorsBySpeaker,
		speakerInArea,
	};
}
