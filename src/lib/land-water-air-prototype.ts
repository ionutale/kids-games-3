/**
 * THROWAWAY PROTOTYPE — Land, water, air, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * LAND_WATER_AIR_LEVELS + SUBJECT_ANSWER + seeded pickRounds:
 *   A Habitat landscape (hl-) — grassy bank, pond and sky zones in one scene.
 *   B Bunny's sorting gates (sg-) — arched gates at a sorting station.
 *   C Bunny's postcards (pp-) — picture postcards on the post-office desk.
 * Reuses only the shared LandWaterAirArt (real page art), BunnyFace
 * (face.happy), FruitArt (apple + watermelon win card) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	LAND_WATER_AIR_LEVELS,
	LAND_WATER_AIR_ROUNDS,
	MAX_LAND_WATER_AIR_LEVEL,
	SUBJECT_ANSWER,
	getLandWaterAirLevel,
	pickRounds,
	type HabitatId,
	type HabitatSubject,
	type LandWaterAirRound
} from './land-water-air.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'hl' | 'sg' | 'pp';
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
		prefix: 'hl',
		label: 'Habitat landscape',
		tagline: 'Tap the land, water or sky zone in the scene',
		subtitle:
			'A sunny panorama with a grassy bank, a sparkling pond and open sky, and Bunny as explorer. Tap the zone where the animal or vehicle goes.',
		doneTitle: 'Landscape sorted!',
		doneSubtitle: 'Every traveller found its home.',
		helperIdle: 'Tap the zone where it goes: land, water or air.',
		helperWrong: 'Not that zone — look at where it goes and try again!'
	},
	{
		key: 'B',
		prefix: 'sg',
		label: "Bunny's sorting gates",
		tagline: 'Send it through the matching gate',
		subtitle:
			'A cosy sorting station with a tall gate for each habitat and Bunny as gatekeeper. Tap the gate the animal or vehicle should go through.',
		doneTitle: 'All gates cleared!',
		doneSubtitle: 'Every traveller went the right way.',
		helperIdle: 'Tap the gate where it goes.',
		helperWrong: 'Wrong gate — check where it goes and try again!'
	},
	{
		key: 'C',
		prefix: 'pp',
		label: "Bunny's postcards",
		tagline: 'Post it with the picture postcard that matches',
		subtitle:
			'A sunny post-office desk with Bunny as postie, a snapshot of the animal or vehicle and picture postcards for each habitat. Tap the postcard where it belongs.',
		doneTitle: 'Postcards posted!',
		doneSubtitle: 'Every traveller was sent to the right place.',
		helperIdle: 'Tap the postcard where it goes.',
		helperWrong: 'Not that postcard — look at the picture and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const HABITAT_KEYS: HabitatId[] = ['land', 'water', 'air'];

export const HABITAT_LABEL_KEY: Record<
	HabitatId,
	'habitat_land' | 'habitat_water' | 'habitat_air'
> = {
	land: 'habitat_land',
	water: 'habitat_water',
	air: 'habitat_air'
};

export const HABITAT_SUBJECTS: HabitatSubject[] = [
	'dog',
	'bunny',
	'car',
	'fish',
	'duck',
	'boat',
	'bird',
	'plane',
	'bee'
];

export const TOTAL_HONEY_PIPS = LAND_WATER_AIR_ROUNDS;

/** Deterministic PRNG so every demo board is derived through the real pickRounds. */
export function seededRandom(seed: number): () => number {
	let t = seed >>> 0;
	return () => {
		t = (t + 0x6d2b79f5) >>> 0;
		let r = t;
		r = Math.imul(r ^ (r >>> 15), r | 1);
		r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
		return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
	};
}

export interface LandWaterAirDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	subject: HabitatSubject;
	answer: HabitatId;
	options: HabitatId[];
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), each derived from a seeded pickRounds deal. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number; roundIndex: number }> = [
	{ id: 1, level: 1, seed: 2, roundIndex: 0 },
	{ id: 2, level: 4, seed: 6, roundIndex: 1 },
	{ id: 3, level: 7, seed: 9, roundIndex: 1 },
	{ id: 4, level: 10, seed: 10, roundIndex: 2 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

const MIRROR_LEVELS = [1, 4, 7, MAX_LAND_WATER_AIR_LEVEL];
const HABITAT_LABELS: Record<HabitatId, string> = {
	land: 'Land',
	water: 'Water',
	air: 'Air'
};

function sameSet(a: HabitatId[], b: HabitatId[]): boolean {
	if (a.length !== b.length) return false;
	const left = [...a].sort().join('|');
	const right = [...b].sort().join('|');
	return left === right;
}

function buildDemoBoard(spec: {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
}): LandWaterAirDemoBoard {
	const config = getLandWaterAirLevel(spec.level);
	if (!config) throw new Error(`Missing LAND_WATER_AIR_LEVELS entry for level ${spec.level}`);
	if (!LAND_WATER_AIR_LEVELS.includes(config)) {
		throw new Error(`Level ${spec.level} is not backed by LAND_WATER_AIR_LEVELS`);
	}
	const rounds: LandWaterAirRound[] = pickRounds(config, seededRandom(spec.seed));
	if (rounds.length !== LAND_WATER_AIR_ROUNDS) {
		throw new Error(
			`Level ${spec.level} dealt ${rounds.length} rounds, expected ${LAND_WATER_AIR_ROUNDS}`
		);
	}
	const round = rounds[spec.roundIndex];
	if (!round)
		throw new Error(`Level ${spec.level} seed ${spec.seed} has no round ${spec.roundIndex}`);
	if (!config.subjects.includes(round.subject)) {
		throw new Error(`Level ${spec.level} does not allow subject ${round.subject}`);
	}
	if (round.answer !== SUBJECT_ANSWER[round.subject]) {
		throw new Error(
			`Round answer ${round.answer} does not match SUBJECT_ANSWER[${round.subject}] = ${SUBJECT_ANSWER[round.subject]}`
		);
	}
	if (!sameSet(round.options, config.habitats)) {
		throw new Error(
			`Level ${spec.level} options [${round.options.join(', ')}] do not match habitats [${config.habitats.join(', ')}]`
		);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Level ${spec.level} options omit the answer ${round.answer}`);
	}
	const board: LandWaterAirDemoBoard = {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		subject: round.subject,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.subject} → ${round.answer} · ${round.options.length} options: ${round.options.map((option) => HABITAT_LABELS[option]).join(' / ')}`
	};
	return board;
}

function validateDemoBoards(boards: LandWaterAirDemoBoard[]): LandWaterAirDemoBoard[] {
	if (boards.length !== 4) throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	if (MIRROR_LEVELS.join('|') !== boards.map((b) => b.level).join('|')) {
		throw new Error(`Demo levels must mirror ${MIRROR_LEVELS.join(', ')}`);
	}
	if (new Set(boards.map((b) => b.id)).size !== boards.length) {
		throw new Error('Demo board ids must be unique');
	}
	for (const board of boards) {
		const config = getLandWaterAirLevel(board.level);
		if (!config) throw new Error(`No config for demo board level ${board.level}`);
		if (!HABITAT_SUBJECTS.includes(board.subject)) {
			throw new Error(`Unknown subject ${board.subject}`);
		}
		if (board.answer !== SUBJECT_ANSWER[board.subject]) {
			throw new Error(`Board ${board.id} answer mismatch`);
		}
		if (!board.options.includes(board.answer)) {
			throw new Error(`Board ${board.id} options omit the answer`);
		}
		if (!sameSet(board.options, config.habitats)) {
			throw new Error(`Board ${board.id} options do not match level habitats`);
		}
		if (new Set(board.options).size !== board.options.length) {
			throw new Error(`Board ${board.id} repeats an option`);
		}
	}
	if (!HABITAT_KEYS.every((habitat) => boards.some((b) => b.answer === habitat))) {
		throw new Error('Demo boards must cover land, water and air answers');
	}
	const optionCounts = new Set(boards.map((b) => b.options.length));
	if (!optionCounts.has(2) || !optionCounts.has(3)) {
		throw new Error('Demo boards must cover both 2-option and 3-option boards');
	}
	if (boards.filter((b) => b.options.length === 2).some((b) => b.options.includes('air'))) {
		throw new Error('2-option boards must only offer land and water');
	}
	return boards;
}

export const DEMO_BOARDS: LandWaterAirDemoBoard[] = validateDemoBoards(
	DEMO_SPECS.map(buildDemoBoard)
);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function habitatLabelKey(
	value: HabitatId
): 'habitat_land' | 'habitat_water' | 'habitat_air' {
	return HABITAT_LABEL_KEY[value];
}
