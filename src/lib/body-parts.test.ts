import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { BODY_ROUNDS, getBodyLevel, pickRounds } from './body-parts';
import { artKeyForComponent, stickerForKey } from './art/stickers.js';

describe('body-parts levels', () => {
	test('ten levels', () => {
		for (let level = 1; level <= 10; level++) {
			expect(getBodyLevel(level)).toBeDefined();
		}
		expect(getBodyLevel(1)!.optionCount).toBe(2);
		expect(getBodyLevel(10)!.parts.length).toBe(10);
		expect(getBodyLevel(11)).toBeUndefined();
	});
});

describe('pickRounds', () => {
	test('answer is among the options', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getBodyLevel(level)!;
			const rounds = pickRounds(config, () => 0.25);
			expect(rounds).toHaveLength(BODY_ROUNDS);
			for (const round of rounds) {
				expect(round.options).toContain(round.answer);
				expect(round.options).toHaveLength(config.optionCount);
				expect(new Set(round.options).size).toBe(round.options.length);
				for (const part of round.options) {
					expect(config.parts).toContain(part);
				}
			}
		}
	});
});

describe('body-parts sticker assets', () => {
	test('the realistic body.figure sticker resolves to an approved WebP', () => {
		const root = process.cwd();
		expect(artKeyForComponent('BodyArt', {})).toBe('body.figure');
		const sticker = stickerForKey('body.figure');
		expect(sticker).not.toBeNull();
		expect(sticker?.src).toBe('/stickers/body/figure.webp');
		expect(sticker?.width).toBe(236);
		expect(sticker?.height).toBe(512);
		expect(sticker?.status).toBe('approved');
		expect(existsSync(`${root}/static/stickers/body/figure.webp`)).toBe(true);
	});
});
