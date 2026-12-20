/**
 * THROWAWAY PROTOTYPE — Rhyming pair redesign, round 1 (three mechanics).
 *
 * Three genuinely different mechanics over four demo boards that mirror the
 * real level ladder (levels 1, 4, 7 and 10) and are built from each locale's
 * `bankFor(locale)` rhyming pairs, so every prompt and option localizes in
 * en / it / ro / de:
 *   A. Rhyme picnic plates — sunny meadow picnic; prompt on the hamper lid,
 *      wooden picnic plates as options; a honey arc links the rhyming endings.
 *   B. Bunny's rhyme stage — sunny little music stage; prompt on a song card
 *      near the mic, lyric-sheet options; musical notes arc between endings.
 *   C. Rhyme bookshelf — cozy reading room; prompt on an open book/easel,
 *      colorful book-spine options; the right spine slides into the book.
 *
 * Throwaway: never merged.
 */
import {
	RHYME_LEVELS,
	bankFor,
	type RhymeLevelConfig,
	type RhymeLocale,
	type RhymeRound,
	type RhymeWord
} from './rhyme.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Rhyme picnic plates',
		tagline: 'Tap the word on the picnic plate that rhymes with the prompt',
		subtitle:
			'Read the word on the hamper lid, then tap the wooden picnic plate whose word rhymes with it.',
		doneTitle: 'Rhyme picnic complete!',
		doneSubtitle: 'Every pair of words rhymed.',
		helperIdle: 'Tap the picnic plate whose word rhymes with the word on the hamper lid.',
		helperWrong: 'Not a rhyme — listen to the ending and try another plate.'
	},
	{
		key: 'B',
		label: "Bunny's rhyme stage",
		tagline: 'Tap the lyric card that rhymes — watch the notes dance',
		subtitle:
			'Read the big song card by the microphone, then tap the lyric sheet whose word rhymes with it.',
		doneTitle: 'Rhyme stage complete!',
		doneSubtitle: 'Every rhyme found its song.',
		helperIdle: 'Tap the lyric card whose word rhymes with the song card.',
		helperWrong: 'That word does not rhyme — try another lyric card.'
	},
	{
		key: 'C',
		label: 'Rhyme bookshelf',
		tagline: 'Tap the book-spine word that rhymes and slide it into the book',
		subtitle:
			'Read the word on the open book, then tap the colorful book spine whose word rhymes with it.',
		doneTitle: 'Rhyme bookshelf complete!',
		doneSubtitle: 'Every rhyme found its book.',
		helperIdle: 'Tap the book spine whose word rhymes with the word on the open book.',
		helperWrong: 'That book does not rhyme — try another spine.'
	}
];

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export interface RhymeDemoSpec {
	id: number;
	level: number;
	/** Index of the rhyming pair in the locale bank. */
	pairIndex: number;
	/** Where the answer sits in the option row. */
	answerPosition: number;
	label: string;
}

/** Four demo boards mirroring levels 1, 4, 7 and 10 (word-free labels). */
export const DEMO_SPECS: RhymeDemoSpec[] = [
	{ id: 1, level: 1, pairIndex: 0, answerPosition: 1, label: 'Level 1 · 2 options' },
	{ id: 2, level: 4, pairIndex: 3, answerPosition: 0, label: 'Level 4 · 3 options' },
	{ id: 3, level: 7, pairIndex: 7, answerPosition: 2, label: 'Level 7 tight · 3 options' },
	{
		id: 4,
		level: 10,
		pairIndex: 10,
		answerPosition: 1,
		label: 'Level 10 · 12-pair pool · 3 options'
	}
];

export interface RhymeDemoBoard extends RhymeRound {
	id: number;
	level: number;
	pairIndex: number;
	optionCount: number;
	poolSize: number;
	tight: boolean;
	label: string;
}

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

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

function sameStart(a: string, b: string): boolean {
	return a.charAt(0).toLocaleLowerCase() === b.charAt(0).toLocaleLowerCase();
}

function levelConfig(level: number): RhymeLevelConfig {
	return RHYME_LEVELS.find((entry) => entry.level === level) ?? RHYME_LEVELS[0];
}

/**
 * Deterministic demo boards for one locale, derived from the real bank:
 *   Board 1 (Level 1): prompt pair0.a, answer pair0.b, 2 options.
 *   Board 2 (Level 4): prompt pair3.a, answer pair3.b, 3 options.
 *   Board 3 (Level 7, tight): prompt pair7.a, answer pair7.b, 3 options with
 *     same-initial distractors first when the pool has any.
 *   Board 4 (Level 10, pool 12): prompt pair10.a, answer pair10.b, 3 options.
 * Distractors come only from the level's pool, never repeat the prompt or
 * answer, and avoid picking both halves of another rhyming pair.
 */
export function buildDemoBoards(locale: RhymeLocale): RhymeDemoBoard[] {
	const bank = bankFor(locale);
	return DEMO_SPECS.map((spec) => {
		const config = levelConfig(spec.level);
		const pair = bank[spec.pairIndex] ?? bank[0];
		const prompt = pair.a;
		const answer = pair.b;
		const poolPairs = bank.slice(0, config.poolSize);
		const pool = poolPairs.flatMap((entry) => [entry.a, entry.b]);
		const partnerOf = new Map<string, string>();
		for (const entry of poolPairs) {
			partnerOf.set(entry.a.word, entry.b.word);
			partnerOf.set(entry.b.word, entry.a.word);
		}
		const seen = new Set<string>();
		const others = pool.filter((word) => {
			if (word.word === prompt.word || word.word === answer.word) return false;
			if (seen.has(word.word)) return false;
			seen.add(word.word);
			return true;
		});
		const near = others.filter((word) => sameStart(word.word, answer.word));
		const far = others.filter((word) => !sameStart(word.word, answer.word));
		const ordered = config.tight ? [...near, ...far] : [...far, ...near];
		const blocked = new Set<string>([answer.word, prompt.word]);
		const picked: RhymeWord[] = [];
		for (const word of ordered) {
			if (picked.length >= config.optionCount - 1) break;
			if (blocked.has(word.word)) continue;
			picked.push(word);
			blocked.add(word.word);
			const mate = partnerOf.get(word.word);
			if (mate) blocked.add(mate);
		}
		// Defensive fill: every locale bank has plenty of pool words, but keep
		// the option count exact even if a future bank shrinks.
		if (picked.length < config.optionCount - 1) {
			for (const word of others) {
				if (picked.length >= config.optionCount - 1) break;
				if (blocked.has(word.word)) continue;
				picked.push(word);
				blocked.add(word.word);
			}
		}
		const options = [...picked];
		const at = Math.max(0, Math.min(spec.answerPosition, options.length));
		options.splice(at, 0, answer);
		return {
			id: spec.id,
			level: spec.level,
			pairIndex: spec.pairIndex,
			prompt,
			answer,
			options,
			optionCount: config.optionCount,
			poolSize: config.poolSize,
			tight: config.tight,
			label: spec.label
		};
	});
}

/** Length of the shared ending (longest common suffix, at least one letter). */
export function rhymeEndingLength(a: string, b: string): number {
	if (!a || !b) return 0;
	const x = a.toLocaleLowerCase();
	const y = b.toLocaleLowerCase();
	let n = 0;
	while (n < x.length && n < y.length && x[x.length - 1 - n] === y[y.length - 1 - n]) n += 1;
	return Math.max(1, Math.min(n, Math.min(a.length, b.length)));
}

export interface WordParts {
	head: string;
	tail: string;
}

/** Splits a word into the part before the shared rhyme ending and the ending. */
export function splitWordEnding(word: string, other: string): WordParts {
	const len = rhymeEndingLength(word, other);
	if (len <= 0) return { head: word, tail: '' };
	return { head: word.slice(0, word.length - len), tail: word.slice(word.length - len) };
}
