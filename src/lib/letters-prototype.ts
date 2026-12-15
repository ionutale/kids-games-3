/**
 * THROWAWAY PROTOTYPE logic for the First letters redesign round 3.
 *
 * Chosen mechanic: A — Letter baskets (iteration A Classroom baskets).
 * Three interaction + sticker/UI iterations build on the same tap-tap
 * sorting rules and differ in teaching, motion/art and container:
 *   A. Chalkboard helper — classroom crate + wicker baskets + chalkboard
 *      prompt/word recap and a hint chip that lights the right basket.
 *   B. Lidded wicker baskets — woven baskets with hinged lids, a hopping
 *      fruit, ✓ seals and a completion sparkle burst.
 *   C. Cubby shelf — wooden classroom cubbies whose trays slide out and
 *      hold the sorted fruit.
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

/** Placed fruits with their letter + printable word, for the chalkboard recap. */
export function sortedPairs(
	locale: WordLocale,
	fruits: readonly FruitId[],
	placed: readonly FruitId[]
): { fruit: FruitId; letter: string; word: string }[] {
	return fruits
		.filter((fruit) => placed.includes(fruit))
		.map((fruit) => ({
			fruit,
			letter: initialOf(locale, fruit),
			word: wordOf(locale, fruit)
		}));
}

/** Hint letter revealed after a wrong basket or a hint tap (null if none yet). */
export function hintLetterFor(
	locale: WordLocale,
	fruit: FruitId | null,
	hints: number
): string | null {
	return fruit !== null && hints > 0 ? initialOf(locale, fruit) : null;
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Chalkboard helper',
		tagline:
			'Classroom crate + wicker baskets with a chalkboard prompt, word recap and a “? Hint” chip that lights the right basket.',
		tryThis:
			'Tap a fruit, tap a wrong basket to see the chalkboard reveal the first letter and the right basket glow, then sort it; try the “? Hint” chip and watch the word recap build. Ask: does the chalkboard prompt + recap make the first-letter lesson clearer without giving the answer away too early?'
	},
	{
		key: 'B',
		label: 'Lidded wicker baskets',
		tagline:
			'Woven baskets with a hinged lid: tap the basket, the lid lifts, the fruit hops in and a ✓ seal pops on.',
		tryThis:
			'Tap a fruit, tap its basket and watch the lid flip open as the fruit hops in and a ✓ seal pops on; sort all three for the sparkle burst. Ask: does the lidded-basket motion make sorting feel more physical and rewarding than plain open baskets?'
	},
	{
		key: 'C',
		label: 'Cubby shelf',
		tagline:
			'A wooden classroom shelf: tap a fruit, then tap a letter cubby — its tray slides out and the fruit drops in.',
		tryThis:
			'Tap a fruit, then tap its letter cubby and watch the tray slide out as the fruit drops in; try a wrong cubby first. Ask: does the wooden cubby shelf feel tidy and clear for a 5-year-old, or are wicker baskets friendlier?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
