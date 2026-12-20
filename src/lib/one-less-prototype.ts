/**
 * THROWAWAY PROTOTYPE — One less redesign, round 3 (Pond stepping stones
 * interaction + sticker/UI iterations).
 * Three iterations of the chosen round-1 mechanic C Pond stepping stones over
 * the same four demo boards, mirroring the level ladder (levels 1, 4, 7 and 10)
 * with the 10 approved shared realistic fruit.* stickers:
 *   A Golden afternoon pond — golden-hour storybook pond; tap the back-one pebble; a golden lotus blooms open where the frog lands.
 *   B Bunny's backyard pond — sunny backyard pond with the shared realistic bunny face.happy watching; drag the frog to the one-less pebble or tap it.
 *   C Moonlit firefly pond   — moonlit night pond; tap the back-one moonlit pebble; a night lotus blooms and fireflies gather round.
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
		label: 'Golden afternoon pond',
		tagline: 'Tap the back-one stone — a golden lotus blooms where the frog lands',
		subtitle:
			'Count the fruit on the wooden dock, then tap the pebble that is one less. When the frog hops back to it, the pebble turns green and a golden lotus blooms open.',
		doneTitle: 'Golden pond complete!',
		doneSubtitle: 'The frog hopped back one golden stone every time.'
	},
	{
		key: 'B',
		label: "Bunny's backyard pond",
		tagline: 'Drag the frog to the one-less stone — or tap it — while Bunny watches',
		subtitle:
			'Count the fruit on the wooden dock, then drag the frog off its stone onto the pebble that is one less — or just tap that pebble. Bunny watches from the bank while the frog hops back one stone.',
		doneTitle: 'Backyard pond complete!',
		doneSubtitle: 'Bunny watched the frog hop back one stone every time.'
	},
	{
		key: 'C',
		label: 'Moonlit firefly pond',
		tagline: 'Under the moon, tap the stone one step back and fireflies swirl',
		subtitle:
			'Count the fruit on the wooden dock, then tap the moonlit pebble that is one less. The frog hops back one stone, a night lotus blooms and fireflies gather round.',
		doneTitle: 'Moonlit pond complete!',
		doneSubtitle: 'The frog hopped back one moonlit stone every time.'
	}
];

export interface OneLessDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	/** Fruit shown in the pile. */
	shown: number;
	/** One less than shown. */
	answer: number;
	options: number[];
	/** Largest number on the pond path. */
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
