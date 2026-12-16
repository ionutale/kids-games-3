/**
 * THROWAWAY PROTOTYPE logic for the Opposites redesign round 2.
 *
 * Chosen mechanic: C — Opposite dial. Three interaction + sticker/UI
 * iterations, all using the new realistic sky/way stickers plus existing
 * bunny-face and fruit stickers:
 *   A. Turntable carousel — the outer wheel spins under a fixed arrow;
 *      drag the dial around the rim or tap a sticker to spin it into the notch.
 *   B. Compass dial — cards stay fixed on a compass face; drag the honey
 *      pointer or tap a sticker; the aimed sticker lifts with its word chip.
 *   C. Flip-reveal dial — bare die-cut stickers on a soft pastel dial; aim
 *      the pointer ring and, on success, the hub and card swap with a flip.
 */
import { makeRounds, type OppCard, type OppLevelConfig, type OppRound } from '#lib/opposites.js';

export const DEMO_CONFIG: OppLevelConfig = {
	level: 0,
	rounds: ['feeling', 'size', 'sky', 'way'],
	tight: false,
	fruits: ['apple', 'pear', 'orange']
};

function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Four demo rounds (one per opposite kind), deterministic for reviews. */
export const DEMO_ROUNDS: OppRound[] = makeRounds(DEMO_CONFIG, seeded(11));

/** Web sticker asset for the new `opposite.sky.*` and `opposite.way.*` keys. */
export function oppositeStickerSrc(card: OppCard): string | null {
	if (card.kind === 'sky') return `/stickers/opposites/sky-${card.sky}.webp`;
	if (card.kind === 'way') return `/stickers/opposites/way-${card.way}.webp`;
	return null;
}

export function cardKey(card: OppCard): string {
	if (card.kind === 'feeling') return `feeling:${card.emotion}`;
	if (card.kind === 'size') return `size:${card.fruit}:${card.scale}`;
	if (card.kind === 'sky') return `sky:${card.sky}`;
	return `way:${card.way}`;
}

/** Message key for a card's localized word (emotion_* / opp_*). */
export function cardLabelKey(card: OppCard): string {
	if (card.kind === 'feeling') return `emotion_${card.emotion}`;
	if (card.kind === 'size') return `opp_${card.scale}`;
	if (card.kind === 'sky') return `opp_${card.sky}`;
	return `opp_${card.way}`;
}

export function answerCard(round: OppRound): OppCard | null {
	return round.options.find((card) => card.id === round.answerId) ?? null;
}

// ── Shared round state for all three dial iterations ────────────────────────

export interface PickState {
	roundIndex: number;
	/** cardKey of the last wrong pick, or null. */
	wrongKey: string | null;
	/** cardKey of the chosen opposite when solved. */
	chosenKey: string | null;
	solved: boolean;
	finished: boolean;
}

export function pickInitial(): PickState {
	return { roundIndex: 0, wrongKey: null, chosenKey: null, solved: false, finished: false };
}

export function pickCard(state: PickState, round: OppRound | undefined, card: OppCard): PickState {
	if (state.solved || state.finished || !round) return state;
	if (card.id === round.answerId) {
		return { ...state, wrongKey: null, chosenKey: cardKey(card), solved: true };
	}
	return { ...state, wrongKey: cardKey(card), chosenKey: null };
}

export function pickNext(state: PickState, total: number): PickState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= total) return { ...state, solved: false, finished: true };
	return { roundIndex: next, wrongKey: null, chosenKey: null, solved: false, finished: false };
}

export function pickReset(): PickState {
	return pickInitial();
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Turntable carousel',
		tagline:
			'Spin the wooden wheel under a fixed arrow — drag around the dial or tap a sticker to spin it into the top notch.',
		tryThis:
			'Drag the wheel around the rim (or tap a sticker) to spin it under the fixed arrow; land on a wrong sticker first, then spin the opposite into the notch. Sort through all 4 demo pairs (feelings, size, sky, way). Ask: is spinning the carousel under a fixed arrow more playful and clearer than moving a pointer, and do the round coaster plates feel like real stickers?'
	},
	{
		key: 'B',
		label: 'Compass dial',
		tagline:
			'Cards stay put on a compass face; drag the honey pointer or tap a sticker — the aimed sticker lifts with its word chip.',
		tryThis:
			'Aim the pointer at a sticker (drag the honey handle or tap a sticker); watch the aimed sticker lift and show its word chip, release on a wrong one first, then aim at the opposite. Ask: does the lift + word chip help a 5-year-old check their answer, or is it extra noise?'
	},
	{
		key: 'C',
		label: 'Flip-reveal dial',
		tagline:
			'Bare die-cut stickers on a soft pastel dial; aim the pointer ring and, on success, the hub flips into the opposite sticker.',
		tryThis:
			'Drag the pointer ring (or tap a sticker) around the hub; try a wrong sticker first, then the opposite and watch the hub flip to reveal the pair. Ask: does the sticker-first look and the flip reward feel more magical and richer than the card-framed dial?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
