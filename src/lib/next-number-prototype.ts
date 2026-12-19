/**
 * THROWAWAY PROTOTYPE — What number is next? redesign, round 1 (mechanics).
 * Three genuinely different mechanics over the same four demo boards:
 *   A Orchard number trail — tap the wooden number coin that comes next on the orchard path.
 *   B Counting train station — drag or tap the numbered crate that comes next onto the empty station crate.
 *   C Bunny's block tower — tap the wooden number block that stacks next on top of the tower.
 * Reuses the 10 approved shared realistic fruit.* stickers; no new art keys. Never merged.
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
		label: 'Orchard number trail',
		tagline: 'Tap the wooden number coin that comes next on the orchard path',
		subtitle:
			'A sunny orchard path with numbered tiles and fruit to count — tap the wooden number coin that comes next and watch the blank tile fill with fruit.',
		doneTitle: 'Orchard trail complete!',
		doneSubtitle: 'Every trail row counted on to the next number.'
	},
	{
		key: 'B',
		label: 'Counting train station',
		tagline: 'Drag the number crate that comes next onto the empty station crate',
		subtitle:
			'At the sunny station, numbered fruit crates wait along the platform — drag the numbered crate that comes next onto the empty crate, or tap it, and watch the little engine toot.',
		doneTitle: 'Train station loaded!',
		doneSubtitle: 'Every crate rolled on to the next number.'
	},
	{
		key: 'C',
		label: "Bunny's block tower",
		tagline: "Tap the number block that stacks next on top of Bunny's tower",
		subtitle:
			"In Bunny's sunny playroom, numbered fruit blocks stack up in a row — tap the block that comes next on top of the tower and Bunny hops with joy.",
		doneTitle: 'Tower topped off!',
		doneSubtitle: 'Every block stacked on to the next number.'
	}
];

export interface NextNumberDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	shown: number[];
	answer: number;
	options: number[];
	label: string;
}

/** Four deterministic demo boards mirroring levels 1, 4, 7 and 10. */
export const DEMO_BOARDS: NextNumberDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		shown: [1, 2],
		answer: 3,
		options: [3, 5],
		label: 'Level 1 · apple · 1, 2 → ?'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: [4, 5, 6],
		answer: 7,
		options: [9, 7, 2],
		label: 'Level 4 · banana · 4, 5, 6 → ?'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: [2, 4, 6],
		answer: 8,
		options: [8, 10, 12],
		label: 'Level 7 · lemon · 2, 4, 6 → ?'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: [6, 7, 8, 9],
		answer: 10,
		options: [11, 10, 12],
		label: 'Level 10 · watermelon · 6, 7, 8, 9 → ?'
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
