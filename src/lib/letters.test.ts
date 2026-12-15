import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
	INITIALS,
	LETTER_CRATE_SIZE,
	LETTER_ROUNDS_PER_LEVEL,
	MAX_LETTER_LEVEL,
	SIMILAR_LETTERS,
	WORDS,
	basketFruits,
	crateBaskets,
	crateDropFruit,
	crateSelectFruit,
	crateSortInitial,
	getLetterLevel,
	isCrateComplete,
	levelLetters,
	makeLetterOptions,
	pickCrates,
	pickLetterTargets,
	sortedPairs,
	type WordLocale
} from './letters';
import { fruitStickerSrc } from './fruit-stickers';

const LOCALES: WordLocale[] = ['it', 'ro', 'en', 'de'];

/** Deterministic PRNG for deal tests (mulberry32). */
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

describe('letter levels', () => {
	test('ten levels with at least three fruits', () => {
		expect(MAX_LETTER_LEVEL).toBe(10);
		for (let level = 1; level <= 10; level++) {
			const config = getLetterLevel(level)!;
			expect(config).toBeDefined();
			expect(config.fruits.length).toBeGreaterThanOrEqual(LETTER_ROUNDS_PER_LEVEL);
		}
		expect(getLetterLevel(1)!.casing).toBe('upper');
		expect(getLetterLevel(4)!.casing).toBe('lower');
		expect(getLetterLevel(9)!.casing).toBe('mixed');
		expect(getLetterLevel(11)).toBeUndefined();
	});

	test('every initial is a plain capital', () => {
		for (const locale of LOCALES) {
			for (const fruit of getLetterLevel(6)!.fruits) {
				expect(INITIALS[locale][fruit]).toMatch(/^[A-Z]$/);
				expect(WORDS[locale][fruit].length).toBeGreaterThan(0);
			}
		}
	});
});

describe('pickLetterTargets', () => {
	test('three different fruits from the level set', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getLetterLevel(level)!;
			const targets = pickLetterTargets(config, () => 0.42);
			expect(targets).toHaveLength(LETTER_ROUNDS_PER_LEVEL);
			expect(new Set(targets).size).toBe(LETTER_ROUNDS_PER_LEVEL);
		}
	});
});

describe('makeLetterOptions', () => {
	test('three buttons including the right initial, in every language', () => {
		for (const locale of LOCALES) {
			for (let level = 1; level <= 10; level++) {
				const config = getLetterLevel(level)!;
				for (const target of config.fruits) {
					const options = makeLetterOptions(locale, config, target, () => 0.7);
					const correct = INITIALS[locale][target];
					expect(options).toHaveLength(3);
					expect(options.map((option) => option.key)).toContain(correct);
					expect(new Set(options.map((option) => option.key)).size).toBe(3);
					for (const option of options) {
						expect(option.show.toUpperCase()).toBe(option.key);
					}
				}
			}
		}
	});

	test('upper levels show capitals, lower levels small letters', () => {
		const upper = makeLetterOptions('en', getLetterLevel(1)!, 'apple', () => 0.1);
		expect(upper.every((option) => option.show === option.show.toUpperCase())).toBe(true);
		const lower = makeLetterOptions('en', getLetterLevel(6)!, 'apple', () => 0.1);
		expect(lower.every((option) => option.show === option.show.toLowerCase())).toBe(true);
	});

	test('tight levels prefer look-alike letters', () => {
		const config = getLetterLevel(7)!;
		const options = makeLetterOptions('en', config, 'banana', () => 0.99);
		const keys = options.map((option) => option.key);
		expect(keys).toContain('B');
		expect(keys.some((key) => key === 'D' || key === 'P')).toBe(true);
	});

	test('small pools still fill three buttons', () => {
		const config = getLetterLevel(1)!;
		expect(levelLetters('ro', config)).toEqual(['M', 'P']);
		const options = makeLetterOptions('ro', config, 'apple', () => 0.5);
		expect(options).toHaveLength(3);
		expect(options.map((option) => option.key)).toContain('M');
	});
});

describe('pickCrates (classroom baskets)', () => {
	test('three crates of distinct fruits from the level pool', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getLetterLevel(level)!;
			const crates = pickCrates(config, seeded(level));
			expect(crates).toHaveLength(LETTER_ROUNDS_PER_LEVEL);
			for (const crate of crates) {
				expect(crate).toHaveLength(LETTER_CRATE_SIZE);
				expect(new Set(crate).size).toBe(LETTER_CRATE_SIZE);
				for (const fruit of crate) {
					expect(config.fruits).toContain(fruit);
				}
			}
		}
	});

	test('bigger pools do not repeat the same crate back-to-back', () => {
		for (let level = 2; level <= 10; level++) {
			const config = getLetterLevel(level)!;
			if (config.fruits.length <= LETTER_CRATE_SIZE) continue;
			for (let seed = 1; seed <= 6; seed++) {
				const crates = pickCrates(config, seeded(seed * 17 + level));
				for (let index = 1; index < crates.length; index++) {
					const a = [...crates[index - 1]].sort();
					const b = [...crates[index]].sort();
					expect(a).not.toEqual(b);
				}
			}
		}
	});
});

describe('crateBaskets', () => {
	test('lists the distinct initials in the level casing', () => {
		const upper = crateBaskets('en', getLetterLevel(1)!, ['apple', 'pear', 'orange'], () => 0.2);
		expect(upper.map((basket) => basket.key)).toEqual(['A', 'P', 'O']);
		expect(upper.map((basket) => basket.show)).toEqual(['A', 'P', 'O']);
		expect(upper.every((basket) => !basket.distractor)).toBe(true);

		const lower = crateBaskets('en', getLetterLevel(4)!, ['apple', 'pear', 'orange'], () => 0.2);
		expect(lower.map((basket) => basket.key)).toEqual(['A', 'P', 'O']);
		expect(lower.map((basket) => basket.show)).toEqual(['a', 'p', 'o']);

		const mixed = crateBaskets('en', getLetterLevel(9)!, ['apple', 'pear', 'orange'], seeded(5));
		for (const basket of mixed) {
			expect(basket.show.toUpperCase()).toBe(basket.key);
			expect([basket.key, basket.key.toLowerCase()]).toContain(basket.show);
		}
	});

	test('shared initials share one basket (Romanian pear + orange)', () => {
		const config = getLetterLevel(1)!;
		const fruits = ['apple', 'pear', 'orange'] as const;
		const baskets = crateBaskets('ro', config, fruits, () => 0.2);
		expect(baskets.map((basket) => basket.key)).toEqual(['M', 'P']);
		expect(baskets.every((basket) => !basket.distractor)).toBe(true);
		const placed = ['pear', 'orange'] as const;
		expect(basketFruits('ro', fruits, placed, 'P')).toEqual(['pear', 'orange']);
	});

	test('tight levels add one look-alike distractor basket', () => {
		const fruits = ['apple', 'banana', 'cherry'] as const; // A, B, C in English
		const tight = getLetterLevel(7)!;
		expect(tight.tight).toBe(true);
		const baskets = crateBaskets('en', tight, fruits, () => 0.42);
		expect(baskets).toHaveLength(4);
		expect(baskets.filter((basket) => basket.distractor)).toHaveLength(1);
		const keys = baskets.map((basket) => basket.key);
		for (const present of ['A', 'B', 'C']) expect(keys).toContain(present);
		const extra = baskets.find((basket) => basket.distractor)!;
		const lookalikes = new Set(['A', 'B', 'C'].flatMap((key) => SIMILAR_LETTERS[key] ?? []));
		expect(lookalikes.has(extra.key)).toBe(true);
		expect(['A', 'B', 'C']).not.toContain(extra.key);

		const loose = crateBaskets('en', getLetterLevel(9)!, fruits, () => 0.42);
		expect(loose).toHaveLength(3);
		expect(loose.some((basket) => basket.distractor)).toBe(false);
	});
});

describe('crate sorting rules', () => {
	test('select, drop, retry and complete a crate', () => {
		const fruits = ['apple', 'pear', 'orange'] as const;
		let state = crateSortInitial();

		state = crateSelectFruit(state, fruits, 'apple');
		expect(state.selected).toBe('apple');
		state = crateSelectFruit(state, fruits, 'apple');
		expect(state.selected).toBeNull();

		state = crateSelectFruit(state, fruits, 'orange');
		const wrong = crateDropFruit(state, 'en', fruits, 'orange', 'A');
		expect(wrong.wrongKey).toBe('A:orange');
		expect(wrong.selected).toBe('orange');
		expect(wrong.placed).toEqual([]);
		expect(isCrateComplete(wrong, fruits)).toBe(false);

		const fixed = crateDropFruit(wrong, 'en', fruits, 'orange', 'O');
		expect(fixed.placed).toEqual(['orange']);
		expect(fixed.selected).toBeNull();
		expect(fixed.wrongKey).toBeNull();

		// Drag-and-drop can place a fruit without selecting it first.
		const dragged = crateDropFruit(crateSortInitial(), 'en', fruits, 'apple', 'A');
		expect(dragged.placed).toEqual(['apple']);

		const two = crateDropFruit(fixed, 'en', fruits, 'apple', 'A');
		expect(isCrateComplete(two, fruits)).toBe(false);
		const done = crateDropFruit(two, 'en', fruits, 'pear', 'P');
		expect(isCrateComplete(done, fruits)).toBe(true);

		// Already placed fruit is ignored.
		expect(crateDropFruit(done, 'en', fruits, 'apple', 'A')).toBe(done);
		expect(crateSelectFruit(done, fruits, 'apple')).toBe(done);
	});

	test('shared initials both land in the same basket and complete the crate', () => {
		const fruits = ['apple', 'pear', 'orange'] as const;
		let state = crateDropFruit(crateSortInitial(), 'ro', fruits, 'apple', 'M');
		state = crateDropFruit(state, 'ro', fruits, 'pear', 'P');
		state = crateDropFruit(state, 'ro', fruits, 'orange', 'P');
		expect(state.placed).toEqual(['apple', 'pear', 'orange']);
		expect(isCrateComplete(state, fruits)).toBe(true);
		expect(sortedPairs('ro', fruits, state.placed)).toEqual([
			{ fruit: 'apple', letter: 'M', word: 'Mărul' },
			{ fruit: 'pear', letter: 'P', word: 'Para' },
			{ fruit: 'orange', letter: 'P', word: 'Portocala' }
		]);
	});
});

describe('letters sticker assets', () => {
	test('every fruit has a realistic fruit sticker', () => {
		const root = process.cwd();
		for (const fruit of getLetterLevel(6)!.fruits) {
			const src = fruitStickerSrc(fruit);
			expect(existsSync(`${root}/static${src}`), src).toBe(true);
		}
	});
});
