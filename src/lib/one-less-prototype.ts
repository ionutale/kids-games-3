/**
 * THROWAWAY PROTOTYPE — One less redesign, round 4 (farm-shop iterations).
 * New user-requested direction: a crate of fruit → move one fruit into a
 * basket → select how many fruit remain. Three concrete farm-shop variations
 * over the same four demo boards, mirroring the level ladder (levels 1, 4, 7
 * and 10) with the 10 approved shared realistic fruit.* stickers:
 *   A Farmer's market stall      — honey-wood/red-cream awning stall with bunting, FARM FRESH sign, produce baskets, sunflowers and the shared bunny face.happy as the farmer; wicker basket.
 *   B Supermarket produce aisle  — bright grocery aisle with shelves, FRESH PRODUCE sign, price strips, tiled floor, ceiling lights and a teal shopping basket.
 *   C Veggie-box packing bench   — cozy timber barn packing bench with window, shelves, hanging tools, chalkboard − 1 and an open delivery box stamped ✓.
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

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: "Farmer's market stall",
		tagline: 'Move one fruit from the crate into the wicker basket, then tap how many are left',
		subtitle:
			'Count the fruit in the slatted farm crate on the trestle table. Move one fruit into the round wicker basket — drag it or tap it — then tap the wooden price tag that shows how many fruit are left in the crate.',
		doneTitle: 'Farm stall complete!',
		doneSubtitle: 'Every crate sold one fruit for one less.'
	},
	{
		key: 'B',
		label: 'Supermarket produce aisle',
		tagline:
			'Drop one fruit into the shopping basket, then tap the price tag for how many are left',
		subtitle:
			'Count the fruit in the produce crate on the display table. Drop one fruit into the shopping basket — drag it or tap it — then tap the red price tag that shows how many fruit are left in the crate.',
		doneTitle: 'Produce aisle complete!',
		doneSubtitle: 'Every basket took one fruit for one less.'
	},
	{
		key: 'C',
		label: 'Veggie-box packing bench',
		tagline: 'Pack one fruit into the delivery box, then tap how many are left in the crate',
		subtitle:
			'Count the fruit in the crate on the packing bench. Pack one fruit into the open delivery box — drag it or tap it — then tap the chalk tag that shows how many fruit are left in the crate.',
		doneTitle: 'Packing bench complete!',
		doneSubtitle: 'Every box packed one fruit for one less.'
	}
];

export interface OneLessDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	/** Fruit shown in the crate. */
	shown: number;
	/** One less than shown. */
	answer: number;
	options: number[];
	/** Largest number on the numeral tags. */
	maxOption: number;
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: OneLessDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		shown: 3,
		answer: 2,
		options: [4, 2],
		maxOption: 4,
		label: 'Level 1 · apple · 3 → 2'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: 5,
		answer: 4,
		options: [2, 4, 6],
		maxOption: 6,
		label: 'Level 4 · banana · 5 → 4'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: 7,
		answer: 6,
		options: [5, 6, 8],
		maxOption: 8,
		label: 'Level 7 · lemon · 7 → 6'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: 9,
		answer: 8,
		options: [7, 10, 8, 6],
		maxOption: 10,
		label: 'Level 10 · watermelon · 9 → 8'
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

export function pluralFruit(fruit: FruitId): string {
	return `${fruit}s`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
