/**
 * THROWAWAY PROTOTYPE logic for the Count the fruit redesign round 1.
 *
 * Three candidate mechanics, all pure state/reducers so the page is only a
 * shell and the chosen mechanic's rules can be lifted into the real game:
 *   A. Tap & pack — tap each fruit to pack it in the basket; every packed
 *      fruit gets a numbered badge (1:1 counting), then tap the number.
 *   B. Number path hop — count the fruit, then hop Bunny along a 1–10 number
 *      path to the matching numeral.
 *   C. Mixed fruit picnic — count only the named fruit among other fruits
 *      scattered in the scene, then tap the matching number.
 */
import type { FruitId } from '#lib/count-fruit.js';

export const FRUIT_PLURAL: Record<FruitId, string> = {
	apple: 'apples',
	pear: 'pears',
	orange: 'oranges',
	banana: 'bananas',
	grapes: 'grapes',
	strawberry: 'strawberries',
	lemon: 'lemons',
	cherry: 'cherries',
	peach: 'peaches',
	watermelon: 'watermelons'
};

export function howManyPrompt(fruit: FruitId): string {
	return `How many ${FRUIT_PLURAL[fruit]}?`;
}

export interface CountRound {
	fruit: FruitId;
	count: number;
}

/** Same demo rounds across A and B so the interactions are easy to compare. */
export const COUNT_ROUNDS: readonly CountRound[] = [
	{ fruit: 'apple', count: 3 },
	{ fruit: 'orange', count: 5 },
	{ fruit: 'strawberry', count: 6 }
];

/** Three nearby number cards around the count (always includes the count). */
export function numberOptions(count: number): number[] {
	const options = [count - 1, count, count + 1].filter((n) => n >= 1 && n <= 10);
	const shift = count % options.length;
	return [...options.slice(shift), ...options.slice(0, shift)];
}

// ── A. Tap & pack ───────────────────────────────────────────────────────────

export interface PackState {
	roundIndex: number;
	packed: number;
	options: number[];
	wrong: number | null;
	solved: boolean;
	finished: boolean;
}

function packOptionsFor(roundIndex: number): number[] {
	const round = COUNT_ROUNDS[roundIndex];
	return round ? numberOptions(round.count) : [];
}

export function packInitial(): PackState {
	return {
		roundIndex: 0,
		packed: 0,
		options: packOptionsFor(0),
		wrong: null,
		solved: false,
		finished: false
	};
}

export function packOne(state: PackState): PackState {
	if (state.solved || state.finished) return state;
	const round = COUNT_ROUNDS[state.roundIndex];
	if (!round || state.packed >= round.count) return state;
	return { ...state, packed: state.packed + 1, wrong: null };
}

export function packAnswer(state: PackState, value: number): PackState {
	if (state.solved || state.finished) return state;
	const round = COUNT_ROUNDS[state.roundIndex];
	if (!round || state.packed < round.count) return state;
	if (value === round.count) return { ...state, solved: true, wrong: null };
	return { ...state, wrong: value };
}

export function packNext(state: PackState): PackState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= COUNT_ROUNDS.length) return { ...state, finished: true };
	return {
		roundIndex: next,
		packed: 0,
		options: packOptionsFor(next),
		wrong: null,
		solved: false,
		finished: false
	};
}

export function packReset(): PackState {
	return packInitial();
}

// ── B. Number path hop ──────────────────────────────────────────────────────

export const PATH_MAX = 10;

export interface HopState {
	roundIndex: number;
	chosen: number | null;
	wrong: number | null;
	solved: boolean;
	finished: boolean;
}

export function hopInitial(): HopState {
	return { roundIndex: 0, chosen: null, wrong: null, solved: false, finished: false };
}

export function hopPick(state: HopState, stone: number): HopState {
	if (state.solved || state.finished) return state;
	const round = COUNT_ROUNDS[state.roundIndex];
	if (!round || stone < 1 || stone > PATH_MAX) return state;
	if (stone === round.count) return { ...state, chosen: stone, wrong: null, solved: true };
	return { ...state, chosen: stone, wrong: stone };
}

export function hopNext(state: HopState): HopState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= COUNT_ROUNDS.length) return { ...state, finished: true };
	return { roundIndex: next, chosen: null, wrong: null, solved: false, finished: false };
}

export function hopReset(): HopState {
	return hopInitial();
}

// ── C. Mixed fruit picnic ───────────────────────────────────────────────────

export interface PicnicSpot {
	fruit: FruitId;
	x: number;
	y: number;
	size: number;
	tilt: number;
}

export interface MixedRound {
	target: FruitId;
	count: number;
	otherFruit: FruitId;
	otherCount: number;
	options: number[];
	spots: PicnicSpot[];
}

export const MIXED_ROUNDS: readonly MixedRound[] = [
	{
		target: 'apple',
		count: 3,
		otherFruit: 'pear',
		otherCount: 2,
		options: [5, 2, 3],
		spots: [
			{ fruit: 'apple', x: 22, y: 34, size: 1.08, tilt: -8 },
			{ fruit: 'apple', x: 52, y: 26, size: 1.0, tilt: 6 },
			{ fruit: 'apple', x: 78, y: 38, size: 1.05, tilt: -4 },
			{ fruit: 'pear', x: 36, y: 70, size: 0.98, tilt: 10 },
			{ fruit: 'pear', x: 68, y: 72, size: 1.02, tilt: -8 }
		]
	},
	{
		target: 'strawberry',
		count: 4,
		otherFruit: 'banana',
		otherCount: 3,
		options: [7, 4, 3],
		spots: [
			{ fruit: 'strawberry', x: 18, y: 32, size: 1.0, tilt: -6 },
			{ fruit: 'banana', x: 38, y: 28, size: 1.0, tilt: 8 },
			{ fruit: 'strawberry', x: 58, y: 32, size: 1.04, tilt: 6 },
			{ fruit: 'banana', x: 80, y: 28, size: 0.96, tilt: -8 },
			{ fruit: 'strawberry', x: 28, y: 68, size: 0.98, tilt: 6 },
			{ fruit: 'banana', x: 50, y: 72, size: 1.0, tilt: -6 },
			{ fruit: 'strawberry', x: 74, y: 68, size: 1.02, tilt: -6 }
		]
	},
	{
		target: 'grapes',
		count: 5,
		otherFruit: 'lemon',
		otherCount: 2,
		options: [2, 4, 5],
		spots: [
			{ fruit: 'grapes', x: 16, y: 32, size: 1.0, tilt: -6 },
			{ fruit: 'grapes', x: 36, y: 27, size: 1.02, tilt: 6 },
			{ fruit: 'lemon', x: 56, y: 33, size: 1.0, tilt: -8 },
			{ fruit: 'grapes', x: 78, y: 29, size: 0.98, tilt: 8 },
			{ fruit: 'grapes', x: 26, y: 68, size: 1.02, tilt: 6 },
			{ fruit: 'lemon', x: 48, y: 72, size: 0.98, tilt: 6 },
			{ fruit: 'grapes', x: 72, y: 68, size: 1.0, tilt: -6 }
		]
	}
];

export interface MixedState {
	roundIndex: number;
	wrong: number | null;
	solved: boolean;
	finished: boolean;
}

export function mixedInitial(): MixedState {
	return { roundIndex: 0, wrong: null, solved: false, finished: false };
}

export function mixedAnswer(state: MixedState, value: number): MixedState {
	if (state.solved || state.finished) return state;
	const round = MIXED_ROUNDS[state.roundIndex];
	if (!round) return state;
	if (value === round.count) return { ...state, solved: true, wrong: null };
	return { ...state, wrong: value };
}

export function mixedNext(state: MixedState): MixedState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= MIXED_ROUNDS.length) return { ...state, finished: true };
	return { roundIndex: next, wrong: null, solved: false, finished: false };
}

export function mixedReset(): MixedState {
	return mixedInitial();
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_MECHANICS = [
	{
		key: 'A',
		label: 'Tap & pack',
		tagline: 'Tap each fruit to pack it in the basket; every fruit gets a numbered badge.',
		tryThis:
			'Tap the fruit one by one until the basket is full, then tap the number. Tap a wrong number first to see the calm retry. Ask: does packing give a 5-year-old real 1:1 counting support, and does it get tedious at 6 fruit?'
	},
	{
		key: 'B',
		label: 'Number path hop',
		tagline: 'Count the fruit, then hop Bunny along a 1–10 number path to the answer.',
		tryThis:
			'Count the fruit and tap a stone on the number path — try a wrong stone first. Ask: does the full 1–10 path build number sense better than 3 isolated numbers, or is it confusing for a 5-year-old?'
	},
	{
		key: 'C',
		label: 'Mixed fruit picnic',
		tagline: 'Count only the named fruit in a picnic scene where other fruits are mixed in.',
		tryThis:
			'Count just the apples even though pears are mixed into the scene. Ask: does counting a named fruit among other fruits feel richer and more real, or does it add distraction and slow counting down?'
	}
] as const;

export type PrototypeMechanicKey = (typeof PROTOTYPE_MECHANICS)[number]['key'];

export function isPrototypeMechanicKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}
