/**
 * THROWAWAY PROTOTYPE — Add the fruit redesign, round 3 (Sunny market stall
 * interaction + sticker/UI iterations).
 * Three further iterations of the chosen C Fruit count strip / Sunny market
 * stall over the same four demo boards, using the 10 approved shared realistic
 * fruit.* stickers:
 *   A Morning crate        — two-row wooden counting crate (ten-frame), drag or tap fruits in.
 *   B Conveyor & register  — tap fruits along a conveyor belt, ring up the total on a toy cash register.
 *   C Chalkboard stall     — teal-awning stall with a chalkboard of numbered chalk squares and wicker baskets.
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
		label: 'Morning crate',
		tagline: 'Drag or tap each fruit into the two-row counting crate, then tap the total',
		subtitle:
			'Drag a fruit into the two-row counting crate — or just tap it — then tap the number tile for how many altogether.',
		doneTitle: 'Morning crate complete!',
		doneSubtitle: 'Every fruit found its spot in the crate.'
	},
	{
		key: 'B',
		label: 'Conveyor & register',
		tagline: 'Tap each fruit to ride the belt into the next spot, then ring up the total',
		subtitle:
			'Tap a fruit and it rides the conveyor into the next numbered spot, then press the register key for how many altogether.',
		doneTitle: 'Register counted!',
		doneSubtitle: 'Every fruit rode the belt and rang up right.'
	},
	{
		key: 'C',
		label: 'Chalkboard stall',
		tagline: 'Tap each fruit to pop onto the chalkboard squares, then tap the total block',
		subtitle:
			'Tap a fruit and it pops onto the next chalk-drawn square on the chalkboard, then tap the wooden block for how many altogether.',
		doneTitle: 'Chalkboard complete!',
		doneSubtitle: 'Every fruit chalked up in its square.'
	}
];

export interface AddingDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	left: number;
	right: number;
	total: number;
	maxTotal: number;
	options: number[];
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: AddingDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		left: 1,
		right: 3,
		total: 4,
		maxTotal: 4,
		options: [2, 4, 3],
		label: 'Level 1 · apple · 1 + 3 = 4'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		left: 2,
		right: 4,
		total: 6,
		maxTotal: 6,
		options: [6, 3, 5],
		label: 'Level 4 · banana · 2 + 4 = 6'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		left: 4,
		right: 5,
		total: 9,
		maxTotal: 9,
		options: [8, 9, 7],
		label: 'Level 7 · lemon · 4 + 5 = 9'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		left: 4,
		right: 6,
		total: 10,
		maxTotal: 10,
		options: [9, 10, 8],
		label: 'Level 10 · watermelon · 4 + 6 = 10'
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
