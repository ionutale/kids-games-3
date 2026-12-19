/**
 * THROWAWAY PROTOTYPE — One more redesign, round 2 (mechanics rework).
 * Same four demo boards for all three brand-new mechanics, mirroring the level
 * ladder (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers:
 *   A Sunny kitchen bowl  — add one more fruit to the bowl (drag or tap) so the wooden numeral tags wake up, then tap the tag that shows how many fruit are in the bowl now.
 *   B Bunny's toy phone   — type how many fruit there are after one more on the toy keypad (⌫ deletes), then press Call; Bunny rings and hops.
 *   C Honey-dot counter   — tap sockets on a ten-socket wooden board to pop honey dots in or out to show one more, then press Done!.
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
		label: 'Sunny kitchen bowl',
		tagline: 'Add one fruit to the bowl, then tap the wooden tag that shows one more',
		subtitle:
			'Count the fruit in the bowl, then add one more fruit from the saucer — drag it in or tap it. When the bowl has one more, the wooden number tags wake up: tap the tag that shows how many fruit are in the bowl now.',
		doneTitle: 'Kitchen bowl full!',
		doneSubtitle: 'One more fruit in every bowl — you found one more every time.'
	},
	{
		key: 'B',
		label: "Bunny's toy phone",
		tagline: 'Type the number that is one more, then press Call',
		subtitle:
			"Count the fruit on the easel card, then type how many fruit there are after one more on Bunny's toy phone. Press ⌫ to fix a digit and press Call — the phone rings and Bunny hops when your number is right.",
		doneTitle: "Bunny's calls are done!",
		doneSubtitle: 'Every call reached one more — Bunny hopped for joy.'
	},
	{
		key: 'C',
		label: 'Honey-dot counter',
		tagline: 'Fill one more honey dot, then press Done!',
		subtitle:
			'Count the fruit on the plate. Tap the empty sockets on the honey-dot board to fill one dot for each fruit there would be after one more — tap a dot again to take it away. When the board shows the right count, press Done!',
		doneTitle: 'Honey-dot board complete!',
		doneSubtitle: 'Every board counted one more dot — one more every time.'
	}
];

export interface OneMoreDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	fruitPlural: string;
	/** Fruit shown in the pile (one less than the answer). */
	shown: number;
	/** The number that is one more. */
	answer: number;
	options: number[];
	label: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: OneMoreDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		fruitPlural: 'apples',
		shown: 1,
		answer: 2,
		options: [4, 2],
		label: 'Level 1 · apple · 1 + 1 = 2'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		fruitPlural: 'bananas',
		shown: 3,
		answer: 4,
		options: [4, 1, 6],
		label: 'Level 4 · banana · 3 + 1 = 4'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		fruitPlural: 'lemons',
		shown: 5,
		answer: 6,
		options: [8, 6, 7],
		label: 'Level 7 · lemon · 5 + 1 = 6'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		fruitPlural: 'watermelons',
		shown: 7,
		answer: 8,
		options: [9, 8, 10, 6],
		label: 'Level 10 · watermelon · 7 + 1 = 8'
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

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
