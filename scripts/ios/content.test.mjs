import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { GAME_SPECS } from './game-specs.mjs';
import {
	FEEDBACK_VOICE_KEYS,
	UI_MESSAGE_KEYS,
	buildFullContentPack,
	buildUIValues,
	buildVoiceEntries,
	buildVoiceManifest,
	writeFullContentPack,
	writeVoiceManifest
} from './content.mjs';

const PACK = buildFullContentPack('en');

function roundCount(game) {
	return game.levels.reduce((sum, level) => sum + level.rounds.length, 0);
}

test('full pack has all 101 games in manifest order', () => {
	assert.equal(PACK.schemaVersion, 1);
	assert.equal(PACK.locale, 'en');
	assert.equal(PACK.games.length, 101);
	assert.deepEqual(
		PACK.games.map((game) => game.id),
		Object.keys(GAME_SPECS)
	);

	const areas = {};
	for (const game of PACK.games) areas[game.area] = (areas[game.area] ?? 0) + 1;
	assert.deepEqual(areas, { numbers: 21, letters: 16, logic: 21, world: 28, daily: 15 });
});

test('full pack carries the web round counts and 2,959 rounds', () => {
	const counts = Object.fromEntries(PACK.games.map((game) => [game.id, roundCount(game)]));
	const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

	assert.equal(total, 2959);
	assert.equal(counts['abc-order'], 39);
	assert.equal(counts.memory, 10);
	assert.equal(counts['wash-hands'], 10);
	assert.equal(counts['brush-teeth'], 10);
	assert.equal(counts.bath, 10);
	for (const [id, count] of Object.entries(counts)) {
		if (!['abc-order', 'memory', 'wash-hands', 'brush-teeth', 'bath'].includes(id)) {
			assert.equal(count, 30, `${id}: 10 levels x 3 rounds`);
		}
	}

	assert.equal(PACK.games.filter((game) => game.isFree).length, 15);
});

test('ui values carry every shell string, with placeholders intact', () => {
	const values = buildUIValues('en');
	assert.deepEqual(Object.keys(values), [...UI_MESSAGE_KEYS]);
	assert.equal(PACK.ui.values.level, 'Level {n}');
	assert.equal(PACK.ui.values.lockedDetail, 'Finish level {n} first.');
	assert.deepEqual(PACK.ui.values, values);

	for (const key of UI_MESSAGE_KEYS) {
		assert.equal(typeof values[key], 'string', key);
		assert.ok(values[key].trim().length > 0, key);
	}
});

test('voice entries cover every game title, prompt, hint and feedback phrase', () => {
	const entries = buildVoiceEntries('en', PACK);
	const byKey = new Map(entries.map((entry) => [entry.key, entry]));
	assert.equal(byKey.size, entries.length, 'voice keys are unique');

	for (const game of PACK.games) {
		const title = byKey.get(`game.${game.id}.title`);
		const description = byKey.get(`game.${game.id}.description`);
		assert.equal(title?.text, game.title, `${game.id}: title`);
		assert.ok(description?.text?.trim().length > 0, `${game.id}: description`);
		assert.equal(title?.locale, 'en');
		assert.equal(description?.locale, 'en');

		for (const level of game.levels) {
			for (const round of level.rounds) {
				const prompt = byKey.get(round.voiceKey);
				assert.equal(prompt?.text, round.prompt, `${round.id}: prompt voice`);
				if (round.hint?.voiceKey) {
					const hint = byKey.get(round.hint.voiceKey);
					assert.equal(hint?.text, round.hint.text, `${round.id}: hint voice`);
				}
			}
		}
	}

	for (const key of FEEDBACK_VOICE_KEYS) {
		assert.ok(byKey.has(`ui.${key}`), `feedback ${key}`);
	}

	const manifest = buildVoiceManifest([PACK]);
	assert.equal(manifest.schemaVersion, 1);
	assert.deepEqual(manifest.entries, entries);
});

test('writers emit the full pack and voice manifest', (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-content-'));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

	const contentFile = writeFullContentPack('en', path.join(dir, 'content.en.json'));
	const written = JSON.parse(fs.readFileSync(contentFile, 'utf8'));
	assert.deepEqual(written, PACK);

	const voiceFile = writeVoiceManifest(path.join(dir, 'voice.json'), [PACK]);
	const voice = JSON.parse(fs.readFileSync(voiceFile, 'utf8'));
	assert.deepEqual(voice, buildVoiceManifest([PACK]));
});
