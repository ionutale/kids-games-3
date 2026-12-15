/**
 * THROWAWAY PROTOTYPE logic for the More or less redesign round 2.
 *
 * Chosen mechanic: B — Balance scale (two fruit groups on pans; the child
 * predicts which side has more/fewer; the beam tips toward the heavier side
 * to confirm or wobbles on a miss). Three interaction + sticker/UI iterations
 * share these pure rules and differ in how the prediction and reveal work:
 *   A. Classroom balance — hanging pans on a wooden balance; tap a pan.
 *   B. Count & weigh — market scale; tap fruit to tag 1..n, then tap a plate.
 *   C. Bunny seesaw — park seesaw; tap a side, Bunny hops on, plank tips.
 */
import type { FruitId } from '#lib/count-fruit.js';
import { correctSide, type Ask, type Side } from '#lib/more-less.js';

export interface ScaleRound {
	fruit: FruitId;
	left: number;
	right: number;
	ask: Ask;
}

export const SCALE_ROUNDS: readonly ScaleRound[] = [
	{ fruit: 'apple', left: 4, right: 2, ask: 'more' },
	{ fruit: 'strawberry', left: 3, right: 5, ask: 'more' },
	{ fruit: 'orange', left: 5, right: 4, ask: 'less' }
];

export function sideCount(round: ScaleRound, side: Side): number {
	return side === 'left' ? round.left : round.right;
}

export function heavierSide(round: ScaleRound): Side {
	return round.left > round.right ? 'left' : 'right';
}

export function answerSide(round: ScaleRound): Side {
	return correctSide({ left: round.left, right: round.right }, round.ask);
}

// ── A. Classroom balance ────────────────────────────────────────────────────

export interface BalanceState {
	roundIndex: number;
	/** Side the beam tips toward after a correct answer (always the heavier side). */
	tipped: Side | null;
	wrongSide: Side | null;
	solved: boolean;
	finished: boolean;
}

export function balanceInitial(): BalanceState {
	return { roundIndex: 0, tipped: null, wrongSide: null, solved: false, finished: false };
}

export function balancePick(state: BalanceState, side: Side): BalanceState {
	if (state.solved || state.finished) return state;
	const round = SCALE_ROUNDS[state.roundIndex];
	if (!round) return state;
	if (side === answerSide(round)) {
		return { ...state, solved: true, tipped: heavierSide(round), wrongSide: null };
	}
	return { ...state, wrongSide: side };
}

export function balanceNext(state: BalanceState): BalanceState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= SCALE_ROUNDS.length) return { ...state, finished: true };
	return { roundIndex: next, tipped: null, wrongSide: null, solved: false, finished: false };
}

export function balanceReset(): BalanceState {
	return balanceInitial();
}

// ── B. Count & weigh ────────────────────────────────────────────────────────

export interface CountScaleState {
	roundIndex: number;
	countedLeft: number;
	countedRight: number;
	/** Side the beam tips toward after a correct answer (the heavier side). */
	tipped: Side | null;
	wrongSide: Side | null;
	solved: boolean;
	finished: boolean;
}

export function countScaleInitial(): CountScaleState {
	return {
		roundIndex: 0,
		countedLeft: 0,
		countedRight: 0,
		tipped: null,
		wrongSide: null,
		solved: false,
		finished: false
	};
}

export function countedOn(state: CountScaleState, side: Side): number {
	return side === 'left' ? state.countedLeft : state.countedRight;
}

/** Tap a fruit on a plate to tag it with the next counting number. */
export function tagFruit(state: CountScaleState, side: Side): CountScaleState {
	if (state.solved || state.finished) return state;
	const round = SCALE_ROUNDS[state.roundIndex];
	if (!round) return state;
	const total = sideCount(round, side);
	const already = countedOn(state, side);
	if (already >= total) return state;
	if (side === 'left') return { ...state, countedLeft: already + 1, wrongSide: null };
	return { ...state, countedRight: already + 1, wrongSide: null };
}

export function countScalePick(state: CountScaleState, side: Side): CountScaleState {
	if (state.solved || state.finished) return state;
	const round = SCALE_ROUNDS[state.roundIndex];
	if (!round) return state;
	if (side === answerSide(round)) {
		return { ...state, solved: true, tipped: heavierSide(round), wrongSide: null };
	}
	return { ...state, wrongSide: side };
}

export function countScaleNext(state: CountScaleState): CountScaleState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= SCALE_ROUNDS.length) return { ...state, finished: true };
	return {
		roundIndex: next,
		countedLeft: 0,
		countedRight: 0,
		tipped: null,
		wrongSide: null,
		solved: false,
		finished: false
	};
}

export function countScaleReset(): CountScaleState {
	return countScaleInitial();
}

// ── C. Bunny seesaw ─────────────────────────────────────────────────────────

export interface SeesawState {
	roundIndex: number;
	/** Side Bunny hopped onto for the latest prediction. */
	bunnySide: Side | null;
	/** Side the plank tips toward after a correct answer (the heavier side). */
	tipped: Side | null;
	wrongSide: Side | null;
	solved: boolean;
	finished: boolean;
}

export function seesawInitial(): SeesawState {
	return {
		roundIndex: 0,
		bunnySide: null,
		tipped: null,
		wrongSide: null,
		solved: false,
		finished: false
	};
}

export function seesawPick(state: SeesawState, side: Side): SeesawState {
	if (state.solved || state.finished) return state;
	const round = SCALE_ROUNDS[state.roundIndex];
	if (!round) return state;
	if (side === answerSide(round)) {
		return {
			...state,
			bunnySide: side,
			tipped: heavierSide(round),
			solved: true,
			wrongSide: null
		};
	}
	return { ...state, bunnySide: side, tipped: null, wrongSide: side };
}

export function seesawNext(state: SeesawState): SeesawState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= SCALE_ROUNDS.length) return { ...state, finished: true };
	return {
		roundIndex: next,
		bunnySide: null,
		tipped: null,
		wrongSide: null,
		solved: false,
		finished: false
	};
}

export function seesawReset(): SeesawState {
	return seesawInitial();
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Classroom balance',
		tagline: 'Hanging pans on a wooden balance: tap a pan and the beam tips; pans stay level.',
		tryThis:
			'Tap the pan you think has more (or fewer). A right tap tips the beam toward the heavier group with the pans staying level; a wrong tap wobbles it. Ask: does this calm classroom balance feel clear and physical?'
	},
	{
		key: 'B',
		label: 'Count & weigh',
		tagline: 'Market scale: tap each fruit to tag it 1, 2, 3… before tapping the plate you predict.',
		tryThis:
			'Tag the fruit on both plates by tapping them (numbered dots appear), then tap the plate with more or fewer. Ask: does counting the fruit first help a 5-year-old compare, or does it slow the prediction down?'
	},
	{
		key: 'C',
		label: 'Bunny seesaw',
		tagline: 'A park seesaw with Bunny: tap a side, Bunny hops on, and the plank tips to the heavier group.',
		tryThis:
			'Tap a side and watch Bunny hop onto it before the plank tips (or wobbles). Ask: is the playful seesaw + Bunny more inviting for kids, and does the tipping still read as more/fewer?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
