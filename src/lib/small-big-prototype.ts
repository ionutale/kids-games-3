/**
 * THROWAWAY PROTOTYPE — Small to big redesign, round 1 (mechanics).
 * Same four demo boards, mirroring the level ladder (levels 1, 4, 7, 10)
 * with the shared realistic fruit.* stickers:
 *   A Orchard sorting shelves — drag each fruit basket onto the numbered shelf for its size (or tap basket, then shelf).
 *   B Bunny family picnic     — tap a fruit bowl, then the bunny it belongs to (Tiny 1 / Middle 2 / Big 3), or drag it over.
 *   C Fruit train loading     — tap the fruit crates from fewest to most; each crate hops aboard the next numbered wagon.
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
		label: 'Orchard sorting shelves',
		tagline: 'Drag each fruit basket onto the shelf for its size — fewest to most',
		subtitle:
			'Drag a fruit basket onto a numbered shelf — or tap a basket, then tap a shelf — putting the fewest fruit on shelf 1, the middle pile on shelf 2 and the most on shelf 3.',
		doneTitle: 'Shelves sorted!',
		doneSubtitle: 'Every basket climbed to the right step.'
	},
	{
		key: 'B',
		label: 'Bunny family picnic',
		tagline: 'Give each fruit bowl to the bunny that matches — fewest to most',
		subtitle:
			'Tap a fruit bowl, then tap a bunny — or drag the bowl over — giving the fewest fruit to Tiny Bunny, the middle pile to Middle Bunny and the most to Big Bunny.',
		doneTitle: 'Picnic sorted!',
		doneSubtitle: 'Every bunny got just the right bowl.'
	},
	{
		key: 'C',
		label: 'Fruit train loading',
		tagline: 'Tap the fruit crates from fewest to most to load the train',
		subtitle:
			'Tap the fruit crates from the fewest fruit to the most and watch each one hop aboard the next numbered wagon.',
		doneTitle: 'Train loaded!',
		doneSubtitle: 'Every crate rode in order from fewest to most.'
	}
];

export interface SmallBigDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	/** Counts in display order (unsorted). */
	counts: [number, number, number];
	/** Pile indices from fewest to most. */
	order: [number, number, number];
	label: string;
}

/** Four deterministic demo boards mirroring levels 1, 4, 7 and 10. */
export const DEMO_BOARDS: SmallBigDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		counts: [4, 1, 5],
		order: [1, 0, 2],
		label: 'Level 1 · apple · 4, 1, 5'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		counts: [5, 2, 4],
		order: [1, 2, 0],
		label: 'Level 4 · banana · 5, 2, 4'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		counts: [3, 5, 4],
		order: [0, 2, 1],
		label: 'Level 7 · lemon · 3, 5, 4'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		counts: [6, 4, 5],
		order: [1, 2, 0],
		label: 'Level 10 · watermelon · 6, 4, 5'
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
