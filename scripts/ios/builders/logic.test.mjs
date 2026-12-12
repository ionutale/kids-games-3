import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from '../game-specs.mjs';
import { buildLogic, LOGIC_GAME_IDS, PENDING_LOGIC_GAME_IDS } from './logic.mjs';
import {
	buildLogicPack,
	contentPath,
	lettersContentPath,
	logicContentPath,
	writeLogicPack
} from '../content.mjs';

import { SHAPE_ROUNDS_PER_LEVEL, getShapeLevel } from '../../../src/lib/color-shapes.ts';
import { MEMORY_LEVELS, getMemoryLevel } from '../../../src/lib/memory.ts';
import { PATTERN_ROUNDS, getPatternLevel } from '../../../src/lib/pattern.ts';
import { SIDES_ROUNDS } from '../../../src/lib/sides.ts';
import { SHAPE_PATTERN_ROUNDS, getShapePatternLevel } from '../../../src/lib/shape-pattern.ts';

// These three web modules have runtime `./feelings.js` imports; `logic.mjs`
// registers the `.js` → `.ts` resolver hook while it loads, so import them after.
const { ODD_ROUNDS } = await import('../../../src/lib/odd-one.ts');
const { SAME_ROUNDS } = await import('../../../src/lib/same-pair.ts');
const { SHADOW_ROUNDS, getShadowLevel } = await import('../../../src/lib/shadow-match.ts');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const LOCALES = ['it', 'ro', 'en', 'de'];

// Logic A: the first half of the 21 logic games, in manifest/registry order.
const LOGIC_A_IDS = [
	'color-shapes',
	'memory',
	'odd-one',
	'pattern',
	'sides',
	'shape-pattern',
	'same-pair',
	'shadow-match'
];

// Logic B: the remaining 13 logic games, appended by the second dispatch.
const LOGIC_B_IDS = [
	'jigsaw',
	'position',
	'complete-set',
	'above-below',
	'left-right',
	'sort-color',
	'sort-kind',
	'follow-path',
	'in-on-under',
	'front-behind',
	'near-far',
	'inside-outside',
	'up-down'
];

// The web round count per game. Memory deals one board per level, not three rounds.
const WEB_ROUND_COUNTS = {
	'color-shapes': SHAPE_ROUNDS_PER_LEVEL,
	memory: 1,
	'odd-one': ODD_ROUNDS,
	pattern: PATTERN_ROUNDS,
	sides: SIDES_ROUNDS,
	'shape-pattern': SHAPE_PATTERN_ROUNDS,
	'same-pair': SAME_ROUNDS,
	'shadow-match': SHADOW_ROUNDS
};

// The manifest layouts Logic A is allowed to render.
const LOGIC_A_SCENE_LAYOUTS = ['itemRow', 'memoryGrid', 'pattern', 'shapeGroup'];

function readMessages(locale) {
	return JSON.parse(fs.readFileSync(path.join(ROOT, 'messages', `${locale}.json`), 'utf8'));
}

function assertNonEmpty(value, label) {
	assert.equal(typeof value, 'string', `${label} must be a string`);
	assert.ok(value.trim().length > 0, `${label} must not be empty`);
}

function assertOption(option, roundID) {
	assertNonEmpty(option.id, `${roundID}: option id`);
	assert.ok(
		(typeof option.label === 'string' && option.label.trim().length > 0) || option.art,
		`${roundID}: option '${option.id}' needs a label or art`
	);
	if (option.art) assertNonEmpty(option.art.key, `${roundID}: option '${option.id}' art key`);
}

function assertChoiceRound(round) {
	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'choice', `${round.id}: payload kind`);

	const ids = payload.options.map((option) => option.id);
	assert.ok(
		payload.options.length >= 2 && payload.options.length <= 5,
		`${round.id}: expected 2 to 5 options, got ${payload.options.length}`
	);
	assert.equal(new Set(ids).size, ids.length, `${round.id}: option ids must be unique`);
	assert.equal(
		ids.filter((id) => id === payload.correctOptionID).length,
		1,
		`${round.id}: exactly one option must match '${payload.correctOptionID}'`
	);
	for (const option of payload.options) assertOption(option, round.id);
}

function assertMemoryRound(round, level) {
	const config = getMemoryLevel(level);
	assert.ok(config, `memory has a level ${level} config`);

	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'memory', `${round.id}: payload kind`);
	assert.equal(round.scene.layout, 'memoryGrid', `${round.id}: memory grid scene`);
	assert.equal(config.faces.length, payload.pairs, `${round.id}: web pair count`);
	assert.equal(payload.cards.length, payload.pairs * 2, `${round.id}: two cards per pair`);
	assert.equal(
		payload.columns,
		payload.cards.length <= 4 ? 2 : payload.cards.length <= 6 ? 3 : 4,
		`${round.id}: web column count`
	);

	const cardIDs = payload.cards.map((card) => card.id);
	assert.equal(new Set(cardIDs).size, cardIDs.length, `${round.id}: card ids must be unique`);

	const pairCounts = new Map();
	for (const card of payload.cards) {
		assertNonEmpty(card.id, `${round.id}: card id`);
		assertNonEmpty(card.pairID, `${round.id}: card pairID`);
		pairCounts.set(card.pairID, (pairCounts.get(card.pairID) ?? 0) + 1);
		assert.ok(card.label || card.art, `${round.id}: card '${card.id}' needs a label or art`);
		if (card.art) assertNonEmpty(card.art.key, `${round.id}: card '${card.id}' art key`);
	}

	assert.equal(pairCounts.size, payload.pairs, `${round.id}: distinct pair ids`);
	for (const [pairID, count] of pairCounts) {
		assert.equal(count, 2, `${round.id}: pair '${pairID}' must have exactly two cards`);
	}
}

function assertImageScene(round) {
	if (round.scene.layout !== 'image') return;
	assertNonEmpty(round.scene.assetKey, `${round.id}: image scene assetKey`);
	assert.ok(round.scene.items.length > 0, `${round.id}: image scene needs items`);
}

function assertGameStructure(game, messages) {
	const spec = GAME_SPECS[game.id];
	assert.ok(spec, `${game.id} is in the manifest`);
	assert.equal(game.area, 'logic', `${game.id}: area`);
	assert.equal(game.kind, spec.kind, `${game.id}: kind`);
	assert.equal(game.isFree, spec.isFree, `${game.id}: isFree`);
	assert.equal(game.title, messages[spec.nameKey], `${game.id}: localized title`);
	assert.equal(game.levels.length, 10, `${game.id}: level count`);
	assert.ok(
		LOGIC_A_SCENE_LAYOUTS.includes(spec.sceneLayout),
		`${game.id}: unexpected Logic A layout '${spec.sceneLayout}'`
	);

	const roundIDs = new Set();
	for (const [index, level] of game.levels.entries()) {
		assert.equal(level.level, index + 1, `${game.id}: level ${index + 1} number`);
		assert.equal(
			level.rounds.length,
			WEB_ROUND_COUNTS[game.id],
			`${game.id} level ${level.level}: web round count`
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
			assertImageScene(round);

			assert.equal(round.payload.kind, game.kind, `${round.id}: payload kind matches game kind`);
			if (game.kind === 'choice') assertChoiceRound(round);
			else if (game.kind === 'memory') assertMemoryRound(round, level.level);
			else assert.fail(`${game.id}: unsupported Logic A kind '${game.kind}'`);
		}
	}
}

test('the Logic A registry covers 8 games and leaves the 13 Logic B ids pending', () => {
	const manifestLogic = Object.entries(GAME_SPECS)
		.filter(([, spec]) => spec.area === 'logic')
		.map(([id]) => id);

	assert.deepEqual(LOGIC_GAME_IDS, LOGIC_A_IDS);
	assert.deepEqual(PENDING_LOGIC_GAME_IDS, LOGIC_B_IDS);
	assert.deepEqual([...LOGIC_GAME_IDS, ...PENDING_LOGIC_GAME_IDS], manifestLogic);
	assert.deepEqual([...LOGIC_A_IDS, ...LOGIC_B_IDS], manifestLogic);
});

test('an unsupported scene layout fails loudly', () => {
	const spec = GAME_SPECS['color-shapes'];
	const original = spec.sceneLayout;
	spec.sceneLayout = 'clock';
	try {
		assert.throws(
			() => buildLogic('en', ['color-shapes']),
			/Logic supports/,
			'unknown layout must throw'
		);
	} finally {
		spec.sceneLayout = original;
	}
});

for (const locale of LOCALES) {
	test(`Logic A ${locale}: 8 games, 10 levels, web round counts`, () => {
		const messages = readMessages(locale);
		const games = buildLogic(locale);

		assert.deepEqual(
			games.map((game) => game.id),
			LOGIC_A_IDS,
			`${locale}: game ids and order`
		);

		const kinds = {};
		for (const game of games) kinds[game.kind] = (kinds[game.kind] ?? 0) + 1;
		assert.deepEqual(kinds, { choice: 7, memory: 1 }, `${locale}: 7 choice, 1 memory`);

		for (const game of games) assertGameStructure(game, messages);
	});
}

test('Logic A output is deterministic per locale', () => {
	for (const locale of LOCALES) {
		assert.equal(
			JSON.stringify(buildLogic(locale)),
			JSON.stringify(buildLogic(locale)),
			`${locale}: two builds must be identical`
		);
	}
});

test('color-shapes, memory and pattern are the only free Logic A games', () => {
	const free = new Set(['color-shapes', 'memory', 'pattern']);
	for (const game of buildLogic('en')) {
		assert.equal(game.isFree, free.has(game.id), `${game.id}: free flag`);
		assert.equal(game.isFree, GAME_SPECS[game.id].isFree, `${game.id}: manifest free flag`);
	}
});

test('Logic A uses only the manifest layouts and any image scene carries an asset key', () => {
	const layouts = new Set();
	for (const game of buildLogic('en')) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				layouts.add(round.scene.layout);
				assertImageScene(round);
			}
		}
	}
	// The Task 4 manifest maps Logic A to these four native layouts; no Logic A
	// game is an `image` scene, so the asset-key branch stays unexercised for now.
	assert.deepEqual([...layouts].sort(), LOGIC_A_SCENE_LAYOUTS);
});

test('color-shapes level 1 shows three colored circles, one per option', () => {
	const [game] = buildLogic('en', ['color-shapes']);
	const config = getShapeLevel(1);
	assert.deepEqual(config.colors, ['red', 'blue', 'yellow']);
	assert.deepEqual(config.shapes, ['circle']);
	assert.equal(config.fullPrompt, false);

	const messages = readMessages('en');
	const level1 = game.levels[0];
	assert.equal(level1.rounds.length, SHAPE_ROUNDS_PER_LEVEL);

	for (const round of level1.rounds) {
		assert.equal(round.scene.layout, 'shapeGroup', `${round.id}: shape group`);
		const { payload } = round.payload;
		assert.equal(payload.options.length, 3, `${round.id}: three figures`);

		const prompts = [];
		for (const option of payload.options) {
			const match = /^shape\.(red|blue|yellow)\.(circle)$/.exec(option.art?.key ?? '');
			assert.ok(match, `${round.id}: level 1 option '${option.id}' art '${option.art?.key}'`);
			prompts.push(match[1]);
			assert.equal(option.label, null, `${round.id}: figures carry no visible caption`);
			assertNonEmpty(option.accessibilityLabel, `${round.id}: figure phrase label`);
		}
		assert.deepEqual(
			prompts.sort(),
			['blue', 'red', 'yellow'],
			`${round.id}: every level 1 color appears once`
		);

		assert.deepEqual(round.scene.items, [], `${round.id}: figures live only on the options`);
		assert.ok(
			payload.options.every((option) => option.art?.key?.startsWith('shape.')),
			`${round.id}: every option carries the answer art`
		);

		const correct = payload.options.find((option) => option.id === payload.correctOptionID);
		assert.ok(correct, `${round.id}: correct figure is an option`);
		const color = correct.art.key.split('.')[1];
		assert.equal(
			round.prompt,
			messages.shapes_prompt_color.replace('{phrase}', messages[`color_${color}_solo`]),
			`${round.id}: color-only prompt`
		);
		assert.equal(round.hint?.text, messages.shapes_hint_look, `${round.id}: hint`);
	}
});

test('memory level 1 deals one board of two complete pairs', () => {
	const [game] = buildLogic('en', ['memory']);
	assert.equal(game.kind, 'memory');
	assert.equal(game.levels.length, 10);
	assert.equal(game.levels[0].rounds.length, 1, 'memory plays one board per level');

	const messages = readMessages('en');
	const round = game.levels[0].rounds[0];
	assert.equal(round.id, 'memory-1-1');
	assert.equal(round.prompt, messages.memory_prompt);
	assert.equal(round.hint?.text, messages.memory_hint);

	const { payload } = round.payload;
	assert.equal(payload.pairs, MEMORY_LEVELS[0].faces.length);
	assert.equal(payload.pairs, 2);
	assert.equal(payload.columns, 2);
	assert.equal(payload.cards.length, 4);

	const expectedPairs = ['fruit:apple', 'fruit:pear'];
	assert.deepEqual([...new Set(payload.cards.map((card) => card.pairID))].sort(), expectedPairs);
	for (const pairID of expectedPairs) {
		assert.equal(
			payload.cards.filter((card) => card.pairID === pairID).length,
			2,
			`${pairID}: exactly two cards`
		);
	}
	for (const card of payload.cards) assertNonEmpty(card.art?.key, `${card.id}: art key`);
	assert.equal(round.scene.layout, 'memoryGrid');
});

test('odd-one always lays out four cards with exactly one different', () => {
	const [game] = buildLogic('en', ['odd-one']);
	const messages = readMessages('en');

	for (const level of game.levels) {
		for (const round of level.rounds) {
			const { payload } = round.payload;
			assert.equal(payload.options.length, 4, `${round.id}: four cards`);
			assert.equal(payload.optionLayout, 'grid', `${round.id}: web 2x2 quad grid`);
			assert.equal(round.scene.items.length, 0, `${round.id}: cards live only on the options`);
			assert.ok(
				payload.options.every((option) => option.art?.key),
				`${round.id}: every option carries the card art`
			);
			assert.equal(round.prompt, messages.odd_prompt);
			assert.equal(round.hint?.text, messages.odd_hint);

			const keys = payload.options.map((option) => option.art?.key);
			for (const key of keys) assertNonEmpty(key, `${round.id}: card art key`);

			const counts = new Map();
			for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
			const oddKeys = [...counts.entries()].filter(([, count]) => count === 1);
			assert.equal(oddKeys.length, 1, `${round.id}: exactly one different card`);
			assert.equal(counts.size, 2, `${round.id}: one common card and one odd card`);
			assert.equal(Math.max(...counts.values()), 3, `${round.id}: three matching cards`);

			const [oddKey] = oddKeys[0];
			const correct = payload.options.find((option) => option.id === payload.correctOptionID);
			assert.equal(correct?.art?.key, oddKey, `${round.id}: the odd card is the answer`);
		}
	}
});

test('picture-only Logic A rounds never print the answer as option text', () => {
	const ids = ['color-shapes', 'odd-one', 'pattern', 'shape-pattern', 'shadow-match'];
	for (const game of buildLogic('en', ids)) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				for (const option of round.payload.payload.options) {
					assert.ok(option.art, `${round.id}: picture option '${option.id}'`);
					assert.equal(option.label, null, `${round.id}: no visible answer text`);
					assertNonEmpty(option.accessibilityLabel, `${round.id}: picture accessibility label`);
				}
				for (const item of round.scene.items) {
					assert.ok(
						item.label === undefined || item.label === null || item.label === '?',
						`${round.id}: scene item '${item.id}' must not print a caption`
					);
				}
			}
		}
	}
});

test('choice games keep the web option counts', () => {
	const games = Object.fromEntries(buildLogic('en').map((game) => [game.id, game]));

	const expected = (id, level) => {
		if (id === 'color-shapes') return 3;
		if (id === 'odd-one') return 4;
		if (id === 'same-pair') return 2;
		if (id === 'sides') return 3;
		if (id === 'pattern') return getPatternLevel(level).optionCount;
		if (id === 'shape-pattern') return getShapePatternLevel(level).optionCount;
		if (id === 'shadow-match') return getShadowLevel(level).optionCount;
		throw new Error(`no option count for '${id}'`);
	};

	for (const [id, game] of Object.entries(games)) {
		if (game.kind !== 'choice') continue;
		for (const level of game.levels) {
			for (const round of level.rounds) {
				assert.equal(
					round.payload.payload.options.length,
					expected(id, level.level),
					`${round.id}: web option count`
				);
			}
		}
	}
});

test('the logic partial pack is separate from the numbers and letters packs', () => {
	assert.match(logicContentPath('en'), /logic\.en\.json$/);
	assert.match(contentPath('en'), /content\.en\.json$/);
	assert.match(lettersContentPath('en'), /letters\.en\.json$/);
	assert.notEqual(logicContentPath('en'), contentPath('en'));
	assert.notEqual(logicContentPath('en'), lettersContentPath('en'));

	for (const locale of LOCALES) {
		const pack = buildLogicPack(locale);
		assert.equal(pack.schemaVersion, 1);
		assert.equal(pack.locale, locale);
		assert.deepEqual(
			pack.games.map((game) => game.id),
			LOGIC_A_IDS
		);
		assert.ok(pack.ui.values.level, `${locale}: level UI string`);
	}

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-logic-'));
	try {
		const file = writeLogicPack('en', path.join(dir, 'logic.en.json'));
		const written = JSON.parse(fs.readFileSync(file, 'utf8'));
		assert.equal(written.games.length, LOGIC_A_IDS.length);
		assert.equal(fs.existsSync(path.join(dir, 'content.en.json')), false);
		assert.equal(fs.existsSync(path.join(dir, 'letters.en.json')), false);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
