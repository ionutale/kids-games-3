import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
	MORE_LEVELS,
	MORE_ROUNDS,
	correctSide,
	getMoreLevel,
	heavierSide,
	pickPairs
} from './more-less';
import { fruitStickerSrc } from './fruit-stickers';

describe('more or less levels', () => {
	test('ten levels, and the question flips to fewer', () => {
		for (let level = 1; level <= 10; level++) {
			expect(getMoreLevel(level)).toBeDefined();
		}
		expect(getMoreLevel(1)!.ask).toBe('more');
		expect(getMoreLevel(8)!.ask).toBe('less');
		expect(getMoreLevel(11)).toBeUndefined();
	});
});

describe('pickPairs', () => {
	test('three unequal piles inside the level gap', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getMoreLevel(level)!;
			const pairs = pickPairs(config, () => 0.2);
			expect(pairs).toHaveLength(MORE_ROUNDS);
			for (const pair of pairs) {
				const gap = Math.abs(pair.left - pair.right);
				expect(gap).toBeGreaterThanOrEqual(1);
				expect(gap).toBeLessThanOrEqual(config.maxGap);
				expect(pair.left).toBeGreaterThanOrEqual(config.min);
				expect(pair.right).toBeLessThanOrEqual(config.max);
				const side = correctSide(pair, config.ask);
				const chosen = side === 'left' ? pair.left : pair.right;
				const other = side === 'left' ? pair.right : pair.left;
				if (config.ask === 'more') expect(chosen).toBeGreaterThan(other);
				else expect(chosen).toBeLessThan(other);
			}
		}
	});
});

describe('heavierSide', () => {
	test('always points to the group with more fruit', () => {
		expect(heavierSide({ left: 5, right: 4 })).toBe('left');
		expect(heavierSide({ left: 3, right: 5 })).toBe('right');
		for (let level = 1; level <= 10; level++) {
			const config = getMoreLevel(level)!;
			for (const pair of pickPairs(config, () => 0.3)) {
				const heavier = heavierSide(pair);
				const chosen = heavier === 'left' ? pair.left : pair.right;
				const other = heavier === 'left' ? pair.right : pair.left;
				expect(chosen).toBeGreaterThan(other);
				expect(heavierSide({ left: pair.right, right: pair.left })).toBe(
					heavier === 'left' ? 'right' : 'left'
				);
			}
		}
	});
});

describe('more-less sticker assets', () => {
	test('every level fruit has a realistic fruit sticker', () => {
		const root = process.cwd();
		for (const entry of MORE_LEVELS) {
			const src = fruitStickerSrc(entry.fruit);
			expect(existsSync(`${root}/static${src}`), src).toBe(true);
		}
	});
});
