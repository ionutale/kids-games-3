/**
 * THROWAWAY PROTOTYPE — Near or far redesign, round 2 (distance-lever
 * interaction + sticker/UI iterations).
 *
 * Round 1 picked C Distance lever. Round 2 keeps that mechanic (a round
 * telescope lens holding the shared NearFarArt picture with a wooden distance
 * lever: knob centred, first option at the left stop, second option at the
 * right stop) and iterates three genuinely distinct interaction + art/UI
 * refinements over the same four demo boards mirroring the level ladder
 * (levels 1, 4, 7 and 10), validated at module load against
 * NEAR_FAR_LEVELS + getNearFarLevel + pickRounds + SCENE_ANSWER + NEAR_FAR_ROUNDS:
 *   A gh Golden-hour brass lever — sunset rooftop observatory with LumiSun,
 *     layered hills and a brass telescope; dragging the chunky brass lever
 *     previews the zoom live and lights the nearest stop.
 *   B mn Moonlit focus rail — midnight hilltop with stars, crescent moon,
 *     pines, dome and fireflies; indigo telescope with a glowing iris that
 *     opens for near / shuts for far, huge dock-card stops and a star knob.
 *   C md Meadow detent lever — sunny morning meadow with clouds, apple trees,
 *     flowers, butterflies and bunting; toy wooden telescope and a chunky
 *     knurled lever with three clicky detents and padded stops.
 * Reuses only the shared NearFarArt, BunnyFace (face.happy), LumiSun,
 * FruitArt (apple + watermelon win stickers) and Confetti. No new art keys or
 * messages. Never merged.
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
	prefix: 'gh' | 'mn' | 'md';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
	timeOfDay: string;
	interaction: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'gh',
		label: 'Golden-hour brass lever',
		tagline: 'Drag the brass lever with live zoom preview, or tap a stop',
		subtitle:
			'A sunset rooftop observatory: a brass telescope holds the shared picture while you drag the lever — the lens previews the zoom live. Release past the notch, tap a stop, or use ←/→.',
		doneTitle: 'Sunset focus complete!',
		doneSubtitle: 'Every picture found its distance in the sunset.',
		helperIdle: 'Drag the brass lever toward Near or Far — or tap a stop.',
		helperWrong: 'Not that end — look how big the object looks and try again!',
		timeOfDay: 'Golden hour',
		interaction: 'Drag with live zoom preview • tap stops • ←/→'
	},
	{
		key: 'B',
		prefix: 'mn',
		label: 'Moonlit focus rail',
		tagline: 'Tap the big night docks or slide the star knob in the moonlight',
		subtitle:
			'A moonlit hilltop observatory: an indigo telescope with a glowing iris sits above a night focus rail. Tap a big dock, slide the star knob or use ←/→.',
		doneTitle: 'Starlight focus complete!',
		doneSubtitle: 'Every picture found its distance under the stars.',
		helperIdle: 'Slide the star knob toward Near or Far — or tap a big dock.',
		helperWrong: 'Not that dock — check how big the object looks and try again!',
		timeOfDay: 'Midnight',
		interaction: 'Giant dock tap targets • star-knob drag • ←/→'
	},
	{
		key: 'C',
		prefix: 'md',
		label: 'Meadow detent lever',
		tagline: 'Pull the chunky wooden lever through clicky detents in the meadow',
		subtitle:
			'A sunny meadow lookout: a chunky wooden lever clicks through three detents under a toy telescope. Pull the knob, tap a padded stop or use ←/→.',
		doneTitle: 'Lookout focus complete!',
		doneSubtitle: 'Every picture found its distance in the meadow.',
		helperIdle: 'Pull the wooden lever to Near or Far — or tap a padded stop.',
		helperWrong: 'Not that pad — look how big the object looks and try again!',
		timeOfDay: 'Sunny morning',
		interaction: 'Clicky detents on knob drag • padded stops • ←/→'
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

/**
 * Re-validates the demo boards against the real rules at module load: every
 * board must name an existing level config, use a scene allowed at that level,
 * match SCENE_ANSWER, replay identically from pickRounds with its seed, carry
 * a near/far option permutation holding the answer, and together the four
 * boards must mirror levels 1/4/7/10, cover both answers, both option orders,
 * all four answer positions and four distinct scenes. Throws on any mismatch.
 */
export function validateDemoBoards(boards: readonly NearFarDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== TOTAL_DEMO_BOARDS || boards.length !== 4) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (TOTAL_HONEY_PIPS !== NEAR_FAR_ROUNDS) {
		throw new Error(`TOTAL_HONEY_PIPS ${TOTAL_HONEY_PIPS} differs from NEAR_FAR_ROUNDS`);
	}
	if (boards.map((b) => b.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4 in order');
	}
	const seenLevels: number[] = [];
	for (const board of boards) {
		const config: NearFarLevelConfig | undefined = getNearFarLevel(board.level);
		if (!config || !NEAR_FAR_LEVELS.includes(config)) {
			throw new Error(`Board ${board.id}: missing NEAR_FAR_LEVELS entry for level ${board.level}`);
		}
		if (!config.scenes.includes(board.scene)) {
			throw new Error(
				`Board ${board.id}: scene ${board.scene} is not allowed at level ${board.level}`
			);
		}
		if (SCENE_ANSWER[board.scene] !== board.answer) {
			throw new Error(
				`Board ${board.id}: SCENE_ANSWER[${board.scene}] is ${SCENE_ANSWER[board.scene]}, expected ${board.answer}`
			);
		}
		const replayed = pickRounds(config, seeded(board.seed))[board.roundIndex];
		if (!replayed) {
			throw new Error(
				`Board ${board.id}: seed ${board.seed} deals no round ${board.roundIndex} for level ${board.level}`
			);
		}
		if (
			replayed.scene !== board.scene ||
			replayed.answer !== board.answer ||
			replayed.options.join() !== board.options.join()
		) {
			throw new Error(
				`Board ${board.id}: pickRounds replay is ${replayed.scene}/${replayed.answer} [${replayed.options.join(', ')}], expected ${board.scene}/${board.answer} [${board.options.join(', ')}]`
			);
		}
		const sortedOptions = [...board.options].sort().join();
		if (
			!Array.isArray(board.options) ||
			board.options.length !== 2 ||
			sortedOptions !== 'far,near' ||
			!board.options.includes(board.answer)
		) {
			throw new Error(
				`Board ${board.id}: options must be a near/far permutation holding the answer`
			);
		}
		seenLevels.push(config.level);
	}
	if (seenLevels.join() !== '1,4,7,10') {
		throw new Error(`Demo boards must mirror levels 1,4,7,10 (got ${seenLevels.join()})`);
	}
	if (boards.filter((b) => b.answer === 'near').length !== 2) {
		throw new Error('Demo boards must cover both answers twice (near/far)');
	}
	if (
		!boards.some((b) => b.options.join() === 'near,far') ||
		!boards.some((b) => b.options.join() === 'far,near')
	) {
		throw new Error('Demo boards must cover both option orders [near, far] and [far, near]');
	}
	const positions = new Set(boards.map((b) => `${b.answer}@${b.options.indexOf(b.answer)}`));
	if (positions.size !== 4) {
		throw new Error('Demo boards must cover all four answer positions');
	}
	if (new Set(boards.map((b) => b.scene)).size !== 4) {
		throw new Error('Demo boards must use four distinct scenes');
	}
}

validateDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
