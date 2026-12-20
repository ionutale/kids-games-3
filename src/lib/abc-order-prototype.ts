/**
 * THROWAWAY PROTOTYPE — A, B, C redesign, round 1 (3 mechanics).
 * One shared rule set (`abc-order.ts`: a row of shown letters, tap the next
 * letter in the alphabet) rendered three genuinely different ways over the
 * same four demo boards mirroring levels 1 / 4 / 7 / 10 of `ABC_LEVELS`:
 *   A Alphabet train        — sunny station platform, letters on wagons, perforated tickets.
 *   B Bunny's chalkboard row — sunny classroom, easel chalkboard, chalk cards in a wooden tray.
 *   C Alphabet caterpillar  — garden meadow, letters on body segments, leaf cards on the grass.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Alphabet train',
		tagline: 'Read the letter row and tap the ticket that completes the train',
		subtitle: 'Read the letter row on the train, then tap the ticket that completes it.',
		doneTitle: 'Alphabet train complete!',
		doneSubtitle: 'Every row found its next letter.'
	},
	{
		key: 'B',
		label: "Bunny's chalkboard row",
		tagline: 'Tap the chalk card that comes next in the alphabet row',
		subtitle: 'Read the letter row on the chalkboard, then tap the chalk card that comes next.',
		doneTitle: 'Chalkboard row complete!',
		doneSubtitle: 'Every row found its next letter.'
	},
	{
		key: 'C',
		label: 'Alphabet caterpillar',
		tagline: "Tap the leaf card that finishes the caterpillar's letter row",
		subtitle: 'Read the letter row on the caterpillar, then tap the leaf card that comes next.',
		doneTitle: 'Caterpillar complete!',
		doneSubtitle: 'Every row found its next letter.'
	}
];

export interface AbcDemoBoard {
	id: number;
	level: number;
	shown: string[];
	answer: string;
	options: string[];
	label: string;
}

/**
 * Four demo boards mirroring the level ladder (levels 1, 4, 7, 10).
 * Every board is a valid `pickRounds` round for its level: consecutive shown
 * letters inside [min, max], answer = next index ≤ max, casing matches, option
 * pool is 0..min(25, max+1) minus shown/answer, and distractors follow the
 * level's `tight` ranking (far-first when loose, near-first when tight).
 */
export const DEMO_BOARDS: AbcDemoBoard[] = [
	{
		id: 1,
		level: 1,
		shown: ['A', 'B'],
		answer: 'C',
		options: ['C', 'E'],
		label: 'Level 1 · upper · A B → C · options C, E'
	},
	{
		id: 2,
		level: 4,
		shown: ['G', 'H', 'I'],
		answer: 'J',
		options: ['J', 'E', 'M'],
		label: 'Level 4 · upper · G H I → J · options J, E, M'
	},
	{
		id: 3,
		level: 7,
		shown: ['p', 'q', 'r'],
		answer: 's',
		options: ['s', 'k', 'u'],
		label: 'Level 7 · lower · p q r → s · options s, k, u'
	},
	{
		id: 4,
		level: 10,
		shown: ['Q', 'R', 'S', 'T'],
		answer: 'U',
		options: ['U', 'M', 'V', 'W'],
		label: 'Level 10 · upper · Q R S T → U · options U, M, V, W'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;

/** Correct-answer hold (ms): the current pip waits empty, then fills and advances. */
export const HOLD_MS = 1040;
/** Wrong-answer lock (ms): options are ignored while the coral wobble plays. */
export const WRONG_MS = 900;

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

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
