/**
 * THROWAWAY PROTOTYPE — Take some away redesign, round 2 (Orchard take-away iterations).
 * Same four demo boards for all three iterations, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers.
 *   A Golden orchard basket — richer orchard scene, wicker basket with flip lid + ribbon, wooden tags.
 *   B Ten-frame harvest     — ten-frame tray whose taken fruit leave empty spots behind, take-away crate with plaque, wooden blocks.
 *   C Bunny's take-away     — Bunny (shared realistic face.happy sticker) orders N fruit; after the basket is full, tap each fruit left to count it, then tap a number card.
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
		label: 'Golden orchard basket',
		tagline: 'Take N fruit into the wicker basket, then tap how many are left',
		subtitle:
			'Drag or tap fruit into the wicker take-away basket until the lid closes on a full basket — then tap the wooden tag that shows how many are left.',
		doneTitle: 'Golden orchard complete!',
		doneSubtitle: 'Every fruit was counted and taken away right.'
	},
	{
		key: 'B',
		label: 'Ten-frame harvest',
		tagline: 'Take N fruit from the ten-frame tray into the crate, then tap how many are left',
		subtitle:
			'Drag or tap fruit out of the ten-frame tray into the take-away crate — each empty spot stays behind — then tap the wooden block that shows how many are left.',
		doneTitle: 'Ten-frame harvest complete!',
		doneSubtitle: 'Empty spots and fruit left added up every time.'
	},
	{
		key: 'C',
		label: "Bunny's take-away",
		tagline: 'Take N fruit to Bunny, count what is left, then tap the number card',
		subtitle:
			'Take fruit for Bunny by dragging or tapping it into the basket — then tap each fruit left in the tray to count it and tap the number card for how many are left.',
		doneTitle: "Bunny's basket complete!",
		doneSubtitle: 'Bunny hopped home happy with every count.'
	}
];

export interface SubtractDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	start: number;
	taken: number;
	remain: number;
	maxStart: number;
	options: number[];
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: SubtractDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		start: 4,
		taken: 1,
		remain: 3,
		maxStart: 4,
		options: [1, 3, 4],
		label: 'Level 1 · apple · 4 − 1 = 3'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		start: 6,
		taken: 2,
		remain: 4,
		maxStart: 8,
		options: [4, 6, 2],
		label: 'Level 4 · banana · 6 − 2 = 4'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		start: 8,
		taken: 3,
		remain: 5,
		maxStart: 11,
		options: [6, 4, 5],
		label: 'Level 7 · lemon · 8 − 3 = 5'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		start: 9,
		taken: 3,
		remain: 6,
		maxStart: 13,
		options: [7, 5, 6],
		label: 'Level 10 · watermelon · 9 − 3 = 6'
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
