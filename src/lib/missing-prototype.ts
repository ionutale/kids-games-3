/**
 * THROWAWAY PROTOTYPE — What is missing? redesign, round 2 (Market crate row iterations).
 * The round-1 pick (A — Market crate row) iterated three ways over the same four demo
 * boards, mirroring the level ladder (levels 1, 4, 9 and 10) with the shared realistic
 * fruit.* stickers (plus the shared realistic bunny face.happy sticker in C):
 *   A Storybook stall      — golden-morning storybook stall; slatted crate lids, tap a honey-gold coin.
 *   B Riverside dock       — cool river quay and produce barge; drag a brass coin into the empty crate's slot (or tap).
 *   C Bunny's lantern cart — dusk cart kept by Bunny; hanging number tags, counting badges 1..N on every fruit.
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
		label: 'Storybook stall',
		tagline: 'Tap a wooden number coin; the crate lid flips open and fruit pop in',
		subtitle:
			'Golden morning at the storybook fruit stall: every crate shows its number and that many fruit, and the empty crate waits under its slatted lid. Tap the honey-gold number coin that fits — the lid flips open and the fruit pop in one by one.',
		doneTitle: 'Storybook stall complete!',
		doneSubtitle: 'Every crate lid opened on the right number of fruit.'
	},
	{
		key: 'B',
		label: 'Riverside dock',
		tagline: "Drag a brass number coin into the empty crate's slot — or just tap it",
		subtitle:
			'On the riverside dock the crates ride on a moored produce barge, and the empty crate has a brass coin slot. Drag a number coin into the slot — or just tap it — the latch clicks, the crate opens and the fruit pop in one by one.',
		doneTitle: 'Riverside dock complete!',
		doneSubtitle: 'Every barge crate was filled right before the boat sailed.'
	},
	{
		key: 'C',
		label: "Bunny's lantern cart",
		tagline: 'Tap a hanging number tag; Bunny counts every fruit with a badge',
		subtitle:
			"At dusk Bunny's lantern cart rolls out with crates on its counter and three numbered tags pegged to a twine. Tap the tag that fits: it swings into place and each fruit pops in wearing a counting badge, 1, 2, 3…",
		doneTitle: 'Lantern cart complete!',
		doneSubtitle: 'Bunny counted every fruit from 1 to the last.'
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
