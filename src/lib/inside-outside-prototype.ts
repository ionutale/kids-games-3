/**
 * THROWAWAY PROTOTYPE — Inside or outside redesign, round 2 (doorstep iterations).
 *
 * Round 1 prototyped three mechanics and the pick was A Doorstep home, with a
 * request for massive improvements. Round 2 iterates that chosen mechanic three
 * ways over the same four demo boards mirroring the level ladder (levels 1, 4, 7
 * and 10), reusing only the shared InsideOutsideArt (6 place scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti:
 *   A Sunny cottage doorstep — daytime tap: tap the inside front door or the
 *     outside garden gate on a layered honey-stucco cottage.
 *   B Twilight lantern porch — dusk drag + tap: drag the round scene medallion
 *     onto the inside door or outside gate, or tap either.
 *   C Autumn sticker lodge — golden-hour sticker drag + tap: drag or tap a
 *     die-cut Inside / Outside sticker onto the scene sticker frame.
 * No new art keys or messages. Never merged.
 */
import {
	INSIDE_OUTSIDE_LEVELS,
	INSIDE_OUTSIDE_ROUNDS,
	MAX_INSIDE_OUTSIDE_LEVEL,
	SCENE_ANSWER,
	getInsideOutsideLevel,
	pickRounds,
	type InsideOutsideId,
	type InsideOutsideRound,
	type InsideOutsideScene
} from './inside-outside.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type PrototypeInteraction = 'tap' | 'drag-scene' | 'drag-sticker';
export type PrototypeTimeOfDay = 'morning' | 'twilight' | 'golden-hour';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'hm';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
	interaction: PrototypeInteraction;
	timeOfDay: PrototypeTimeOfDay;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'hm',
		label: 'Sunny cottage doorstep',
		tagline: 'Tap the inside front door or the outside garden gate on a sunny morning',
		subtitle:
			'A sunny honey-stucco cottage with a shingled roof, drifting clouds, picket fence and flower beds. The place sits in the round attic window — tap the inside front door or the outside garden gate and the right one swings open in a honey glow.',
		doneTitle: 'Sunny doorstep complete!',
		doneSubtitle: 'Every place found its side on the sunny doorstep.',
		helperIdle: 'Tap the front door for inside or the garden gate for outside.',
		helperWrong: 'Not that one — is the place inside or outside?',
		interaction: 'tap',
		timeOfDay: 'morning'
	},
	{
		key: 'B',
		prefix: 'hm',
		label: 'Twilight lantern porch',
		tagline: 'Drag the round picture to the inside door or outside gate — or tap either',
		subtitle:
			'A moonlit indigo porch with stars, fireflies and glowing lanterns. Drag the round scene medallion from the window onto the inside door or outside gate — or just tap one — and the right one opens in warm lamp light.',
		doneTitle: 'Twilight porch complete!',
		doneSubtitle: 'Every place found its side in the lantern light.',
		helperIdle: 'Drag the round picture to a door or gate — or tap Inside or Outside.',
		helperWrong: 'Not that one — is the place inside or outside?',
		interaction: 'drag-scene',
		timeOfDay: 'twilight'
	},
	{
		key: 'C',
		prefix: 'hm',
		label: 'Autumn sticker lodge',
		tagline: 'Drag or tap a die-cut Inside / Outside sticker onto the autumn scene',
		subtitle:
			'A golden-hour autumn lodge with falling leaves, pumpkins and a glossy die-cut scene sticker. Tap an Inside or Outside sticker — or drag it onto the scene frame — and the right sticker stamps home with honey sparks.',
		doneTitle: 'Autumn sticker lodge complete!',
		doneSubtitle: 'Every place got its sticker side in the autumn light.',
		helperIdle: 'Tap a sticker or drag it onto the picture frame.',
		helperWrong: 'Not that sticker — is the place inside or outside?',
		interaction: 'drag-sticker',
		timeOfDay: 'golden-hour'
	}
];

export const PROTOTYPE_ITERATIONS = PROTOTYPE_MECHANICS;

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_SCENES: InsideOutsideScene[] = [
	'bedroom',
	'kitchen',
	'sofa',
	'park',
	'yard',
	'playground'
];

export const TOTAL_HONEY_PIPS = INSIDE_OUTSIDE_ROUNDS;
export const TOTAL_DEMO_BOARDS = 4;

export interface InsideOutsideDemoBoard {
	id: number;
	level: number;
	scene: InsideOutsideScene;
	answer: InsideOutsideId;
	options: InsideOutsideId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	scene: InsideOutsideScene;
	options: InsideOutsideId[];
}

/** One board per mirror level (1, 4, 7, 10), varied scenes and both option orders. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, scene: 'bedroom', options: ['inside', 'outside'] },
	{ id: 2, level: 4, scene: 'yard', options: ['outside', 'inside'] },
	{ id: 3, level: 7, scene: 'sofa', options: ['inside', 'outside'] },
	{ id: 4, level: 10, scene: 'playground', options: ['outside', 'inside'] }
];

function isPermutationOfBoth(options: InsideOutsideId[]): boolean {
	return (
		options.length === 2 &&
		options.includes('inside') &&
		options.includes('outside') &&
		options[0] !== options[1]
	);
}

function buildDemoBoard(spec: DemoSpec): InsideOutsideDemoBoard {
	const config = getInsideOutsideLevel(spec.level);
	if (!config) {
		throw new Error(`Missing inside-outside level config for level ${spec.level}`);
	}
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} does not allow scene ${spec.scene}`);
	}
	if (!isPermutationOfBoth(spec.options)) {
		throw new Error(`Demo board ${spec.id} must offer inside and outside once each`);
	}
	const answer = SCENE_ANSWER[spec.scene];
	return {
		id: spec.id,
		level: config.level,
		scene: spec.scene,
		answer,
		options: [...spec.options],
		label: `Level ${config.level} · ${spec.scene} → ${answer}`
	};
}

export const DEMO_BOARDS: InsideOutsideDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);

export interface DemoValidation {
	levels: number;
	seedsPerLevel: number;
	roundsChecked: number;
	demoBoards: number;
	scenesCovered: InsideOutsideScene[];
	answers: InsideOutsideId[];
}

function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Validate demo boards plus the real level ladder + pickRounds against the rules lib. */
export function validateDemoBoards(seedsPerLevel = 40): DemoValidation {
	let roundsChecked = 0;
	for (const config of INSIDE_OUTSIDE_LEVELS) {
		for (let seed = 1; seed <= seedsPerLevel; seed++) {
			const rounds: InsideOutsideRound[] = pickRounds(config, mulberry32(seed));
			if (rounds.length !== INSIDE_OUTSIDE_ROUNDS) {
				throw new Error(`Level ${config.level} dealt ${rounds.length} rounds`);
			}
			for (const round of rounds) {
				if (!config.scenes.includes(round.scene)) {
					throw new Error(`Level ${config.level} picked scene outside its config: ${round.scene}`);
				}
				if (round.answer !== SCENE_ANSWER[round.scene]) {
					throw new Error(`Round answer ${round.answer} disagrees with SCENE_ANSWER`);
				}
				if (!isPermutationOfBoth(round.options)) {
					throw new Error('Round options must be inside and outside once each');
				}
				roundsChecked += 1;
			}
		}
	}
	for (const board of DEMO_BOARDS) {
		const config = getInsideOutsideLevel(board.level);
		if (!config || !config.scenes.includes(board.scene)) {
			throw new Error(`Demo board ${board.id} scene not allowed at level ${board.level}`);
		}
		if (board.answer !== SCENE_ANSWER[board.scene] || !isPermutationOfBoth(board.options)) {
			throw new Error(`Demo board ${board.id} failed rule check`);
		}
	}
	return {
		levels: INSIDE_OUTSIDE_LEVELS.length,
		seedsPerLevel,
		roundsChecked,
		demoBoards: DEMO_BOARDS.length,
		scenesCovered: DEMO_BOARDS.map((board) => board.scene),
		answers: [...new Set(DEMO_BOARDS.map((board) => board.answer))]
	};
}

export const DEMO_BOARD_VALIDATION: DemoValidation = validateDemoBoards();

export const MAX_LEVEL_MIRROR = MAX_INSIDE_OUTSIDE_LEVEL;

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export const iterationConfig = mechanicConfig;
