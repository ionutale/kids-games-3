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
import { getSpellLevel } from '../../../src/lib/spell-word.ts';
import { getWordLengthLevel } from '../../../src/lib/word-length.ts';
import { getRealWordLevel } from '../../../src/lib/real-word.ts';
import { getWordOrPictureLevel } from '../../../src/lib/word-or-picture.ts';
import { getOppLevel } from '../../../src/lib/opposites.ts';
import { getSylLevel } from '../../../src/lib/syllable.ts';
import { getSentenceOrderLevel } from '../../../src/lib/sentence-order.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const LOCALES = ['it', 'ro', 'en', 'de'];

// `letters.mjs` registers the `.js` → `.ts` resolver hook before this dynamic
// import, so `read-word.ts` and its runtime `./feelings.js` import can load.
const { getReadLevel } = await import('../../../src/lib/read-word.ts');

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
		if (option.art) assertNonEmpty(option.art.key, `${round.id}: option '${option.id}' art key`);
	}
}

function letterCounts(values) {
	const counts = new Map();
	for (const value of values) {
		const key = value.toLowerCase();
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return counts;
}

function assertSpellRound(round) {
	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'spell', `${round.id}: payload kind`);
	assertNonEmpty(payload.word, `${round.id}: spell word`);
	assert.ok(
		Array.isArray(payload.letters) && payload.letters.length > 0,
		`${round.id}: spell letters`
	);
	assert.ok(Array.isArray(payload.tray) && payload.tray.length > 0, `${round.id}: spell tray`);

	for (const letter of payload.letters) assertNonEmpty(letter, `${round.id}: spell letter`);
	for (const letter of payload.tray) assertNonEmpty(letter, `${round.id}: spell tray letter`);

	assert.equal(
		payload.letters.join('').toLowerCase(),
		payload.word.toLowerCase(),
		`${round.id}: spell letters must spell '${payload.word}'`
	);

	const held = letterCounts(payload.tray);
	for (const [letter, needed] of letterCounts(payload.letters)) {
		assert.ok(
			(held.get(letter) ?? 0) >= needed,
			`${round.id}: tray is missing '${letter}' for '${payload.word}'`
		);
	}
}

/**
 * The web level tables decide how many rounds a level plays. `abc-order` is the
 * only Letters game with a variable count (3–5); every Letters B game is fixed
 * at three.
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
				assert.ok(
					(typeof item.label === 'string' && item.label.trim().length > 0) || item.art,
					`${round.id}: scene item '${item.id}' needs a label or art`
				);
				if (item.art) assertNonEmpty(item.art.key, `${round.id}: scene item '${item.id}' art key`);
			}

			if (spec.sceneLayout === 'image') {
				assertNonEmpty(round.scene.assetKey, `${round.id}: image scene assetKey`);
				assert.ok(round.scene.items.length > 0, `${round.id}: image scene needs a picture item`);
			}

			assert.equal(round.payload.kind, game.kind, `${round.id}: payload kind matches game kind`);
			if (game.kind === 'choice') assertChoiceRound(round);
			else if (game.kind === 'spell') assertSpellRound(round);
			else assert.fail(`${game.id}: unsupported Letters kind '${game.kind}'`);
		}
	}
}

test('the Letters registry covers all 16 games and clears the pending list', () => {
	const manifestLetters = Object.entries(GAME_SPECS)
		.filter(([, spec]) => spec.area === 'letters')
		.map(([id]) => id);

	assert.deepEqual(LETTER_GAME_IDS, LETTERS_IDS);
	assert.deepEqual(PENDING_LETTER_GAME_IDS, []);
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
		const games = buildLetters(locale, LETTERS_A_IDS);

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

for (const locale of LOCALES) {
	test(`Letters ${locale}: 16 games, 10 levels, web round counts`, () => {
		const messages = readMessages(locale);
		const games = buildLetters(locale);

		assert.deepEqual(
			games.map((game) => game.id),
			LETTERS_IDS,
			`${locale}: all 16 game ids and order`
		);

		const kinds = {};
		for (const game of games) kinds[game.kind] = (kinds[game.kind] ?? 0) + 1;
		assert.deepEqual(kinds, { choice: 15, spell: 1 }, `${locale}: 15 choice, 1 spell`);

		for (const game of games) assertGameStructure(game, messages);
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

test('letters and opposites are the only free Letters games', () => {
	for (const game of buildLetters('en')) {
		assert.equal(
			game.isFree,
			game.id === 'letters' || game.id === 'opposites',
			`${game.id}: free flag`
		);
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

test('read-word shows a word and the web number of picture options', () => {
	const [game] = buildLetters('en', ['read-word']);

	for (const level of game.levels) {
		const config = getReadLevel(level.level);
		assert.ok(config, `read-word has a level ${level.level} config`);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'word', `${round.id}: word scene`);
			assert.equal(round.scene.items.length, 1, `${round.id}: one word item`);
			assertNonEmpty(round.scene.items[0].label, `${round.id}: shown word`);

			const { payload } = round.payload;
			assert.equal(payload.options.length, config.optionCount, `${round.id}: web option count`);
			for (const option of payload.options) {
				assert.equal(option.label, null, `${round.id}: pictures carry no spoiling word`);
				assertNonEmpty(option.art?.key, `${round.id}: picture art key`);
				assertNonEmpty(option.accessibilityLabel, `${round.id}: picture accessibility label`);
			}
		}
	}
});

test('spell-word emits a spell payload with the picture and every web tray letter', () => {
	const [game] = buildLetters('en', ['spell-word']);

	for (const level of game.levels) {
		const config = getSpellLevel(level.level);
		assert.ok(config, `spell-word has a level ${level.level} config`);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'word', `${round.id}: word scene`);
			const picture = round.scene.items.find((item) => item.id === 'picture');
			assert.ok(picture, `${round.id}: picture item`);
			assertNonEmpty(picture.label, `${round.id}: picture label`);

			const { payload } = round.payload;
			assert.equal(payload.letters.length, [...payload.word].length, `${round.id}: letter count`);
			assert.ok(
				payload.tray.length >= payload.letters.length &&
					payload.tray.length <= payload.letters.length + config.decoys,
				`${round.id}: tray size`
			);
		}
	}
});

test('word-length renders a wordPair and the web word options', () => {
	const [game] = buildLetters('en', ['word-length']);

	for (const level of game.levels) {
		const config = getWordLengthLevel(level.level);
		assert.ok(config, `word-length has a level ${level.level} config`);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'wordPair', `${round.id}: word pair`);
			assert.equal(round.scene.items.length, 2, `${round.id}: two shown words`);
			for (const item of round.scene.items) assertNonEmpty(item.label, `${round.id}: word label`);

			const { payload } = round.payload;
			assert.equal(payload.options.length, 2, `${round.id}: two word options`);
			for (const option of payload.options)
				assertNonEmpty(option.label, `${round.id}: option word`);
		}
	}
});

test('real-word renders the word and two localized answer labels', () => {
	const [game] = buildLetters('en', ['real-word']);
	const messages = readMessages('en');

	for (const level of game.levels) {
		const config = getRealWordLevel(level.level);
		assert.ok(config, `real-word has a level ${level.level} config`);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'word', `${round.id}: word scene`);
			assertNonEmpty(round.scene.items[0].label, `${round.id}: shown word`);

			const { payload } = round.payload;
			assert.deepEqual(
				payload.options.map((option) => option.id).sort(),
				['nonsense', 'real'],
				`${round.id}: real and nonsense options`
			);
			const labels = payload.options.map((option) => option.label).sort();
			assert.deepEqual(
				labels,
				[messages.realword_nonsense, messages.realword_real].sort(),
				`${round.id}: localized labels`
			);
		}
	}
});

test('word-or-picture shows a word or a picture, never both', () => {
	const [game] = buildLetters('en', ['word-or-picture']);
	const messages = readMessages('en');
	const seenModes = new Set();

	for (const level of game.levels) {
		const config = getWordOrPictureLevel(level.level);
		assert.ok(config, `word-or-picture has a level ${level.level} config`);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'wordOrPicture', `${round.id}: word-or-picture scene`);
			const { payload } = round.payload;
			assert.equal(payload.options.length, config.optionCount, `${round.id}: web option count`);

			const prompt = round.scene.items.find((item) => item.id === 'prompt');
			assert.ok(prompt, `${round.id}: prompt item`);

			if (round.prompt === messages.wop_prompt_word) {
				seenModes.add('word-to-pic');
				assertNonEmpty(prompt.label, `${round.id}: word prompt label`);
				assert.equal(prompt.art, null, `${round.id}: word prompt has no art`);

				for (const option of payload.options) {
					assert.equal(option.label, null, `${round.id}: picture options carry no word`);
					assertNonEmpty(option.art?.key, `${round.id}: picture option art`);
					assertNonEmpty(option.accessibilityLabel, `${round.id}: picture option a11y label`);
				}
			} else {
				assert.equal(round.prompt, messages.wop_prompt_pic, `${round.id}: picture prompt`);
				seenModes.add('pic-to-word');
				assert.equal(prompt.label, null, `${round.id}: picture prompt carries no word`);
				assertNonEmpty(prompt.art?.key, `${round.id}: picture prompt art`);

				for (const option of payload.options) {
					assertNonEmpty(option.label, `${round.id}: word option label`);
					assert.equal(option.art, null, `${round.id}: word option has no art`);
					assertNonEmpty(option.accessibilityLabel, `${round.id}: word option a11y label`);
				}
			}
		}
	}

	assert.deepEqual([...seenModes].sort(), ['pic-to-word', 'word-to-pic'], 'both modes appear');
});

test('opposites is free and renders a wordPair of picture cards', () => {
	const [game] = buildLetters('en', ['opposites']);
	assert.equal(game.isFree, true, 'opposites is free');

	for (const level of game.levels) {
		const config = getOppLevel(level.level);
		assert.ok(config, `opposites has a level ${level.level} config`);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'wordPair', `${round.id}: word pair`);
			const prompt = round.scene.items.find((item) => item.id === 'prompt');
			assert.ok(prompt, `${round.id}: prompt card`);
			assertNonEmpty(prompt.art?.key, `${round.id}: prompt art key`);
			assertNonEmpty(prompt.label, `${round.id}: prompt label`);

			const { payload } = round.payload;
			assert.equal(payload.options.length, 3, `${round.id}: three picture options`);
			for (const option of payload.options) {
				assertNonEmpty(option.art?.key, `${round.id}: option art key`);
				assert.equal(option.label, null, `${round.id}: picture options carry no word`);
				assertNonEmpty(option.accessibilityLabel, `${round.id}: option accessibility label`);
			}
		}
	}
});

test('syllable renders wordParts and number options', () => {
	const [game] = buildLetters('en', ['syllable']);

	for (const level of game.levels) {
		const config = getSylLevel(level.level);
		assert.ok(config, `syllable has a level ${level.level} config`);
		const expectedOptions = Array.from(
			{ length: config.maxParts - config.minParts + 1 },
			(_, index) => `n${config.minParts + index}`
		);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'wordParts', `${round.id}: word parts`);
			const word = round.scene.items.find((item) => item.id === 'word');
			assertNonEmpty(word?.label, `${round.id}: shown word`);
			const chunks = round.scene.items.filter((item) => item.id.startsWith('chunk-'));
			assert.ok(chunks.length >= 1, `${round.id}: syllable chunks`);
			for (const chunk of chunks) assertNonEmpty(chunk.label, `${round.id}: chunk label`);

			const { payload } = round.payload;
			assert.deepEqual(
				payload.options.map((option) => option.id),
				expectedOptions,
				`${round.id}: web number options`
			);
			assert.equal(
				payload.correctOptionID,
				`n${chunks.length}`,
				`${round.id}: answer is the number of parts`
			);
		}
	}
});

test('sentence-order asks first/next/last over three choice cards', () => {
	const [game] = buildLetters('en', ['sentence-order']);
	const messages = readMessages('en');

	assert.equal(game.kind, 'choice', 'sentence-order is a choice game');

	for (const level of game.levels) {
		const config = getSentenceOrderLevel(level.level);
		assert.ok(config, `sentence-order has a level ${level.level} config`);

		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'itemRow', `${round.id}: item row scene`);
			assert.equal(round.scene.assetKey, null, `${round.id}: no composite scene asset`);
			assert.deepEqual(round.scene.items, [], `${round.id}: cards live on the options`);

			const { payload } = round.payload;
			assert.equal(round.payload.kind, 'choice', `${round.id}: choice payload`);
			assert.equal(payload.optionLayout, 'row', `${round.id}: row options`);
			assert.equal(payload.options.length, 3, `${round.id}: three picture cards`);
			assert.deepEqual(
				payload.options.map((option) => option.id),
				['card-0', 'card-1', 'card-2'],
				`${round.id}: display-order card ids`
			);

			const parsed = payload.options.map((option) => {
				assertNonEmpty(option.art?.key, `${round.id}: card art key`);
				assertNonEmpty(option.accessibilityLabel, `${round.id}: card accessibility label`);
				const match = /^sentence-order\.([a-z]+)\.([0-2])$/.exec(option.art.key);
				assert.ok(match, `${round.id}: card art key '${option.art.key}'`);
				return { id: option.id, story: match[1], step: Number(match[2]) };
			});

			const story = parsed[0].story;
			assert.ok(
				parsed.every((card) => card.story === story),
				`${round.id}: every card shows the same story`
			);
			assert.deepEqual(
				parsed.map((card) => card.step).sort(),
				[0, 1, 2],
				`${round.id}: every story step appears once`
			);

			const correct = parsed.find((card) => card.id === payload.correctOptionID);
			assert.ok(correct, `${round.id}: correct card is an option`);
			const asked = ['first', 'next', 'last'][correct.step];
			assert.equal(
				round.prompt,
				messages[`sentord_ask_${asked}`],
				`${round.id}: prompt asks for the card's story step`
			);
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
			LETTERS_IDS
		);
		assert.ok(pack.ui.values.level, `${locale}: level UI string`);
	}

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-letters-'));
	try {
		const file = writeLettersPack('en', path.join(dir, 'letters.en.json'));
		const written = JSON.parse(fs.readFileSync(file, 'utf8'));
		assert.equal(written.games.length, LETTERS_IDS.length);
		assert.equal(fs.existsSync(path.join(dir, 'content.en.json')), false);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
