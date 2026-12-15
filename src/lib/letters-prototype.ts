/**
 * THROWAWAY PROTOTYPE logic for the First letters redesign round 2.
 *
 * Chosen mechanic: A — Letter baskets. Three interaction + sticker/UI
 * iterations share these pure rules and differ in how the fruit reaches its
 * first-letter basket:
 *   A. Classroom baskets — tap a fruit in the crate, then tap its basket.
 *   B. Spotlight baskets — one big fruit at a time; just tap its basket.
 *   C. Drag & drop market — drag each fruit sticker onto its basket.
 */
import type { FruitId } from '#lib/count-fruit.js';
import { INITIALS, WORDS, type WordLocale } from '#lib/letters.js';

export function initialOf(locale: WordLocale, fruit: FruitId): string {
	return INITIALS[locale][fruit];
}

export function wordOf(locale: WordLocale, fruit: FruitId): string {
	return WORDS[locale][fruit];
}

export const SORT_ROUNDS: readonly (readonly FruitId[])[] = [
	['apple', 'pear', 'orange'],
	['banana', 'strawberry', 'lemon'],
	['cherry', 'peach', 'watermelon']
];

export function sortBaskets(locale: WordLocale, fruits: readonly FruitId[]): string[] {
	const letters: string[] = [];
	for (const fruit of fruits) {
		const letter = initialOf(locale, fruit);
		if (!letters.includes(letter)) letters.push(letter);
	}
	return letters;
}

export interface SortState {
	roundIndex: number;
	selectedFruit: FruitId | null;
	placed: FruitId[];
	wrongKey: string | null;
	finished: boolean;
}

export function sortInitial(): SortState {
	return { roundIndex: 0, selectedFruit: null, placed: [], wrongKey: null, finished: false };
}

export function sortRound(state: SortState): readonly FruitId[] | undefined {
	return SORT_ROUNDS[state.roundIndex];
}

export function sortComplete(state: SortState): boolean {
	const round = SORT_ROUNDS[state.roundIndex];
	return Boolean(round && state.placed.length >= round.length);
}

/** First fruit of the round not sorted yet (used by the spotlight + drag UIs). */
export function sortCurrent(state: SortState): FruitId | null {
	const round = SORT_ROUNDS[state.roundIndex];
	if (!round) return null;
	return round.find((fruit) => !state.placed.includes(fruit)) ?? null;
}

export function sortUnplaced(state: SortState): FruitId[] {
	const round = SORT_ROUNDS[state.roundIndex];
	if (!round) return [];
	return round.filter((fruit) => !state.placed.includes(fruit));
}

/** Tap a fruit in the crate to pick it up (or put it back down). */
export function sortSelect(state: SortState, fruit: FruitId): SortState {
	if (state.finished || sortComplete(state)) return state;
	const round = SORT_ROUNDS[state.roundIndex];
	if (!round || !round.includes(fruit) || state.placed.includes(fruit)) return state;
	return {
		...state,
		selectedFruit: state.selectedFruit === fruit ? null : fruit,
		wrongKey: null
	};
}

/** Drop a specific fruit into a letter basket (direct drag-and-drop). */
export function sortDrop(
	state: SortState,
	locale: WordLocale,
	fruit: FruitId,
	letter: string
): SortState {
	if (state.finished || sortComplete(state)) return state;
	const round = SORT_ROUNDS[state.roundIndex];
	if (!round || !round.includes(fruit) || state.placed.includes(fruit)) return state;
	if (initialOf(locale, fruit) === letter) {
		return {
			...state,
			placed: [...state.placed, fruit],
			selectedFruit: null,
			wrongKey: null
		};
	}
	return { ...state, wrongKey: `${letter}:${fruit}` };
}

/** Tap a basket to drop the picked fruit into it (two-tap classroom flow). */
export function sortToBasket(state: SortState, locale: WordLocale, letter: string): SortState {
	if (state.finished || sortComplete(state) || state.selectedFruit === null) return state;
	return sortDrop(state, locale, state.selectedFruit, letter);
}

/** Spotlight flow: the basket tap sorts the current fruit directly. */
export function sortSpotlightBasket(
	state: SortState,
	locale: WordLocale,
	letter: string
): SortState {
	if (state.finished || sortComplete(state)) return state;
	const current = sortCurrent(state);
	if (current === null) return state;
	return sortDrop(state, locale, current, letter);
}

export function sortPlacedIn(
	locale: WordLocale,
	fruits: readonly FruitId[],
	placed: readonly FruitId[],
	letter: string
): FruitId[] {
	return fruits.filter((fruit) => placed.includes(fruit) && initialOf(locale, fruit) === letter);
}

export function sortNext(state: SortState): SortState {
	if (!sortComplete(state) || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= SORT_ROUNDS.length) return { ...state, finished: true };
	return { roundIndex: next, selectedFruit: null, placed: [], wrongKey: null, finished: false };
}

export function sortReset(): SortState {
	return sortInitial();
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Classroom baskets',
		tagline: 'Tap a fruit in the crate, then tap its wicker letter basket — the fruit hops in.',
		tryThis:
			'Tap a fruit, try a wrong basket first, then the right one and watch the fruit hop into its basket. Sort all three, then Next. Ask: is crate → wicker baskets immediately clear and satisfying?'
	},
	{
		key: 'B',
		label: 'Spotlight baskets',
		tagline: 'One big fruit card at a time — just tap the letter basket it belongs in.',
		tryThis:
			'Tap the basket for the big fruit on stage; baskets fill as you go and the next fruit steps up. Ask: does removing the fruit-selection tap make sorting faster and clearer for a 5-year-old?'
	},
	{
		key: 'C',
		label: 'Drag & drop market',
		tagline: 'Drag each fruit sticker from the market board straight onto its letter crate.',
		tryThis:
			'Drag a fruit onto a wrong crate first (it wiggles back), then onto the right one. Ask: does dragging feel more direct and playful than tap-tap, or is it fiddly for small fingers?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
