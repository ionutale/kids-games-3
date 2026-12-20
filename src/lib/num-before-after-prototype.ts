/**
 * THROWAWAY PROTOTYPE — Number before / after redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers:
 *   A Bunny's number path   — tap the number card that fills the stone just before or after the anchor, then Bunny hops there.
 *   B Missing-number train  — tap the platform ticket that fills the empty train wagon before or after the middle number.
 *   C Neighbour lifts       — press the call button for the floor just before or after the lift's floor.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import type { NumAsk } from './num-before-after.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	/** State-panel label for the interaction counter. */
	progressLabel: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: "Bunny's number path",
		tagline:
			'Tap the number card that fills the stone just before or after the anchor, then Bunny hops there',
		subtitle:
			'Tap the wooden number card that belongs on the stone just before or after the anchor. The card fills that stone, turns green and Bunny hops over.',
		doneTitle: 'Number path complete!',
		doneSubtitle: 'Every hop found the neighbour.',
		progressLabel: 'Found'
	},
	{
		key: 'B',
		label: 'Missing-number train',
		tagline:
			'Tap the platform ticket that fills the empty train wagon before or after the middle number',
		subtitle:
			'Tap the platform ticket that fills the empty wagon just before or after the middle number. The ticket fills the wagon and the train puffs away.',
		doneTitle: 'Missing-number train complete!',
		doneSubtitle: 'Every train left with its neighbour.',
		progressLabel: 'Found'
	},
	{
		key: 'C',
		label: 'Neighbour lifts',
		tagline: "Press the call button for the floor just before or after the lift's floor",
		subtitle:
			"Press the call button for the floor just before or after the lift's floor. The lift car travels one floor and that floor lights green.",
		doneTitle: 'Neighbour lifts complete!',
		doneSubtitle: 'Every lift found the floor next door.',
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

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Honey ribbon text once the neighbour is found, e.g. "9 → 10". */
export function ribbonText(board: NumBeforeAfterDemoBoard): string {
	return `${board.anchor} → ${board.answer}`;
}

// ── A — Bunny's number path ────────────────────────────────────────────────
/** Number path spans 0–10; a window of ±3 stones around the anchor is shown. */
export const PATH_MIN = 0;
export const PATH_MAX = 10;
export const PATH_RADIUS = 3;

/** Consecutive stones shown around the anchor, clamped to 0–10. */
export function pathStones(anchor: number): number[] {
	const lo = Math.max(PATH_MIN, anchor - PATH_RADIUS);
	const hi = Math.min(PATH_MAX, anchor + PATH_RADIUS);
	const stones: number[] = [];
	for (let n = lo; n <= hi; n++) stones.push(n);
	return stones;
}

/** Which neighbour a path stone is for the anchor: the two adjacent stones stay hidden. */
export type PathStoneRole = 'anchor' | 'before' | 'after' | 'plain';

export function pathStoneRole(stone: number, anchor: number): PathStoneRole {
	if (stone === anchor) return 'anchor';
	if (stone === anchor - 1) return 'before';
	if (stone === anchor + 1) return 'after';
	return 'plain';
}

// ── B — Missing-number train ───────────────────────────────────────────────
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

// ── C — Neighbour lifts ────────────────────────────────────────────────────
/** Numbered lift floors, 1 (ground) to 10 (top). */
export const LIFT_MIN_FLOOR = 1;
export const LIFT_MAX_FLOOR = 10;
export const LIFT_FLOORS: number[] = Array.from(
	{ length: LIFT_MAX_FLOOR - LIFT_MIN_FLOOR + 1 },
	(_, i) => LIFT_MIN_FLOOR + i
);
/** Floors in visual top-to-bottom order (10 at the top, 1 at the bottom). */
export const LIFT_FLOORS_TOP_DOWN: number[] = [...LIFT_FLOORS].reverse();

/** The target floor next door: one floor below for before, one floor above for after. */
export function liftTargetFloor(ask: NumAsk, anchor: number): number {
	return ask === 'before' ? anchor - 1 : anchor + 1;
}
