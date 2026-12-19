/**
 * THROWAWAY PROTOTYPE — What is missing? redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 9 and 10) with shared realistic fruit.* stickers (and the shared
 * realistic bunny face.happy sticker as the hop guide in B).
 *   A Market crate row        — tap a wooden number coin; the empty fruit crate fills with that many stickers.
 *   B Bunny's stepping stones — drag (or tap) a pebble into the pond gap; Bunny hops the row and counts along.
 *   C Twilight picnic baskets — tap the wicker basket whose fruit pours one-by-one onto the empty plate.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import type { MissingRound } from './missing.js';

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
		label: 'Market crate row',
		tagline: 'Tap the wooden number coin and watch the empty crate fill with fruit',
		subtitle:
			'Each crate on the stall shows a number and that many fruit. Tap the wooden number coin that fits the empty crate — it drops in and the fruit fill it up.',
		doneTitle: 'Market stall complete!',
		doneSubtitle: 'Every crate was filled with the right number of fruit.'
	},
	{
		key: 'B',
		label: "Bunny's stepping stones",
		tagline: 'Drag the missing pebble into the pond gap and hop along with Bunny',
		subtitle:
			'The numbers hop across the pond on stepping stones, but one stone is missing. Drag a pebble into the gap — or just tap it — so Bunny can hop and count the whole path.',
		doneTitle: 'Pond path complete!',
		doneSubtitle: 'Bunny hopped all the way across and counted every stone.'
	},
	{
		key: 'C',
		label: 'Twilight picnic baskets',
		tagline: 'Tap the wicker basket whose fruit fills the empty picnic plate',
		subtitle:
			'Lanterns glow over the picnic blanket. Each plate shows a number and that many fruit; tap the wicker basket holding the fruit that fits the empty plate.',
		doneTitle: 'Twilight picnic complete!',
		doneSubtitle: 'Every plate was filled with just the right fruit.'
	}
];

export interface MissingDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	/** Complete counting row (including the hidden number). */
	row: number[];
	/** Index of the blank inside the row. */
	blankIndex: number;
	/** Real MissingRound shape: slots with one null, answer and shuffled-ish options. */
	round: MissingRound;
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 9, 10). */
export const DEMO_BOARDS: MissingDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		row: [1, 2, 3],
		blankIndex: 1,
		round: { slots: [1, null, 3], answer: 2, options: [4, 2, 5] },
		label: 'Level 1 · 1, ?, 3 · answer 2'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		row: [3, 4, 5, 6],
		blankIndex: 2,
		round: { slots: [3, 4, null, 6], answer: 5, options: [7, 5, 2] },
		label: 'Level 4 · 3, 4, ?, 6 · answer 5'
	},
	{
		id: 3,
		level: 9,
		fruit: 'strawberry',
		row: [4, 6, 8, 10],
		blankIndex: 1,
		round: { slots: [4, null, 8, 10], answer: 6, options: [7, 6, 5] },
		label: 'Level 9 · 4, ?, 8, 10 · answer 6'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		row: [8, 10, 12, 14],
		blankIndex: 0,
		round: { slots: [null, 10, 12, 14], answer: 8, options: [9, 7, 8] },
		label: 'Level 10 · ?, 10, 12, 14 · answer 8'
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

/** The row as read on screen, e.g. `4, ?, 8, 10`. */
export function rowText(round: MissingRound): string {
	return round.slots.map((slot) => (slot === null ? '?' : String(slot))).join(', ');
}

/** Zero-based blank index inside the slots. */
export function blankIndexOf(round: MissingRound): number {
	return round.slots.findIndex((slot) => slot === null);
}
