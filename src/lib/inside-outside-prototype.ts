/**
 * THROWAWAY PROTOTYPE — Inside or outside redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * INSIDE_OUTSIDE_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Doorstep home (hm-) — cozy house wall, scene in the round attic window,
 *     answer by tapping the inside front door or the outside garden gate.
 *   B Garden sorting baskets (sb-) — sunny garden table, scene as a postcard,
 *     answer by sorting it into the inside or outside wicker basket.
 *   C Twilight lanterns (lm-) — moonlit hill with the scene on a hanging sign,
 *     answer by lighting the inside or outside lantern along the path.
 * Reuses only the shared InsideOutsideArt, BunnyFace (face.happy), FruitArt
 * (apple + watermelon stickers) and Confetti. No new art keys or messages.
 * Never merged.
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

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'hm' | 'sb' | 'lm';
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
		prefix: 'hm',
		label: 'Doorstep home',
		tagline: 'Tap the front door for inside or the garden gate for outside',
		subtitle:
			'A cozy house wall with the place in its round attic window. Tap the inside front door or the outside garden gate to answer — the right door swings open with a honey glow.',
		doneTitle: 'Doorstep home complete!',
		doneSubtitle: 'Every place found its side.',
		helperIdle: 'Tap the door for inside or the gate for outside.',
		helperWrong: 'Not that one — is the place inside or outside?'
	},
	{
		key: 'B',
		prefix: 'sb',
		label: 'Garden sorting baskets',
		tagline: 'Sort the picture postcard into the inside or outside basket',
		subtitle:
			'A sunny garden table with the place as a pinned postcard and two wicker baskets. Tap the basket to sort the postcard inside or outside — the right basket catches it with a honey glow.',
		doneTitle: 'Sorting baskets complete!',
		doneSubtitle: 'Every postcard landed in the right basket.',
		helperIdle: 'Sort the picture into the inside or outside basket.',
		helperWrong: 'Not that basket — check where the place belongs!'
	},
	{
		key: 'C',
		prefix: 'lm',
		label: 'Twilight lanterns',
		tagline: 'Light the inside or outside lantern for the picture on the sign',
		subtitle:
			'A moonlit hill with the place on a hanging sign and two lanterns along the path. Tap a lantern to answer - the right lantern lights up honey and the stars twinkle.',
		doneTitle: 'Twilight lanterns complete!',
		doneSubtitle: 'Every lantern lit the right way.',
		helperIdle: 'Light the inside lantern or the outside lantern.',
		helperWrong: 'Not that lantern — is it inside or outside?'
	}
];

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
