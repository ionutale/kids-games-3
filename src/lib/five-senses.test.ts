import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CUE_SENSE, getFiveSensesLevel, pickRounds } from './five-senses';
import { artKeyForComponent, stickerForKey } from './art/stickers.js';

describe('five-senses', () => {
	test('levels and answers', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getFiveSensesLevel(level)!;
			for (const round of pickRounds(config, () => 0.35)) {
				expect(round.answer).toBe(CUE_SENSE[round.cue]);
				expect(round.options).toContain(round.answer);
			}
		}
		expect(getFiveSensesLevel(11)).toBeUndefined();
	});
});

describe('five-senses sticker assets', () => {
	test('realistic senses.* cue stickers resolve to approved WebPs', () => {
		const root = process.cwd();
		const cues = ['rainbow', 'book', 'drum', 'bell', 'flower', 'cookie', 'ice', 'soft'];
		for (const cue of cues) {
			expect(artKeyForComponent('FiveSensesArt', { cue })).toBe(`senses.${cue}`);
			const sticker = stickerForKey(`senses.${cue}`);
			expect(sticker, `senses.${cue}`).not.toBeNull();
			expect(sticker?.src).toBe(`/stickers/senses/${cue}.webp`);
			expect(sticker?.status).toBe('approved');
			expect(sticker?.width).toBeGreaterThan(0);
			expect(sticker?.height).toBeGreaterThan(0);
			expect(existsSync(`${root}/static/stickers/senses/${cue}.webp`)).toBe(true);
		}
	});
});
