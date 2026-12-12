import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from '../game-specs.mjs';
import { buildNumbers, NUMBER_GAME_IDS } from './numbers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const LOCALES = ['it', 'ro', 'en', 'de'];

// Numbers A: the first half of the 21 number games.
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

// Numbers B: the second half, appended to the registry in this order.
const NUMBERS_B_IDS = [
	'adding',
	'subtract',
	'small-big',
	'half-share',
	'place-value',
	'double-number',
	'even-odd',
	'how-many-more',
	'make-ten',
	'money-coins'
];

const NUMBERS_IDS = [...NUMBERS_A_IDS, ...NUMBERS_B_IDS];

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
		payload.options.length >= 2 && payload.options.length <= 5,
		`${round.id}: expected 2 to 5 options, got ${payload.options.length}`
	);

	const ids = payload.options.map((option) => option.id);
	assert.equal(new Set(ids).size, ids.length, `${round.id}: option ids must be unique`);
	assert.equal(
		ids.filter((id) => id === payload.correctOptionID).length,
		1,
		`${round.id}: exactly one option must match '${payload.correctOptionID}'`
	);

	for (const option of payload.options) {
		assertNonEmpty(option.id, `${round.id}: option id`);
		assert.ok(
			(typeof option.label === 'string' && option.label.trim().length > 0) || option.art,
			`${round.id}: option '${option.id}' needs a label or art`
		);
	}
}

function assertSequenceRound(round) {
	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'sequence', `${round.id}: payload kind`);
	assert.equal(payload.mode, 'order', `${round.id}: sequence mode`);
	assert.ok(Array.isArray(payload.items), `${round.id}: sequence items`);
	assert.ok(payload.items.length > 0, `${round.id}: sequence items must not be empty`);

	const ids = payload.items.map((item) => item.id);
	assert.equal(new Set(ids).size, ids.length, `${round.id}: sequence item ids must be unique`);

	assert.equal(
		payload.correctOrder.length,
		ids.length,
		`${round.id}: correctOrder covers every item once`
	);
	assert.equal(
		new Set(payload.correctOrder).size,
		payload.correctOrder.length,
		`${round.id}: correctOrder has no duplicates`
	);
	assert.deepEqual(
		[...payload.correctOrder].sort(),
		[...ids].sort(),
		`${round.id}: correctOrder must contain every sequence item`
	);

	for (const item of payload.items) {
		assertNonEmpty(item.id, `${round.id}: sequence item id`);
		assert.ok(
			(typeof item.label === 'string' && item.label.trim().length > 0) || item.art,
			`${round.id}: sequence item '${item.id}' needs a label or art`
		);
	}
}

function assertGameStructure(game, messages) {
	const spec = GAME_SPECS[game.id];
	assert.ok(spec, `${game.id} is in the manifest`);
	assert.equal(game.area, 'numbers', `${game.id}: area`);
	assert.equal(game.kind, spec.kind, `${game.id}: kind`);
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

			assert.equal(
				round.scene.layout,
				spec.sceneLayout,
				`${round.id}: scene layout must come from the manifest`
			);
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

			if (game.kind === 'choice') {
				assertChoiceRound(round);
			} else if (game.kind === 'sequence') {
				assertSequenceRound(round);
			} else {
				assert.fail(`${game.id}: unsupported Numbers kind '${game.kind}'`);
			}
		}
	}
}

test('the Numbers registry covers all 21 manifest games', () => {
	const manifestNumbers = Object.entries(GAME_SPECS)
		.filter(([, spec]) => spec.area === 'numbers')
		.map(([id]) => id);

	assert.deepEqual(NUMBER_GAME_IDS, NUMBERS_IDS);
	assert.deepEqual([...NUMBER_GAME_IDS].sort(), manifestNumbers.sort());
});

for (const locale of LOCALES) {
	test(`Numbers A ${locale}: 11 games, 10 levels, 3 localized choice rounds`, () => {
		const messages = readMessages(locale);
		const games = buildNumbers(locale, NUMBERS_A_IDS);

		assert.deepEqual(
			games.map((game) => game.id),
			NUMBERS_A_IDS,
			`${locale}: game ids and order`
		);

		for (const game of games) {
			assert.equal(game.kind, 'choice', `${game.id}: Numbers A kind`);
			assertGameStructure(game, messages);
		}
	});
}

for (const locale of LOCALES) {
	test(`Numbers ${locale}: all 21 games, 10 levels, 3 manifest-driven rounds`, () => {
		const messages = readMessages(locale);
		const games = buildNumbers(locale);

		assert.deepEqual(
			games.map((game) => game.id),
			NUMBERS_IDS,
			`${locale}: game ids and order`
		);

		for (const game of games) {
			assertGameStructure(game, messages);
		}
	});
}

test('Numbers output is deterministic per locale', () => {
	for (const locale of LOCALES) {
		assert.equal(
			JSON.stringify(buildNumbers(locale)),
			JSON.stringify(buildNumbers(locale)),
			`${locale}: two builds must be identical`
		);
	}
});

test('count-fruit level 1 shows 1..3 apples with three number options', () => {
	const games = buildNumbers('en', ['count-fruit']);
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
		if (game.kind !== 'choice') continue;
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

test('small-big emits order sequences from fewest to most', () => {
	const [game] = buildNumbers('en', ['small-big']);
	assert.equal(game.kind, 'sequence');

	for (const level of game.levels) {
		for (const round of level.rounds) {
			assertSequenceRound(round);
			const { payload } = round.payload;
			assert.equal(payload.items.length, 3, `${round.id}: three piles`);

			const counts = new Map(
				payload.items.map((item) => [item.id, Number.parseInt(item.label, 10)])
			);
			const ordered = payload.correctOrder.map((id) => counts.get(id));
			assert.deepEqual(
				ordered,
				[...ordered].sort((left, right) => left - right),
				`${round.id}: correctOrder must run fewest to most`
			);
			assert.equal(new Set(ordered).size, 3, `${round.id}: counts must all differ`);

			// Each sequence item lines up with one scene pile (`pile-<n>-<fruit>`).
			for (const item of payload.items) {
				const pile = round.scene.items.filter((sceneItem) =>
					sceneItem.id.startsWith(`${item.id}-`)
				);
				assert.equal(pile.length, Number(item.label), `${round.id}: ${item.id} fruit count`);
			}
		}
	}
});

// Mirrors the web level tables in src/lib/double-number.ts and
// src/lib/make-ten.ts. Levels 9–10 ask for five options; the native contract
// must carry all five, not drop a distractor.
const EXPECTED_OPTION_COUNTS = {
	'double-number': [2, 2, 3, 3, 3, 4, 4, 4, 5, 5],
	'make-ten': [2, 2, 3, 3, 3, 4, 4, 4, 5, 5]
};

test('double-number and make-ten keep the web option counts, including five at levels 9-10', () => {
	for (const locale of LOCALES) {
		const games = new Map(
			buildNumbers(locale, Object.keys(EXPECTED_OPTION_COUNTS)).map((game) => [game.id, game])
		);

		for (const [id, expected] of Object.entries(EXPECTED_OPTION_COUNTS)) {
			const game = games.get(id);
			assert.ok(game, `${locale}: ${id} exists`);
			assert.equal(game.levels.length, expected.length, `${locale} ${id}: level count`);

			for (const [index, level] of game.levels.entries()) {
				for (const round of level.rounds) {
					assert.equal(
						round.payload.payload.options.length,
						expected[index],
						`${locale} ${round.id}: web option count`
					);
				}
			}
		}
	}
});

// The scene carries the data later native renderers need: coins, rods/cubes
// and the starting numbers for doubling / make-ten.
test('Numbers B scenes carry coin, place-value and number data', () => {
	const games = new Map(buildNumbers('en').map((game) => [game.id, game]));

	for (const level of games.get('money-coins').levels) {
		for (const round of level.rounds) {
			assert.equal(round.scene.items.length, 1, `${round.id}: one coin or value`);
			const [item] = round.scene.items;
			const coinScene = item.art?.key;
			if (coinScene) {
				assert.match(coinScene, /^coin\.(1|5|10)$/, `${round.id}: coin art key`);
				assert.ok(
					round.payload.payload.options.every((option) => /^n\d+$/.test(option.id)),
					`${round.id}: coin-to-value options are numbers`
				);
				assert.equal(
					`n${coinScene.split('.')[1]}`,
					round.payload.payload.correctOptionID,
					`${round.id}: the shown coin is the answer`
				);
			} else {
				assert.match(item.label ?? '', /^\d+$/, `${round.id}: value label`);
				assert.ok(
					round.payload.payload.options.every(
						(option) => /^coin-\d+$/.test(option.id) && option.art?.key
					),
					`${round.id}: value-to-coin options are coins`
				);
			}
		}
	}

	for (const level of games.get('place-value').levels) {
		for (const round of level.rounds) {
			const rods = round.scene.items.filter((item) => item.id.startsWith('tens-'));
			const cubes = round.scene.items.filter((item) => item.id.startsWith('ones-'));
			assert.ok(rods.length >= 1, `${round.id}: at least one tens rod`);
			assert.ok(cubes.length <= 9, `${round.id}: at most nine ones cubes`);
			assert.ok(
				rods.every((item) => item.label === '10'),
				`${round.id}: each rod is labelled 10`
			);
			assert.ok(
				cubes.every((item) => item.label === '1'),
				`${round.id}: each cube is labelled 1`
			);
		}
	}

	for (const id of ['double-number', 'make-ten']) {
		for (const level of games.get(id).levels) {
			for (const round of level.rounds) {
				const labels = round.scene.items.map((item) => item.label);
				assert.ok(
					labels.some((label) => /^\d+$/.test(label ?? '')),
					`${round.id}: scene shows the starting number`
				);
			}
		}
	}
});
