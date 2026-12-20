/**
 * THROWAWAY PROTOTYPE — One less redesign, round 5 (farm-stall iterations).
 * Evolves the round-4 pick A (Farmer's market stall) into three concrete
 * round-5 interaction + sticker/UI iterations over the same four demo boards,
 * using the 10 approved shared realistic fruit.* stickers and the shared
 * realistic bunny face.happy in A and B only:
 *   A Golden morning farm stall   — warm golden-morning stall with tiered produce, sunflowers, bees, butterflies, farmer Bunny and a honey SOLD stamp on a right tag.
 *   B Farm-shop checkout          — striped/cream stall with produce crates, bunny cashier, toy cash register (display, keys, drawer + receipt) and price-key tags.
 *   C Market cart with twine line — wooden cart with canopy, big wheels, crate + basket, and wooden tags hanging from a swaying twine line; right tag flips + a − 1 honey pennant unfurls.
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
	/** Basket / box word used in labels and helper copy. */
	basketWord: string;
	/** Short helper before any move. */
	initialHelper: string;
	/** Short helper once one fruit has been moved. */
	afterMoveHelper: string;
	/** Short helper while dragging, away from the drop zone. */
	dragIdleHelper: string;
	/** Short helper while dragging over the drop zone. */
	dragHotHelper: string;
	/** Short helper while a wrong tag is locked. */
	wrongHelper: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Golden morning farm stall',
		tagline:
			'Move one fruit into the wicker basket, then stamp the price tag for how many are left',
		subtitle:
			'Count the fruit in the slatted farm crate on the honey-wood trestle table. Move one fruit into the round wicker basket — drag it or tap it — then stamp the wooden price tag for how many fruit are left in the crate.',
		doneTitle: 'Golden stall complete!',
		doneSubtitle: 'Every crate sold one fruit for one less.',
		basketWord: 'wicker basket',
		initialHelper:
			'Count the fruit in the crate. Move one fruit into the wicker basket — drag it or tap it.',
		afterMoveHelper: 'How many fruit are left in the crate? Tap the price tag.',
		dragIdleHelper: 'Drag the fruit into the wicker basket…',
		dragHotHelper: 'Release to drop it in the wicker basket!',
		wrongHelper: 'Not one less — count the fruit left in the crate, then tap the right price tag.'
	},
	{
		key: 'B',
		label: 'Farm-shop checkout',
		tagline: 'Move one fruit into the basket, then ring up the right price key on the toy register',
		subtitle:
			'Count the fruit in the crate on the honey-wood shop counter. Move one fruit into the shopping basket — drag it or tap it — then ring up the price key on the toy register for how many fruit are left in the crate.',
		doneTitle: 'Checkout complete!',
		doneSubtitle: 'Every basket rang up one less.',
		basketWord: 'shopping basket',
		initialHelper:
			'Count the fruit in the crate. Move one fruit into the shopping basket — drag it or tap it.',
		afterMoveHelper: 'How many fruit are left in the crate? Tap the price key.',
		dragIdleHelper: 'Drag the fruit into the shopping basket…',
		dragHotHelper: 'Release to drop it in the shopping basket!',
		wrongHelper: 'Not one less — count the fruit left in the crate, then tap the right price key.'
	},
	{
		key: 'C',
		label: 'Market cart with twine price line',
		tagline:
			'Move one fruit into the cart basket, then swing the hanging tag that shows how many are left',
		subtitle:
			'Count the fruit in the crate on the market cart. Move one fruit into the cart basket — drag it or tap it — then swing the hanging tag on the twine line for how many fruit are left in the crate.',
		doneTitle: 'Market cart complete!',
		doneSubtitle: 'Every cart basket took one fruit for one less.',
		basketWord: 'cart basket',
		initialHelper:
			'Count the fruit in the crate. Move one fruit into the cart basket — drag it or tap it.',
		afterMoveHelper: 'How many fruit are left in the crate? Tap the hanging tag.',
		dragIdleHelper: 'Drag the fruit into the cart basket…',
		dragHotHelper: 'Release to drop it in the cart basket!',
		wrongHelper: 'Not one less — count the fruit left in the crate, then tap the right hanging tag.'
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
