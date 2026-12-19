/**
 * THROWAWAY PROTOTYPE — Add the fruit redesign, round 2 (Fruit count strip
 * interaction + sticker/UI iterations).
 * Three iterations of the chosen C Fruit count strip mechanic over the same
 * four demo boards, using the 10 approved shared realistic fruit.* stickers:
 *   A Sunny market stall        — drag or tap fruits from crates onto the strip (flying sticker clone).
 *   B Picnic blanket count-along — tap a fruit; it hops onto the next cloth spot and a live tally badge pops.
 *   C Fruit truck loading dock  — tap fruits onto numbered seats on the delivery truck bed; dust puffs + truck bump.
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
		label: 'Sunny market stall',
		tagline: 'Drag or tap each fruit onto the numbered strip, then tap the total',
		subtitle:
			'Drag a fruit from a crate onto the numbered strip — or just tap it — then tap the number tile for how many altogether.',
		doneTitle: 'Sunny market complete!',
		doneSubtitle: 'Every fruit found its spot on the strip.'
	},
	{
		key: 'B',
		label: 'Picnic blanket count-along',
		tagline: 'Tap each fruit to hop onto the next cloth spot — the tally badge keeps count',
		subtitle:
			'Tap a fruit and it hops onto the next numbered cloth spot on the picnic blanket — the honey badge keeps count — then tap the number tag for how many altogether.',
		doneTitle: 'Picnic count complete!',
		doneSubtitle: 'Every fruit hopped onto its counting spot.'
	},
	{
		key: 'C',
		label: 'Fruit truck loading dock',
		tagline: 'Tap each fruit to load it onto the numbered truck bed, then tap the total',
		subtitle:
			'Tap a fruit to load it onto the next numbered seat of the delivery truck — poof, it lands with a bump — then tap the number sign for how many altogether.',
		doneTitle: 'Fruit truck loaded!',
		doneSubtitle: 'Every fruit found its seat on the truck.'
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
