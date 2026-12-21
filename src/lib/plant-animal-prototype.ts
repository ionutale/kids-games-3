/**
 * THROWAWAY PROTOTYPE — Plant or animal redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * PLANT_ANIMAL_LEVELS + pickRounds + SUBJECT_ANSWER + PLANT_ANIMAL_ROUNDS:
 *   A Garden gate sort (gg-) — sunny garden, two wooden gates on a path.
 *   B Field guide tabs (fg-) — naturalist's desk, file card with index tabs.
 *   C Nature wheel (nw-) — explorer's dial split into two halves round a hub.
 * Reuses only the shared PlantAnimalArt, BunnyFace (face.happy), FruitArt
 * (realistic apple + watermelon) and Confetti. No new art keys or messages.
 * Never merged.
 */
import {
	MAX_PLANT_ANIMAL_LEVEL,
	PLANT_ANIMAL_LEVELS,
	PLANT_ANIMAL_ROUNDS,
	SUBJECT_ANSWER,
	getPlantAnimalLevel,
	pickRounds,
	type PlantAnimalId,
	type PlantAnimalLevelConfig,
	type PlantAnimalRound,
	type PlantAnimalSubject
} from './plant-animal.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'gg' | 'fg' | 'nw';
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
		prefix: 'gg',
		label: 'Garden gate sort',
		tagline: 'Tap the Plant or Animal gate to sort the living thing',
		subtitle:
			'A sunny garden with a picket fence, two wooden gates, flower beds, butterflies and Bunny as gardener. Tap the gate that matches the living thing.',
		doneTitle: 'Garden gates sorted!',
		doneSubtitle: 'Every living thing found its side.',
		helperIdle: 'Tap the gate that matches the living thing.',
		helperWrong: 'Not that gate — look closely and try again!'
	},
	{
		key: 'B',
		prefix: 'fg',
		label: 'Field guide tabs',
		tagline: 'Tap the Plant or Animal tab to file the nature card',
		subtitle:
			"A naturalist's desk with a field-guide card, a magnifier, pressed leaves and Bunny as explorer. Tap the Plant or Animal tab to file the card.",
		doneTitle: 'Field guide complete!',
		doneSubtitle: 'Every living thing filed in its section.',
		helperIdle: 'Tap the tab that matches the living thing.',
		helperWrong: 'Not that tab — check the card and try again!'
	},
	{
		key: 'C',
		prefix: 'nw',
		label: 'Nature wheel',
		tagline: 'Tap the Plant or Animal half of the explorer wheel',
		subtitle:
			"A round explorer's wheel with the living thing on the hub, a pointer needle and Bunny as guide. Tap the Plant or Animal half of the wheel.",
		doneTitle: 'Nature wheel settled!',
		doneSubtitle: 'Every living thing pointed to its side.',
		helperIdle: 'Tap the half of the wheel that matches the living thing.',
		helperWrong: "Not that half — follow the wheel's edge and try again!"
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Shared art shown in the prototype tray (all six living things). */
export const DEMO_SUBJECTS: PlantAnimalSubject[] = [
	'leaf',
	'flower',
	'tree',
	'dog',
	'fish',
	'bird'
];

export const ANSWER_LABEL_KEY: Record<PlantAnimalId, 'plantani_plant' | 'plantani_animal'> = {
	plant: 'plantani_plant',
	animal: 'plantani_animal'
};

export const TOTAL_HONEY_PIPS = PLANT_ANIMAL_ROUNDS;

export interface PlantAnimalDemoBoard {
	id: number;
	level: number;
	seed: number;
	subject: PlantAnimalSubject;
	answer: PlantAnimalId;
	options: PlantAnimalId[];
	label: string;
}

/**
 * One demo board per mirror level (1, 4, 7, 10). Each board is the first round
 * of a seeded pickRounds() deal for that level, chosen so the four boards
 * cover both answers and both option orders.
 */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number }> = [
	{ id: 1, level: 1, seed: 1 },
	{ id: 2, level: 4, seed: 1 },
	{ id: 3, level: 7, seed: 3 },
	{ id: 4, level: 10, seed: 50 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function isId(value: unknown): value is PlantAnimalId {
	return value === 'plant' || value === 'animal';
}

function assertRound(
	config: PlantAnimalLevelConfig,
	level: number,
	round: PlantAnimalRound | undefined
): asserts round is PlantAnimalRound {
	if (!round) throw new Error(`Level ${level}: pickRounds returned no first round`);
	if (!config.subjects.includes(round.subject)) {
		throw new Error(`Level ${level}: subject ${round.subject} is not in the level subjects`);
	}
	if (round.answer !== SUBJECT_ANSWER[round.subject]) {
		throw new Error(
			`Level ${level}: answer ${round.answer} does not match SUBJECT_ANSWER[${round.subject}]`
		);
	}
	if (
		round.options.length !== 2 ||
		!round.options.every(isId) ||
		new Set(round.options).size !== 2
	) {
		throw new Error(`Level ${level}: options must be both plant and animal`);
	}
}

function demoBoard(spec: { id: number; level: number; seed: number }): PlantAnimalDemoBoard {
	const config = getPlantAnimalLevel(spec.level);
	if (!config) throw new Error(`Missing PLANT_ANIMAL_LEVELS entry for level ${spec.level}`);
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== PLANT_ANIMAL_ROUNDS) {
		throw new Error(`Level ${spec.level}: pickRounds dealt ${rounds.length} rounds`);
	}
	const round = rounds[0];
	assertRound(config, spec.level, round);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		subject: round.subject,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.subject} → ${round.answer} (${round.options.join(' / ')})`
	};
}

function validateDemoBoards(boards: PlantAnimalDemoBoard[]): PlantAnimalDemoBoard[] {
	if (PLANT_ANIMAL_ROUNDS !== 3) throw new Error('PLANT_ANIMAL_ROUNDS must be 3');
	if (PLANT_ANIMAL_LEVELS.length !== MAX_PLANT_ANIMAL_LEVEL || MAX_PLANT_ANIMAL_LEVEL !== 10) {
		throw new Error('PLANT_ANIMAL_LEVELS must cover all 10 levels');
	}
	if (boards.length !== 4) throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	if (boards.map((b) => b.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4');
	}
	if (boards.map((b) => b.level).join() !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1,4,7,10');
	}
	for (const board of boards) {
		const config = getPlantAnimalLevel(board.level);
		if (!config) throw new Error(`Missing PLANT_ANIMAL_LEVELS entry for level ${board.level}`);
		if (!config.subjects.includes(board.subject)) {
			throw new Error(
				`Board ${board.id}: subject ${board.subject} not allowed at level ${board.level}`
			);
		}
		if (board.answer !== SUBJECT_ANSWER[board.subject]) {
			throw new Error(`Board ${board.id}: answer does not follow SUBJECT_ANSWER`);
		}
		if (
			board.options.length !== 2 ||
			!board.options.every(isId) ||
			new Set(board.options).size !== 2
		) {
			throw new Error(`Board ${board.id}: options must be both plant and animal`);
		}
		const reread = pickRounds(config, seeded(board.seed))[0];
		assertRound(config, board.level, reread);
		if (
			reread.subject !== board.subject ||
			reread.answer !== board.answer ||
			reread.options.join() !== board.options.join()
		) {
			throw new Error(
				`Board ${board.id}: does not match seeded pickRounds for level ${board.level}`
			);
		}
		if (!board.label.includes(board.subject) || !board.label.includes(board.answer)) {
			throw new Error(`Board ${board.id}: label is missing subject/answer`);
		}
	}
	const plants = boards.filter((b) => b.answer === 'plant').length;
	const animals = boards.filter((b) => b.answer === 'animal').length;
	if (plants !== 2 || animals !== 2) {
		throw new Error(`Demo boards must cover 2 plant + 2 animal answers (got ${plants}/${animals})`);
	}
	const plantFirst = boards.filter((b) => b.options[0] === 'plant').length;
	const animalFirst = boards.filter((b) => b.options[0] === 'animal').length;
	if (plantFirst !== 2 || animalFirst !== 2) {
		throw new Error(
			`Demo boards must cover both option orders twice (got ${plantFirst}/${animalFirst})`
		);
	}
	if (new Set(boards.map((b) => b.subject)).size !== 4) {
		throw new Error('Demo boards must show four different living things');
	}
	if (new Set(boards.map((b) => b.level)).size !== 4) {
		throw new Error('Demo boards must use four different levels');
	}
	return boards;
}

/** Four validated demo boards: L1 flower→plant, L4 fish→animal, L7 tree→plant, L10 bird→animal. */
export const DEMO_BOARDS: PlantAnimalDemoBoard[] = validateDemoBoards(DEMO_SPECS.map(demoBoard));

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
