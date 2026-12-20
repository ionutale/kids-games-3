/**
 * THROWAWAY PROTOTYPE — Money coins redesign, round 1 (mechanics).
 *
 * Three candidate mechanics over the same four demo boards (both question
 * modes), using only the existing CoinArt coins and the shared realistic
 * fruit.* / bunny face.happy stickers:
 *   A. Bunny's fruit-stand checkout — coin on a honey dish + wooden price
 *      cards, or a wooden price tag + coins in a wicker tray, with a cash
 *      register bell and bunny shopkeeper.
 *   B. Toy vending machine — coin on the glass window + number keypad, or a
 *      lit price screen + coin paypad; a prize capsule drops on a right answer.
 *   C. Piggy-bank coin sorter — drag or tap the coin into the matching value
 *      jar, or drag the matching coin into the wooden piggy bank (or tap it).
 * Never merged.
 */
import { getMoneyLevel, type CoinValue, type MoneyLevelConfig } from './money-coins.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type MoneyMode = 'coin-to-value' | 'value-to-coin';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: "Bunny's fruit-stand checkout",
		tagline: 'Match the coin to its price card or pick the coin for the price tag at the stall',
		subtitle:
			'Tap the wooden price card that shows how much the coin on the honey dish is worth — or pick the coin in the wicker tray that matches the price tag.',
		doneTitle: 'Fruit-stand checkout complete!',
		doneSubtitle: 'Every coin found its match.'
	},
	{
		key: 'B',
		label: 'Toy vending machine',
		tagline: 'Press the value button for the coin, or pick the coin for the number on the screen',
		subtitle:
			'Press the value key that matches the coin in the window — or pick the coin in the paypad that matches the number on the screen.',
		doneTitle: 'Toy vending machine complete!',
		doneSubtitle: 'Every coin matched its value.'
	},
	{
		key: 'C',
		label: 'Piggy-bank coin sorter',
		tagline: 'Drag or tap the coin into the matching jar, or send the right coin to the piggy bank',
		subtitle:
			'Drag the coin into the jar that matches its value — or just tap the jar. Then drag the matching coin into the piggy bank — or just tap the coin.',
		doneTitle: 'Piggy-bank sorter complete!',
		doneSubtitle: 'Every coin went to the right place.'
	}
];

export interface MoneyDemoBoard {
	id: number;
	level: number;
	mode: MoneyMode;
	answer: CoinValue;
	options: CoinValue[];
	/** Fruit shown in the shop crates (A) and inside the vending capsule (B). */
	fruit: FruitId;
	/** Second crate / prize fruit from the shared set. */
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

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function equationFor(mode: MoneyMode): string {
	return mode === 'coin-to-value' ? 'coin = ?' : '? = coin';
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
