/**
 * THROWAWAY PROTOTYPE — Half and share redesign, round 1 (3 mechanics).
 *
 * Same four demo boards across all three mechanics, mirroring the level
 * ladder (levels 1, 4, 7 and 10) and reusing only the 10 approved shared
 * realistic fruit.* stickers (plus the shared realistic bunny face.happy in C):
 *   A Picnic two-plate deal — tap the platter to deal one fruit to each plate, then tap the numeral tag.
 *   B Halving board divider — drag or tap the wooden divider to cut the row in half, then tap the tag.
 *   C Bunny's number house — drag or tap the half tile into the house slot; both windows fill.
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
		label: 'Picnic two-plate deal',
		tagline: 'Tap the platter to deal one fruit to each plate, then tap how many are on each plate',
		subtitle:
			'Tap the fruit platter and one fruit arcs to each plate — one on the left, one on the right — until the platter is empty. Both plates always hold the same! Then tap the wooden numeral tag showing how many are on each plate.',
		doneTitle: 'Picnic shared!',
		doneSubtitle: 'Every plate got a fair half.'
	},
	{
		key: 'B',
		label: 'Halving board divider',
		tagline: 'Drag the wooden divider to cut the fruit row into two equal halves',
		subtitle:
			'Drag the chunky wooden divider along the board — or tap the board — to split the fruit row into two equal halves at the middle gap. Then tap the wooden numeral tag showing how many are in each half.',
		doneTitle: 'Halving board complete!',
		doneSubtitle: 'Every row was cut into two equal halves.'
	},
	{
		key: 'C',
		label: "Bunny's number house",
		tagline: 'Drag or tap the tile that fills both house windows with equal halves',
		subtitle:
			'Count the fruit on the roof plaque, then drag the tile that shows how many go in each half into the house slot — or just tap it. The right tile fills both windows with matching halves and Bunny hops for joy.',
		doneTitle: 'Fair-share house complete!',
		doneSubtitle: 'Every pile filled two matching windows.'
	}
];

export interface HalfDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	fruitPlural: string;
	/** Fruit shown in the pile / platter / row / roof plaque. */
	shown: number;
	/** How many fruit go in each half (shown / 2). */
	answer: number;
	options: number[];
	label: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: HalfDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		fruitPlural: 'apples',
		shown: 4,
		answer: 2,
		options: [3, 2],
		label: 'Level 1 · apple · 4 → 2 + 2'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		fruitPlural: 'bananas',
		shown: 8,
		answer: 4,
		options: [3, 4, 5],
		label: 'Level 4 · banana · 8 → 4 + 4'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		fruitPlural: 'lemons',
		shown: 10,
		answer: 5,
		options: [4, 5, 6],
		label: 'Level 7 · lemon · 10 → 5 + 5'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		fruitPlural: 'watermelons',
		shown: 12,
		answer: 6,
		options: [5, 6, 7, 4],
		label: 'Level 10 · watermelon · 12 → 6 + 6'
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

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
