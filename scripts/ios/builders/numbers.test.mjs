import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from '../game-specs.mjs';
import { buildNumbers } from './numbers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const LOCALES = ['it', 'ro', 'en', 'de'];

// Numbers A: the first half of the 21 number games. The second half appends
// its own ids here and in the builder registry.
const NUMBERS_A_IDS = [
	'count-fruit',
	'more-less',
	'missing',
	'match-count',
	'next-number',
	'one-less',
	'one-more',
	'skip-count',
	'compare-numbers',
	'same-number',
	'num-before-after'
];

const EXPECTED_LAYOUTS = {
	'count-fruit': 'fruitGroup',
	'more-less': 'fruitGroup',
	missing: 'numberRow',
	'match-count': 'fruitGroup',
	'next-number': 'numberRow',
	'one-less': 'fruitGroup',
	'one-more': 'fruitGroup',
	'skip-count': 'numberRow',
	'compare-numbers': 'numberCard',
	'same-number': 'fruitGroup',
	'num-before-after': 'numberCard'
};

function readMessages(locale) {
	return JSON.parse(fs.readFileSync(path.join(ROOT, 'messages', `${locale}.json`), 'utf8'));
}

function assertNonEmpty(value, label) {
	assert.equal(typeof value, 'string', `${label} must be a string`);
	assert.ok(value.trim().length > 0, `${label} must not be empty`);
}

function assertChoiceRound(round) {
	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'choice', `${round.id}: payload kind`);
	assert.ok(Array.isArray(payload.options), `${round.id}: options array`);
	assert.ok(
		payload.options.length >= 2 && payload.options.length <= 4,
		`${round.id}: expected 2 to 4 options, got ${payload.options.length}`
	);

	const ids = payload.options.map((option) => option.id);
	assert.equal(new Set(ids).size, ids.length, `${round.id}: option ids must be unique`);
	assert.ok(
		ids.includes(payload.correctOptionID),
		`${round.id}: correct option '${payload.correctOptionID}' must be present`
	);

	for (const option of payload.options) {
		assertNonEmpty(option.id, `${round.id}: option id`);
		assert.ok(
			(typeof option.label === 'string' && option.label.trim().length > 0) || option.art,
			`${round.id}: option '${option.id}' needs a label or art`
		);
	}
}

for (const locale of LOCALES) {
	test(`Numbers A ${locale}: 11 games, 10 levels, 3 localized choice rounds`, () => {
		const messages = readMessages(locale);
		const games = buildNumbers(locale);

		assert.deepEqual(
			games.map((game) => game.id),
			NUMBERS_A_IDS,
			`${locale}: game ids and order`
		);

		for (const game of games) {
			const spec = GAME_SPECS[game.id];
			assert.ok(spec, `${game.id} is in the manifest`);
			assert.equal(game.area, 'numbers', `${game.id}: area`);
			assert.equal(game.kind, 'choice', `${game.id}: kind`);
			assert.equal(game.isFree, spec.isFree, `${game.id}: isFree`);
			assert.equal(game.title, messages[spec.nameKey], `${game.id}: localized title`);
			assert.equal(game.levels.length, 10, `${game.id}: level count`);

			const roundIDs = new Set();
			for (const [index, level] of game.levels.entries()) {
				assert.equal(level.level, index + 1, `${game.id}: level ${index + 1} number`);
				assert.equal(level.rounds.length, 3, `${game.id} level ${level.level}: round count`);

				for (const round of level.rounds) {
					assertNonEmpty(round.id, `${game.id}: round id`);
					assert.ok(!roundIDs.has(round.id), `${game.id}: duplicate round id '${round.id}'`);
					roundIDs.add(round.id);
					assertNonEmpty(round.prompt, `${round.id}: prompt`);
					assertNonEmpty(round.voiceKey, `${round.id}: voiceKey`);

					if (round.hint) {
						assertNonEmpty(round.hint.text, `${round.id}: hint text`);
						assertNonEmpty(round.hint.voiceKey, `${round.id}: hint voiceKey`);
					}

					assert.equal(round.scene.layout, EXPECTED_LAYOUTS[game.id], `${round.id}: scene layout`);
					assert.ok(Array.isArray(round.scene.items), `${round.id}: scene items`);
					const itemIDs = round.scene.items.map((item) => item.id);
					assert.equal(
						new Set(itemIDs).size,
						itemIDs.length,
						`${round.id}: scene item ids must be unique`
					);
					for (const item of round.scene.items) {
						assertNonEmpty(item.id, `${round.id}: scene item id`);
					}

					assertChoiceRound(round);
				}
			}
		}
	});
}

test('Numbers A output is deterministic per locale', () => {
	for (const locale of LOCALES) {
		assert.equal(
			JSON.stringify(buildNumbers(locale)),
			JSON.stringify(buildNumbers(locale)),
			`${locale}: two builds must be identical`
		);
	}
});

test('count-fruit level 1 shows 1..3 apples with three number options', () => {
	const games = buildNumbers('en');
	const countFruit = games.find((game) => game.id === 'count-fruit');
	assert.ok(countFruit, 'count-fruit exists');
	const level1 = countFruit.levels[0];

	assert.equal(level1.rounds.length, 3);

	for (const round of level1.rounds) {
		const apples = round.scene.items.filter((item) => item.art?.key === 'fruit.apple');
		const count = apples.length;
		assert.ok(count >= 1 && count <= 3, `${round.id}: count ${count} is in 1..3`);

		const { payload } = round.payload;
		assert.equal(payload.options.length, 3, `${round.id}: three number options`);
		assert.ok(
			payload.options.every((option) => /^\d+$/.test(option.label ?? '')),
			`${round.id}: every option has a numeric label`
		);
		assert.ok(
			payload.options.some((option) => option.label === String(count)),
			`${round.id}: the correct count is an option`
		);
	}
});

test('choice rounds keep the correct answer in a stable option shape', () => {
	const games = buildNumbers('en');
	for (const game of games) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				const { payload } = round.payload;
				assert.equal(payload.optionLayout, 'row', `${round.id}: option layout`);
				assert.ok(
					payload.options.some((option) => option.id === payload.correctOptionID),
					`${round.id}: correct answer present`
				);
			}
		}
	}
});
