import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { artKeyForComponent, stickerForKey } from './art/stickers.js';
import { SCENE_ANSWER, SHARE_KEEP_ROUNDS, getShareKeepLevel, pickRounds } from './share-keep';

describe('share-keep', () => {
	test('ten levels and matching answers', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getShareKeepLevel(level)!;
			expect(config).toBeDefined();
			const rounds = pickRounds(config, () => 0.25);
			expect(rounds).toHaveLength(SHARE_KEEP_ROUNDS);
			for (const round of rounds) {
				expect(round.answer).toBe(SCENE_ANSWER[round.scene]);
				expect(round.options).toContain(round.answer);
			}
		}
		expect(getShareKeepLevel(11)).toBeUndefined();
	});
});

describe('share-keep sticker assets', () => {
	test('realistic batch.share-keep.* stickers resolve to approved WebPs', () => {
		const root = process.cwd();
		const scenes = [
			'two-kids-toy',
			'split-snack',
			'pass-ball',
			'hug-teddy',
			'own-cup',
			'private-box'
		] as const;
		for (const scene of scenes) {
			expect(artKeyForComponent('BatchSceneArt', { game: 'share-keep', scene })).toBe(
				`batch.share-keep.${scene}`
			);
			const sticker = stickerForKey(`batch.share-keep.${scene}`);
			expect(sticker, `batch.share-keep.${scene}`).not.toBeNull();
			expect(sticker?.src).toBe(`/stickers/sharekeep/${scene}.webp`);
			expect(sticker?.status).toBe('approved');
			expect(sticker?.width).toBeGreaterThan(0);
			expect(sticker?.height).toBeGreaterThan(0);
			expect(existsSync(`${root}/static/stickers/sharekeep/${scene}.webp`)).toBe(true);
		}
	});
});
