/**
 * THROWAWAY PROTOTYPE logic for the More or less redesign round 1.
 *
 * Three candidate mechanics, all pure state/reducers so the page is only a
 * shell and the chosen mechanic's rules can be lifted into the real game:
 *   A. Pair up — tap one fruit from each group to make a pair; leftover fruit
 *      shows which group has more or fewer, then tap that group.
 *   B. Balance scale — two fruit pans on a seesaw; tap the side you predict
 *      has more/fewer; the beam tips toward the heavier group to confirm.
 *   C. Three plates — compare three plates at once and tap the one with the
 *      most or the fewest (no 50/50 guess).
 */
import type { FruitId } from '#lib/count-fruit.js';
import { correctSide, type Ask, type Side } from '#lib/more-less.js';

export interface PairRound {
	fruit: FruitId;
	left: number;
	right: number;
	ask: Ask;
}

/** Same demo rounds for A and B so the interactions are easy to compare. */
export const PAIR_ROUNDS: readonly PairRound[] = [
	{ fruit: 'apple', left: 4, right: 2, ask: 'more' },
	{ fruit: 'strawberry', left: 3, right: 5, ask: 'more' },
	{ fruit: 'orange', left: 5, right: 4, ask: 'less' }
];

export function sideCount(round: PairRound, side: Side): number {
	return side === 'left' ? round.left : round.right;
}

export function heavierSide(round: PairRound): Side {
	return round.left > round.right ? 'left' : 'right';
}

export function pairAnswerSide(round: PairRound): Side {
	return correctSide({ left: round.left, right: round.right }, round.ask);
}

export function pairTarget(round: PairRound): number {
	return Math.min(round.left, round.right);
}

// ── A. Pair up ──────────────────────────────────────────────────────────────

export interface MatchState {
	roundIndex: number;
	paired: number;
	selected: Side | null;
	wrongSide: Side | null;
	solved: boolean;
	finished: boolean;
}

export function matchInitial(): MatchState {
	return {
		roundIndex: 0,
		paired: 0,
		selected: null,
		wrongSide: null,
		solved: false,
		finished: false
	};
}

/** Tap a fruit in a group: pick it, unpick it, or complete a pair with the other side. */
export function matchTapFruit(state: MatchState, side: Side): MatchState {
	if (state.solved || state.finished) return state;
	const round = PAIR_ROUNDS[state.roundIndex];
	if (!round) return state;
	if (state.paired >= pairTarget(round)) return state;
	if (state.selected === null) return { ...state, selected: side, wrongSide: null };
	if (state.selected === side) return { ...state, selected: null };
	return { ...state, paired: state.paired + 1, selected: null, wrongSide: null };
}

export function matchAnswer(state: MatchState, side: Side): MatchState {
	if (state.solved || state.finished) return state;
	const round = PAIR_ROUNDS[state.roundIndex];
	if (!round) return state;
	if (side === pairAnswerSide(round)) {
		return { ...state, solved: true, wrongSide: null, selected: null };
	}
	return { ...state, wrongSide: side };
}

export function matchNext(state: MatchState): MatchState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= PAIR_ROUNDS.length) return { ...state, finished: true };
	return {
		roundIndex: next,
		paired: 0,
		selected: null,
		wrongSide: null,
		solved: false,
		finished: false
	};
}

export function matchReset(): MatchState {
	return matchInitial();
}

// ── B. Balance scale ────────────────────────────────────────────────────────

export interface ScaleState {
	roundIndex: number;
	/** Side the beam tips toward after a correct answer (always the heavier side). */
	tipped: Side | null;
	wrongSide: Side | null;
	solved: boolean;
	finished: boolean;
}

export function scaleInitial(): ScaleState {
	return { roundIndex: 0, tipped: null, wrongSide: null, solved: false, finished: false };
}

export function scalePick(state: ScaleState, side: Side): ScaleState {
	if (state.solved || state.finished) return state;
	const round = PAIR_ROUNDS[state.roundIndex];
	if (!round) return state;
	if (side === pairAnswerSide(round)) {
		return { ...state, solved: true, tipped: heavierSide(round), wrongSide: null };
	}
	return { ...state, wrongSide: side };
}

export function scaleNext(state: ScaleState): ScaleState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= PAIR_ROUNDS.length) return { ...state, finished: true };
	return { roundIndex: next, tipped: null, wrongSide: null, solved: false, finished: false };
}

export function scaleReset(): ScaleState {
	return scaleInitial();
}

// ── C. Three plates ─────────────────────────────────────────────────────────

export interface PlateRound {
	fruit: FruitId;
	counts: number[];
	ask: 'most' | 'fewest';
}

export const PLATE_ROUNDS: readonly PlateRound[] = [
	{ fruit: 'apple', counts: [2, 4, 3], ask: 'most' },
	{ fruit: 'strawberry', counts: [6, 3, 4], ask: 'fewest' },
	{ fruit: 'orange', counts: [4, 2, 5], ask: 'most' }
];

export function correctPlate(round: PlateRound): number {
	let best = 0;
	for (let i = 1; i < round.counts.length; i++) {
		const value = round.counts[i] ?? 0;
		const bestValue = round.counts[best] ?? 0;
		if (round.ask === 'most' ? value > bestValue : value < bestValue) best = i;
	}
	return best;
}

export interface PlateState {
	roundIndex: number;
	wrongIndex: number | null;
	solved: boolean;
	finished: boolean;
}

export function plateInitial(): PlateState {
	return { roundIndex: 0, wrongIndex: null, solved: false, finished: false };
}

export function platePick(state: PlateState, index: number): PlateState {
	if (state.solved || state.finished) return state;
	const round = PLATE_ROUNDS[state.roundIndex];
	if (!round) return state;
	if (index === correctPlate(round)) return { ...state, solved: true, wrongIndex: null };
	return { ...state, wrongIndex: index };
}

export function plateNext(state: PlateState): PlateState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= PLATE_ROUNDS.length) return { ...state, finished: true };
	return { roundIndex: next, wrongIndex: null, solved: false, finished: false };
}

export function plateReset(): PlateState {
	return plateInitial();
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_MECHANICS = [
	{
		key: 'A',
		label: 'Pair up',
		tagline:
			'Tap one fruit from each group to make a pair; leftover fruit shows which group has more or fewer.',
		tryThis:
			'Tap one fruit in each group until no more pairs can be made, then tap the group with more (rounds 1–2) or fewer (round 3). Try a wrong group first. Ask: does pairing help a 5-year-old see why one group has more, and does it get tedious at 5 fruit?'
	},
	{
		key: 'B',
		label: 'Balance scale',
		tagline:
			'Two fruit pans on a seesaw: predict which side has more or fewer and tap it — the beam tips to show.',
		tryThis:
			'Tap the pan you think has more (or fewer). A right tap tips the beam toward the heavier group; a wrong tap wobbles it. Ask: does the tipping scale make more/fewer feel physical and rewarding, or does it give the answer away?'
	},
	{
		key: 'C',
		label: 'Three plates',
		tagline:
			'Compare three fruit plates at once and tap the one with the most or the fewest.',
		tryThis:
			'Compare three plates and tap the one with the most (rounds 1 and 3) or the fewest (round 2) — no more 50/50 guess. Ask: is comparing three groups still clear for a 5-year-old, and does it feel like a natural step up?'
	}
] as const;

export type PrototypeMechanicKey = (typeof PROTOTYPE_MECHANICS)[number]['key'];

export function isPrototypeMechanicKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}
