/**
 * THROWAWAY PROTOTYPE — Small to big redesign, round 2 (interaction + sticker/UI iterations).
 * Chosen from round 1: A — Orchard sorting shelves.
 * Three concrete iterations over the same four demo boards mirroring the level ladder
 * (levels 1, 4, 7, 10) with the shared realistic fruit.* stickers:
 *   A Golden orchard sorting shed — drag or tap a basket onto numbered shelf 1–3 (fewest → most) in a golden shed; a “small → big” ribbon unfurls when sorted.
 *   B Orchard pulley shelves     — tap baskets from fewest to most; each is hoisted by rope to the next hanging shelf under the orchard tree.
 *   C Bunny's market shelves     — tap shelf 1, 2 or 3 then its matching basket (or drag a basket onto a shelf) at Bunny's market stand.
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
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Golden orchard sorting shed',
		tagline: 'Drag or tap each basket onto the numbered shelf — fewest to most',
		subtitle:
			'A warm golden sorting shed with trees in the window, lanterns, bunting and honey-dot shelf plaques — drag a basket onto its shelf or tap a basket, then a shelf, and watch the “small → big” ribbon unfurl.',
		doneTitle: 'Golden shelves sorted!',
		doneSubtitle: 'Every basket found its step in the golden shed.'
	},
	{
		key: 'B',
		label: 'Orchard pulley shelves',
		tagline: 'Tap the fruit baskets from fewest to most to hoist each shelf',
		subtitle:
			'Under the big orchard tree, three rope-lift shelves wait above the harvest cart — tap the baskets from fewest to most and each one is hoisted to the next shelf with a gentle sway.',
		doneTitle: 'Pulley shelves hoisted!',
		doneSubtitle: 'Every basket rose in order from fewest to most.'
	},
	{
		key: 'C',
		label: "Bunny's market shelves",
		tagline: 'Pick a shelf, then give it the basket that fits — fewest to most',
		subtitle:
			'At the sunny market stand, tap shelf 1, 2 or 3 and then tap its matching basket — or drag a basket straight onto a shelf — while Bunny cheers each shelf from fewest to most.',
		doneTitle: 'Market shelves set!',
		doneSubtitle: "Bunny's market stand is sorted from fewest to most."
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

/** Same four deterministic demo boards as round 1, mirroring levels 1, 4, 7 and 10. */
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

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}
