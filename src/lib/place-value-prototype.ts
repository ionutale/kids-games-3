/**
 * THROWAWAY PROTOTYPE — Tens and ones (place value) redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) and validated against PLACE_LEVELS:
 *   A Carpenter's workbench    — count the rods/cubes and tap the matching wooden number token.
 *   B Parcel packing station   — drag (or tap) the matching shipping tag onto the parcel.
 *   C Number-bot workshop      — type the answer on the robot keypad and press Check.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import { PLACE_LEVELS, type PlaceAsk, type PlaceLevelConfig } from './place-value.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	progressLabel: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: "Carpenter's workbench",
		tagline: 'Count the tens rods and ones cubes, then tap the matching number token',
		subtitle:
			'Count the long tens rods and the small ones cubes on the cutting mat, then tap the wooden number token that answers the question.',
		doneTitle: 'Workbench complete!',
		doneSubtitle: 'Every number built from tens and ones.',
		progressLabel: 'Built'
	},
	{
		key: 'B',
		label: 'Parcel packing station',
		tagline: 'Drag or tap the shipping tag that matches the rods and cubes onto the parcel',
		subtitle:
			'Count the twine-bound ten-sticks and the ones cubes in the crate, then drag the matching shipping tag onto the parcel — or just tap the tag.',
		doneTitle: 'Packing complete!',
		doneSubtitle: 'Every parcel got the right tag.',
		progressLabel: 'Packed'
	},
	{
		key: 'C',
		label: 'Number-bot workshop',
		tagline: 'Read the rods and cubes, type the answer on the robot keypad and press Check',
		subtitle:
			'Read the bolt-segmented rods and the gear cubes, type the answer on the robot keypad and press Check to feed it to the number-bot.',
		doneTitle: 'Robot workshop complete!',
		doneSubtitle: 'Every number typed into the robot.',
		progressLabel: 'Typed'
	}
];

export interface PlaceDemoBoard {
	id: number;
	level: number;
	ask: PlaceAsk;
	tens: number;
	ones: number;
	value: number;
	answer: number;
	options: number[];
	label: string;
	prompt: string;
	hint: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10). */
export const DEMO_BOARDS: PlaceDemoBoard[] = [
	{
		id: 1,
		level: 1,
		ask: 'number',
		tens: 1,
		ones: 3,
		value: 13,
		answer: 13,
		options: [23, 13],
		label: 'Level 1 · number · 1 ten + 3 ones = 13 · options 23, 13',
		prompt: 'What number is this?',
		hint: 'Each long rod is 10. Each small cube is 1. Add them.'
	},
	{
		id: 2,
		level: 4,
		ask: 'tens',
		tens: 3,
		ones: 4,
		value: 34,
		answer: 3,
		options: [4, 3, 2],
		label: 'Level 4 · tens · 3 tens + 4 ones = 34 · options 4, 3, 2',
		prompt: 'How many tens?',
		hint: 'Count the long rods. Each one is a ten.'
	},
	{
		id: 3,
		level: 7,
		ask: 'ones',
		tens: 4,
		ones: 7,
		value: 47,
		answer: 7,
		options: [8, 6, 7],
		label: 'Level 7 · ones · 4 tens + 7 ones = 47 · options 8, 6, 7',
		prompt: 'How many ones?',
		hint: 'Count the small cubes. Each one is a one.'
	},
	{
		id: 4,
		level: 10,
		ask: 'number',
		tens: 6,
		ones: 5,
		value: 65,
		answer: 65,
		options: [55, 65, 64, 75],
		label: 'Level 10 · number · 6 tens + 5 ones = 65 · options 55, 65, 64, 75',
		prompt: 'What number is this?',
		hint: 'Each long rod is 10. Each small cube is 1. Add them.'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;

export const DEMO_FRUITS: FruitId[] = [
	'apple',
	'banana',
	'cherry',
	'grapes',
	'lemon',
	'orange',
	'peach',
	'pear',
	'strawberry',
	'watermelon'
];

/** True when a demo board is a legal round for its level config (basic pickRounds rules). */
export function demoBoardFitsConfig(board: PlaceDemoBoard, config?: PlaceLevelConfig): boolean {
	const level = config ?? PLACE_LEVELS.find((entry) => entry.level === board.level);
	if (!level) return false;
	if (level.level !== board.level) return false;
	if (level.ask !== 'mixed' && level.ask !== board.ask) return false;
	if (board.tens < level.minTens || board.tens > level.maxTens) return false;
	if (board.ones < level.minOnes || board.ones > level.maxOnes) return false;
	if (board.value !== board.tens * 10 + board.ones) return false;
	const expected =
		board.ask === 'number' ? board.value : board.ask === 'tens' ? board.tens : board.ones;
	if (board.answer !== expected) return false;
	if (board.options.length !== level.optionCount) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (board.options.filter((value) => value === board.answer).length !== 1) return false;
	const minOption = board.ask === 'number' ? 10 : 0;
	if (!board.options.every((value) => value >= minOption && value <= 99)) return false;
	return true;
}

// Fail loudly in dev/tests if a demo board drifts from the level ladder.
for (const board of DEMO_BOARDS) {
	if (!demoBoardFitsConfig(board)) {
		throw new Error(`Tens and ones demo board ${board.id} does not fit its level config`);
	}
}

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Readable idle equation for the state panel. */
export function boardEquation(board: PlaceDemoBoard): string {
	if (board.ask === 'number') {
		return `${board.tens} ${board.tens === 1 ? 'ten' : 'tens'} + ${board.ones} ${board.ones === 1 ? 'one' : 'ones'}`;
	}
	if (board.ask === 'tens') return `How many tens? ${board.tens} · ${board.ones}`;
	return `How many ones? ${board.tens} · ${board.ones}`;
}

/** Green helper line shown after the right answer. */
export function boardHelper(board: PlaceDemoBoard): string {
	if (board.ask === 'number') {
		return `${board.value} is ${board.tens} ${board.tens === 1 ? 'ten' : 'tens'} and ${board.ones} ${board.ones === 1 ? 'one' : 'ones'}.`;
	}
	if (board.ask === 'tens') return `${board.tens} tens.`;
	return `${board.ones} ones.`;
}

/** Idle helper line for each ask. */
export function boardIdleHelper(board: PlaceDemoBoard): string {
	if (board.ask === 'number')
		return 'Count the tens rods and ones cubes. Tap the token that shows how many in all.';
	if (board.ask === 'tens') return 'Count the long rods. Tap the token that shows how many tens.';
	return 'Count the small cubes. Tap the token that shows how many ones.';
}
