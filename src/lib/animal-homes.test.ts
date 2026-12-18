import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
	ANIMAL_FOR,
	HOME_FOR,
	HOME_ROUNDS,
	getHomeLevel,
	isHomeId,
	pickRounds
} from './animal-homes';
import { artKeyForComponent, stickerForKey } from './art/stickers.js';

describe('animal-homes levels', () => {
	test('ten levels', () => {
		for (let level = 1; level <= 10; level++) {
			expect(getHomeLevel(level)).toBeDefined();
		}
		expect(getHomeLevel(1)!.optionCount).toBe(2);
		expect(getHomeLevel(10)!.animals.length).toBe(7);
		expect(getHomeLevel(11)).toBeUndefined();
	});
});

describe('pickRounds', () => {
	test('answer matches the animal–home pair', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getHomeLevel(level)!;
			const rounds = pickRounds(config, () => 0.25);
			expect(rounds).toHaveLength(HOME_ROUNDS);
			for (const round of rounds) {
				expect(HOME_FOR[round.animal]).toBe(round.home);
				expect(ANIMAL_FOR[round.home]).toBe(round.animal);
				expect(round.options).toContain(round.answer);
				expect(round.options).toHaveLength(config.optionCount);
				expect(new Set(round.options).size).toBe(round.options.length);
				expect(config.modes).toContain(round.mode);
				if (round.mode === 'animal-to-home') {
					expect(isHomeId(round.answer)).toBe(true);
					expect(round.answer).toBe(round.home);
				} else {
					expect(isHomeId(round.answer)).toBe(false);
					expect(round.answer).toBe(round.animal);
				}
			}
		}
	});
});

describe('animal-homes sticker assets', () => {
	test('realistic home.*, homeanimal.* and shared kind.* stickers resolve', () => {
		const root = process.cwd();
		expect(artKeyForComponent('HomeArt', { home: 'nest' })).toBe('home.nest');
		expect(artKeyForComponent('HomeAnimalArt', { animal: 'bird' })).toBe('homeanimal.bird');
		const homes = ['nest', 'water', 'burrow', 'kennel', 'cave', 'hive', 'cushion'];
		for (const home of homes) {
			const sticker = stickerForKey(`home.${home}`);
			expect(sticker, `home.${home}`).not.toBeNull();
			expect(sticker?.src).toBe(`/stickers/home/${home}.webp`);
			expect(sticker?.status).toBe('approved');
			expect(sticker?.width).toBeGreaterThan(0);
			expect(sticker?.height).toBeGreaterThan(0);
			expect(existsSync(`${root}/static/stickers/home/${home}.webp`)).toBe(true);
		}
		const animals = ['bird', 'bunny', 'bear', 'bee'];
		for (const animal of animals) {
			const sticker = stickerForKey(`homeanimal.${animal}`);
			expect(sticker, `homeanimal.${animal}`).not.toBeNull();
			expect(sticker?.src).toBe(`/stickers/home/${animal}.webp`);
			expect(sticker?.status).toBe('approved');
			expect(existsSync(`${root}/static/stickers/home/${animal}.webp`)).toBe(true);
		}
		// Shared kind.* stickers are reused for cat, dog and fish.
		for (const animal of ['cat', 'dog', 'fish']) {
			const sticker = stickerForKey(`kind.${animal}`);
			expect(sticker, `kind.${animal}`).not.toBeNull();
			expect(sticker?.src).toBe(`/stickers/kind/${animal}.webp`);
		}
	});
});
