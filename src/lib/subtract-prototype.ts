/**
 * THROWAWAY PROTOTYPE — Take some away redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers.
 *   A Orchard take-away     — drag or tap exactly N fruit into the take-away basket, then tap how many are left.
 *   B Fruit truck delivery  — tap Deliver N so those fruit ride down the ramp into the crate; count what is left on the truck, then tap the sign.
 *   C Pond count-back       — tap a number card; a frog hops back N stones from Start along the numbered pond path to how many are left.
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
		label: 'Orchard take-away',
		tagline: 'Take N fruit into the basket, then tap how many are left',
		subtitle:
			'Drag or tap fruit into the take-away basket until the basket is full — then tap the number tag that shows how many are left.',
		doneTitle: 'Orchard basket complete!',
		doneSubtitle: 'Every fruit was counted and taken away right.'
	},
	{
		key: 'B',
		label: 'Fruit truck delivery',
		tagline: 'Deliver N fruit off the truck, count what is left, then tap the sign',
		subtitle:
			'Tap Deliver and watch the fruit ride down the ramp into the crate — then count what is left on the truck and tap the number sign.',
		doneTitle: 'Delivery complete!',
		doneSubtitle: 'Every delivery left the right count on the truck.'
	},
	{
		key: 'C',
		label: 'Pond count-back',
		tagline: 'Tap a number card — the frog hops back N stones to how many are left',
		subtitle:
			'Tap a number card. The frog starts at the first number and hops back one stone for each fruit that is gone — landing on how many are left.',
		doneTitle: 'Pond count-back complete!',
		doneSubtitle: 'Every frog hop landed on the right number.'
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
