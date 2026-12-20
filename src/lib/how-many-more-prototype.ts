/**
 * THROWAWAY PROTOTYPE — How many more redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers:
 *   A Picnic pair-up          — pair fruit one-for-one from the bigger plate, then tap how many are left over.
 *   B Bunny's fill-up baskets — move extra fruit into the smaller basket until both match, then tap how many moved.
 *   C Bunny's hop-line        — hop Bunny from the smaller stone to the bigger one, then tap how many hops.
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
	/** State-panel label for the interaction counter. */
	progressLabel: string;
	/** Short helper copy before the interaction has started. */
	initialHelper: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Picnic pair-up',
		tagline:
			"Tap the bigger plate's fruit to pair them one-for-one, then tap how many are left over",
		subtitle:
			'Tap a fruit on the bigger plate to pair it with a fruit on the smaller plate. Keep pairing until every smaller-plate fruit is paired — the leftover fruit on the bigger plate glow, then tap how many more.',
		doneTitle: 'Picnic pair-up complete!',
		doneSubtitle: 'Every leftover showed how many more.',
		progressLabel: 'Matched',
		initialHelper: 'Tap a fruit on the bigger plate to pair it one-for-one.'
	},
	{
		key: 'B',
		label: "Bunny's fill-up baskets",
		tagline:
			'Move the extra fruit into the smaller basket until both match, then tap how many more',
		subtitle:
			'Tap a fruit in the bigger basket to move the extra fruit onto the wooden Moved tray. Keep moving extra fruit until both baskets match — then tap how many fruit moved.',
		doneTitle: 'Fill-up baskets complete!',
		doneSubtitle: 'Every moved fruit showed how many more.',
		progressLabel: 'Filled',
		initialHelper:
			'Tap a fruit in the bigger basket to move one extra away until both baskets match — then tap how many moved.'
	},
	{
		key: 'C',
		label: "Bunny's hop-line",
		tagline: 'Tap Bunny to hop from the smaller pile to the bigger one, then tap how many hops',
		subtitle:
			'Tap Bunny to hop one stone at a time from the smaller pile toward the bigger pile. When Bunny lands on the bigger pile, tap how many hops it took.',
		doneTitle: 'Hop-line complete!',
		doneSubtitle: 'Every hop showed how many more.',
		progressLabel: 'Hopped',
		initialHelper: 'Tap Bunny to hop one stone toward the bigger pile.'
	}
];

export interface HowManyMoreDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	left: number;
	right: number;
	answer: number;
	options: number[];
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: HowManyMoreDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		left: 3,
		right: 2,
		answer: 1,
		options: [1, 2],
		label: 'Level 1 · apple'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		left: 3,
		right: 5,
		answer: 2,
		options: [3, 2, 1],
		label: 'Level 4 · banana'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		left: 8,
		right: 5,
		answer: 3,
		options: [2, 3, 4, 1],
		label: 'Level 7 · lemon'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		left: 9,
		right: 4,
		answer: 5,
		options: [4, 5, 3, 2],
		label: 'Level 10 · watermelon'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** Largest stone on Bunny's 0–10 hop-line. */
export const HOP_LINE_MAX = 10;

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

export function biggerSide(board: HowManyMoreDemoBoard): 'left' | 'right' {
	return board.left > board.right ? 'left' : 'right';
}

export function smallerCount(board: HowManyMoreDemoBoard): number {
	return Math.min(board.left, board.right);
}

export function biggerCount(board: HowManyMoreDemoBoard): number {
	return Math.max(board.left, board.right);
}

/** Helper sentence once the answer is right, e.g. "5 is 2 more than 3!". */
export function moreSentence(board: HowManyMoreDemoBoard): string {
	return `${biggerCount(board)} is ${board.answer} more than ${smallerCount(board)}!`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
