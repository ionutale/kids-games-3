/**
 * THROWAWAY PROTOTYPE — Even or odd redesign, round 2 (buddy-crate iterations).
 *
 * Round 1 prototyped three mechanics and the pick was B Buddy crates, so this
 * round iterates that chosen mechanic three ways on the same four demo boards
 * (levels 1, 4, 7 and 10), reusing only the 10 approved shared realistic
 * fruit.* stickers plus the shared realistic bunny face.happy:
 *   A Cozy farmhouse porch — sunny porch, wooden crate + buddy tray, wooden Even / Odd signs.
 *   B Twilight lantern packing — dusk porch with lanterns, fireflies and glowing Even / Odd lantern signs.
 *   C Bunny's market checkout — stall counter, paper shopping bag and Even / Odd shop bells.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import type { EvenOddId } from './even-odd.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	progressLabel: string;
	trayLabel: string;
	trayEmpty: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Cozy farmhouse porch',
		tagline: 'Tap two fruit to pack buddy pairs, then tap the Even or Odd porch sign',
		subtitle:
			'Tap two fruit in the crate to make a buddy pair — the pair hops into the honey-wood buddy tray. Pack pairs until none or one lonely fruit is left, then tap the woken Even or Odd porch sign.',
		doneTitle: 'Porch packing complete!',
		doneSubtitle: 'Every crate paired up or left one over.',
		progressLabel: 'Packed',
		trayLabel: 'Buddy tray',
		trayEmpty: 'Tap two fruit to pack a buddy pair'
	},
	{
		key: 'B',
		label: 'Twilight lantern packing',
		tagline: 'Pack buddy pairs under the lanterns, then tap the glowing Even or Odd sign',
		subtitle:
			'Pack buddy pairs under the twilight lanterns — each pair glows warm honey as it lands in the tray. Pack until none or one lonely fruit is left, then tap the glowing Even or Odd sign.',
		doneTitle: 'Lantern packing complete!',
		doneSubtitle: 'Every crate paired up in the lantern light.',
		progressLabel: 'Packed',
		trayLabel: 'Buddy tray',
		trayEmpty: 'Tap two fruit to pack a buddy pair'
	},
	{
		key: 'C',
		label: "Bunny's market checkout",
		tagline: 'Bag buddy pairs from the crate, then ring the Even or Odd shop bell',
		subtitle:
			'Bag buddy pairs from the crate into the paper shopping bag — pack until none or one lonely fruit is left, then ring the Even or Odd shop bell.',
		doneTitle: 'Market checkout complete!',
		doneSubtitle: 'Every crate paired up or left one over.',
		progressLabel: 'Packed',
		trayLabel: 'Buddy bag',
		trayEmpty: 'Tap two fruit to bag a buddy pair'
	}
];

export interface DemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	count: number;
	answer: EvenOddId;
	options: EvenOddId[];
	label: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: DemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		count: 3,
		answer: 'odd',
		options: ['even', 'odd'],
		label: 'Level 1 · apple · 3 → odd'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		count: 6,
		answer: 'even',
		options: ['odd', 'even'],
		label: 'Level 4 · banana · 6 → even'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		count: 7,
		answer: 'odd',
		options: ['even', 'odd'],
		label: 'Level 7 · lemon · 7 → odd'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		count: 10,
		answer: 'even',
		options: ['odd', 'even'],
		label: 'Level 10 · watermelon · 10 → even'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;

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
