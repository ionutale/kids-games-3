/**
 * THROWAWAY PROTOTYPE — Near or far redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * NEAR_FAR_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Camera viewfinder (vf-) — sunny sky, wooden viewfinder with the shared
 *     NearFarArt picture, Bunny as photographer, two big word tiles below.
 *   B Sort the picture (sp-) — sunny meadow, floating picture card, wooden
 *     sorting counter and two pads (big near pad / small far pad).
 *   C Distance lever (dl-) — telescope lens with the shared NearFarArt
 *     picture and a wooden distance lever (knob in the middle, stop each end).
 * Reuses only the shared NearFarArt, BunnyFace (face.happy), FruitArt (apple +
 * watermelon win stickers) and Confetti. No new art keys or messages. Never merged.
 */
import {
	NEAR_FAR_LEVELS,
	NEAR_FAR_ROUNDS,
	SCENE_ANSWER,
	getNearFarLevel,
	pickRounds,
	type NearFarId,
	type NearFarLevelConfig,
	type NearFarRound,
	type NearFarScene
} from './near-far.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'vf' | 'sp' | 'dl';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'vf',
		label: 'Camera viewfinder',
		tagline: 'Tap Near or Far under the camera viewfinder to focus the picture',
		subtitle:
			'A sunny sky with a wooden camera viewfinder holding the shared NearFarArt picture, Bunny as photographer and two big word tiles underneath. Tap the word that matches how big the object looks.',
		doneTitle: 'Camera roll complete!',
		doneSubtitle: 'Every picture found its distance.',
		helperIdle: 'Tap the word that matches the picture — is it near or far?',
		helperWrong: 'Not that one — look how big the object looks and try again!'
	},
	{
		key: 'B',
		prefix: 'sp',
		label: 'Sort the picture',
		tagline: 'Sort the picture card into the big near pad or the small far pad',
		subtitle:
			'A sunny meadow with a wooden sorting counter, Bunny as sorter and two pads: a big close-up pad and a small far pad. Sort the picture card into the pad that matches how big the object looks.',
		doneTitle: 'Sorting complete!',
		doneSubtitle: 'Every picture found its distance.',
		helperIdle: 'Sort the picture card into the near pad or the far pad.',
		helperWrong: 'Not that pad — check the size of the object and try again!'
	},
	{
		key: 'C',
		prefix: 'dl',
		label: 'Distance lever',
		tagline: 'Slide the lever to the near or far end to match the picture',
		subtitle:
			'A telescope view of the shared NearFarArt picture with Bunny as spotter and a wooden distance lever: knob in the middle, a big stop at each end. Slide the knob or tap a stop to match how big the object looks.',
		doneTitle: 'Focus complete!',
		doneSubtitle: 'Every picture found its distance.',
		helperIdle: 'Slide the lever to Near or Far for the picture.',
		helperWrong: 'Not that end — look how big the object looks and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = NEAR_FAR_ROUNDS;

/** The six shared NearFarArt scenes, in rules order. */
export const SHARED_SCENES: NearFarScene[] = [
	'ball-near',
	'tree-far',
	'bird-near',
	'moon-far',
	'car-near',
	'hill-far'
];

export interface NearFarDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: NearFarScene;
	answer: NearFarId;
	options: NearFarId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: NearFarScene;
	answer: NearFarId;
	options: NearFarId[];
}

/**
 * One board per mirror level (1, 4, 7, 10). Each spec names a real round that
 * pickRounds deals for that level with a seeded RNG; the four boards cover
 * both answers (near/far), both option orders and all four answer positions
 * (near left, far left, near right, far right) across four distinct scenes.
 */
const DEMO_SPECS: DemoSpec[] = [
	{
		id: 1,
		level: 1,
		seed: 2,
		roundIndex: 2,
		scene: 'ball-near',
		answer: 'near',
		options: ['near', 'far']
	},
	{
		id: 2,
		level: 4,
		seed: 7,
		roundIndex: 2,
		scene: 'moon-far',
		answer: 'far',
		options: ['far', 'near']
	},
	{
		id: 3,
		level: 7,
		seed: 7,
		roundIndex: 0,
		scene: 'car-near',
		answer: 'near',
		options: ['far', 'near']
	},
	{
		id: 4,
		level: 10,
		seed: 5,
		roundIndex: 1,
		scene: 'hill-far',
		answer: 'far',
		options: ['near', 'far']
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG (mulberry32) used to replay pickRounds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: DemoSpec): NearFarDemoBoard {
	const config: NearFarLevelConfig | undefined = getNearFarLevel(spec.level);
	if (!config || !NEAR_FAR_LEVELS.includes(config)) {
		throw new Error(`Missing NEAR_FAR_LEVELS entry for level ${spec.level}`);
	}
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} does not include scene ${spec.scene}`);
	}
	if (SCENE_ANSWER[spec.scene] !== spec.answer) {
		throw new Error(`SCENE_ANSWER[${spec.scene}] does not match ${spec.answer}`);
	}
	const rounds = pickRounds(config, seeded(spec.seed));
	const round: NearFarRound | undefined = rounds[spec.roundIndex];
	if (!round) {
		throw new Error(`Seed ${spec.seed} dealt no round ${spec.roundIndex} for level ${spec.level}`);
	}
	if (round.scene !== spec.scene || round.answer !== spec.answer) {
		throw new Error(
			`Level ${spec.level} seed ${spec.seed} round ${spec.roundIndex} is ${round.scene}/${round.answer}, expected ${spec.scene}/${spec.answer}`
		);
	}
	if (round.options.join() !== spec.options.join()) {
		throw new Error(
			`Level ${spec.level} seed ${spec.seed} round ${spec.roundIndex} options [${round.options.join(', ')}] differ from spec`
		);
	}
	if ([...round.options].sort().join() !== 'far,near' || !round.options.includes(round.answer)) {
		throw new Error(`Board ${spec.id} options must be a near/far permutation holding the answer`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.scene} · ${round.answer} · options [${round.options.join(', ')}]`
	};
}

export const DEMO_BOARDS: NearFarDemoBoard[] = DEMO_SPECS.map(demoBoard);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
