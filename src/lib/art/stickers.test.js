import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

import { describeArtKey } from '../ios-art/registry.js';
import { JIGSAW_SCENES, STICKER_MAP, STICKER_STYLE_VERSION } from './stickers.generated.js';
import {
	artKeyForComponent,
	hasSticker,
	isLegacyStickerRendering,
	jigsawCropKey,
	jigsawSceneSrc,
	jigsawSceneSticker,
	requireSticker,
	setLegacyStickerRendering,
	stickerForKey,
	stickerSrc
} from './stickers.js';

const root = process.cwd();
const manifest = JSON.parse(readFileSync(`${root}/art/stickers/sources.json`, 'utf8'));

describe('web sticker resolver', () => {
	test('generated map matches the shared sticker index', () => {
		const expected = Object.keys(manifest.stickers)
			.filter((key) => !['rejected', 'legacy'].includes(manifest.stickers[key].status))
			.sort();
		expect(Object.keys(STICKER_MAP).sort()).toEqual(expected);
		expect(STICKER_STYLE_VERSION).toBe(manifest.styleVersion);
		for (const [key, entry] of Object.entries(STICKER_MAP)) {
			const source = manifest.stickers[key];
			expect(entry.src).toBe(source.url);
			expect(entry.width).toBe(source.width);
			expect(entry.height).toBe(source.height);
			expect(entry.source).toBe(source.source);
		}
	});

	test('every sticker key is a valid art key and points at an existing WebP', () => {
		for (const [key, entry] of Object.entries(STICKER_MAP)) {
			expect(() => describeArtKey(key), key).not.toThrow();
			expect(entry.src, key).toMatch(/^\/stickers\/.+\.webp$/);
			const file = `${root}/static${entry.src}`;
			expect(existsSync(file), file).toBe(true);
			expect(entry.width).toBeGreaterThan(0);
			expect(entry.height).toBeGreaterThan(0);
			expect(['master', 'derived']).toContain(entry.source);
			const manifestEntry = manifest.stickers[key];
			const budget = manifestEntry.kind === 'scene' ? 250 * 1024 : 200 * 1024;
			expect(statSync(file).size, `${key} size budget`).toBeLessThanOrEqual(budget);
		}
		expect(Object.keys(STICKER_MAP).length).toBe(518);
	});

	test('all 379 jigsaw crop keys resolve to sized WebPs', () => {
		const keys = Object.keys(STICKER_MAP).filter((key) => key.startsWith('jigsaw.'));
		expect(keys.length).toBe(379);
		const scenes = new Set(keys.map((key) => manifest.stickers[key].crop.scene));
		expect([...scenes].sort()).toEqual(['boat', 'flower', 'house', 'sun', 'tree']);
		const combos = new Set();
		for (const key of keys) {
			const entry = STICKER_MAP[key];
			const meta = manifest.stickers[key];
			expect(meta.kind).toBe('jigsaw');
			expect(entry.src).toBe(`/stickers/jigsaw/crops/${key}.webp`);
			expect(meta.derived).toMatch(/^jigsaw crop/);
			const { scene, rows, cols, row, col, masterWidth, masterHeight } = meta.crop;
			expect(jigsawCropKey(scene, rows, cols, row, col)).toBe(key);
			combos.add(`${scene}:${rows}x${cols}`);
			const x0 = Math.floor((col * masterWidth) / cols);
			const x1 = Math.floor(((col + 1) * masterWidth) / cols);
			const y0 = Math.floor((row * masterHeight) / rows);
			const y1 = Math.floor(((row + 1) * masterHeight) / rows);
			const cellW = x1 - x0;
			const cellH = y1 - y0;
			const scale = Math.min(1, 256 / Math.max(cellW, cellH));
			expect([entry.width, entry.height]).toEqual([
				Math.max(1, Math.round(cellW * scale)),
				Math.max(1, Math.round(cellH * scale))
			]);
			expect(statSync(`${root}/static${entry.src}`).size).toBeLessThanOrEqual(60 * 1024);
		}
		expect(combos.size).toBe(23);
	});

	test('jigsaw whole-scene previews resolve for all five scenes', () => {
		for (const scene of ['sun', 'tree', 'house', 'boat', 'flower']) {
			const sticker = jigsawSceneSticker(scene);
			expect(sticker).not.toBeNull();
			if (!sticker) throw new Error(`expected jigsaw scene sticker ${scene}`);
			expect(sticker.src).toBe(`/stickers/jigsaw/scenes/${scene}.webp`);
			expect(JIGSAW_SCENES[scene].src).toBe(sticker.src);
			expect(sticker.width).toBe(512);
			expect(sticker.height).toBe(512);
			expect(jigsawSceneSrc(scene)).toBe(sticker.src);
			expect(existsSync(`${root}/static${sticker.src}`)).toBe(true);
			expect(manifest.scenes[scene].web).toBe(`static${sticker.src}`);
		}
		expect(jigsawSceneSticker('unknown')).toBeNull();
		expect(jigsawSceneSrc('')).toBeNull();
		try {
			setLegacyStickerRendering(true);
			expect(jigsawSceneSticker('sun')).toBeNull();
		} finally {
			setLegacyStickerRendering(false);
		}
		expect(jigsawSceneSticker('sun')).not.toBeNull();
	});

	test('unknown keys fail clearly and generated keys resolve through the helper API', () => {
		expect(() => stickerForKey('mystery.thing')).toThrow(/Unknown art key namespace/);
		expect(() => stickerForKey('')).toThrow(/non-empty string/);
		const key = 'shape.red.circle';
		const entry = stickerForKey(key);
		expect(entry).not.toBeNull();
		if (!entry) throw new Error(`expected a sticker for ${key}`);
		expect(stickerSrc(key)).toBe(entry.src);
		expect(hasSticker(key)).toBe(true);
		expect(requireSticker(key)).toBe(entry);
		expect(stickerForKey('kind.bunny')).toBeNull();
		expect(() => requireSticker('kind.bunny')).toThrow(/No sticker image generated/);
	});

	test('legacy rendering mode returns null for valid keys but still rejects unknown ones', () => {
		try {
			setLegacyStickerRendering(true);
			expect(isLegacyStickerRendering()).toBe(true);
			expect(stickerForKey('shape.red.circle')).toBeNull();
			expect(() => stickerForKey('mystery.thing')).toThrow(/Unknown art key namespace/);
		} finally {
			setLegacyStickerRendering(false);
		}
		expect(stickerForKey('shape.red.circle')).not.toBeNull();
	});

	test('no accidental duplicate sticker files across unrelated keys', () => {
		const seen = new Map();
		for (const [key, entry] of Object.entries(STICKER_MAP)) {
			const file = `${root}/static${entry.src}`;
			const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
			if (!seen.has(hash)) {
				seen.set(hash, key);
				continue;
			}
			const other = seen.get(hash);
			const a = manifest.stickers[other];
			const b = manifest.stickers[key];
			const related =
				a.derivedFrom === key ||
				b.derivedFrom === other ||
				a.web === b.web ||
				(a.derivedFrom &&
					b.derivedFrom &&
					a.derivedFrom === b.derivedFrom &&
					a.derivation === b.derivation) ||
				// Two flat-colour crops of the same scene can legitimately encode identically.
				(a.kind === 'jigsaw' && b.kind === 'jigsaw' && a.crop.scene === b.crop.scene);
			expect(related, `${key} duplicates ${other}`).toBe(true);
		}
		expect(seen.size).toBeGreaterThanOrEqual(100);
	});

	test('wrapped component prop mapping matches registry descriptors for sticker keys', () => {
		const wrapped = new Set([
			'FruitArt',
			'ShapeArt',
			'KindArt',
			'WeatherArt',
			'SeasonArt',
			'BodyArt',
			'HomeArt',
			'HomeAnimalArt',
			'FiveSensesArt',
			'StepArt',
			'BatchSceneArt',
			'BunnyFace',
			'OppositeArt'
		]);
		let checked = 0;
		for (const key of Object.keys(STICKER_MAP)) {
			const descriptor = describeArtKey(key);
			if (descriptor.kind !== 'component') continue;
			if (descriptor.silhouette || descriptor.scale) continue;
			if (!wrapped.has(descriptor.component)) continue;
			expect(artKeyForComponent(descriptor.component, descriptor.props)).toBe(key);
			checked += 1;
		}
		expect(checked).toBeGreaterThan(50);
	});
});
