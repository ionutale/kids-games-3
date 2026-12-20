/**
 * THROWAWAY PROTOTYPE — Same number redesign, round 1 (3 mechanics).
 *
 * Same four demo boards across all three mechanics, mirroring the level
 * ladder (levels 1, 4, 7 and 10) with two piles of countable realistic fruit
 * stickers and a Same / Different choice. Only the 10 approved shared
 * realistic fruit.* stickers and the shared realistic bunny face.happy (A/B)
 * are reused — no new stickers, art keys or messages:
 *   A Picnic twin plates — count both wooden plates, tap Same or Different; honey links join matching fruit.
 *   B Bunny's buddy-pair trays — manually pack one fruit from each crate into the Pair tray, then answer.
 *   C Number-bot scanner — count both glass scanner windows, press Same or Different; the beam links pairs.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type SameNumberDemoAnswer = 'same' | 'different';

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
		label: 'Picnic twin plates',
		tagline: 'Compare both plates, then tap Same or Different and see the pairs link up',
		subtitle:
			'Count the fruit on both wooden plates, then tap the Same or Different sign. Honey links join the fruit one-to-one across the plates!',
		doneTitle: 'Twin plates complete!',
		doneSubtitle: 'Every pair of plates was compared.'
	},
	{
		key: 'B',
		label: "Bunny's buddy-pair trays",
		tagline: 'Tap one fruit from each crate to pack pairs, then tap Same or Different',
		subtitle:
			'Tap one fruit in each crate to pack a buddy pair into the Pair tray. When one crate is empty the signs wake up — then tap Same or Different!',
		doneTitle: 'Buddy-pair trays complete!',
		doneSubtitle: 'Every crate was paired and compared.'
	},
	{
		key: 'C',
		label: 'Number-bot scanner',
		tagline: 'Send both fruit piles through the scanner and tap Same or Different',
		subtitle:
			'Count the fruit in both glass scanner windows, then press Same or Different on the robot console. Number-bot scans and links the pairs!',
		doneTitle: 'Scanner complete!',
		doneSubtitle: 'Every scan compared the piles.'
	}
];

export interface SameNumberDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	left: number;
	right: number;
	answer: SameNumberDemoAnswer;
	/** Left-to-right order of the two Same / Different answer controls. */
	options: SameNumberDemoAnswer[];
	label: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: SameNumberDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		left: 3,
		right: 3,
		answer: 'same',
		options: ['same', 'different'],
		label: 'Level 1 · apple · 3 vs 3 → same'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		left: 4,
		right: 5,
		answer: 'different',
		options: ['different', 'same'],
		label: 'Level 4 · banana · 4 vs 5 → different'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		left: 6,
		right: 6,
		answer: 'same',
		options: ['same', 'different'],
		label: 'Level 7 · lemon · 6 vs 6 → same'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		left: 8,
		right: 10,
		answer: 'different',
		options: ['different', 'same'],
		label: 'Level 10 · watermelon · 8 vs 10 → different'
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
