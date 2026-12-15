/**
 * Pure rules for "First letters".
 *
 * The redesigned web game (Letter baskets / Classroom baskets) sorts each
 * crate of three fruits into wicker baskets labelled with their first letter,
 * by tapping or dragging; a chalkboard shows the prompt, hints and a word
 * recap. Early levels use capitals, later ones lowercase, then mixed, with
 * look-alike baskets at the end.
 *
 * The original 3-choice helpers (`pickLetterTargets`, `makeLetterOptions`,
 * `LETTER_ROUNDS_PER_LEVEL`) are kept for the iOS builder contract.
 */

import type { FruitId } from './count-fruit.js';

export type { FruitId };

export type WordLocale = 'it' | 'ro' | 'en' | 'de';
export type Casing = 'upper' | 'lower' | 'mixed';

export interface LetterLevelConfig {
	level: number;
	fruits: FruitId[];
	casing: Casing;
	tight: boolean;
}

export const MAX_LETTER_LEVEL = 10;
export const LETTER_ROUNDS_PER_LEVEL = 3;

const APPLE: FruitId[] = ['apple', 'pear', 'orange'];
const FOUR: FruitId[] = [...APPLE, 'banana'];
const SIX: FruitId[] = [...FOUR, 'grapes', 'lemon'];
const EIGHT: FruitId[] = [...SIX, 'strawberry', 'cherry'];
const ALL: FruitId[] = [...EIGHT, 'peach', 'watermelon'];

export const LETTER_LEVELS: LetterLevelConfig[] = [
	{ level: 1, fruits: APPLE, casing: 'upper', tight: false },
	{ level: 2, fruits: FOUR, casing: 'upper', tight: false },
	{ level: 3, fruits: SIX, casing: 'upper', tight: false },
	{ level: 4, fruits: SIX, casing: 'lower', tight: false },
	{ level: 5, fruits: EIGHT, casing: 'lower', tight: false },
	{ level: 6, fruits: ALL, casing: 'lower', tight: false },
	{ level: 7, fruits: ALL, casing: 'upper', tight: true },
	{ level: 8, fruits: ALL, casing: 'lower', tight: true },
	{ level: 9, fruits: ALL, casing: 'mixed', tight: false },
	{ level: 10, fruits: ALL, casing: 'mixed', tight: true }
];

/** Display nouns for the prompt, with article where the language needs it. */
export const WORDS: Record<WordLocale, Record<FruitId, string>> = {
	it: {
		apple: 'La mela',
		pear: 'La pera',
		orange: "L'arancia",
		banana: 'La banana',
		grapes: "L'uva",
		strawberry: 'La fragola',
		lemon: 'Il limone',
		cherry: 'La ciliegia',
		peach: 'La pesca',
		watermelon: "L'anguria"
	},
	ro: {
		apple: 'Mărul',
		pear: 'Para',
		orange: 'Portocala',
		banana: 'Banana',
		grapes: 'Strugurii',
		strawberry: 'Căpșunile',
		lemon: 'Lămâia',
		cherry: 'Cireașa',
		peach: 'Piersica',
		watermelon: 'Pepenele'
	},
	en: {
		apple: 'Apple',
		pear: 'Pear',
		orange: 'Orange',
		banana: 'Banana',
		grapes: 'Grapes',
		strawberry: 'Strawberry',
		lemon: 'Lemon',
		cherry: 'Cherry',
		peach: 'Peach',
		watermelon: 'Watermelon'
	},
	de: {
		apple: 'Apfel',
		pear: 'Birne',
		orange: 'Orange',
		banana: 'Banane',
		grapes: 'Trauben',
		strawberry: 'Erdbeere',
		lemon: 'Zitrone',
		cherry: 'Kirsche',
		peach: 'Pfirsich',
		watermelon: 'Wassermelone'
	}
};

/** First letter of the bare noun, always plain A-Z. */
export const INITIALS: Record<WordLocale, Record<FruitId, string>> = {
	it: {
		apple: 'M',
		pear: 'P',
		orange: 'A',
		banana: 'B',
		grapes: 'U',
		strawberry: 'F',
		lemon: 'L',
		cherry: 'C',
		peach: 'P',
		watermelon: 'A'
	},
	ro: {
		apple: 'M',
		pear: 'P',
		orange: 'P',
		banana: 'B',
		grapes: 'S',
		strawberry: 'C',
		lemon: 'L',
		cherry: 'C',
		peach: 'P',
		watermelon: 'P'
	},
	en: {
		apple: 'A',
		pear: 'P',
		orange: 'O',
		banana: 'B',
		grapes: 'G',
		strawberry: 'S',
		lemon: 'L',
		cherry: 'C',
		peach: 'P',
		watermelon: 'W'
	},
	de: {
		apple: 'A',
		pear: 'B',
		orange: 'O',
		banana: 'B',
		grapes: 'T',
		strawberry: 'E',
		lemon: 'Z',
		cherry: 'K',
		peach: 'P',
		watermelon: 'W'
	}
};

/** Look-alike capitals sharing one alphabet in all four languages. */
export const SIMILAR_LETTERS: Record<string, string[]> = {
	A: ['H'],
	B: ['D', 'P'],
	C: ['G'],
	D: ['B', 'P'],
	E: ['F'],
	F: ['E'],
	G: ['C'],
	H: ['A'],
	I: ['J', 'L', 'T'],
	J: ['I'],
	K: ['R'],
	L: ['I', 'T'],
	M: ['N'],
	N: ['M'],
	O: ['Q'],
	P: ['B', 'D', 'R'],
	Q: ['O'],
	R: ['K', 'P'],
	S: ['Z'],
	T: ['L'],
	U: ['V'],
	V: ['U'],
	W: ['V', 'U'],
	Z: ['S']
};

export interface LetterOption {
	/** Capital for comparison. */
	key: string;
	/** As shown on the button. */
	show: string;
}

export function getLetterLevel(level: number): LetterLevelConfig | undefined {
	return LETTER_LEVELS.find((entry) => entry.level === level);
}

/** Distinct initials available in a level, for loose distractors. */
export function levelLetters(locale: WordLocale, config: LetterLevelConfig): string[] {
	return [...new Set(config.fruits.map((fruit) => INITIALS[locale][fruit]))];
}

function shuffled<T>(items: T[], rand: () => number): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}

/** Three different fruits for one level, in play order. */
export function pickLetterTargets(
	config: LetterLevelConfig,
	rand: () => number = Math.random
): FruitId[] {
	return shuffled(config.fruits, rand).slice(0, LETTER_ROUNDS_PER_LEVEL);
}

/** Print a capital letter in the level casing (upper, lower or mixed). */
export function letterCase(
	letter: string,
	casing: Casing,
	rand: () => number = Math.random
): string {
	if (casing === 'lower') return letter.toLowerCase();
	if (casing === 'mixed') return rand() < 0.5 ? letter : letter.toLowerCase();
	return letter;
}

/** Three letter buttons: the right initial plus two distractors. */
export function makeLetterOptions(
	locale: WordLocale,
	config: LetterLevelConfig,
	target: FruitId,
	rand: () => number = Math.random
): LetterOption[] {
	const correct = INITIALS[locale][target];
	const pool = levelLetters(locale, config).filter((letter) => letter !== correct);
	const alphabet = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)).filter(
		(letter) => letter !== correct && !pool.includes(letter)
	);
	const fill = (wanted: string[]): string[] => {
		const picked = [...wanted];
		if (picked.length < 2) {
			picked.push(...shuffled(alphabet, rand).slice(0, 2 - picked.length));
		}
		return picked.slice(0, 2);
	};
	let distractors: string[];
	if (config.tight) {
		const close = (SIMILAR_LETTERS[correct] ?? []).filter((letter) => letter !== correct);
		distractors = fill([...shuffled(close, rand), ...shuffled(pool, rand)]);
	} else {
		distractors = fill(shuffled(pool, rand));
	}
	return shuffled(
		[correct, ...distractors].map((key) => ({ key, show: letterCase(key, config.casing, rand) })),
		rand
	);
}

// ── Letter baskets / Classroom baskets (the redesigned game) ───────────────

/** Fruits sorted into one crate; one crate is one round. */
export const LETTER_CRATE_SIZE = 3;

export interface LetterBasket {
	/** Capital letter used for comparisons. */
	key: string;
	/** Display form printed on the basket tag, in the level casing. */
	show: string;
	/** True for the extra look-alike basket in tight levels that holds no fruit. */
	distractor: boolean;
}

export interface CrateSortState {
	selected: FruitId | null;
	placed: FruitId[];
	/** `${basketKey}:${fruit}` for the last wrong drop, or null. */
	wrongKey: string | null;
}

function sameFruitSet(a: readonly FruitId[], b: readonly FruitId[]): boolean {
	return a.length === b.length && a.every((fruit) => b.includes(fruit));
}

/** Three crates of distinct fruits for one level, one crate per round. */
export function pickCrates(
	config: LetterLevelConfig,
	rand: () => number = Math.random
): FruitId[][] {
	const crates: FruitId[][] = [];
	for (let round = 0; round < LETTER_ROUNDS_PER_LEVEL; round++) {
		let fruits = shuffled(config.fruits, rand).slice(0, LETTER_CRATE_SIZE);
		if (config.fruits.length > LETTER_CRATE_SIZE && crates.length > 0) {
			const previous = crates[crates.length - 1];
			for (let attempt = 0; attempt < 8 && sameFruitSet(fruits, previous); attempt++) {
				fruits = shuffled(config.fruits, rand).slice(0, LETTER_CRATE_SIZE);
			}
		}
		crates.push(fruits);
	}
	return crates;
}

/**
 * Letter baskets for one crate: the distinct initials of its fruits, in the
 * level casing. Tight levels add one look-alike distractor basket that stays
 * empty, keeping the look-alike challenge of the original tight option sets.
 */
export function crateBaskets(
	locale: WordLocale,
	config: LetterLevelConfig,
	fruits: readonly FruitId[],
	rand: () => number = Math.random
): LetterBasket[] {
	const present: string[] = [];
	for (const fruit of fruits) {
		const key = INITIALS[locale][fruit];
		if (!present.includes(key)) present.push(key);
	}
	const keys = [...present];
	if (config.tight) {
		const candidates: string[] = [];
		for (const key of present) {
			for (const close of SIMILAR_LETTERS[key] ?? []) {
				if (!keys.includes(close) && !candidates.includes(close)) candidates.push(close);
			}
		}
		if (candidates.length > 0) {
			const extra = shuffled(candidates, rand)[0];
			const position = Math.min(keys.length, Math.floor(rand() * (keys.length + 1)));
			keys.splice(position, 0, extra);
		}
	}
	return keys.map((key) => ({
		key,
		show: letterCase(key, config.casing, rand),
		distractor: !present.includes(key)
	}));
}

export function crateSortInitial(): CrateSortState {
	return { selected: null, placed: [], wrongKey: null };
}

/** Tap a fruit in the crate to pick it up, or tap it again to put it back. */
export function crateSelectFruit(
	state: CrateSortState,
	fruits: readonly FruitId[],
	fruit: FruitId
): CrateSortState {
	if (!fruits.includes(fruit) || state.placed.includes(fruit)) return state;
	return {
		selected: state.selected === fruit ? null : fruit,
		placed: state.placed,
		wrongKey: null
	};
}

/** Drop a fruit into a letter basket (tap-tap or drag-and-drop). */
export function crateDropFruit(
	state: CrateSortState,
	locale: WordLocale,
	fruits: readonly FruitId[],
	fruit: FruitId,
	basketKey: string
): CrateSortState {
	if (!fruits.includes(fruit) || state.placed.includes(fruit)) return state;
	if (INITIALS[locale][fruit] === basketKey) {
		return { selected: null, placed: [...state.placed, fruit], wrongKey: null };
	}
	return { selected: fruit, placed: state.placed, wrongKey: `${basketKey}:${fruit}` };
}

/** Sorted fruits of one crate that belong in the given basket. */
export function basketFruits(
	locale: WordLocale,
	fruits: readonly FruitId[],
	placed: readonly FruitId[],
	basketKey: string
): FruitId[] {
	return fruits.filter(
		(fruit) => placed.includes(fruit) && INITIALS[locale][fruit] === basketKey
	);
}

export function isCrateComplete(state: CrateSortState, fruits: readonly FruitId[]): boolean {
	return fruits.length > 0 && fruits.every((fruit) => state.placed.includes(fruit));
}

/** Placed fruits in crate order with their capital initial and printed word. */
export function sortedPairs(
	locale: WordLocale,
	fruits: readonly FruitId[],
	placed: readonly FruitId[]
): { fruit: FruitId; letter: string; word: string }[] {
	return fruits
		.filter((fruit) => placed.includes(fruit))
		.map((fruit) => ({
			fruit,
			letter: INITIALS[locale][fruit],
			word: WORDS[locale][fruit]
		}));
}
