/**
 * THROWAWAY PROTOTYPE — Animal homes redesign, round 1 (mechanics).
 * Three genuinely different mechanics that teach the same learning goal:
 * "Match each animal to where it lives — nest, water, hive, and more."
 * Never merged.
 */
import type { HomeAnimalId, HomeId } from './animal-homes.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type Choice = HomeAnimalId | HomeId;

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
		label: 'Garden trails',
		tagline: 'Forked garden trails: tap a trail and the sticker hops to its match',
		subtitle:
			'Read the question, then tap the trail that leads to the right answer — the sticker hops along the path.',
		doneTitle: 'Garden trails complete!',
		doneSubtitle: 'Every animal found the right trail home.'
	},
	{
		key: 'B',
		label: 'Hollow-tree doors',
		tagline: 'Storybook hollow tree with little hinged doors to open and peek behind',
		subtitle:
			'Tap a little door in the hollow tree to open it and peek inside for the right answer.',
		doneTitle: 'Hollow-tree doors complete!',
		doneSubtitle: 'Every door opened onto the right animal home.'
	},
	{
		key: 'C',
		label: 'Sticker scrapbook',
		tagline: 'Scrapbook page and glossy sticker sheet: drag or tap the matching sticker',
		subtitle:
			'Drag the matching sticker from the sheet onto the scrapbook page — or simply tap it.',
		doneTitle: 'Sticker scrapbook complete!',
		doneSubtitle: 'Every animal and home pair is stuck on the scrapbook page.'
	}
];

export interface HomeDemoBoard {
	id: number;
	level: number;
	mode: 'animal-to-home' | 'home-to-animal';
	animal: HomeAnimalId;
	home: HomeId;
	answer: Choice;
	options: Choice[];
	label: string;
}

/** Four demo boards mirroring the real level ladder and both prompt modes. */
export const DEMO_BOARDS: HomeDemoBoard[] = [
	{
		id: 1,
		level: 1,
		mode: 'animal-to-home',
		animal: 'bird',
		home: 'nest',
		answer: 'nest',
		options: ['nest', 'water'],
		label: 'Level 1 · 2 choices · animal → home'
	},
	{
		id: 2,
		level: 4,
		mode: 'animal-to-home',
		animal: 'bunny',
		home: 'burrow',
		answer: 'burrow',
		options: ['burrow', 'nest', 'kennel'],
		label: 'Level 4 · 3 choices · animal → home'
	},
	{
		id: 3,
		level: 5,
		mode: 'home-to-animal',
		animal: 'bee',
		home: 'hive',
		answer: 'bee',
		options: ['bee', 'bird', 'bunny'],
		label: 'Level 5 · 3 choices · home → animal'
	},
	{
		id: 4,
		level: 10,
		mode: 'home-to-animal',
		animal: 'cat',
		home: 'cushion',
		answer: 'cat',
		options: ['cat', 'dog', 'bunny', 'bear', 'bee'],
		label: 'Level 10 · 5 choices · home → animal'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** Hub position (% of stage) and destination layouts for the garden trails. */
export const TRAIL_HUB = { x: 50, y: 22 };
export const TRAIL_LAYOUTS: Record<number, Array<{ x: number; y: number }>> = {
	2: [
		{ x: 18, y: 66 },
		{ x: 82, y: 66 }
	],
	3: [
		{ x: 16, y: 57 },
		{ x: 50, y: 84 },
		{ x: 84, y: 57 }
	],
	4: [
		{ x: 13, y: 48 },
		{ x: 37, y: 82 },
		{ x: 63, y: 82 },
		{ x: 87, y: 48 }
	],
	5: [
		{ x: 12, y: 43 },
		{ x: 30, y: 77 },
		{ x: 50, y: 88 },
		{ x: 70, y: 77 },
		{ x: 88, y: 43 }
	]
};

export function trailSpots(count: number): Array<{ x: number; y: number }> {
	return (TRAIL_LAYOUTS[count] ?? TRAIL_LAYOUTS[5]).slice(0, count);
}

/** Quadratic trail path from the hub to a destination spot (in % coordinates). */
export function trailPath(x: number, y: number): string {
	const cx = (TRAIL_HUB.x + x) / 2 + (x < 48 ? -5 : x > 52 ? 5 : 0);
	const cy = (TRAIL_HUB.y + y) / 2 + 3;
	return `M ${TRAIL_HUB.x} ${TRAIL_HUB.y} Q ${cx} ${cy} ${x} ${y}`;
}

export const DOOR_COLORS = ['#e4574f', '#4f9f8a', '#f5a623', '#5aa9e6', '#9b7ed9', '#d97a4a'];

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function demoBoard(index: number): HomeDemoBoard {
	return DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
}
