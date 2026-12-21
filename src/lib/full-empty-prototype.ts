/**
 * THROWAWAY PROTOTYPE — Full or empty redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * FULL_EMPTY_LEVELS + pickRounds + SCENE_ANSWER with a seeded random source:
 *   A Picnic answer cards (pk-) — sunny gingham picnic blanket, wooden board.
 *   B Delivery sorting bins (dl-) — parcel depot conveyor belt and sorting bins.
 *   C Cupboard peek doors (cd-) — cosy kitchen counter and two cupboard doors.
 * Reuses only the shared BatchSceneArt (game="full-empty"), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti. No new art keys or
 * messages. Never merged.
 */
import {
	FULL_EMPTY_LEVELS,
	FULL_EMPTY_ROUNDS,
	MAX_FULL_EMPTY_LEVEL,
	SCENE_ANSWER,
	getFullEmptyLevel,
	pickRounds,
	type FullEmptyId,
	type FullEmptyLevelConfig,
	type FullEmptyRound,
	type FullEmptyScene
} from './full-empty.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pk' | 'dl' | 'cd';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'pk',
		label: 'Picnic answer cards',
		tagline: 'Tap the Full or Empty card on the picnic blanket',
		subtitle:
			'A sunny gingham picnic blanket with Bunny, a hamper and butterflies. The bowl, glass or box sits on a wooden board; tap the matching Full or Empty card on the cloth.',
		helperIdle: 'Tap the Full or Empty card on the picnic blanket.',
		helperWrong: 'Not that card — look inside the container and try again!'
	},
	{
		key: 'B',
		prefix: 'dl',
		label: 'Delivery sorting bins',
		tagline: 'Tap the Full or Empty bin to sort the container',
		subtitle:
			'A little parcel depot with a conveyor belt and wooden shelves. The container rides the belt; tap the bin labelled Full or Empty to sort it.',
		helperIdle: 'Tap the Full or Empty bin to sort the container.',
		helperWrong: 'Not that bin — check the container and try again!'
	},
	{
		key: 'C',
		prefix: 'cd',
		label: 'Cupboard peek doors',
		tagline: 'Tap the Full or Empty cupboard door to peek inside',
		subtitle:
			'A cosy kitchen with a tiled wall, a shelf and a wooden counter. The container sits on the counter; tap the matching Full or Empty cupboard door to peek inside.',
		helperIdle: 'Tap the Full or Empty cupboard door to peek inside.',
		helperWrong: 'Not that door — look inside the container and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** All six shared full-empty scenes from the real game rules, in ladder order. */
export const DEMO_SCENES: FullEmptyScene[] = [
	'bowl-full',
	'glass-full',
	'box-full',
	'bowl-empty',
	'glass-empty',
	'box-empty'
];

export const TOTAL_HONEY_PIPS = FULL_EMPTY_ROUNDS;
export const TOTAL_DEMO_BOARDS = 4;

export interface FullEmptyDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: FullEmptyScene;
	answer: FullEmptyId;
	options: FullEmptyId[];
	answerIndex: number;
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), drawn from a real seeded pickRounds deal. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number; roundIndex: number }> = [
	{ id: 1, level: 1, seed: 1, roundIndex: 0 },
	{ id: 2, level: 4, seed: 12, roundIndex: 1 },
	{ id: 3, level: 7, seed: 5, roundIndex: 0 },
	{ id: 4, level: 10, seed: 1, roundIndex: 2 }
];

/** Deterministic PRNG (mulberry32) so demo boards are stable across builds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
}): FullEmptyDemoBoard {
	const config: FullEmptyLevelConfig | undefined = getFullEmptyLevel(spec.level);
	if (!config) throw new Error(`Missing FULL_EMPTY_LEVELS entry for level ${spec.level}`);
	if (!FULL_EMPTY_LEVELS.some((entry) => entry.level === config.level)) {
		throw new Error(`Level ${spec.level} is not listed in FULL_EMPTY_LEVELS`);
	}
	const dealt = pickRounds(config, seeded(spec.seed));
	if (dealt.length !== FULL_EMPTY_ROUNDS) {
		throw new Error(
			`Level ${spec.level}: pickRounds dealt ${dealt.length} rounds, expected ${FULL_EMPTY_ROUNDS}`
		);
	}
	const round: FullEmptyRound | undefined = dealt[spec.roundIndex];
	if (!round) {
		throw new Error(`Level ${spec.level}: missing round ${spec.roundIndex} in seeded deal`);
	}
	if (!config.scenes.includes(round.scene)) {
		throw new Error(
			`Level ${spec.level}: scene ${round.scene} is not allowed by FULL_EMPTY_LEVELS`
		);
	}
	if (round.answer !== SCENE_ANSWER[round.scene]) {
		throw new Error(`Scene ${round.scene}: answer ${round.answer} disagrees with SCENE_ANSWER`);
	}
	if (
		round.options.length !== 2 ||
		!round.options.includes('full') ||
		!round.options.includes('empty') ||
		round.options[0] === round.options[1]
	) {
		throw new Error(`Scene ${round.scene}: options must be one full and one empty`);
	}
	const answerIndex = round.options.indexOf(round.answer);
	if (answerIndex < 0) {
		throw new Error(
			`Scene ${round.scene}: options ${round.options.join('/')} omit ${round.answer}`
		);
	}
	return {
		id: spec.id,
		level: spec.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		answerIndex,
		label: `Level ${config.level} · ${round.scene} · ${round.answer} · options ${round.options.join('/')}`
	};
}

function validateDemoBoards(boards: FullEmptyDemoBoard[]): void {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (boards.map((b) => b.level).join() !== '1,4,7,10') {
		throw new Error(
			`Demo boards must mirror levels 1,4,7,10 (got ${boards.map((b) => b.level).join()})`
		);
	}
	if (MAX_FULL_EMPTY_LEVEL !== 10) {
		throw new Error(`Expected MAX_FULL_EMPTY_LEVEL 10, got ${MAX_FULL_EMPTY_LEVEL}`);
	}
	for (const board of boards) {
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Board ${board.id}: answer mismatch for ${board.scene}`);
		}
		if (board.options[board.answerIndex] !== board.answer) {
			throw new Error(`Board ${board.id}: answerIndex does not point at ${board.answer}`);
		}
		if (board.answerIndex !== 0 && board.answerIndex !== 1) {
			throw new Error(`Board ${board.id}: answerIndex must be 0 or 1`);
		}
		if (!['full', 'empty'].includes(board.answer)) {
			throw new Error(`Board ${board.id}: unknown answer ${board.answer}`);
		}
	}
	const answers = new Set(boards.map((b) => b.answer));
	if (!answers.has('full') || !answers.has('empty')) {
		throw new Error('Demo boards must cover both full and empty answers');
	}
	const sides = new Set(boards.map((b) => b.answerIndex));
	if (!sides.has(0) || !sides.has(1)) {
		throw new Error('Demo boards must cover both option sides (left and right)');
	}
	const orders = new Set(boards.map((b) => b.options.join('/')));
	if (!orders.has('full/empty') || !orders.has('empty/full')) {
		throw new Error('Demo boards must cover both option orders');
	}
	for (const kind of ['bowl', 'glass', 'box']) {
		if (!boards.some((b) => b.scene.startsWith(kind))) {
			throw new Error(`Demo boards must cover the ${kind} container`);
		}
	}
}

/** Four validated boards mirroring levels 1, 4, 7 and 10. Throws on any mismatch. */
export const DEMO_BOARDS: FullEmptyDemoBoard[] = (() => {
	const boards = DEMO_SPECS.map(demoBoard);
	validateDemoBoards(boards);
	return boards;
})();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneArtKey(scene: FullEmptyScene): string {
	return `batch.full-empty.${scene}`;
}
