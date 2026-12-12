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

import { ABOVE_ROUNDS, getAboveLevel } from '../../../src/lib/above-below.ts';
import { getSetLevel, SET_ROUNDS } from '../../../src/lib/complete-set.ts';
import { FRONT_BEHIND_ROUNDS, getFrontBehindLevel } from '../../../src/lib/front-behind.ts';
import { getJigsawLevel, JIGSAW_ROUNDS } from '../../../src/lib/jigsaw.ts';
import { getPathLevel, PATH_ROUNDS } from '../../../src/lib/follow-path.ts';
import { getInOnUnderLevel, IN_ON_UNDER_ROUNDS } from '../../../src/lib/in-on-under.ts';
import { getInsideOutsideLevel, INSIDE_OUTSIDE_ROUNDS } from '../../../src/lib/inside-outside.ts';
import { getLeftRightLevel, LEFT_RIGHT_ROUNDS } from '../../../src/lib/left-right.ts';
import { getNearFarLevel, NEAR_FAR_ROUNDS } from '../../../src/lib/near-far.ts';
import { getPositionLevel, POSITION_ROUNDS } from '../../../src/lib/position.ts';
import {
	getSortLevel as getSortColorLevel,
	SORT_ROUNDS as SORT_COLOR_ROUNDS
} from '../../../src/lib/sort-color.ts';
import { getKindLevel, KIND_ROUNDS } from '../../../src/lib/sort-kind.ts';
import { getUpDownLevel, UP_DOWN_ROUNDS } from '../../../src/lib/up-down.ts';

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

const ALL_LOGIC_IDS = [...LOGIC_A_IDS, ...LOGIC_B_IDS];

// The web round count per game. Memory deals one board per level, not three rounds.
const WEB_ROUND_COUNTS = {
	'color-shapes': SHAPE_ROUNDS_PER_LEVEL,
	memory: 1,
	'odd-one': ODD_ROUNDS,
	pattern: PATTERN_ROUNDS,
	sides: SIDES_ROUNDS,
	'shape-pattern': SHAPE_PATTERN_ROUNDS,
	'same-pair': SAME_ROUNDS,
	'shadow-match': SHADOW_ROUNDS,
	jigsaw: JIGSAW_ROUNDS,
	position: POSITION_ROUNDS,
	'complete-set': SET_ROUNDS,
	'above-below': ABOVE_ROUNDS,
	'left-right': LEFT_RIGHT_ROUNDS,
	'sort-color': SORT_COLOR_ROUNDS,
	'sort-kind': KIND_ROUNDS,
	'follow-path': PATH_ROUNDS,
	'in-on-under': IN_ON_UNDER_ROUNDS,
	'front-behind': FRONT_BEHIND_ROUNDS,
	'near-far': NEAR_FAR_ROUNDS,
	'inside-outside': INSIDE_OUTSIDE_ROUNDS,
	'up-down': UP_DOWN_ROUNDS
};

// The manifest layouts all 21 Logic games are allowed to render.
const LOGIC_SCENE_LAYOUTS = [
	'image',
	'itemColumn',
	'itemRow',
	'jigsaw',
	'memoryGrid',
	'path',
	'pattern',
	'shapeGroup'
];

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
	assert.ok(Array.isArray(round.scene.items), `${round.id}: image scene items`);
}

function assertSortRound(round, gameId, level) {
	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'sort', `${round.id}: payload kind`);
	assert.deepEqual(round.scene.items, [], `${round.id}: sort items live in the payload`);

	assert.ok(payload.items.length > 0, `${round.id}: sort items`);
	assert.ok(payload.buckets.length > 0, `${round.id}: sort buckets`);

	const itemIDs = payload.items.map((item) => item.id);
	assert.equal(new Set(itemIDs).size, itemIDs.length, `${round.id}: sort item ids must be unique`);
	for (const item of payload.items) {
		assertNonEmpty(item.id, `${round.id}: sort item id`);
		assert.ok(item.label || item.art, `${round.id}: sort item '${item.id}' needs a label or art`);
		if (item.art) assertNonEmpty(item.art.key, `${round.id}: sort item '${item.id}' art key`);
	}

	const bucketIDs = payload.buckets.map((bucket) => bucket.id);
	assert.equal(
		new Set(bucketIDs).size,
		bucketIDs.length,
		`${round.id}: sort bucket ids must be unique`
	);
	for (const bucket of payload.buckets) {
		assertNonEmpty(bucket.id, `${round.id}: sort bucket id`);
		assert.ok(
			bucket.label || bucket.art,
			`${round.id}: sort bucket '${bucket.id}' needs a label or art`
		);
		if (bucket.label) assertNonEmpty(bucket.label, `${round.id}: sort bucket '${bucket.id}' label`);
		if (bucket.art)
			assertNonEmpty(bucket.art.key, `${round.id}: sort bucket '${bucket.id}' art key`);
	}

	assert.deepEqual(
		Object.keys(payload.correctBucket).sort(),
		[...itemIDs].sort(),
		`${round.id}: correctBucket must map every item`
	);
	for (const [itemID, bucketID] of Object.entries(payload.correctBucket)) {
		assert.ok(
			bucketIDs.includes(bucketID),
			`${round.id}: '${itemID}' maps to unknown '${bucketID}'`
		);
	}

	const config = gameId === 'sort-color' ? getSortColorLevel(level) : getKindLevel(level);
	assert.ok(config, `${gameId} has a level ${level} config`);
	assert.equal(payload.items.length, config.itemCount, `${round.id}: web item count`);
	assert.equal(payload.buckets.length, config.bucketCount, `${round.id}: web bucket count`);
	const allowedBuckets = gameId === 'sort-color' ? config.colors : config.kinds;
	for (const bucketID of bucketIDs) {
		assert.ok(allowedBuckets.includes(bucketID), `${round.id}: '${bucketID}' is a level bucket`);
	}

	const usedBuckets = new Set();
	for (const item of payload.items) {
		if (gameId === 'sort-color') {
			const match = /^shape\.([a-z]+)\.([a-z]+)$/.exec(item.art?.key ?? '');
			assert.ok(match, `${round.id}: item '${item.id}' color art '${item.art?.key}'`);
			const [, color, shape] = match;
			assert.ok(config.colors.includes(color), `${round.id}: '${color}' is a level color`);
			assert.ok(config.shapes.includes(shape), `${round.id}: '${shape}' is a level shape`);
			assert.equal(payload.correctBucket[item.id], color, `${round.id}: '${item.id}' color bucket`);
			assert.ok(bucketIDs.includes(color), `${round.id}: '${color}' is a rendered bucket`);
			usedBuckets.add(color);
		} else {
			const match = /^kind\.([a-z]+)$/.exec(item.art?.key ?? '');
			assert.ok(match, `${round.id}: item '${item.id}' kind art '${item.art?.key}'`);
			const [, face] = match;
			const kind = config.kinds.find((candidate) => config.faces[candidate].includes(face));
			assert.ok(kind, `${round.id}: '${face}' belongs to a level kind`);
			assert.equal(payload.correctBucket[item.id], kind, `${round.id}: '${item.id}' kind bucket`);
			assert.ok(bucketIDs.includes(kind), `${round.id}: '${kind}' is a rendered bucket`);
			usedBuckets.add(kind);
		}
	}
	assert.deepEqual(
		[...usedBuckets].sort(),
		[...bucketIDs].sort(),
		`${round.id}: every bucket is used`
	);
}

function assertJigsawRound(round, level) {
	const { payload } = round.payload;
	const config = getJigsawLevel(level);
	assert.ok(config, `jigsaw has a level ${level} config`);
	assert.equal(round.payload.kind, 'jigsaw', `${round.id}: payload kind`);
	assert.equal(round.scene.layout, 'jigsaw', `${round.id}: jigsaw scene`);
	assert.deepEqual(round.scene.items, [], `${round.id}: pieces live in the payload`);
	assert.equal(payload.board.columns, config.cols, `${round.id}: web columns`);
	assert.equal(payload.board.rows, config.rows, `${round.id}: web rows`);

	const slotIDs = payload.board.slotIDs;
	assert.equal(slotIDs.length, config.rows * config.cols, `${round.id}: every board slot`);
	assert.equal(new Set(slotIDs).size, slotIDs.length, `${round.id}: slot ids must be unique`);
	for (const slotID of slotIDs) assertNonEmpty(slotID, `${round.id}: slot id`);

	assert.equal(payload.pieces.length, slotIDs.length, `${round.id}: one piece per slot`);
	const pieceIDs = payload.pieces.map((piece) => piece.id);
	assert.equal(new Set(pieceIDs).size, pieceIDs.length, `${round.id}: piece ids must be unique`);
	const targets = payload.pieces.map((piece) => piece.slotID);
	assert.equal(new Set(targets).size, targets.length, `${round.id}: slots must be unique`);
	assert.deepEqual(
		[...targets].sort(),
		[...slotIDs].sort(),
		`${round.id}: pieces cover every slot`
	);
	assert.notDeepEqual(pieceIDs, slotIDs, `${round.id}: the tray must not start solved`);

	const scenes = new Set();
	for (const piece of payload.pieces) {
		assertNonEmpty(piece.id, `${round.id}: piece id`);
		assertNonEmpty(piece.slotID, `${round.id}: piece slotID`);
		assert.ok(piece.art, `${round.id}: piece '${piece.id}' art`);
		assertNonEmpty(piece.art.key, `${round.id}: piece '${piece.id}' art key`);
		const match = /^jigsaw\.([a-z]+)\.(\d+)x(\d+)\.(\d+-\d+)$/.exec(piece.art.key);
		assert.ok(match, `${round.id}: piece '${piece.id}' art '${piece.art.key}'`);
		assert.equal(Number(match[2]), payload.board.rows, `${round.id}: piece key rows`);
		assert.equal(Number(match[3]), payload.board.columns, `${round.id}: piece key columns`);
		assert.equal(match[4], piece.slotID, `${round.id}: piece art matches its slot`);
		scenes.add(match[1]);
	}
	assert.equal(scenes.size, 1, `${round.id}: one picture per jigsaw round`);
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
		LOGIC_SCENE_LAYOUTS.includes(spec.sceneLayout),
		`${game.id}: unexpected Logic layout '${spec.sceneLayout}'`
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
			else if (game.kind === 'sort') assertSortRound(round, game.id, level.level);
			else if (game.kind === 'jigsaw') assertJigsawRound(round, level.level);
			else assert.fail(`${game.id}: unsupported Logic kind '${game.kind}'`);
		}
	}
}

test('the Logic registry covers all 21 games and leaves no Logic ids pending', () => {
	const manifestLogic = Object.entries(GAME_SPECS)
		.filter(([, spec]) => spec.area === 'logic')
		.map(([id]) => id);

	assert.deepEqual(LOGIC_GAME_IDS, ALL_LOGIC_IDS);
	assert.deepEqual(PENDING_LOGIC_GAME_IDS, []);
	assert.deepEqual([...LOGIC_GAME_IDS, ...PENDING_LOGIC_GAME_IDS], manifestLogic);
	assert.deepEqual(ALL_LOGIC_IDS, manifestLogic);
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
		const games = buildLogic(locale, LOGIC_A_IDS);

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

	test(`Logic ${locale}: all 21 games, 10 levels, web round counts`, () => {
		const messages = readMessages(locale);
		const games = buildLogic(locale);

		assert.deepEqual(
			games.map((game) => game.id),
			ALL_LOGIC_IDS,
			`${locale}: game ids and order`
		);

		const kinds = {};
		for (const game of games) kinds[game.kind] = (kinds[game.kind] ?? 0) + 1;
		assert.deepEqual(
			kinds,
			{ choice: 17, memory: 1, sort: 2, jigsaw: 1 },
			`${locale}: 17 choice, 1 memory, 2 sort, 1 jigsaw`
		);

		for (const game of games) assertGameStructure(game, messages);
	});
}

test('Logic output is deterministic per locale', () => {
	for (const locale of LOCALES) {
		assert.equal(
			JSON.stringify(buildLogic(locale)),
			JSON.stringify(buildLogic(locale)),
			`${locale}: two builds must be identical`
		);
	}
});

test('color-shapes, memory, pattern and jigsaw are the only free Logic games', () => {
	const free = new Set(['color-shapes', 'memory', 'pattern', 'jigsaw']);
	for (const game of buildLogic('en')) {
		assert.equal(game.isFree, free.has(game.id), `${game.id}: free flag`);
		assert.equal(game.isFree, GAME_SPECS[game.id].isFree, `${game.id}: manifest free flag`);
	}
});

test('Logic uses only the manifest layouts and every image scene carries an asset key', () => {
	const layouts = new Set();
	for (const game of buildLogic('en')) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				layouts.add(round.scene.layout);
				assertImageScene(round);
			}
		}
	}
	assert.deepEqual([...layouts].sort(), LOGIC_SCENE_LAYOUTS);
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

test('picture-only Logic B rounds never print the answer as option text', () => {
	for (const game of buildLogic('en', ['position', 'complete-set'])) {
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

test('position level 1 asks for the first of three apples, once', () => {
	const [game] = buildLogic('en', ['position']);
	const config = getPositionLevel(1);
	assert.equal(config.fruit, 'apple');
	assert.equal(config.length, 3);
	assert.deepEqual(config.asks, ['first']);

	const messages = readMessages('en');
	const rounds = game.levels[0].rounds;
	assert.equal(rounds.length, POSITION_ROUNDS);
	for (const round of rounds) {
		assert.equal(round.scene.layout, 'itemRow');
		assert.deepEqual(round.scene.items, [], `${round.id}: the row lives only on the options`);
		assert.equal(round.prompt, messages.pos_first);
		assert.equal(round.hint?.text, messages.pos_hint_first);

		const { options, correctOptionID } = round.payload.payload;
		assert.equal(options.length, 3, `${round.id}: one button per fruit`);
		assert.equal(correctOptionID, 'slot-1', `${round.id}: first is the answer`);
		for (const [index, option] of options.entries()) {
			assert.equal(option.id, `slot-${index + 1}`);
			assert.equal(option.art?.key, 'fruit.apple');
			assert.equal(option.label, null);
			assert.equal(option.accessibilityLabel, String(index + 1));
		}
	}
});

test('complete-set level 1 shows two matching faces and picture options', () => {
	const [game] = buildLogic('en', ['complete-set']);
	const config = getSetLevel(1);
	assert.equal(config.shownCount, 2);
	assert.equal(config.optionCount, 2);

	const messages = readMessages('en');
	for (const level of game.levels.slice(0, 1)) {
		for (const round of level.rounds) {
			assert.equal(round.prompt, messages.set_prompt);
			assert.equal(round.hint?.text, messages.set_hint);
			assert.equal(round.scene.items.length, config.shownCount + 1);

			const [first, second, blank] = round.scene.items;
			assertNonEmpty(first.art?.key, `${round.id}: first shown face`);
			assert.equal(second.art?.key, first.art?.key, `${round.id}: two matching faces`);
			assert.equal(blank.label, '?', `${round.id}: the missing third slot`);

			const { options, correctOptionID } = round.payload.payload;
			assert.equal(options.length, config.optionCount);
			for (const option of options) {
				assert.ok(option.art, `${round.id}: picture option '${option.id}'`);
				assertNonEmpty(option.accessibilityLabel, `${round.id}: option accessibility label`);
			}
			const correct = options.find((option) => option.id === correctOptionID);
			assert.equal(correct?.art?.key, first.art?.key, `${round.id}: the matching face wins`);
		}
	}
});

test('jigsaw level 1 is a 2x2 board with four picture pieces', () => {
	const [game] = buildLogic('en', ['jigsaw']);
	const config = getJigsawLevel(1);
	assert.equal(config.rows, 2);
	assert.equal(config.cols, 2);

	const messages = readMessages('en');
	for (const round of game.levels[0].rounds) {
		assert.equal(round.prompt, messages.jigsaw_prompt);
		assert.equal(round.hint?.text, messages.jigsaw_hint);
		assert.deepEqual(round.scene.items, [], `${round.id}: pieces live in the payload`);

		const { board, pieces } = round.payload.payload;
		assert.equal(board.columns, 2);
		assert.equal(board.rows, 2);
		assert.deepEqual([...board.slotIDs].sort(), ['0-0', '0-1', '1-0', '1-1']);
		assert.equal(pieces.length, 4);

		const scenes = new Set();
		for (const piece of pieces) {
			const match = /^jigsaw\.([a-z]+)\.2x2\.([01]-[01])$/.exec(piece.art?.key ?? '');
			assert.ok(match, `${round.id}: piece '${piece.id}' art '${piece.art?.key}'`);
			assert.equal(match[2], piece.slotID, `${round.id}: piece art matches its slot`);
			scenes.add(match[1]);
		}
		assert.equal(scenes.size, 1, `${round.id}: one picture per round`);
	}
});

test('jigsaw art keys are unique per scene, grid and slot (379 fragments)', () => {
	const keysByFragment = new Map();
	for (const locale of LOCALES) {
		for (const game of buildLogic(locale, ['jigsaw'])) {
			for (const level of game.levels) {
				for (const round of level.rounds) {
					for (const piece of round.payload.payload.pieces) {
						const match = /^jigsaw\.([a-z]+)\.(\d+)x(\d+)\.(\d+-\d+)$/.exec(piece.art?.key ?? '');
						assert.ok(match, `${round.id}: piece '${piece.id}' art '${piece.art?.key}'`);
						const fragment = `${match[1]}/${match[2]}x${match[3]}/${match[4]}`;
						const existing = keysByFragment.get(fragment);
						assert.equal(
							existing ?? piece.art.key,
							piece.art.key,
							`${fragment}: one key per fragment`
						);
						keysByFragment.set(fragment, piece.art.key);
					}
				}
			}
		}
	}

	const keys = new Set(keysByFragment.values());
	assert.equal(keys.size, keysByFragment.size, 'each key names exactly one fragment');
	assert.equal(keys.size, 379, 'the 21-game packs need 379 distinct jigsaw imagesets');
});

test('sort-color and sort-kind map every level 1 item to its bucket', () => {
	const [sortColor] = buildLogic('en', ['sort-color']);
	const colorRound = sortColor.levels[0].rounds[0];
	const colorPayload = colorRound.payload.payload;
	assert.equal(colorPayload.items.length, getSortColorLevel(1).itemCount);
	assert.equal(colorPayload.buckets.length, getSortColorLevel(1).bucketCount);
	assert.deepEqual([...colorPayload.buckets.map((bucket) => bucket.id)].sort(), ['blue', 'red']);
	for (const item of colorPayload.items) {
		const [, color] = /^shape\.([a-z]+)\.circle$/.exec(item.art?.key ?? '');
		assert.equal(colorPayload.correctBucket[item.id], color, `${item.id}: color bucket`);
	}

	const [sortKind] = buildLogic('en', ['sort-kind']);
	const kindRound = sortKind.levels[0].rounds[0];
	const kindPayload = kindRound.payload.payload;
	const config = getKindLevel(1);
	assert.equal(kindPayload.items.length, config.itemCount);
	assert.equal(kindPayload.buckets.length, config.bucketCount);
	assert.deepEqual(
		[...kindPayload.buckets.map((bucket) => bucket.id)].sort(),
		[...config.kinds].sort()
	);
	for (const item of kindPayload.items) {
		const [, face] = /^kind\.([a-z]+)$/.exec(item.art?.key ?? '');
		const kind = config.kinds.find((candidate) => config.faces[candidate].includes(face));
		assert.equal(kindPayload.correctBucket[item.id], kind, `${item.id}: kind bucket`);
	}
});

test('above-below keeps the fruit stack in the scene and answers as words', () => {
	const [game] = buildLogic('en', ['above-below']);
	const config = getAboveLevel(1);
	assert.deepEqual(config.asks, ['above']);
	const messages = readMessages('en');

	for (const round of game.levels[0].rounds) {
		assert.equal(round.scene.layout, 'itemColumn');
		assert.equal(round.scene.items.length, 3, `${round.id}: three fruits in a stack`);
		for (const item of round.scene.items) {
			assert.match(item.art?.key ?? '', /^fruit\./);
		}

		const { options, correctOptionID } = round.payload.payload;
		assert.deepEqual(
			options.map((option) => option.id),
			['above', 'below', 'between'],
			`${round.id}: position words`
		);
		assert.equal(correctOptionID, 'above', `${round.id}: the asked place wins`);
		for (const option of options) {
			assert.equal(option.art, null, `${round.id}: words carry no extra picture`);
			assertNonEmpty(option.label, `${round.id}: option label`);
			assert.equal(option.accessibilityLabel, option.label);
		}
	}
});

test('spatial image games carry their component asset keys and no scene items', () => {
	const expected = {
		'left-right': /^leftright\.(left|right)\.(arrow|side)\.(subtle|bold)$/,
		'in-on-under': /^batch\.in-on-under\.(ball-in|apple-in|cup-on|book-on|cat-under|box-under)$/,
		'front-behind': /^batch\.front-behind\.(ball|cat|bike)-(front|behind)$/,
		'near-far': /^nearfar\.(ball-near|tree-far|bird-near|moon-far|car-near|hill-far)$/,
		'inside-outside': /^insideoutside\.(bedroom|kitchen|sofa|park|yard|playground)$/,
		'up-down': /^updown\.(balloon|bird-up|rocket|slide|rain|apple-fall)$/
	};

	for (const game of buildLogic('en', Object.keys(expected))) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				assert.equal(round.scene.layout, 'image', `${round.id}: image scene`);
				assert.match(round.scene.assetKey ?? '', expected[game.id], `${round.id}: asset key`);
				assert.deepEqual(round.scene.items, [], `${round.id}: the scene is one asset`);
				for (const option of round.payload.payload.options) {
					assertNonEmpty(option.label, `${round.id}: text option`);
					assert.equal(option.art, null, `${round.id}: text option art`);
				}
			}
		}
	}
});

test('follow-path shows one fork and keeps the answers as text', () => {
	const [game] = buildLogic('en', ['follow-path']);
	for (const level of game.levels) {
		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'path');
			assert.equal(round.scene.items.length, 1, `${round.id}: one fork`);
			assert.match(round.scene.items[0].art?.key ?? '', /^path\.(straight|turn|T-pick).*$/);
			for (const option of round.payload.payload.options) {
				assertNonEmpty(option.label, `${round.id}: direction word`);
				assert.equal(option.art, null, `${round.id}: direction word art`);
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
		if (id === 'position') return getPositionLevel(level).length;
		if (id === 'complete-set') return getSetLevel(level).optionCount;
		if (id === 'above-below') return 3;
		if (id === 'left-right') return 2;
		if (id === 'follow-path') return getPathLevel(level).optionCount;
		if (id === 'in-on-under') return getInOnUnderLevel(level).options.length;
		if (id === 'front-behind') return 2;
		if (id === 'near-far') return 2;
		if (id === 'inside-outside') return 2;
		if (id === 'up-down') return 2;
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
			ALL_LOGIC_IDS
		);
		assert.ok(pack.ui.values.level, `${locale}: level UI string`);
	}

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-logic-'));
	try {
		const file = writeLogicPack('en', path.join(dir, 'logic.en.json'));
		const written = JSON.parse(fs.readFileSync(file, 'utf8'));
		assert.equal(written.games.length, ALL_LOGIC_IDS.length);
		assert.equal(fs.existsSync(path.join(dir, 'content.en.json')), false);
		assert.equal(fs.existsSync(path.join(dir, 'letters.en.json')), false);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
