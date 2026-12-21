/**
 * THROWAWAY PROTOTYPE — Clean or dirty redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * CLEAN_DIRTY_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Wash-day baskets (wb-) — sunny yard, clothesline, wooden bench, two baskets.
 *   B Kitchen sink dial (sk-) — tiled kitchen, sink + faucet, two-half dial knob.
 *   C Inspector Bunny's stamps (st-) — detective desk, lens card, two rubber stamps.
 * Reuses only the shared BatchSceneArt (game="clean-dirty"), BunnyFace
 * (face.happy), FruitArt (apple + watermelon win card) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	CLEAN_DIRTY_LEVELS,
	CLEAN_DIRTY_ROUNDS,
	SCENE_ANSWER,
	getCleanDirtyLevel,
	pickRounds,
	type CleanDirtyId,
	type CleanDirtyLevelConfig,
	type CleanDirtyRound,
	type CleanDirtyScene
} from './clean-dirty.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'wb' | 'sk' | 'st';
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
		prefix: 'wb',
		label: 'Wash-day baskets',
		tagline: 'Tap the clean basket or the muddy basket to sort the picture',
		subtitle:
			'A sunny wash-day yard with a clothesline, wooden bench and Bunny as helper. Tap the sparkling clean basket or the muddy dirty basket to sort the picture.',
		doneTitle: 'Wash day sorted!',
		doneSubtitle: 'Every picture went to the right basket.',
		helperIdle: 'Tap the clean basket or the dirty basket.',
		helperWrong: 'Not that basket — look closely and try again!'
	},
	{
		key: 'B',
		prefix: 'sk',
		label: 'Kitchen sink dial',
		tagline: 'Turn the sink dial to clean or dirty',
		subtitle:
			'A tiled kitchen sink with a faucet, soap bubbles and Bunny as dishwasher. Tap the clean or dirty half of the big dial to answer.',
		doneTitle: 'Sink dial sorted!',
		doneSubtitle: 'Every picture got the right setting.',
		helperIdle: 'Tap clean or dirty on the sink dial.',
		helperWrong: 'Not that setting — look closely and try again!'
	},
	{
		key: 'C',
		prefix: 'st',
		label: "Inspector Bunny's stamps",
		tagline: "Stamp the picture card clean or dirty with Bunny's rubber stamps",
		subtitle:
			'A detective desk with a magnifying lens over the picture card and Bunny as inspector. Tap the clean stamp or the dirty stamp to mark the card.',
		doneTitle: 'Inspection stamped!',
		doneSubtitle: 'Every card got the right stamp.',
		helperIdle: 'Tap the clean stamp or the dirty stamp.',
		helperWrong: 'Not that stamp — look closely and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = CLEAN_DIRTY_ROUNDS;

export const DEMO_SCENES: CleanDirtyScene[] = [
	'clean-plate',
	'clean-shirt',
	'soap',
	'messy-plate',
	'muddy-shoes',
	'stain'
];

export const DEMO_ANSWERS: CleanDirtyId[] = ['clean', 'dirty'];

export interface CleanDirtyDemoBoard {
	id: number;
	level: number;
	seed: number;
	scene: CleanDirtyScene;
	answer: CleanDirtyId;
	options: CleanDirtyId[];
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), each dealt by seeded pickRounds. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number }> = [
	{ id: 1, level: 1, seed: 8 },
	{ id: 2, level: 4, seed: 2 },
	{ id: 3, level: 7, seed: 6 },
	{ id: 4, level: 10, seed: 3 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic PRNG (mulberry32) so the demo boards never drift. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: { id: number; level: number; seed: number }): CleanDirtyDemoBoard {
	const config: CleanDirtyLevelConfig | undefined = getCleanDirtyLevel(spec.level);
	if (!config) throw new Error(`Missing CLEAN_DIRTY_LEVELS entry for level ${spec.level}`);
	const rounds: CleanDirtyRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== CLEAN_DIRTY_ROUNDS) {
		throw new Error(
			`Level ${spec.level} dealt ${rounds.length} rounds, expected ${CLEAN_DIRTY_ROUNDS}`
		);
	}
	const round = rounds[0];
	if (!round) throw new Error(`Level ${spec.level} seed ${spec.seed} dealt no first round`);
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`Level ${spec.level} dealt scene ${round.scene} outside its scene pool`);
	}
	const expectedAnswer = SCENE_ANSWER[round.scene];
	if (round.answer !== expectedAnswer) {
		throw new Error(
			`Scene ${round.scene} answered ${round.answer}, SCENE_ANSWER says ${expectedAnswer}`
		);
	}
	const sortedOptions = [...round.options].sort().join(',');
	if (round.options.length !== 2 || sortedOptions !== 'clean,dirty') {
		throw new Error(`Scene ${round.scene} dealt options [${round.options.join(', ')}]`);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Scene ${round.scene} answer ${round.answer} is not among its options`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.scene} → ${round.answer} · choices ${round.options.join('/')}`
	};
}

function validateDemoBoards(boards: CleanDirtyDemoBoard[]): CleanDirtyDemoBoard[] {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (boards.map((b) => b.level).join(',') !== '1,4,7,10') {
		throw new Error(
			`Demo boards must mirror levels 1,4,7,10 (got ${boards.map((b) => b.level).join(',')})`
		);
	}
	if (boards.map((b) => b.id).join(',') !== '1,2,3,4') {
		throw new Error('Demo board ids must run 1..4');
	}
	for (const b of boards) {
		if (!DEMO_SCENES.includes(b.scene)) throw new Error(`Unknown demo scene ${b.scene}`);
		if (SCENE_ANSWER[b.scene] !== b.answer) {
			throw new Error(`Board ${b.id}: ${b.scene} answer mismatch`);
		}
		if ([...b.options].sort().join(',') !== 'clean,dirty') {
			throw new Error(`Board ${b.id}: options must be clean + dirty`);
		}
		if (!b.options.includes(b.answer))
			throw new Error(`Board ${b.id}: answer missing from options`);
	}
	if (new Set(boards.map((b) => b.scene)).size !== boards.length) {
		throw new Error('Demo boards must use four distinct scenes');
	}
	if (new Set(boards.map((b) => b.answer)).size !== DEMO_ANSWERS.length) {
		throw new Error('Demo boards must cover both clean and dirty answers');
	}
	if (new Set(boards.map((b) => b.options.join(','))).size !== 2) {
		throw new Error('Demo boards must cover both option orders');
	}
	return boards;
}

export const DEMO_BOARDS: CleanDirtyDemoBoard[] = validateDemoBoards(DEMO_SPECS.map(demoBoard));

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Message key for a clean / dirty choice — reuses the existing localized copy. */
export function optionMessageKey(value: CleanDirtyId): 'cleandirty_clean' | 'cleandirty_dirty' {
	return value === 'clean' ? 'cleandirty_clean' : 'cleandirty_dirty';
}

/** All levels in the real ladder, exposed for source-level banner copy. */
export const TOTAL_RULE_LEVELS = CLEAN_DIRTY_LEVELS.length;
