import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { assetNameForKey, describeArtKey } from '../../src/lib/ios-art/registry.js';
import { artKeyForComponent, stickerForKey } from '../../src/lib/art/stickers.js';
import { loadStickerIndex, planArtExport } from './sticker-art.mjs';
import {
	buildArtRegistry,
	collectArtKeys,
	readPack,
	registryCounts,
	repoRoot
} from './art-registry.mjs';

test('the full four-locale pack resolves to 813 unique art keys', () => {
	const registry = buildArtRegistry();
	const counts = registryCounts(registry);

	assert.equal(counts.total, 813);
	assert.equal(counts.jigsaw, 379);
	assert.equal(counts.leaf, 434);
	assert.equal(counts.native, 7);
	assert.ok(registry.size === 813);
});

test('the four locale packs reference the same art keys', () => {
	const keysByLocale = ['it', 'ro', 'en', 'de'].map(
		(locale) => new Set(collectArtKeys(readPack(locale)).keys())
	);
	const [reference, ...others] = keysByLocale;
	for (const keys of others) {
		assert.deepEqual([...keys].sort(), [...reference].sort());
	}
});

test('an unknown art namespace fails loudly', () => {
	assert.throws(() => describeArtKey('mystery.thing'), /Unknown art key namespace/);
	assert.throws(() => describeArtKey(''), /non-empty string/);
});

test('a jigsaw slot outside its grid fails loudly', () => {
	assert.throws(() => describeArtKey('jigsaw.sun.2x2.2-0'), /outside its 2x2 grid/);
	assert.doesNotThrow(() => describeArtKey('jigsaw.sun.2x2.1-1'));
});

test('asset names are stable and unique across the registry', () => {
	const registry = buildArtRegistry();
	const names = [...registry.keys()].map(assetNameForKey);
	assert.equal(new Set(names).size, names.length);
	assert.equal(assetNameForKey('jigsaw.sun.2x2.0-1'), 'art_jigsaw_sun_2x2_0_1');
	assert.equal(assetNameForKey('scene.first-sound.apple'), 'art_scene_first_sound_apple');
});

test('every descriptor names an existing component or native art', () => {
	const registry = buildArtRegistry();
	for (const descriptor of registry.values()) {
		if (descriptor.kind === 'native') {
			assert.match(descriptor.native.svg, /^<svg /);
			assert.ok(descriptor.native.width > 0 && descriptor.native.height > 0);
		} else {
			assert.ok(descriptor.component);
			assert.ok(descriptor.props);
		}
	}
	assert.equal(fs.existsSync(path.join(repoRoot(), 'package.json')), true);
});

test('the web sticker resolver recognizes all 813 art keys and files exist', () => {
	const registry = buildArtRegistry();
	let withSticker = 0;
	const missing = [];
	for (const key of registry.keys()) {
		const sticker = stickerForKey(key);
		if (!sticker) {
			missing.push(key);
			continue;
		}
		withSticker += 1;
		assert.match(sticker.src, /^\/stickers\//, key);
		assert.ok(
			fs.existsSync(path.join(repoRoot(), 'static', sticker.src)),
			`missing web sticker for ${key}: ${sticker.src}`
		);
		assert.ok(sticker.width > 0 && sticker.height > 0, key);
	}
	assert.equal(withSticker, 518);
	assert.equal(missing.length, 295);
	assert.equal(missing.filter((key) => key.startsWith('jigsaw.')).length, 0);
	assert.equal(missing.filter((key) => key.startsWith('kind.')).length, 13);
	assert.throws(() => stickerForKey('mystery.thing'), /Unknown art key namespace/);
	assert.throws(() => stickerForKey(''), /non-empty string/);
});

test('jigsaw manifest covers exactly the 379 registry jigsaw keys with matching crops', () => {
	const registry = buildArtRegistry();
	const jigsawKeys = [...registry.keys()].filter((key) => key.startsWith('jigsaw.'));
	const index = loadStickerIndex(repoRoot());
	const manifestKeys = Object.keys(index.stickers).filter((key) => key.startsWith('jigsaw.'));
	assert.equal(jigsawKeys.length, 379);
	assert.deepEqual([...manifestKeys].sort(), [...jigsawKeys].sort());
	for (const key of jigsawKeys) {
		const descriptor = registry.get(key);
		const crop = index.stickers[key].crop;
		assert.ok(crop, key);
		assert.equal(crop.scene, descriptor.props.scene, key);
		assert.equal(crop.rows, descriptor.crop.rows, key);
		assert.equal(crop.cols, descriptor.crop.cols, key);
		assert.equal(crop.row, descriptor.crop.row, key);
		assert.equal(crop.col, descriptor.crop.col, key);
	}
	assert.deepEqual(Object.keys(index.scenes).sort(), ['boat', 'flower', 'house', 'sun', 'tree']);
});

test('the exporter routes generated stickers to PNG and keeps legacy keys on PDF', () => {
	const registry = buildArtRegistry();
	const index = loadStickerIndex(repoRoot());
	const plan = planArtExport(registry, index);
	let png = 0;
	let legacy = 0;
	for (const item of plan.values()) {
		if (item.source === 'legacy') legacy += 1;
		else png += 1;
	}
	assert.equal(plan.size, 813);
	assert.equal(png, 518);
	assert.equal(legacy, 295);
	assert.equal(png, Object.keys(index.stickers).length);
	assert.equal(png + legacy, 813);
	assert.equal(plan.get('shape.red.circle').source, 'sticker');
	assert.equal(plan.get('shadow.shape.red.heart').source, 'derived');
	assert.equal(plan.get('opposite.size.apple.mid').source, 'derived');
	assert.equal(plan.get('jigsaw.sun.2x2.0-0').source, 'derived');
});

test('wrapped component prop mapping matches registry descriptors', () => {
	const registry = buildArtRegistry();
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
	for (const descriptor of registry.values()) {
		if (descriptor.kind !== 'component' || descriptor.silhouette || descriptor.scale) continue;
		if (!wrapped.has(descriptor.component)) continue;
		const key = artKeyForComponent(descriptor.component, descriptor.props);
		assert.equal(
			key,
			descriptor.key,
			`${descriptor.component} ${JSON.stringify(descriptor.props)}`
		);
		checked += 1;
	}
	assert.ok(checked > 0);
});

test('the four opposite.way variants export distinct images', () => {
	// Regression guard: the harness used to reuse one mounted OppositeArt
	// instance, so its `turn` snapshot stayed empty and down/left/side came out
	// as the untransformed up arrow. Compare the committed exported images, not
	// just the registry props. Sticker-derived keys export PNG; legacy keys PDF.
	const artRoot = path.join(repoRoot(), 'ios/Lumi/Resources/Assets.xcassets/Art');
	const hashes = ['up', 'down', 'left', 'side'].map((way) => {
		const assetName = assetNameForKey(`opposite.way.${way}`);
		const dir = path.join(artRoot, `${assetName}.imageset`);
		const file = ['png', 'pdf']
			.map((ext) => path.join(dir, `${assetName}.${ext}`))
			.find((candidate) => fs.existsSync(candidate));
		assert.ok(file, `missing exported imageset for opposite.way.${way}`);
		return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
	});
	assert.equal(
		new Set(hashes).size,
		hashes.length,
		`opposite.way images are not distinct: ${hashes.join(', ')}`
	);
});
