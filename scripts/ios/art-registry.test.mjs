import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { assetNameForKey, describeArtKey } from '../../src/lib/ios-art/registry.js';
import {
	buildArtRegistry,
	collectArtKeys,
	readPack,
	registryCounts,
	repoRoot
} from './art-registry.mjs';

test('the full four-locale pack resolves to 819 unique art keys', () => {
	const registry = buildArtRegistry();
	const counts = registryCounts(registry);

	assert.equal(counts.total, 819);
	assert.equal(counts.jigsaw, 379);
	assert.equal(counts.leaf, 440);
	assert.equal(counts.native, 7);
	assert.ok(registry.size === 819);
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
	assert.equal(repoRoot().endsWith('kids-games-3'), true);
});

test('the four opposite.way variants export distinct images', () => {
	// Regression guard: the harness used to reuse one mounted OppositeArt
	// instance, so its `turn` snapshot stayed empty and down/left/side came out
	// as the untransformed up arrow. Compare the committed PDFs, not just the
	// registry props.
	const artRoot = path.join(repoRoot(), 'ios/Lumi/Resources/Assets.xcassets/Art');
	const hashes = ['up', 'down', 'left', 'side'].map((way) => {
		const assetName = assetNameForKey(`opposite.way.${way}`);
		const file = path.join(artRoot, `${assetName}.imageset`, `${assetName}.pdf`);
		return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
	});
	assert.equal(
		new Set(hashes).size,
		hashes.length,
		`opposite.way PDFs are not distinct: ${hashes.join(', ')}`
	);
});
