/**
 * THROWAWAY PROTOTYPE — Add the fruit redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers.
 *   A Picnic basket     — tap plates to pour the two groups into one basket, then tap the total tag.
 *   B Hopscotch count-on — tap a number card; a frog hops on along the 1..N stones to the total.
 *   C Fruit count strip — tap each fruit to count it onto the strip, then tap the total tile.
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
		label: 'Picnic basket',
		tagline: 'Tap the plates to pour both groups into the basket, then tap the total tag',
		subtitle:
			'Tap a plate to pour its fruit into the basket — or tap the basket to pour both — then tap the number tag that shows how many altogether.',
		doneTitle: 'Picnic basket complete!',
		doneSubtitle: 'Every fruit landed in the basket.'
	},
	{
		key: 'B',
		label: 'Hopscotch count-on',
		tagline: 'Tap a number card — the frog hops once per fruit along the numbered stones',
		subtitle:
			'Tap a number card. The frog hops the first group, then hops on through the second group and lands on the total.',
		doneTitle: 'Hopscotch complete!',
		doneSubtitle: 'Every hop landed on the right number.'
	},
	{
		key: 'C',
		label: 'Fruit count strip',
		tagline: 'Tap every fruit to count it onto the numbered strip, then tap the total tile',
		subtitle:
			'Tap each fruit to count it onto the strip, then tap the number tile that shows how many altogether.',
		doneTitle: 'Fruit strip complete!',
		doneSubtitle: 'Every fruit found its counting spot.'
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
