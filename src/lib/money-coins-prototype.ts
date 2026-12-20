/**
 * THROWAWAY PROTOTYPE — Money coins redesign, round 2 (iterations).
 *
 * Round 1 picked "A Bunny's fruit-stand checkout". This round iterates that
 * chosen mechanic three concrete ways over the same four demo boards (both
 * question modes), using only the existing CoinArt coins and the shared
 * realistic fruit.* / bunny face.happy stickers:
 *   A. Sunny morning fruit stand — the refined morning stall, tap only.
 *   B. Evening lantern market stall — the stall at dusk under glowing
 *      lanterns, stars, a crescent moon and fireflies, tap only.
 *   C. Checkout counter drag-or-tap — the indoor shop checkout where the child
 *      drags the coin onto its price card or into the register slot, or taps.
 * Never merged.
 */
import { getMoneyLevel, type CoinValue, type MoneyLevelConfig } from './money-coins.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';
export type MoneyMode = 'coin-to-value' | 'value-to-coin';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Sunny morning fruit stand',
		tagline:
			'Match the coin to its price card or pick the coin for the price tag at the morning stall',
		subtitle:
			'Tap the wooden price card that shows how much the coin on the honey dish is worth — or pick the coin in the wicker tray that matches the price tag.',
		doneTitle: 'Morning fruit stand complete!',
		doneSubtitle: 'Every coin found its price.'
	},
	{
		key: 'B',
		label: 'Evening lantern market stall',
		tagline: 'Match coins and prices under the glowing market lanterns',
		subtitle:
			'Under the glowing lanterns, tap the price card that matches the coin on the honey dish — or pick the coin that matches the price tag.',
		doneTitle: 'Lantern market complete!',
		doneSubtitle: 'Every coin matched under the lanterns.'
	},
	{
		key: 'C',
		label: 'Checkout counter drag-or-tap',
		tagline: 'Drag or tap the coin and price card into place at the checkout and hear the register',
		subtitle:
			'Drag the coin from the honey dish onto its price card — or drag the matching coin into the register slot. Every tap works too!',
		doneTitle: 'Checkout counter complete!',
		doneSubtitle: 'Every coin and price found its match.'
	}
];

export interface MoneyDemoBoard {
	id: number;
	level: number;
	mode: MoneyMode;
	answer: CoinValue;
	options: CoinValue[];
	/** Fruit shown in the shop crates / shelves and on the win card. */
	fruit: FruitId;
	/** Second crate / shelf / win fruit from the shared set. */
	fruitPair: FruitId;
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10) and both modes. */
export const DEMO_BOARDS: MoneyDemoBoard[] = [
	{
		id: 1,
		level: 1,
		mode: 'coin-to-value',
		answer: 5,
		options: [1, 5],
		fruit: 'apple',
		fruitPair: 'pear',
		label: 'Level 1 · coin 5 → 5'
	},
	{
		id: 2,
		level: 4,
		mode: 'coin-to-value',
		answer: 10,
		options: [10, 5, 1],
		fruit: 'orange',
		fruitPair: 'lemon',
		label: 'Level 4 · coin 10 → 10'
	},
	{
		id: 3,
		level: 7,
		mode: 'value-to-coin',
		answer: 1,
		options: [1, 5, 10],
		fruit: 'strawberry',
		fruitPair: 'cherry',
		label: 'Level 7 · price 1 → coin 1'
	},
	{
		id: 4,
		level: 10,
		mode: 'value-to-coin',
		answer: 5,
		options: [10, 5, 1],
		fruit: 'watermelon',
		fruitPair: 'peach',
		label: 'Level 10 · price 5 → coin 5'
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

/** Shared fruit stickers shown on the shelves of the checkout counter (C). */
export const SHELF_JARS: Array<{ lid: string; fill: string }> = [
	{ lid: '#e4574f', fill: '#ffd66e' },
	{ lid: '#5aa9e6', fill: '#f4a3a3' },
	{ lid: '#6aa84f', fill: '#c9a6f2' }
];

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

export function equationFor(mode: MoneyMode): string {
	return mode === 'coin-to-value' ? 'coin = ?' : 'price = ? coin';
}

/** True when a demo board is legal for its level config in money-coins.ts. */
export function boardFitsLevel(
	board: MoneyDemoBoard,
	config: MoneyLevelConfig | undefined = getMoneyLevel(board.level)
): boolean {
	if (!config) return false;
	return (
		config.modes.includes(board.mode) &&
		config.values.includes(board.answer) &&
		board.options.length === config.optionCount &&
		new Set(board.options).size === board.options.length &&
		board.options.includes(board.answer) &&
		board.options.every((value) => config.values.includes(value))
	);
}
