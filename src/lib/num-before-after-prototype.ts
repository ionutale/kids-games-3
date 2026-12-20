/**
 * THROWAWAY PROTOTYPE — Number before / after redesign, round 2 (iterations of the
 * round-1 pick "B Missing-number train").
 * Same four demo boards for all three iterations, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers:
 *   A Sunny countryside station   — tap the platform ticket that fills the empty wagon of the sunny station train.
 *   B Moonlit night express       — tap the ticket that fills the glowing wagon of the moonlit night train.
 *   C Bunny's playroom pull train — drag or tap the wooden number block into the empty wagon of the toy pull-train.
 * Every iteration shows the same three-wagon number train around the anchor:
 *   before → [?] [anchor] [anchor + 1]
 *   after  → [anchor − 1] [anchor] [?]
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import type { NumAsk } from './num-before-after.js';

export type PrototypeVariantKey = 'A' | 'B' | 'C';

export interface PrototypeVariant {
	key: PrototypeVariantKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	/** State-panel label for the interaction counter. */
	progressLabel: string;
}

export const PROTOTYPE_VARIANTS: PrototypeVariant[] = [
	{
		key: 'A',
		label: 'Sunny countryside station',
		tagline: 'Read the question and tap the platform ticket that fills the empty wagon',
		subtitle:
			'Read the question, then tap the platform ticket that fills the empty wagon just before or after the middle number. The ticket snaps in, the wagon glows green and the train puffs away.',
		doneTitle: 'Countryside station complete!',
		doneSubtitle: 'Every train left with its neighbour.',
		progressLabel: 'Found'
	},
	{
		key: 'B',
		label: 'Moonlit night express',
		tagline: 'Tap the ticket that fills the glowing wagon on the night train',
		subtitle:
			'Read the question, then tap the ticket that fills the glowing wagon just before or after the middle number. On the moonlit night express the wagon turns golden-green, the headlamp flashes and the train puffs away.',
		doneTitle: 'Night express complete!',
		doneSubtitle: 'Every night train found its neighbour.',
		progressLabel: 'Found'
	},
	{
		key: 'C',
		label: "Bunny's playroom pull train",
		tagline: 'Drag or tap the wooden number block into the empty toy wagon',
		subtitle:
			'Read the question, then drag the wooden number block into the empty toy wagon — or just tap it. The block snaps in, the wagon turns green and Bunny chugs the toy train one wheel-turn.',
		doneTitle: 'Playroom pull train complete!',
		doneSubtitle: 'Every toy train found its neighbour.',
		progressLabel: 'Found'
	}
];

export interface NumBeforeAfterDemoBoard {
	id: number;
	level: number;
	ask: NumAsk;
	anchor: number;
	answer: number;
	options: number[];
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: NumBeforeAfterDemoBoard[] = [
	{
		id: 1,
		level: 1,
		ask: 'after',
		anchor: 3,
		answer: 4,
		options: [5, 4],
		label: 'Level 1 · after 3'
	},
	{
		id: 2,
		level: 4,
		ask: 'before',
		anchor: 6,
		answer: 5,
		options: [4, 5, 7],
		label: 'Level 4 · before 6'
	},
	{
		id: 3,
		level: 7,
		ask: 'after',
		anchor: 9,
		answer: 10,
		options: [8, 10, 7],
		label: 'Level 7 · after 9'
	},
	{
		id: 4,
		level: 10,
		ask: 'before',
		anchor: 5,
		answer: 4,
		options: [3, 4, 6, 2],
		label: 'Level 10 · before 5'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** Largest span of the ten approved shared fruit.* stickers. */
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

/** Pointer travel (px) on a playroom block before a press becomes a drag. */
export const DRAG_THRESHOLD = 8;

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isVariantKey(value: string | null): value is PrototypeVariantKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function variantConfig(key: PrototypeVariantKey): PrototypeVariant {
	return PROTOTYPE_VARIANTS.find((item) => item.key === key) ?? PROTOTYPE_VARIANTS[0];
}

/** Honey ribbon text once the neighbour is found, e.g. "9 → 10". */
export function ribbonText(board: NumBeforeAfterDemoBoard): string {
	return `${board.anchor} → ${board.answer}`;
}

export type TrainWagonRole = 'anchor' | 'known' | 'missing';

export interface TrainWagon {
	/** Wagon slot 0 (left), 1 (middle) or 2 (right). */
	index: 0 | 1 | 2;
	role: TrainWagonRole;
	/** Numeral carried by a filled wagon; null for the empty wagon. */
	value: number | null;
}

/**
 * Three wagons in ascending order around the anchor:
 *   before → [?] [anchor] [anchor + 1]
 *   after  → [anchor − 1] [anchor] [?]
 */
export function trainWagons(ask: NumAsk, anchor: number): TrainWagon[] {
	if (ask === 'before') {
		return [
			{ index: 0, role: 'missing', value: null },
			{ index: 1, role: 'anchor', value: anchor },
			{ index: 2, role: 'known', value: anchor + 1 }
		];
	}
	return [
		{ index: 0, role: 'known', value: anchor - 1 },
		{ index: 1, role: 'anchor', value: anchor },
		{ index: 2, role: 'missing', value: null }
	];
}

/** Slot (0, 1 or 2) of the empty wagon for an ask. */
export function missingWagonIndex(ask: NumAsk): 0 | 2 {
	return ask === 'before' ? 0 : 2;
}
