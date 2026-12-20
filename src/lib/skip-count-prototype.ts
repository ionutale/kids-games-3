/**
 * THROWAWAY PROTOTYPE — Skip count redesign, round 1 (3 mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers:
 *   A Kangaroo's skip-count trail — tap the next multiple post along a sunny outback trail; the CSS kangaroo hops there.
 *   B Honeycomb number chart    — find and tap the next skip-count number on a 5 × 10 chart of 1–50.
 *   C Skip-count fruit crates   — drag (or tap) the next crate of step fruit onto the empty spot at the market stall.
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
		label: "Kangaroo's skip-count trail",
		tagline: 'Hop along the multiple posts and tap the one that comes next',
		subtitle:
			'Hop along the trail of multiple posts and count by the step. Tap the post that comes next and the kangaroo bounces onto it.',
		doneTitle: 'Kangaroo trail complete!',
		doneSubtitle: 'Kangaroo hopped to every next skip-count number.'
	},
	{
		key: 'B',
		label: 'Honeycomb number chart',
		tagline: 'Find the next skip-count number on the 1–50 chart and tap it',
		subtitle:
			'Find the next skip-count number on the honeycomb number chart and tap that cell. The last shown numbers are honey-lit with a tick.',
		doneTitle: 'Number chart complete!',
		doneSubtitle: 'Every next skip-count number was found on the chart.'
	},
	{
		key: 'C',
		label: 'Skip-count fruit crates',
		tagline: 'Drag or tap the next crate of fruit onto the empty crate spot',
		subtitle:
			'Count the fruit crates by the step, then drag or tap the next crate onto the empty spot on the market counter.',
		doneTitle: 'Fruit crates complete!',
		doneSubtitle: 'Every crate stacked on by the right skip count.'
	}
];

export interface SkipCountDemoBoard {
	id: number;
	level: number;
	step: number;
	fruit: FruitId;
	fruitPlural: string;
	shown: number[];
	answer: number;
	options: number[];
	/** Last multiple of the step shown on the trail posts. */
	trailMax: number;
	label: string;
	prompt: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: SkipCountDemoBoard[] = [
	{
		id: 1,
		level: 1,
		step: 2,
		fruit: 'apple',
		fruitPlural: 'apples',
		shown: [2, 4],
		answer: 6,
		options: [8, 6],
		trailMax: 10,
		label: 'Level 1 · step 2 · apple · 2, 4 → 6',
		prompt: 'Count by 2. What comes next?'
	},
	{
		id: 2,
		level: 4,
		step: 5,
		fruit: 'banana',
		fruitPlural: 'bananas',
		shown: [15, 20],
		answer: 25,
		options: [30, 25],
		trailMax: 35,
		label: 'Level 4 · step 5 · banana · 15, 20 → 25',
		prompt: 'Count by 5. What comes next?'
	},
	{
		id: 3,
		level: 7,
		step: 10,
		fruit: 'lemon',
		fruitPlural: 'lemons',
		shown: [30, 40],
		answer: 50,
		options: [60, 50],
		trailMax: 70,
		label: 'Level 7 · step 10 · lemon · 30, 40 → 50',
		prompt: 'Count by 10. What comes next?'
	},
	{
		id: 4,
		level: 10,
		step: 5,
		fruit: 'watermelon',
		fruitPlural: 'watermelons',
		shown: [5, 10, 15],
		answer: 20,
		options: [25, 18, 20],
		trailMax: 30,
		label: 'Level 10 (mixed) · step 5 · watermelon · 5, 10, 15 → 20',
		prompt: 'Count by 5. What comes next?'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;
export const CHART_ROWS = 10;
export const CHART_COLS = 5;
export const CHART_MAX = CHART_ROWS * CHART_COLS;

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

/** Multiples of the board's step from 0 to trailMax (inclusive). */
export function trailPosts(board: SkipCountDemoBoard): number[] {
	const posts: number[] = [];
	for (let value = 0; value <= board.trailMax; value += board.step) posts.push(value);
	return posts;
}

/** Numbers 1..50 in row-major order for the 5 × 10 chart. */
export function chartCells(): number[] {
	return Array.from({ length: CHART_MAX }, (_, index) => index + 1);
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
