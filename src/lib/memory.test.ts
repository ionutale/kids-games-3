import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
	MAX_MEMORY_LEVEL,
	dealMemory,
	faceKey,
	getMemoryLevel,
	memoryColumns,
	memoryShelfColumns,
	pairCounts
} from './memory';

describe('memory levels', () => {
	test('ten levels with distinct faces', () => {
		expect(MAX_MEMORY_LEVEL).toBe(10);
		for (let level = 1; level <= 10; level++) {
			const config = getMemoryLevel(level)!;
			expect(config.faces.length).toBeGreaterThanOrEqual(2);
			expect(new Set(config.faces.map(faceKey)).size).toBe(config.faces.length);
		}
		expect(getMemoryLevel(1)!.faces).toHaveLength(2);
		expect(getMemoryLevel(10)!.faces).toHaveLength(8);
		expect(getMemoryLevel(11)).toBeUndefined();
	});
});

describe('dealMemory', () => {
	test('every face appears exactly twice', () => {
		for (let level = 1; level <= 10; level++) {
			const faces = getMemoryLevel(level)!.faces;
			const deck = dealMemory(faces, () => 0.4);
			expect(deck).toHaveLength(faces.length * 2);
			for (const count of pairCounts(deck).values()) {
				expect(count).toBe(2);
			}
		}
	});
});

describe('cottage layout helpers', () => {
	test('door columns follow the card count', () => {
		expect(memoryColumns(4)).toBe(2);
		expect(memoryColumns(6)).toBe(3);
		expect(memoryColumns(8)).toBe(4);
		expect(memoryColumns(10)).toBe(4);
		expect(memoryColumns(16)).toBe(4);
	});

	test('garden shelf keeps every level to one or two tidy rows', () => {
		expect(memoryShelfColumns(2)).toBe(2);
		expect(memoryShelfColumns(3)).toBe(3);
		expect(memoryShelfColumns(4)).toBe(4);
		expect(memoryShelfColumns(5)).toBe(5);
		expect(memoryShelfColumns(6)).toBe(3);
		expect(memoryShelfColumns(8)).toBe(4);
		for (let level = 1; level <= 10; level++) {
			const pairs = getMemoryLevel(level)!.faces.length;
			const cols = memoryShelfColumns(pairs);
			const rows = Math.ceil(pairs / cols);
			expect(rows).toBeLessThanOrEqual(2);
			expect(cols).toBeLessThanOrEqual(5);
		}
	});
});

describe('memory sticker assets', () => {
	test('every level face has a realistic sticker WebP', () => {
		const root = process.cwd();
		const seen = new Set<string>();
		for (let level = 1; level <= 10; level++) {
			for (const face of getMemoryLevel(level)!.faces) {
				const key = faceKey(face);
				if (seen.has(key)) continue;
				seen.add(key);
				const path =
					face.kind === 'fruit'
						? `${root}/static/stickers/fruits/${face.fruit}.webp`
						: `${root}/static/stickers/shapes/${face.color}-${face.shape}.webp`;
				expect(existsSync(path), key).toBe(true);
			}
		}
		expect(seen.size).toBeGreaterThan(20);
	});
});
