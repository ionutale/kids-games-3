/**
 * THROWAWAY PROTOTYPE logic for the First letters redesign round 1.
 *
 * Three candidate mechanics, all pure state/reducers so the page is only a
 * shell and the chosen mechanic's rules can be lifted into the real game:
 *   A. Letter baskets — tap a fruit, then tap the basket labelled with its
 *      first letter; sort all three fruits of the round.
 *   B. Missing-letter stamps — the fruit word is shown with its first letter
 *      blanked; tap the letter stamp that completes the word.
 *   C. Letter hunt — find and tap the fruit's first letter sticker hiding
 *      among other letter stickers in a picnic scene.
 */
import type { FruitId } from '#lib/count-fruit.js';
import {
	INITIALS,
	SIMILAR_LETTERS,
	WORDS,
	makeLetterOptions,
	type LetterLevelConfig,
	type LetterOption,
	type WordLocale
} from '#lib/letters.js';

export function initialOf(locale: WordLocale, fruit: FruitId): string {
	return INITIALS[locale][fruit];
}

export function wordOf(locale: WordLocale, fruit: FruitId): string {
	return WORDS[locale][fruit];
}

/**
 * Split a locale word around the first letter of its noun. Italian words carry
 * an article ("La mela", "L'arancia", "Il limone"), so the blank is placed on
 * the noun's first letter, not on the article.
 */
export function splitWord(
	locale: WordLocale,
	fruit: FruitId
): { before: string; letter: string; after: string } {
	const word = WORDS[locale][fruit];
	const initial = INITIALS[locale][fruit];
	let start = 0;
	if (locale === 'it') {
		const apostrophe = word.indexOf("'");
		start = apostrophe >= 0 ? apostrophe + 1 : word.indexOf(' ') + 1;
	}
	if (start < 0 || start >= word.length) start = 0;
	const expected = word.slice(start, start + 1);
	if (expected.toUpperCase() !== initial.toUpperCase()) {
		const index = word.toUpperCase().indexOf(initial.toUpperCase(), start);
		if (index >= 0) start = index;
	}
	return {
		before: word.slice(0, start),
		letter: word.slice(start, start + 1),
		after: word.slice(start + 1)
	};
}

// ── A. Letter baskets ───────────────────────────────────────────────────────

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

/** Tap a letter basket to drop the picked fruit into it. */
export function sortToBasket(state: SortState, locale: WordLocale, letter: string): SortState {
	if (state.finished || sortComplete(state) || state.selectedFruit === null) return state;
	if (initialOf(locale, state.selectedFruit) === letter) {
		return {
			...state,
			placed: [...state.placed, state.selectedFruit],
			selectedFruit: null,
			wrongKey: null
		};
	}
	return { ...state, wrongKey: `${letter}:${state.selectedFruit}` };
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

// ── B. Missing-letter stamps ────────────────────────────────────────────────

export const STAMP_ROUNDS: readonly FruitId[] = ['apple', 'strawberry', 'lemon'];

const STAMP_CONFIG: LetterLevelConfig = {
	level: 1,
	fruits: [...STAMP_ROUNDS],
	casing: 'upper',
	tight: false
};

/** Three letter stamps: the missing initial plus two distractors. */
export function stampOptions(locale: WordLocale, fruit: FruitId): LetterOption[] {
	return makeLetterOptions(locale, STAMP_CONFIG, fruit, () => 0.42);
}

export interface StampState {
	roundIndex: number;
	wrongKey: string | null;
	solved: boolean;
	finished: boolean;
}

export function stampInitial(): StampState {
	return { roundIndex: 0, wrongKey: null, solved: false, finished: false };
}

export function stampPick(state: StampState, locale: WordLocale, option: LetterOption): StampState {
	if (state.solved || state.finished) return state;
	const target = STAMP_ROUNDS[state.roundIndex];
	if (!target) return state;
	if (option.key === initialOf(locale, target)) {
		return { ...state, solved: true, wrongKey: null };
	}
	return { ...state, wrongKey: option.key };
}

export function stampNext(state: StampState): StampState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= STAMP_ROUNDS.length) return { ...state, finished: true };
	return { roundIndex: next, wrongKey: null, solved: false, finished: false };
}

export function stampReset(): StampState {
	return stampInitial();
}

// ── C. Letter hunt ──────────────────────────────────────────────────────────

export const HUNT_ROUNDS: readonly FruitId[] = ['apple', 'strawberry', 'lemon'];

const HUNT_SPOTS = [
	{ x: 14, y: 30, tilt: -8 },
	{ x: 36, y: 64, tilt: 6 },
	{ x: 54, y: 26, tilt: 9 },
	{ x: 74, y: 62, tilt: -7 },
	{ x: 88, y: 32, tilt: 5 },
	{ x: 26, y: 84, tilt: -4 },
	{ x: 64, y: 84, tilt: 3 }
] as const;

const HUNT_EXTRAS = ['B', 'D', 'E', 'G', 'M', 'P', 'R', 'S', 'T', 'O', 'L', 'K', 'N', 'U'];

export interface HuntCell {
	letter: string;
	x: number;
	y: number;
	tilt: number;
}

export interface HuntBoard {
	fruit: FruitId;
	cells: HuntCell[];
}

export function huntBoard(locale: WordLocale, roundIndex: number): HuntBoard | null {
	const fruit = HUNT_ROUNDS[roundIndex];
	if (!fruit) return null;
	const correct = initialOf(locale, fruit);
	const others = HUNT_ROUNDS.map((item) => initialOf(locale, item)).filter(
		(letter) => letter !== correct
	);
	const lookalike = SIMILAR_LETTERS[correct] ?? [];
	const pool: string[] = [];
	for (const letter of [...lookalike, ...others, ...HUNT_EXTRAS]) {
		if (letter !== correct && !pool.includes(letter)) pool.push(letter);
		if (pool.length >= 6) break;
	}
	const letters = pool.slice(0, 6);
	const correctIndex = (roundIndex * 2 + 1) % HUNT_SPOTS.length;
	letters.splice(correctIndex, 0, correct);
	return {
		fruit,
		cells: HUNT_SPOTS.map((spot, index) => ({
			letter: letters[index] ?? 'A',
			x: spot.x,
			y: spot.y,
			tilt: spot.tilt
		}))
	};
}

export interface HuntState {
	roundIndex: number;
	wrongLetter: string | null;
	solved: boolean;
	finished: boolean;
}

export function huntInitial(): HuntState {
	return { roundIndex: 0, wrongLetter: null, solved: false, finished: false };
}

export function huntPick(state: HuntState, locale: WordLocale, letter: string): HuntState {
	if (state.solved || state.finished) return state;
	const board = huntBoard(locale, state.roundIndex);
	if (!board) return state;
	if (letter === initialOf(locale, board.fruit)) {
		return { ...state, solved: true, wrongLetter: null };
	}
	return { ...state, wrongLetter: letter };
}

export function huntNext(state: HuntState): HuntState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= HUNT_ROUNDS.length) return { ...state, finished: true };
	return { roundIndex: next, wrongLetter: null, solved: false, finished: false };
}

export function huntReset(): HuntState {
	return huntInitial();
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_MECHANICS = [
	{
		key: 'A',
		label: 'Letter baskets',
		tagline: 'Tap a fruit, then tap the basket labelled with its first letter; sort all three fruits.',
		tryThis:
			'Tap a fruit, then tap a wrong basket to see the gentle retry; sort all three, then Next. Ask: does sorting several fruits into letter baskets feel richer than a 3-choice quiz, and is fruit→basket clear for a 5-year-old?'
	},
	{
		key: 'B',
		label: 'Missing-letter stamps',
		tagline: 'The fruit word shows a blank first letter — tap the letter stamp that completes it.',
		tryThis:
			'Tap a wrong stamp first, then the right one to complete the word. Ask: does filling the missing first letter inside the written word build reading confidence better than an isolated letter quiz?'
	},
	{
		key: 'C',
		label: 'Letter hunt',
		tagline: 'Find and tap the fruit’s first letter sticker among seven letter stickers in a picnic scene.',
		tryThis:
			'Scan the picnic scene and tap the letter sticker that starts the fruit word (7 stickers; try a wrong one first). Ask: does hunting for the letter make recognition more playful, or is 7 scattered options too busy?'
	}
] as const;

export type PrototypeMechanicKey = (typeof PROTOTYPE_MECHANICS)[number]['key'];

export function isPrototypeMechanicKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}
