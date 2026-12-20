/**
 * THROWAWAY PROTOTYPE — How many more redesign, round 2 (iterations).
 * Three interaction + sticker/UI iterations of the round-1 pick "A Picnic pair-up"
 * over the same four demo boards (levels 1, 4, 7 and 10) and shared realistic fruit.*
 * stickers + shared bunny face.happy:
 *   A Golden afternoon picnic — on-plate honey pairs with rings + ✓ badges; leftovers pulse honey halos.
 *   B Bunny's garden tea party — buddy pair cards fly into a central "Paired treats" wooden tea tray.
 *   C Moonlit lantern picnic  — drag OR tap fruit to pair under the lanterns; moon-honey rings + star badges.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	/** State-panel label for the pairing counter. */
	progressLabel: string;
	/** Helper copy before any pair has been made. */
	helperInitial: string;
	/** Helper copy while some (but not all) pairs are made. */
	helperPaired: string;
	/** Helper copy once every smaller-plate fruit is paired and tiles wake. */
	helperAnswer: string;
	/** Helper copy during the coral wrong-tile lock. */
	helperWrong: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Golden afternoon picnic',
		tagline:
			'Tap fruit on the bigger plate to pair it with the smaller plate, then count the leftover glow',
		subtitle:
			'Tap a fruit on the bigger plate to pair it one-for-one with the smaller plate. When every smaller-plate fruit has a honey ring, the leftover fruit on the bigger plate glow — tap how many more.',
		doneTitle: 'Golden picnic complete!',
		doneSubtitle: 'Every leftover showed how many more.',
		progressLabel: 'Matched',
		helperInitial: 'Tap a fruit on the bigger plate to pair it with the smaller plate.',
		helperPaired: 'Keep pairing — tap another fruit on the bigger plate.',
		helperAnswer: 'Now count the leftover glow — tap how many more.',
		helperWrong: 'Not quite — count the leftover fruit, then tap how many more.'
	},
	{
		key: 'B',
		label: "Bunny's garden tea party",
		tagline: 'Tap fruit to send buddy pair cards to the tea tray, then count the leftover fruit',
		subtitle:
			'Tap a fruit on the bigger plate to send it and its buddy as a pair card to the wooden Paired treats tray. When the smaller plate is empty, count the leftover fruit on the bigger plate — tap how many more.',
		doneTitle: 'Tea party complete!',
		doneSubtitle: 'Every pair card showed how many more.',
		progressLabel: 'Matched',
		helperInitial: 'Tap a fruit on the bigger plate to send a buddy pair card to the tea tray.',
		helperPaired: 'Keep sending pair cards until the smaller plate is empty.',
		helperAnswer: 'The pair cards are done — count the leftover fruit, then tap how many more.',
		helperWrong: 'Not quite — count the leftover fruit, then tap how many more.'
	},
	{
		key: 'C',
		label: 'Moonlit lantern picnic',
		tagline: 'Drag or tap fruit to pair them under the lanterns, then count the leftover glow',
		subtitle:
			'Drag or tap a fruit on the bigger plate to pair it one-for-one with the smaller plate. When every smaller-plate fruit has a moon-honey ring, the leftover fruit glow like little lanterns — tap how many more.',
		doneTitle: 'Lantern picnic complete!',
		doneSubtitle: 'Every pair under the lanterns showed how many more.',
		progressLabel: 'Matched',
		helperInitial: 'Drag or tap a fruit on the bigger plate to pair it under the lanterns.',
		helperPaired: 'Keep pairing — drag or tap another fruit on the bigger plate.',
		helperAnswer: 'Now count the leftover glow — tap how many more.',
		helperWrong: 'Not quite — count the leftover fruit, then tap how many more.'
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

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}
