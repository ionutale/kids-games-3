import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { assetNameForKey, describeArtKey } from '../../src/lib/ios-art/registry.js';
import { repoRoot } from './art-registry.mjs';
import { decodePng, encodePng } from './png.mjs';
import {
	buildArtManifest,
	imagesetPngContents,
	loadStickerIndex,
	planArtExport,
	renderStickerPng,
	writeStickerImageset
} from './sticker-art.mjs';

function fixturePng() {
	// 16x16 warm cream card with a white die-cut border and red core.
	const width = 16;
	const height = 16;
	const data = new Uint8Array(width * height * 4);
	const set = (x, y, rgba) => data.set(rgba, (y * width + x) * 4);
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			set(x, y, [248, 239, 214, 255]);
			if (x >= 3 && x <= 12 && y >= 3 && y <= 12) set(x, y, [255, 255, 255, 255]);
			if (x >= 6 && x <= 9 && y >= 6 && y <= 9) set(x, y, [228, 87, 79, 255]);
		}
	}
	return encodePng({ width, height, data });
}

function makeFixtureRoot() {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-sticker-export-'));
	fs.mkdirSync(path.join(root, 'art/stickers/shapes/masters'), { recursive: true });
	fs.writeFileSync(path.join(root, 'art/stickers/shapes/masters/red-circle.png'), fixturePng());
	const index = {
		schemaVersion: 1,
		stickers: {
			'shape.red.circle': {
				artKey: 'shape.red.circle',
				batch: 'shapes',
				source: 'master',
				status: 'pending',
				master: 'art/stickers/shapes/masters/red-circle.png',
				web: 'static/stickers/shapes/red-circle.webp',
				url: '/stickers/shapes/red-circle.webp',
				width: 16,
				height: 16,
				kind: 'leaf'
			},
			'shadow.shape.red.circle': {
				artKey: 'shadow.shape.red.circle',
				batch: 'derived',
				source: 'derived',
				status: 'pending',
				master: null,
				web: 'static/stickers/derived/shadow.shape.red.circle.webp',
				url: '/stickers/derived/shadow.shape.red.circle.webp',
				width: 16,
				height: 16,
				derivedFrom: 'shape.red.circle',
				derivation: 'alpha silhouette',
				kind: 'leaf'
			}
		}
	};
	fs.mkdirSync(path.join(root, 'art/stickers'), { recursive: true });
	fs.writeFileSync(path.join(root, 'art/stickers/sources.json'), JSON.stringify(index));
	return { root, index };
}

test('planArtExport routes sticker/derived keys to PNG and untouched keys to legacy PDF', () => {
	const { index } = makeFixtureRoot();
	const registry = new Map([
		['shape.red.circle', describeArtKey('shape.red.circle')],
		['shadow.shape.red.circle', describeArtKey('shadow.shape.red.circle')],
		['fruit.apple', describeArtKey('fruit.apple')]
	]);
	const plan = planArtExport(registry, index);
	assert.equal(plan.get('shape.red.circle').source, 'sticker');
	assert.equal(plan.get('shadow.shape.red.circle').source, 'derived');
	assert.equal(plan.get('fruit.apple').source, 'legacy');
	assert.equal(plan.get('fruit.apple').entry, null);
	assert.equal(plan.get('shape.red.circle').descriptor.component, 'ShapeArt');
});

test('renderStickerPng cuts out masters and derives silhouettes', () => {
	const { root, index } = makeFixtureRoot();
	const leaf = renderStickerPng({ root, key: 'shape.red.circle', index, maxLeafSide: 512 });
	const decoded = decodePng(leaf.png);
	assert.ok(decoded.width > 0 && decoded.height > 0);
	// Corner pixel must be transparent after cut-out.
	assert.equal(decoded.data[3], 0);
	assert.equal(leaf.source, 'sticker');

	const derived = renderStickerPng({
		root,
		key: 'shadow.shape.red.circle',
		index,
		maxLeafSide: 512
	});
	const silhouette = decodePng(derived.png);
	assert.equal(derived.source, 'derived');
	assert.equal(silhouette.width, decoded.width);
	let opaque = 0;
	for (let i = 0; i < silhouette.data.length; i += 4) {
		if (silhouette.data[i + 3] > 0) {
			opaque += 1;
			assert.equal(silhouette.data[i], 0);
			assert.equal(silhouette.data[i + 1], 0);
			assert.equal(silhouette.data[i + 2], 0);
		}
	}
	assert.ok(opaque > 0);
});

test('writeStickerImageset writes a universal PNG imageset and manifest asset', () => {
	const { root, index } = makeFixtureRoot();
	const artRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-art-group-'));
	const key = 'shape.red.circle';
	const result = writeStickerImageset({ root, key, index, artRoot });
	const assetName = assetNameForKey(key);
	assert.equal(result.asset.assetName, assetName);
	assert.equal(result.asset.format, 'png');
	assert.equal(result.asset.source, 'sticker');
	assert.equal(result.asset.file, `Art/${assetName}.imageset/${assetName}.png`);
	const pngFile = path.join(artRoot, `${assetName}.imageset`, `${assetName}.png`);
	assert.ok(fs.existsSync(pngFile));
	const contents = JSON.parse(
		fs.readFileSync(path.join(artRoot, `${assetName}.imageset`, 'Contents.json'), 'utf8')
	);
	assert.equal(contents.images[0].filename, `${assetName}.png`);
	assert.equal(contents.properties, undefined);
	assert.deepEqual(contents, imagesetPngContents(`${assetName}.png`));
	// Legacy PDF asset names remain identical.
	assert.equal(assetNameForKey('shape.red.circle'), 'art_shape_red_circle');
	fs.rmSync(artRoot, { recursive: true, force: true });
});

test('real shared index renders sticker, derived, scaled and rotated keys', () => {
	const root = repoRoot();
	const index = loadStickerIndex(root);
	assert.ok(Object.keys(index.stickers).length >= 100);
	const leaf = renderStickerPng({ root, key: 'shape.red.circle', index });
	const leafPng = decodePng(leaf.png);
	assert.equal(leaf.source, 'sticker');
	assert.equal(leafPng.data[3], 0);
	const heart = renderStickerPng({ root, key: 'shape.red.heart', index });
	const heartPng = decodePng(heart.png);
	const silhouette = renderStickerPng({ root, key: 'shadow.shape.red.heart', index });
	const silhouettePng = decodePng(silhouette.png);
	assert.equal(silhouette.source, 'derived');
	assert.equal(silhouettePng.width, heartPng.width);
	assert.equal(silhouettePng.height, heartPng.height);

	const big = renderStickerPng({ root, key: 'opposite.size.apple.big', index });
	const mid = renderStickerPng({ root, key: 'opposite.size.apple.mid', index });
	const small = renderStickerPng({ root, key: 'opposite.size.apple.small', index });
	assert.equal(mid.width, big.width);
	assert.equal(mid.height, big.height);
	assert.equal(small.width, big.width);
	assert.equal(small.height, big.height);
	assert.notEqual(Buffer.compare(big.png, mid.png), 0);

	const scene = renderStickerPng({ root, key: 'weather.sunny', index });
	assert.equal(scene.source, 'sticker');
	assert.equal(decodePng(scene.png).width, 768);

	const arrows = ['up', 'down', 'side', 'left'].map(
		(way) => renderStickerPng({ root, key: `opposite.way.${way}`, index }).png
	);
	assert.equal(new Set(arrows.map((png) => png.toString('base64'))).size, 4);

	const jig22 = renderStickerPng({ root, key: 'jigsaw.sun.2x2.0-0', index });
	assert.equal(jig22.source, 'derived');
	const jig22Png = decodePng(jig22.png);
	assert.equal(jig22Png.width, 512);
	assert.equal(jig22Png.height, 512);
	assert.equal(jig22Png.data[3], 255);
	const jig56 = renderStickerPng({ root, key: 'jigsaw.sun.5x6.4-5', index });
	const jig56Png = decodePng(jig56.png);
	assert.equal(jig56Png.width, 171);
	assert.equal(jig56Png.height, 205);
});

test('buildArtManifest keeps keys/asset shape and marks mixed PNG+PDF v2 manifests', () => {
	const counts = { total: 2, jigsaw: 0, leaf: 2, native: 0, components: 2 };
	const manifest = buildArtManifest({
		counts,
		stickerCount: 1,
		legacyCount: 1,
		assets: {
			'fruit.apple': {
				assetName: 'art_fruit_apple',
				file: 'Art/art_fruit_apple.imageset/art_fruit_apple.pdf',
				format: 'pdf',
				source: 'legacy'
			},
			'shape.red.circle': {
				assetName: 'art_shape_red_circle',
				file: 'Art/art_shape_red_circle.imageset/art_shape_red_circle.png',
				format: 'png',
				source: 'sticker'
			}
		}
	});
	assert.equal(manifest.schemaVersion, 2);
	assert.equal(manifest.assetType, 'mixed');
	assert.equal(manifest.generatedBy, 'scripts/ios/art-export.mjs');
	assert.deepEqual(Object.keys(manifest.assets), ['fruit.apple', 'shape.red.circle']);
	assert.equal(manifest.assets['fruit.apple'].assetName, assetNameForKey('fruit.apple'));
	assert.ok(manifest.assets['fruit.apple'].file.endsWith('.pdf'));
	assert.ok(manifest.assets['shape.red.circle'].file.endsWith('.png'));
	assert.equal(manifest.assets['shape.red.circle'].format, 'png');
	assert.equal(manifest.assets['shape.red.circle'].source, 'sticker');

	const allPng = buildArtManifest({ counts, stickerCount: 2, legacyCount: 0, assets: {} });
	assert.equal(allPng.assetType, 'png');
	const allPdf = buildArtManifest({ counts, stickerCount: 0, legacyCount: 2, assets: {} });
	assert.equal(allPdf.assetType, 'pdf');
});
