/**
 * THROWAWAY PROTOTYPE — Even or odd redesign, round 1 (3 mechanics).
 *
 * Same four demo boards across all three mechanics, mirroring the level
 * ladder (levels 1, 4, 7 and 10) and reusing only the 10 approved shared
 * realistic fruit.* stickers (plus the shared realistic bunny face.happy in A):
 *   A Bunny's pairing picnic — tap the platter to pair the fruit, then tap Even or Odd.
 *   B Buddy crates — tap pairs of fruit to pack them into buddy pairs, then tap Even or Odd.
 *   C Number-bot sorting belt — count the fruit on the conveyor and tap the Even or Odd bin.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import type { EvenOddId } from './even-odd.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	progressLabel: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: "Bunny's pairing picnic",
		tagline: 'Tap the platter to pair the fruit, then tap Even or Odd',
		subtitle:
			'Tap the wooden platter and the fruit hops into pairs inside honey loops — any odd fruit stays alone in a dashed ring. Then tap the woken Even or Odd sign.',
		doneTitle: 'Pairing picnic complete!',
		doneSubtitle: 'Every pile paired up or left one over.',
		progressLabel: 'Paired'
	},
	{
		key: 'B',
		label: 'Buddy crates',
		tagline: 'Tap pairs of fruit to pack them into buddy pairs, then tap Even or Odd',
		subtitle:
			'Tap two fruit in the wooden crate to make a buddy pair — the pair slides into the honey-wood buddy tray. Pack pairs until none or just one lonely fruit is left, then tap the woken Even or Odd tag.',
		doneTitle: 'Buddy crates complete!',
		doneSubtitle: 'Every crate paired up or left one over.',
		progressLabel: 'Packed'
	},
	{
		key: 'C',
		label: 'Number-bot sorting belt',
		tagline: 'Count the fruit on the conveyor and tap the Even or Odd bin',
		subtitle:
			'Count the fruit riding the conveyor belt to the friendly number-bot, then tap the Even or Odd bin. The number-bot sorts every fruit down the belt into the right bin.',
		doneTitle: 'Sorting belt complete!',
		doneSubtitle: 'Every pile sorted into the right bin.',
		progressLabel: 'Sorted'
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

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
