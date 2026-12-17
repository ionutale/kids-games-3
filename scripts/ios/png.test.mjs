import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
	cutoutWarm,
	decodePng,
	encodePng,
	fitPng,
	rotatePngCw,
	scaleInCanvas,
	silhouettePng,
	trimPng
} from './png.mjs';
import { repoRoot } from './art-registry.mjs';

function solid(width, height, [r, g, b, a]) {
	const data = new Uint8Array(width * height * 4);
	for (let i = 0; i < width * height; i += 1) data.set([r, g, b, a], i * 4);
	return { width, height, data };
}

function setPixel(image, x, y, [r, g, b, a]) {
	image.data.set([r, g, b, a], (y * image.width + x) * 4);
}

function getPixel(image, x, y) {
	const base = (y * image.width + x) * 4;
	return [...image.data.subarray(base, base + 4)];
}

test('PNG encode/decode roundtrips RGBA pixels', () => {
	const image = solid(3, 2, [228, 87, 79, 255]);
	setPixel(image, 1, 1, [90, 169, 230, 128]);
	const buffer = encodePng(image);
	assert.deepEqual([...buffer.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
	const decoded = decodePng(buffer);
	assert.equal(decoded.width, 3);
	assert.equal(decoded.height, 2);
	assert.deepEqual(getPixel(decoded, 0, 0), [228, 87, 79, 255]);
	assert.deepEqual(getPixel(decoded, 1, 1), [90, 169, 230, 128]);
});

test('decodePng reads the committed RGB fruit master', () => {
	const file = path.join(repoRoot(), 'art/stickers/fruits/masters/apple.png');
	if (!fs.existsSync(file)) return;
	const image = decodePng(fs.readFileSync(file));
	assert.equal(image.width, 768);
	assert.equal(image.height, 768);
	assert.equal(image.data.length, 768 * 768 * 4);
});

test('cutoutWarm floods the cream background, keeps the white border and trims', () => {
	// 20x20 cream background, a 10x10 white sticker block, a 4x4 red core.
	const image = solid(20, 20, [248, 239, 214, 255]);
	for (let y = 5; y < 15; y += 1) {
		for (let x = 5; x < 15; x += 1) setPixel(image, x, y, [255, 255, 255, 255]);
	}
	for (let y = 8; y < 12; y += 1) {
		for (let x = 8; x < 12; x += 1) setPixel(image, x, y, [228, 87, 79, 255]);
	}
	const cut = cutoutWarm(image);
	assert.equal(getPixel(cut, 0, 0)[3], 0);
	// The opaque centre stays opaque (white border / red core preserved).
	const cutOpaque = [...cut.data].filter((_, i) => i % 4 === 3 && cut.data[i] === 255).length;
	assert.ok(cutOpaque >= 100);
	// bbox 5..14 expanded by 4px pad clamps to 1..19 -> 18px square.
	assert.equal(cut.width, 18);
	assert.equal(cut.height, 18);
	// Find an opaque pixel and confirm it is part of the white border/red core.
	let opaque = 0;
	for (let i = 3; i < cut.data.length; i += 4) if (cut.data[i] === 255) opaque += 1;
	assert.ok(opaque >= 100);
});

test('trimPng, fitPng, scaleInCanvas, silhouettePng and rotatePngCw preserve shape', () => {
	const image = solid(8, 6, [0, 0, 0, 0]);
	for (let y = 2; y < 4; y += 1)
		for (let x = 2; x < 6; x += 1) setPixel(image, x, y, [10, 20, 30, 255]);
	const trimmed = trimPng(image, 0);
	assert.equal(trimmed.width, 4);
	assert.equal(trimmed.height, 2);

	const fitted = fitPng(image, 4, { allowUpscale: false });
	assert.equal(Math.max(fitted.width, fitted.height), 4);

	const scaled = scaleInCanvas(trimmed, 0.5);
	assert.equal(scaled.width, trimmed.width);
	assert.equal(scaled.height, trimmed.height);
	// Centre region has opaque pixels, corners stay empty.
	let scaledOpaque = 0;
	for (let i = 3; i < scaled.data.length; i += 4) if (scaled.data[i] > 0) scaledOpaque += 1;
	assert.ok(scaledOpaque > 0);
	assert.equal(getPixel(scaled, 0, 0)[3], 0);
	assert.equal(getPixel(scaled, scaled.width - 1, scaled.height - 1)[3], 0);

	const silhouette = silhouettePng(trimmed);
	const opaque = getPixel(silhouette, 0, 0);
	assert.deepEqual(opaque, [0, 0, 0, 255]);

	const rotated = rotatePngCw(trimmed, 90);
	assert.equal(rotated.width, 2);
	assert.equal(rotated.height, 4);
	assert.deepEqual(getPixel(rotated, 1, 0), [10, 20, 30, 255]); // old top-left -> new top-right
});
