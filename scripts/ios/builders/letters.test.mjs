import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from '../game-specs.mjs';
import { buildLetters, LETTER_GAME_IDS, PENDING_LETTER_GAME_IDS } from './letters.mjs';
import {
	buildLettersPack,
	lettersContentPath,
	contentPath,
	writeLettersPack
} from '../content.mjs';
import { getAbcLevel } from '../../../src/lib/abc-order.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const LOCALES = ['it', 'ro', 'en', 'de'];

// Letters A: the first half of the 16 letter games, in registry order.
const LETTERS_A_IDS = [
	'letters',
	'first-sound',
	'last-sound',
	'blend-sounds',
	'letter-case',
	'abc-order',
	'before-after',
	'rhyme'
];

// Letters B: the remaining 8 games, appended by the second dispatch.
const LETTERS_B_IDS = [
	'read-word',
	'spell-word',
	'word-length',
	'real-word',
	'word-or-picture',
	'opposites',
	'syllable',
	'sentence-order'
];

const LETTERS_IDS = [...LETTERS_A_IDS, ...LETTERS_B_IDS];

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

/**
 * The web level tables decide how many rounds a level plays. Every Letters A
 * game is fixed at three except `abc-order`, whose page plays 3–5 rounds as the
 * level grows. Native content must keep every round the web page would play.
 */
function expectedRoundCount(id, level) {
	if (id === 'abc-order') {
		const config = getAbcLevel(level);
		assert.ok(config, `abc-order has a level ${level} config`);
		return config.rounds;
	}
	return 3;
}

function assertGameStructure(game, messages) {
	const spec = GAME_SPECS[game.id];
	assert.ok(spec, `${game.id} is in the manifest`);
	assert.equal(game.area, 'letters', `${game.id}: area`);
	assert.equal(game.kind, spec.kind, `${game.id}: kind`);
	assert.equal(game.isFree, spec.isFree, `${game.id}: isFree`);
	assert.equal(game.title, messages[spec.nameKey], `${game.id}: localized title`);
	assert.equal(game.levels.length, 10, `${game.id}: level count`);

	const roundIDs = new Set();
	for (const [index, level] of game.levels.entries()) {
		assert.equal(level.level, index + 1, `${game.id}: level ${index + 1} number`);
		assert.equal(
			level.rounds.length,
			expectedRoundCount(game.id, level.level),
			`${game.id} level ${level.level}: round count`
		);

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

			if (spec.sceneLayout === 'image') {
				assertNonEmpty(round.scene.assetKey, `${round.id}: image scene assetKey`);
				assert.ok(round.scene.items.length > 0, `${round.id}: image scene needs a labelled item`);
				for (const item of round.scene.items) {
					assertNonEmpty(item.label, `${round.id}: image item label`);
				}
			}

			assert.equal(game.kind, 'choice', `${game.id}: Letters A kind`);
			assertChoiceRound(round);
		}
	}
}

test('the Letters registry covers Letters A and reserves Letters B', () => {
	const manifestLetters = Object.entries(GAME_SPECS)
		.filter(([, spec]) => spec.area === 'letters')
		.map(([id]) => id);

	assert.deepEqual(LETTER_GAME_IDS, LETTERS_A_IDS);
	assert.deepEqual(PENDING_LETTER_GAME_IDS, LETTERS_B_IDS);
	assert.deepEqual([...LETTER_GAME_IDS, ...PENDING_LETTER_GAME_IDS], LETTERS_IDS);
	assert.deepEqual([...LETTERS_IDS].sort(), manifestLetters.sort());
});

test('an unsupported scene layout fails loudly', () => {
	const spec = GAME_SPECS.letters;
	const original = spec.sceneLayout;
	spec.sceneLayout = 'clock';
	try {
		assert.throws(
			() => buildLetters('en', ['letters']),
			/Letters supports/,
			'unknown layout must throw'
		);
	} finally {
		spec.sceneLayout = original;
	}
});

for (const locale of LOCALES) {
	test(`Letters A ${locale}: 8 games, 10 levels, localized choice rounds`, () => {
		const messages = readMessages(locale);
		const games = buildLetters(locale);

		assert.deepEqual(
			games.map((game) => game.id),
			LETTERS_A_IDS,
			`${locale}: game ids and order`
		);

		for (const game of games) {
			assert.equal(game.kind, 'choice', `${game.id}: Letters A kind`);
			assertGameStructure(game, messages);
		}
	});
}

test('Letters output is deterministic per locale', () => {
	for (const locale of LOCALES) {
		assert.equal(
			JSON.stringify(buildLetters(locale)),
			JSON.stringify(buildLetters(locale)),
			`${locale}: two builds must be identical`
		);
	}
});

test('letters is the only free Letters A game', () => {
	const games = buildLetters('en');
	for (const game of games) {
		assert.equal(game.isFree, game.id === 'letters', `${game.id}: free flag`);
		assert.equal(game.isFree, GAME_SPECS[game.id].isFree, `${game.id}: manifest free flag`);
	}
});

test('letters level 1 shows a fruit and three letter options', () => {
	const [game] = buildLetters('en', ['letters']);
	const level1 = game.levels[0];

	assert.equal(level1.rounds.length, 3);
	for (const round of level1.rounds) {
		assert.equal(round.scene.layout, 'fruitGroup');

		const fruit = round.scene.items.find((item) => item.art?.key?.startsWith('fruit.'));
		assert.ok(fruit, `${round.id}: fruit art in the scene`);
		assertNonEmpty(fruit.label, `${round.id}: fruit label`);

		const { payload } = round.payload;
		assert.equal(payload.options.length, 3, `${round.id}: three letter options`);
		assert.ok(
			payload.options.every((option) => /^[A-Za-z]$/.test(option.label ?? '')),
			`${round.id}: every option is one letter`
		);
	}
});

test('abc-order renders a letterRow and keeps every web round', () => {
	const [game] = buildLetters('en', ['abc-order']);

	for (const level of game.levels) {
		assert.equal(
			level.rounds.length,
			getAbcLevel(level.level).rounds,
			`${game.id} level ${level.level}: web round count`
		);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'letterRow', `${round.id}: letter row`);

			const labels = round.scene.items.map((item) => item.label);
			assert.ok(labels.includes('?'), `${round.id}: one blank slot`);
			assert.ok(
				labels.filter((label) => label !== '?').every((label) => /^[A-Za-z]$/.test(label)),
				`${round.id}: shown items are letters`
			);
			assert.ok(
				round.payload.payload.options.some(
					(option) => option.id === round.payload.payload.correctOptionID
				),
				`${round.id}: the next letter is an option`
			);
		}
	}
});

test('before-after places the blank before or after the shown letter', () => {
	const [game] = buildLetters('en', ['before-after']);

	for (const level of game.levels) {
		for (const round of level.rounds) {
			const labels = round.scene.items.map((item) => item.label);
			assert.equal(round.scene.layout, 'letterRow', `${round.id}: letter row`);
			const blank = labels.indexOf('?');
			const letter = labels.findIndex((label) => label !== '?');
			assert.ok(blank !== -1 && letter !== -1, `${round.id}: blank and letter`);
			assert.equal(labels.length, 2, `${round.id}: one blank, one letter`);
			assert.notEqual(blank, letter, `${round.id}: blank and letter differ`);
		}
	}
});

test('blend-sounds renders onset + rime and word choices', () => {
	const [game] = buildLetters('en', ['blend-sounds']);

	for (const level of game.levels) {
		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'wordParts', `${round.id}: word parts`);
			const labels = round.scene.items.map((item) => item.label);
			assert.ok(labels.includes('+'), `${round.id}: plus sign`);
			assert.equal(
				labels.filter((label) => label !== '+').length,
				2,
				`${round.id}: onset and rime chips`
			);
			for (const option of round.payload.payload.options) {
				assertNonEmpty(option.label, `${round.id}: option word`);
			}
		}
	}
});

test('letters keeps all three web option buttons in every round', () => {
	const [game] = buildLetters('en', ['letters']);
	for (const level of game.levels) {
		for (const round of level.rounds) {
			assert.equal(round.payload.payload.options.length, 3, `${round.id}: three options`);
			for (const option of round.payload.payload.options) {
				assert.ok(/^[A-Za-z]$/.test(option.label ?? ''), `${round.id}: letter option`);
			}
		}
	}
});

test('rhyme renders a wordPair prompt and word choices', () => {
	const [game] = buildLetters('en', ['rhyme']);

	for (const level of game.levels) {
		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'wordPair', `${round.id}: word pair`);
			const labels = round.scene.items.map((item) => item.label);
			assert.ok(labels.includes('?'), `${round.id}: answer blank`);
			assertNonEmpty(labels[0], `${round.id}: prompt word`);

			for (const option of round.payload.payload.options) {
				assertNonEmpty(option.label, `${round.id}: option word`);
			}
		}
	}
});

test('first-sound and last-sound use a non-empty image asset key', () => {
	const games = buildLetters('en', ['first-sound', 'last-sound']);
	for (const game of games) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				assert.equal(round.scene.layout, 'image', `${round.id}: image scene`);
				assertNonEmpty(round.scene.assetKey, `${round.id}: asset key`);
				assert.equal(round.scene.items.length, 1, `${round.id}: one picture item`);
				assertNonEmpty(round.scene.items[0].label, `${round.id}: picture label`);
			}
		}
	}
});

test('the letters partial pack is separate from the numbers packs', () => {
	assert.match(lettersContentPath('en'), /letters\.en\.json$/);
	assert.match(contentPath('en'), /content\.en\.json$/);
	assert.notEqual(lettersContentPath('en'), contentPath('en'));

	for (const locale of LOCALES) {
		const pack = buildLettersPack(locale);
		assert.equal(pack.schemaVersion, 1);
		assert.equal(pack.locale, locale);
		assert.deepEqual(
			pack.games.map((game) => game.id),
			LETTERS_A_IDS
		);
		assert.ok(pack.ui.values.level, `${locale}: level UI string`);
	}

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-letters-'));
	try {
		const file = writeLettersPack('en', path.join(dir, 'letters.en.json'));
		const written = JSON.parse(fs.readFileSync(file, 'utf8'));
		assert.equal(written.games.length, LETTERS_A_IDS.length);
		assert.equal(fs.existsSync(path.join(dir, 'content.en.json')), false);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
