import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from './game-specs.mjs';
import { buildManifest, writeManifest } from './content.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOCALES = ['it', 'ro', 'en', 'de'];
const KINDS = ['choice', 'sequence', 'sort', 'memory', 'jigsaw', 'spell', 'mixed'];
const AREAS = ['numbers', 'letters', 'logic', 'world', 'daily'];
const SCENE_LAYOUTS = [
	'fruitGroup',
	'numberRow',
	'numberCard',
	'shapeGroup',
	'pattern',
	'memoryGrid',
	'jigsaw',
	'itemRow',
	'itemColumn',
	'path',
	'clock',
	'scale',
	'placeValue',
	'coin',
	'word',
	'wordParts',
	'letterCard',
	'wordPair',
	'wordOrPicture',
	'letterRow',
	'image'
];
const FREE_GAME_IDS = [
	'count-fruit',
	'more-less',
	'letters',
	'opposites',
	'color-shapes',
	'memory',
	'pattern',
	'jigsaw',
	'seasons',
	'five-senses',
	'body-parts',
	'animal-homes',
	'feelings',
	'wash-hands',
	'share-keep'
];
const AREA_COUNTS = {
	numbers: 20,
	letters: 16,
	logic: 21,
	world: 28,
	daily: 15
};

function readMessages(locale) {
	return JSON.parse(fs.readFileSync(path.join(ROOT, 'messages', `${locale}.json`), 'utf8'));
}

test('manifest covers all 100 games and 15 free', () => {
	assert.equal(Object.keys(GAME_SPECS).length, 100);
	assert.equal(Object.values(GAME_SPECS).filter((g) => g.isFree).length, 15);
	const kinds = {};
	for (const [id, spec] of Object.entries(GAME_SPECS)) {
		assert.ok(spec.nameKey.endsWith('_name'), id);
		assert.ok(spec.descKey.endsWith('_desc'), id);
		assert.ok(KINDS.includes(spec.kind), id);
		kinds[spec.kind] = (kinds[spec.kind] ?? 0) + 1;
	}
	assert.deepEqual(kinds, {
		choice: 88,
		sequence: 4,
		sort: 3,
		memory: 1,
		jigsaw: 1,
		spell: 1,
		mixed: 2
	});
});

test('sentence-order is a choice itemRow with no scene art component', () => {
	const spec = GAME_SPECS['sentence-order'];
	assert.equal(spec.kind, 'choice');
	assert.equal(spec.sceneLayout, 'itemRow');
	assert.equal(spec.artComponent, null);
});

test('days-week and months are mixed itemRow games', () => {
	for (const id of ['days-week', 'months']) {
		const spec = GAME_SPECS[id];
		assert.equal(spec.kind, 'mixed', id);
		assert.equal(spec.sceneLayout, 'itemRow', id);
		assert.equal(spec.artComponent, null, id);
	}
});

test('every spec uses a known area and one of the 21 scene layouts', () => {
	assert.equal(new Set(SCENE_LAYOUTS).size, 21);
	for (const [id, spec] of Object.entries(GAME_SPECS)) {
		assert.ok(AREAS.includes(spec.area), `${id}: ${spec.area}`);
		assert.ok(SCENE_LAYOUTS.includes(spec.sceneLayout), `${id}: ${spec.sceneLayout}`);
	}
});

test('image scenes name a Svelte art component and other scenes do not', () => {
	for (const [id, spec] of Object.entries(GAME_SPECS)) {
		if (spec.sceneLayout === 'image') {
			assert.equal(typeof spec.artComponent, 'string', id);
			assert.match(spec.artComponent, /^[A-Z][A-Za-z0-9]*$/, id);
		} else {
			assert.equal(spec.artComponent, null, id);
		}
	}
});

test('every name and description key exists in all four locales', () => {
	const messages = Object.fromEntries(LOCALES.map((locale) => [locale, readMessages(locale)]));
	for (const [id, spec] of Object.entries(GAME_SPECS)) {
		for (const locale of LOCALES) {
			assert.ok(
				Object.hasOwn(messages[locale], spec.nameKey),
				`${id}: ${locale} is missing ${spec.nameKey}`
			);
			assert.ok(
				Object.hasOwn(messages[locale], spec.descKey),
				`${id}: ${locale} is missing ${spec.descKey}`
			);
		}
	}
});

test('the free set is exactly the 15 spec ids', () => {
	const free = Object.entries(GAME_SPECS)
		.filter(([, spec]) => spec.isFree)
		.map(([id]) => id)
		.sort();
	assert.deepEqual(free, [...FREE_GAME_IDS].sort());
});

test('game ids match the web play routes and areas match the spec counts', () => {
	const routeIds = fs
		.readdirSync(path.join(ROOT, 'src/routes/play'), { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => entry.name)
		.sort();
	assert.deepEqual(Object.keys(GAME_SPECS).sort(), routeIds);
	for (const [area, count] of Object.entries(AREA_COUNTS)) {
		assert.equal(
			Object.values(GAME_SPECS).filter((spec) => spec.area === area).length,
			count,
			area
		);
	}
});

test('generated manifest has schemaVersion 1 and 100 entries', () => {
	const manifest = buildManifest();
	assert.equal(manifest.schemaVersion, 1);
	assert.equal(Object.keys(manifest.games).length, 100);
	assert.deepEqual(manifest.games, GAME_SPECS);
});

test('writeManifest writes that manifest shape to disk', (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-manifest-'));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const file = path.join(dir, 'manifest.json');

	writeManifest(file);

	const written = JSON.parse(fs.readFileSync(file, 'utf8'));
	assert.deepEqual(written, buildManifest());
	assert.equal(Object.keys(written.games).length, 100);
});
