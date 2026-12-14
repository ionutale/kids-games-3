import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
	FEELINGS_ROUNDS_PER_LEVEL,
	MAX_FEELINGS_LEVEL,
	evaluateBuilderFace,
	getFeelingsLevel,
	makeBuilderTray,
	makeEmotionOptions,
	pickEmotions,
	type EmotionId
} from './feelings';
import { FEELINGS_BASE_HEAD, facePartSrc, stickerThumbSrc } from './feelings-stickers';

describe('feelings levels', () => {
	test('ten levels with at least three emotions', () => {
		expect(MAX_FEELINGS_LEVEL).toBe(10);
		for (let level = 1; level <= 10; level++) {
			const config = getFeelingsLevel(level)!;
			expect(config).toBeDefined();
			expect(config.emotions.length).toBeGreaterThanOrEqual(FEELINGS_ROUNDS_PER_LEVEL);
		}
		expect(getFeelingsLevel(1)!.emotions).toEqual(['happy', 'sad', 'angry']);
		expect(getFeelingsLevel(7)!.tight).toBe(true);
		expect(getFeelingsLevel(11)).toBeUndefined();
	});
});

describe('pickEmotions', () => {
	test('three different emotions from the level set', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getFeelingsLevel(level)!;
			const emotions = pickEmotions(config, () => 0.42);
			expect(emotions).toHaveLength(FEELINGS_ROUNDS_PER_LEVEL);
			expect(new Set(emotions).size).toBe(FEELINGS_ROUNDS_PER_LEVEL);
			for (const emotion of emotions) {
				expect(config.emotions).toContain(emotion);
			}
		}
	});
});

describe('makeEmotionOptions', () => {
	test('three options including the right feeling', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getFeelingsLevel(level)!;
			for (const correct of config.emotions) {
				const options = makeEmotionOptions(config, correct, () => 0.7);
				expect(options).toHaveLength(3);
				expect(options).toContain(correct);
				expect(new Set(options).size).toBe(3);
			}
		}
	});

	test('tight levels prefer easily confused feelings', () => {
		const config = getFeelingsLevel(7)!;
		const options = makeEmotionOptions(config, 'sad', () => 0.99);
		const others = options.filter((emotion) => emotion !== 'sad');
		expect(others).toContain('tired');
	});

	test('loose levels shuffle every feeling in', () => {
		const config = getFeelingsLevel(1)!;
		const seen = new Set<EmotionId>();
		for (let i = 0; i < 20; i++) {
			for (const option of makeEmotionOptions(config, 'happy', () => Math.random())) {
				seen.add(option);
			}
		}
		expect(seen).toEqual(new Set(['happy', 'sad', 'angry']));
	});
});

describe('Face builder tray', () => {
	test('every level offers 3 eye stickers and 3 mouth stickers including the target', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getFeelingsLevel(level)!;
			for (const target of config.emotions) {
				const tray = makeBuilderTray(config, target, () => 0.42);
				expect(tray.eyes).toHaveLength(3);
				expect(tray.mouth).toHaveLength(3);
				expect(tray.eyes).toContain(target);
				expect(tray.mouth).toContain(target);
				expect(new Set(tray.eyes).size).toBe(3);
				expect(new Set(tray.mouth).size).toBe(3);
			}
		}
	});

	test('eye and mouth rows are never the same order (no column shortcut)', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getFeelingsLevel(level)!;
			for (const target of config.emotions) {
				const tray = makeBuilderTray(config, target, () => 0.5);
				expect(tray.mouth).not.toEqual(tray.eyes);
			}
		}
	});

	test('tight levels keep easily confused feelings as distractors', () => {
		const config = getFeelingsLevel(7)!;
		const tray = makeBuilderTray(config, 'sad', () => 0.99);
		expect(tray.eyes.filter((emotion) => emotion !== 'sad')).toContain('tired');
		expect(tray.mouth.filter((emotion) => emotion !== 'sad')).toContain('tired');
	});
});

describe('evaluateBuilderFace', () => {
	test('incomplete until both stickers are placed', () => {
		expect(evaluateBuilderFace('happy', null, null)).toBe('incomplete');
		expect(evaluateBuilderFace('happy', 'happy', null)).toBe('incomplete');
		expect(evaluateBuilderFace('happy', null, 'happy')).toBe('incomplete');
	});

	test('correct only when both stickers match the target feeling', () => {
		expect(evaluateBuilderFace('sad', 'sad', 'sad')).toBe('correct');
		expect(evaluateBuilderFace('sad', 'happy', 'sad')).toBe('wrong');
		expect(evaluateBuilderFace('sad', 'sad', 'tired')).toBe('wrong');
		expect(evaluateBuilderFace('sad', 'happy', 'tired')).toBe('wrong');
	});
});

describe('feelings sticker assets', () => {
	test('every emotion has its base head, eye/mouth overlays and tray stickers', () => {
		const root = process.cwd();
		expect(existsSync(`${root}/static${FEELINGS_BASE_HEAD}`)).toBe(true);
		const emotions: EmotionId[] = ['happy', 'sad', 'angry', 'scared', 'surprised', 'tired'];
		for (const emotion of emotions) {
			for (const slot of ['eyes', 'mouth'] as const) {
				for (const src of [facePartSrc(slot, emotion), stickerThumbSrc(slot, emotion)]) {
					expect(existsSync(`${root}/static${src}`), src).toBe(true);
				}
			}
		}
	});
});
