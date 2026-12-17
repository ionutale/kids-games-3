import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

import { describeArtKey } from '../ios-art/registry.js';
import { STICKER_MAP, STICKER_STYLE_VERSION } from './stickers.generated.js';
import {
	artKeyForComponent,
	hasSticker,
	isLegacyStickerRendering,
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
		expect(Object.keys(STICKER_MAP).length).toBeGreaterThanOrEqual(100);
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
					a.derivation === b.derivation);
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
